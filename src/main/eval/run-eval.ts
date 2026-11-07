import { basename, join } from 'path'
import { readFile, writeFile, mkdir } from 'fs/promises'
import { app } from 'electron'
import type { Content } from '@google/genai'
import type { RetrievalMode } from '@shared/types'
import { SEARCH } from '@shared/constants'
import { getDb } from '../db/connection'
import { listFilesByWorkspace } from '../db/file-repo'
import type { ChunkRow } from '../db/chunk-repo'
import { validateGoldenSet, type GoldenItem } from './golden-schema'
import { retrieveRows } from '../retrieval/retrieve-rows'
import { firstHitRank, hitAtK, mrr } from '../core/eval-metrics'
import { ratio, contextPrecision, meanCosine } from '../core/gen-metrics'
import { generateOnce } from '../ai/generate'
import { embedTexts } from '../ai/embedding'
import { getProvider, getModelNames } from '../ai/client'
import { RAG_SYSTEM } from '../ai/prompts'
import { buildContextBlock, buildUserMessage } from '../rag/context-builder'
import { AppException } from '../ai/errors'
import * as judge from './judge'

export interface EvalRunOpts {
  workspaceId: string
  modes: RetrievalMode[]
  withRerank: boolean
  withGeneration: boolean
  limit?: number
}
export interface EvalProgress {
  done: number
  total: number
  message: string
}

interface GenItem {
  answer: string
  faithfulness: number | null
  answerRelevancy: number | null
  contextPrecision: number | null
  contextRecall: number | null
  skipped: string[]
}
interface ItemResult {
  id: string
  type: string
  question: string
  ranks: Record<string, number | null>
  generation?: Record<string, GenItem>
}
interface GroupMetric {
  hit1: number
  hit3: number
  hit5: number
  mrr: number
  count: number
}
interface ConfigResult extends GroupMetric {
  byType: Record<string, GroupMetric>
}

function groupMetric(ranks: (number | null)[]): GroupMetric {
  return {
    hit1: hitAtK(ranks, 1),
    hit3: hitAtK(ranks, 3),
    hit5: hitAtK(ranks, 5),
    mrr: mrr(ranks),
    count: ranks.length
  }
}

function isGoldRow(row: ChunkRow, item: GoldenItem): boolean {
  return item.gold.some(
    (g) =>
      (row.relPath === g.file || row.fileName === g.file) &&
      (g.page === undefined ||
        row.pageStart === 0 ||
        (row.pageStart <= g.page && g.page <= row.pageEnd))
  )
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

async function genMetricsFor(
  item: GoldenItem,
  rows: ChunkRow[],
  signal: AbortSignal
): Promise<GenItem> {
  const contextBlock = buildContextBlock(
    rows.map((r, i) => ({
      ref: `C${i + 1}`,
      fileName: basename(r.relPath),
      label: r.label,
      content: r.content
    }))
  )
  const contexts = rows.map((r) => r.content)
  const contents: Content[] = [
    { role: 'user', parts: [{ text: buildUserMessage(contextBlock, item.question) }] }
  ]
  const answer = await generateOnce(
    { system: RAG_SYSTEM, contents, temperature: 0.2 },
    signal
  )

  const out: GenItem = {
    answer,
    faithfulness: null,
    answerRelevancy: null,
    contextPrecision: null,
    contextRecall: null,
    skipped: []
  }
  try {
    const claims = await judge.extractClaims(answer, signal)
    const verdicts = await judge.verifyClaims(contextBlock, claims, signal)
    out.faithfulness = ratio(verdicts)
  } catch {
    out.skipped.push('faithfulness')
  }
  try {
    const qs = await judge.genQuestions(answer, signal)
    const vecs = await embedTexts([item.question, ...qs], 'SEMANTIC_SIMILARITY', signal)
    out.answerRelevancy = meanCosine(vecs[0], vecs.slice(1))
  } catch {
    out.skipped.push('answerRelevancy')
  }
  try {
    const rel = await judge.ctxRelevance(item.question, item.ground_truth, contexts, signal)
    out.contextPrecision = contextPrecision(rel)
  } catch {
    out.skipped.push('contextPrecision')
  }
  try {
    const sentences = splitSentences(item.ground_truth)
    const sup = await judge.recallSupported(contextBlock, sentences, signal)
    out.contextRecall = ratio(sup)
  } catch {
    out.skipped.push('contextRecall')
  }
  return out
}

function buildMd(
  cfgNames: string[],
  summary: Record<string, ConfigResult>,
  genSummary: Record<string, Record<string, number>>,
  partial: string | null
): string {
  const lines: string[] = ['# Báo cáo đánh giá Noesis', '']
  if (partial) lines.push(`> ⚠️ BÁO CÁO MỘT PHẦN — dừng do lỗi: ${partial}`, '')
  lines.push('## Retrieval (Hit@k / MRR)', '')
  lines.push('| Cấu hình | Hit@1 | Hit@3 | Hit@5 | MRR | Số câu |')
  lines.push('|---|---|---|---|---|---|')
  for (const c of cfgNames) {
    const s = summary[c]
    if (!s) continue
    lines.push(
      `| ${c} | ${s.hit1.toFixed(3)} | ${s.hit3.toFixed(3)} | ${s.hit5.toFixed(3)} | ${s.mrr.toFixed(3)} | ${s.count} |`
    )
  }
  lines.push('')
  for (const c of cfgNames) {
    const s = summary[c]
    if (!s) continue
    lines.push(`### Theo loại câu — ${c}`, '')
    lines.push('| Loại | Hit@1 | Hit@3 | Hit@5 | MRR | Số câu |')
    lines.push('|---|---|---|---|---|---|')
    for (const [t, g] of Object.entries(s.byType)) {
      lines.push(
        `| ${t} | ${g.hit1.toFixed(3)} | ${g.hit3.toFixed(3)} | ${g.hit5.toFixed(3)} | ${g.mrr.toFixed(3)} | ${g.count} |`
      )
    }
    lines.push('')
  }
  const genCfgs = Object.keys(genSummary)
  if (genCfgs.length > 0) {
    lines.push('## Metric sinh câu trả lời (LLM-judge)', '')
    lines.push('| Cấu hình | Faithfulness | Answer relevancy | Context precision | Context recall | Skipped | Số câu |')
    lines.push('|---|---|---|---|---|---|---|')
    for (const c of genCfgs) {
      const g = genSummary[c]
      const f = (x: number): string => (Number.isFinite(x) ? x.toFixed(3) : '—')
      lines.push(
        `| ${c} | ${f(g.faithfulness)} | ${f(g.answerRelevancy)} | ${f(g.contextPrecision)} | ${f(g.contextRecall)} | ${g.skipped} | ${g.n} |`
      )
    }
    lines.push('')
  }
  lines.push('Mọi số liệu trong file này do harness `run-eval` sinh tự động từ kết quả thật.')
  return lines.join('\n')
}

export async function runEval(
  opts: EvalRunOpts,
  onProgress: (p: EvalProgress) => void
): Promise<{ reportPath: string }> {
  const db = getDb()

  // 1. Đọc + validate golden set
  const goldenPath = join(app.getAppPath(), 'eval', 'golden_set.json')
  let raw: unknown
  try {
    raw = JSON.parse(await readFile(goldenPath, 'utf-8'))
  } catch {
    throw new AppException(
      'INVALID_INPUT',
      `Không đọc được ${goldenPath}. Kiểm tra file eval/golden_set.json.`
    )
  }
  const golden = validateGoldenSet(raw)
  const items = opts.limit ? golden.slice(0, opts.limit) : golden

  // 2. Pre-check (plan W9-T7): file phải có trong workspace, trang hợp lệ
  const files = listFilesByWorkspace(opts.workspaceId)
  const problems: string[] = []
  for (const g of items) {
    for (const gold of g.gold) {
      const f = files.find((x) => x.relPath === gold.file || x.name === gold.file)
      if (!f) {
        problems.push(`${g.id}: file "${gold.file}" không có trong workspace`)
        continue
      }
      if (gold.page && f.pageCount && gold.page > f.pageCount) {
        problems.push(`${g.id}: trang ${gold.page} vượt ${f.pageCount} của "${gold.file}"`)
      }
    }
  }
  if (problems.length > 0) {
    throw new AppException(
      'INVALID_INPUT',
      `Golden set có mục sai (${problems.length}):\n` + problems.slice(0, 20).join('\n')
    )
  }

  // 3. Cấu hình cần đo
  const configs: { name: string; mode: RetrievalMode; rerank: boolean }[] = opts.modes.map(
    (m) => ({ name: m, mode: m, rerank: false })
  )
  if (opts.withRerank) configs.push({ name: 'hybrid+rerank', mode: 'hybrid', rerank: true })
  const cfgNames = configs.map((c) => c.name)
  const genCfgNames = opts.withGeneration
    ? ['hybrid', ...(opts.withRerank ? ['hybrid+rerank'] : [])]
    : []

  const evalDir = join(app.getPath('userData'), 'eval')
  await mkdir(evalDir, { recursive: true })
  const iso = new Date().toISOString().replace(/[:.]/g, '-')
  const jsonPath = join(evalDir, `report-${iso}.json`)
  const mdPath = join(evalDir, `report-${iso}.md`)

  const results: ItemResult[] = []
  const controller = new AbortController()

  const finalize = async (partial: string | null): Promise<void> => {
    const summary: Record<string, ConfigResult> = {}
    for (const c of cfgNames) {
      const ranks = results.map((r) => r.ranks[c] ?? null)
      const byType: Record<string, GroupMetric> = {}
      for (const type of ['factual', 'reasoning', 'multihop']) {
        const tr = results.filter((r) => r.type === type).map((r) => r.ranks[c] ?? null)
        if (tr.length > 0) byType[type] = groupMetric(tr)
      }
      summary[c] = { ...groupMetric(ranks), byType }
    }
    const genSummary: Record<string, Record<string, number>> = {}
    for (const gc of genCfgNames) {
      const gens = results.map((r) => r.generation?.[gc]).filter((g): g is GenItem => !!g)
      const avg = (pick: (g: GenItem) => number | null): number => {
        const vals = gens.map(pick).filter((v): v is number => v !== null)
        return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : NaN
      }
      genSummary[gc] = {
        faithfulness: avg((g) => g.faithfulness),
        answerRelevancy: avg((g) => g.answerRelevancy),
        contextPrecision: avg((g) => g.contextPrecision),
        contextRecall: avg((g) => g.contextRecall),
        skipped: gens.reduce((s, g) => s + g.skipped.length, 0),
        n: gens.length
      }
    }
    const report = {
      generatedAt: new Date().toISOString(),
      provider: getProvider(),
      llmModel: getModelNames().llm,
      embeddingModel: getModelNames().embedding,
      config: { ...opts },
      partial: partial ?? false,
      summary,
      generation: genSummary,
      items: results
    }
    await writeFile(jsonPath, JSON.stringify(report, null, 2), 'utf-8')
    await writeFile(mdPath, buildMd(cfgNames, summary, genSummary, partial), 'utf-8')
  }

  // 4. Chạy từng câu × cấu hình. Lỗi giữa chừng → lưu báo cáo một phần rồi ném lỗi (plan W10-T2)
  try {
    for (const item of items) {
      const ranks: Record<string, number | null> = {}
      const rowsByCfg: Record<string, ChunkRow[]> = {}
      for (const cfg of configs) {
        // Đo trên đủ ứng viên (fuseTopK) để MRR không bị cắt ở finalTopK
        const rows = await retrieveRows(db, {
          workspaceId: opts.workspaceId,
          query: item.question,
          mode: cfg.mode,
          rerank: cfg.rerank,
          finalK: SEARCH.fuseTopK,
          signal: controller.signal
        })
        rowsByCfg[cfg.name] = rows
        ranks[cfg.name] = firstHitRank(rows.map((r) => isGoldRow(r, item)))
      }
      const result: ItemResult = { id: item.id, type: item.type, question: item.question, ranks }
      if (genCfgNames.length > 0) {
        const generation: Record<string, GenItem> = {}
        for (const gc of genCfgNames) {
          const rows = (rowsByCfg[gc] ?? []).slice(0, SEARCH.finalTopK)
          if (rows.length === 0) continue
          generation[gc] = await genMetricsFor(item, rows, controller.signal)
        }
        result.generation = generation
      }
      results.push(result)
      onProgress({
        done: results.length,
        total: items.length,
        message: `Đã đánh giá ${results.length}/${items.length} câu`
      })
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (results.length > 0) {
      await finalize(msg)
      throw new AppException('API_ERROR', `${msg} — đã lưu báo cáo một phần: ${mdPath}`)
    }
    throw e
  }

  await finalize(null)
  return { reportPath: mdPath }
}
