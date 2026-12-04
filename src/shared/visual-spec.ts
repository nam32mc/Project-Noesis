import { z } from 'zod'
import type { VisualLesson } from './types'

export type VisualDomain = 'none' | 'calculus_2d' | 'linalg_2d' | 'algo_stepper' | 'concept_graph'

export const CalculusPresetSchema = z.object({
  label: z.string().min(1).max(60),
  expr: z.string().min(1).max(120).optional(),
  x0: z.number().finite().optional(),
  dx: z.number().finite().optional(),
  riemannN: z.number().int().min(2).max(60).optional(),
  feature: z.enum(['tangent', 'secant', 'riemann', 'plot']).optional()
})

export const Calculus2DSpecSchema = z.object({
  kind: z.literal('calculus_2d'),
  title: z.string().min(1).max(100),
  subtitle: z.string().max(220).optional(),
  expr: z.string().min(1).max(120),
  compareExpr: z.string().min(1).max(120).optional(),
  compareLabel: z.string().max(60).optional(),
  xRange: z.tuple([z.number().finite(), z.number().finite()]).default([-5, 5]),
  yRange: z.tuple([z.number().finite(), z.number().finite()]).optional(),
  feature: z.enum(['tangent', 'secant', 'riemann', 'plot']).default('tangent'),
  x0: z.number().finite().default(1),
  dx: z.number().finite().default(1.2),
  riemannN: z.number().int().min(2).max(60).default(8),
  presets: z.array(CalculusPresetSchema).max(5).optional(),
  poeChallenge: z.string().max(260).optional()
})

export const Matrix2x2Schema = z.tuple([
  z.tuple([z.number().finite(), z.number().finite()]),
  z.tuple([z.number().finite(), z.number().finite()])
])

export const LinalgPresetSchema = z.object({
  label: z.string().min(1).max(60),
  matrix: Matrix2x2Schema
})

export const Linalg2DSpecSchema = z.object({
  kind: z.literal('linalg_2d'),
  title: z.string().min(1).max(100),
  subtitle: z.string().max(220).optional(),
  matrix: Matrix2x2Schema,
  testVector: z.tuple([z.number().finite(), z.number().finite()]).optional(),
  showUnitCircle: z.boolean().default(true),
  showEigenvectors: z.boolean().default(true),
  presets: z.array(LinalgPresetSchema).max(6).optional(),
  poeChallenge: z.string().max(260).optional()
})

export const AlgoStepSchema = z.object({
  label: z.string().min(1).max(100),
  explanation: z.string().min(1).max(360),
  activeLine: z.number().int().min(0).max(60).optional(),
  matrix: z.array(z.array(z.number().finite()).min(1).max(8)).min(1).max(8).optional(),
  augmentedCols: z.number().int().min(0).max(4).optional(),
  highlightRow: z.number().int().min(0).max(7).optional(),
  targetRow: z.number().int().min(0).max(7).optional(),
  pivotCell: z.tuple([z.number().int().min(0).max(7), z.number().int().min(0).max(7)]).optional(),
  array: z.array(z.union([z.number().finite(), z.string().max(24)])).max(20).optional(),
  pointers: z.record(z.string().max(16), z.number().int().min(0).max(19)).optional(),
  highlightIndices: z.array(z.number().int().min(0).max(19)).max(20).optional(),
  metrics: z.record(z.string().max(32), z.union([z.string().max(48), z.number().finite()])).optional()
})

export const AlgoStepperSpecSchema = z.object({
  kind: z.literal('algo_stepper'),
  title: z.string().min(1).max(100),
  subtitle: z.string().max(220).optional(),
  pseudocode: z.array(z.string().max(120)).max(20).default([]),
  steps: z.array(AlgoStepSchema).min(2).max(20),
  poeChallenge: z.string().max(260).optional()
})

export const ConceptNodeSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  detail: z.string().min(1).max(360),
  formula: z.string().max(140).optional(),
  category: z.enum(['core', 'theorem', 'method', 'warning']).default('core')
})

export const ConceptEdgeSchema = z.object({
  from: z.string().min(1).max(40),
  to: z.string().min(1).max(40),
  label: z.string().max(60).optional()
})

export const ConceptGraphSpecSchema = z.object({
  kind: z.literal('concept_graph'),
  title: z.string().min(1).max(100),
  subtitle: z.string().max(220).optional(),
  nodes: z.array(ConceptNodeSchema).min(2).max(16),
  edges: z.array(ConceptEdgeSchema).max(28).default([]),
  poeChallenge: z.string().max(260).optional()
})

export const VisualSpecSchema = z.discriminatedUnion('kind', [
  Calculus2DSpecSchema,
  Linalg2DSpecSchema,
  AlgoStepperSpecSchema,
  ConceptGraphSpecSchema
])

export type Calculus2DSpec = z.infer<typeof Calculus2DSpecSchema>
export type Linalg2DSpec = z.infer<typeof Linalg2DSpecSchema>
export type AlgoStepperSpec = z.infer<typeof AlgoStepperSpecSchema>
export type ConceptGraphSpec = z.infer<typeof ConceptGraphSpecSchema>
export type VisualSpec = z.infer<typeof VisualSpecSchema>

const SPEC_FENCE_RE = /```(?:noesis-spec|visual-spec|json)\s*\r?\n([\s\S]*?)```/i

function stripTrailingCommas(raw: string): string {
  return raw.replace(/,\s*([}\]])/g, '$1')
}

export function parseVisualSpecJson(rawJson: string): {
  spec: VisualSpec | null
  error?: string
} {
  const cleaned = stripTrailingCommas(rawJson.trim())
  if (!cleaned) return { spec: null, error: 'Empty spec JSON' }

  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch (err) {
    return {
      spec: null,
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`
    }
  }

  const res = VisualSpecSchema.safeParse(parsed)
  if (!res.success) {
    return { spec: null, error: res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') }
  }

  // Kiểm tra thêm ràng buộc miền đơn giản
  if (res.data.kind === 'calculus_2d' && res.data.xRange[0] >= res.data.xRange[1]) {
    res.data.xRange = [-5, 5]
  }
  return { spec: res.data }
}

export function extractVisualSpec(
  rawMarkdown: string,
  lessonId: string,
  fallbackTitle = 'Bài giảng trực quan'
): { contentForChat: string; lesson: VisualLesson | null; error?: string } {
  const matched = SPEC_FENCE_RE.exec(rawMarkdown)
  if (!matched) {
    return { contentForChat: rawMarkdown, lesson: null }
  }

  const { spec, error } = parseVisualSpecJson(matched[1])
  if (!spec) {
    return { contentForChat: rawMarkdown, lesson: null, error }
  }

  const title = (spec.title || fallbackTitle).trim().slice(0, 80)
  const lesson: VisualLesson = {
    id: lessonId,
    title,
    html: '',
    spec,
    createdAt: Date.now()
  }

  const cardTitle = title.replace(/[[\]]/g, '')
  const cardLink = `[${cardTitle}](lesson:${lessonId})`
  const before = rawMarkdown.slice(0, matched.index).trim()
  const after = rawMarkdown.slice(matched.index + matched[0].length).trim()

  const contentForChat =
    !before && !after
      ? `Mình đã tạo mô phỏng tương tác cho bạn — nhấn vào thẻ bên dưới để mở ở khung giữa nhé.\n\n${cardLink}`
      : [before, cardLink, after]
          .filter((p) => p.length > 0)
          .join('\n\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim()

  return { contentForChat, lesson }
}
