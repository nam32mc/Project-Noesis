import type { Content, FunctionDeclaration } from '@google/genai'
import {
  getAi,
  getModelNames,
  getProvider,
  getLocalUrl,
  getOpenRouterUrl,
  getOpenRouterKey
} from './client'
import { withRetry } from '../core/retry'
import { createThinkStreamFilter, stripThinking } from '../core/think-filter'
import { AppException } from './errors'

export interface ToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ToolCall {
  name: string
  args: Record<string, unknown>
}

export interface StreamWithToolsResult {
  text: string
  toolCalls: ToolCall[]
}

interface OpenAiPartText {
  type: 'text'
  text: string
}

interface OpenAiPartImage {
  type: 'image_url'
  image_url: {
    url: string
  }
}

type OpenAiContent = string | (OpenAiPartText | OpenAiPartImage)[]

interface OpenAiMessage {
  role: 'system' | 'user' | 'assistant'
  content: OpenAiContent
}

function shouldAppendNoThink(
  provider: 'local' | 'openrouter',
  modelName: string,
  disableThinking?: boolean
): boolean {
  return provider === 'local' && disableThinking !== false && /qwen3/i.test(modelName)
}

function convertContentsToOpenAi(
  system: string,
  contents: Content[],
  appendNoThink = false
): OpenAiMessage[] {
  const sysText =
    appendNoThink && !system.trimEnd().endsWith('/no_think') ? `${system}\n/no_think` : system
  const messages: OpenAiMessage[] = [{ role: 'system', content: sysText }]

  for (const c of contents) {
    const role = c.role === 'model' ? 'assistant' : 'user'
    const parts: (OpenAiPartText | OpenAiPartImage)[] = []
    let plainText = ''
    let hasMedia = false

    if (c.parts) {
      for (const p of c.parts) {
        if ('text' in p && typeof p.text === 'string') {
          parts.push({ type: 'text', text: p.text })
          plainText += p.text
        } else if ('inlineData' in p && p.inlineData) {
          hasMedia = true
          parts.push({
            type: 'image_url',
            image_url: {
              url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`
            }
          })
        }
      }
    }

    messages.push({ role, content: hasMedia ? parts : plainText })
  }

  return messages
}

function getOpenAiConfig(provider: 'local' | 'openrouter'): {
  baseUrl: string
  headers: Record<string, string>
  providerName: string
} {
  if (provider === 'openrouter') {
    return {
      baseUrl: getOpenRouterUrl(),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getOpenRouterKey()}`,
        'HTTP-Referer': 'https://project-noesis.local',
        'X-Title': 'Project Noesis'
      },
      providerName: 'OpenRouter'
    }
  }
  return {
    baseUrl: getLocalUrl(),
    headers: { 'Content-Type': 'application/json' },
    providerName: 'Local API'
  }
}

async function streamOpenAiText(
  provider: 'local' | 'openrouter',
  opts: {
    system: string
    contents: Content[]
    temperature?: number
    disableThinking?: boolean
    maxTokens?: number
  },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<string> {
  const { baseUrl, headers, providerName } = getOpenAiConfig(provider)
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(
    opts.system,
    opts.contents,
    shouldAppendNoThink(provider, llm, opts.disableThinking)
  )

  const res = await withRetry(
    async () => {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: llm,
          messages,
          temperature: opts.temperature ?? 0.2,
          ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
          ...(provider === 'local' && opts.disableThinking !== false
            ? { chat_template_kwargs: { enable_thinking: false } }
            : {}),
          stream: true
        }),
        signal
      })

      if (!response.ok) {
        const text = await response.text()
        const err = new Error(`${providerName} chat thất bại: ${response.status} - ${text}`)
        ;(err as unknown as { status: number }).status = response.status
        throw err
      }

      return response
    },
    undefined,
    signal
  )

  const reader = res.body?.getReader()
  if (!reader) {
    throw new AppException('API_ERROR', `Không thể đọc luồng phản hồi từ ${providerName}`)
  }

  const decoder = new TextDecoder()
  const thinkFilter = createThinkStreamFilter()
  let fullText = ''
  let buffer = ''

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || trimmed === 'data: [DONE]') continue
        if (trimmed.startsWith('data: ')) {
          try {
            const data = JSON.parse(trimmed.slice(6)) as {
              choices?: {
                delta?: { content?: string; reasoning?: string; reasoning_content?: string }
              }[]
              error?: { message?: string }
            }
            if (data.error?.message) {
              throw new AppException('API_ERROR', `${providerName}: ${data.error.message}`)
            }
            const rawToken = data.choices?.[0]?.delta?.content
            if (rawToken) {
              const visible = thinkFilter.push(rawToken)
              if (visible) {
                fullText += visible
                onToken(visible)
              }
            }
          } catch (e) {
            if (e instanceof AppException) throw e
            // bỏ qua dòng json không hợp lệ
          }
        }
      }
    }

    if (!signal.aborted) {
      const tail = thinkFilter.flush()
      if (tail) {
        fullText += tail
        onToken(tail)
      }
    }
  } finally {
    reader.releaseLock()
  }

  if (!signal.aborted && !fullText.trim()) {
    throw new AppException(
      'API_ERROR',
      `Mô hình "${llm}" không trả về nội dung nào. Mô hình có thể đang quá tải hoặc hết lượt miễn phí, hãy thử lại hoặc đổi mô hình khác.`
    )
  }

  return stripThinking(fullText)
}

async function generateOnceOpenAi(
  provider: 'local' | 'openrouter',
  opts: {
    system: string
    contents: Content[]
    json?: boolean
    temperature?: number
    disableThinking?: boolean
  },
  signal?: AbortSignal
): Promise<string> {
  const { baseUrl, headers, providerName } = getOpenAiConfig(provider)
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(
    opts.system,
    opts.contents,
    shouldAppendNoThink(provider, llm, opts.disableThinking)
  )

  const res = await withRetry(
    async () => {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: llm,
          messages,
          temperature: opts.temperature ?? 0,
          ...(provider === 'local' && opts.disableThinking !== false
            ? { chat_template_kwargs: { enable_thinking: false } }
            : {}),
          stream: false
        }),
        signal
      })

      if (!response.ok) {
        const text = await response.text()
        const err = new Error(`${providerName} generate thất bại: ${response.status} - ${text}`)
        ;(err as unknown as { status: number }).status = response.status
        throw err
      }

      return (await response.json()) as {
        choices?: { message?: { content?: string } }[]
      }
    },
    undefined,
    signal
  )

  // Lọc sạch reasoning tags <think> trước khi trả về nơi cần JSON hoặc text
  return stripThinking(res.choices?.[0]?.message?.content || '')
}

const INCOMPLETE_STREAM_RE =
  /Incomplete JSON segment|unexpected end of JSON|premature close|terminated/i

function isIncompleteStreamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err)
  return INCOMPLETE_STREAM_RE.test(msg)
}

export function isLikelyTruncatedResponse(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed.length < 20) return true
  const fenceCount = (text.match(/```/g) ?? []).length
  if (fenceCount % 2 !== 0) return true
  if (/```(?:html|htm|noesis-html)\b/i.test(text) && !/<\/html>/i.test(text)) {
    return true
  }
  // Kiểm tra ngoặc tròn chưa đóng (vd: "(thường gặp trong môn Đại số tuyến tính, phần Các phép")
  const openParens = (trimmed.match(/\(/g) ?? []).length
  const closeParens = (trimmed.match(/\)/g) ?? []).length
  if (openParens > closeParens) return true
  // Kiểm tra cặp dấu $ không escape bị lẻ (công thức LaTeX đang dở)
  const unescapedDollars = (trimmed.replace(/\\\$|\$\$/g, '').match(/\$/g) ?? []).length
  if (unescapedDollars % 2 !== 0) return true
  // Nếu không kết thúc bằng dấu kết câu/khối hợp lệ (sau khi bỏ dòng/khoảng trắng cuối)
  if (!/[.!?:)\]}"'`$*_…>;\u201d\u2019]$/.test(trimmed)) {
    return true
  }
  return false
}

async function streamOpenAiWithTools(
  provider: 'local' | 'openrouter',
  opts: {
    system: string
    contents: Content[]
    temperature?: number
    disableThinking?: boolean
    maxTokens?: number
    tools?: ToolDefinition[]
  },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<StreamWithToolsResult> {
  if (!opts.tools || opts.tools.length === 0) {
    return { text: await streamOpenAiText(provider, opts, onToken, signal), toolCalls: [] }
  }

  const { baseUrl, headers, providerName } = getOpenAiConfig(provider)
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(
    opts.system,
    opts.contents,
    shouldAppendNoThink(provider, llm, opts.disableThinking)
  )

  const openAiTools = opts.tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }
  }))

  let res: Response
  try {
    res = await withRetry(
      async () => {
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: llm,
            messages,
            tools: openAiTools,
            tool_choice: 'auto',
            temperature: opts.temperature ?? 0.2,
            ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}),
            ...(provider === 'local' && opts.disableThinking !== false
              ? { chat_template_kwargs: { enable_thinking: false } }
              : {}),
            stream: true
          }),
          signal
        })

        if (!response.ok) {
          const text = await response.text()
          const err = new Error(`${providerName} chat thất bại: ${response.status} - ${text}`)
          ;(err as unknown as { status: number }).status = response.status
          throw err
        }

        return response
      },
      undefined,
      signal
    )
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status: unknown }).status)
        : 0
    const msg = err instanceof Error ? err.message : String(err)
    if (status === 400 && /tool|function/i.test(msg)) {
      return { text: await streamOpenAiText(provider, opts, onToken, signal), toolCalls: [] }
    }
    throw err
  }

  const reader = res.body?.getReader()
  if (!reader) {
    throw new AppException('API_ERROR', `Không thể đọc luồng phản hồi từ ${providerName}`)
  }

  const decoder = new TextDecoder()
  const thinkFilter = createThinkStreamFilter()
  let fullText = ''
  let buffer = ''
  const pendingTools = new Map<number, { name: string; argsRaw: string }>()

  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || trimmed === 'data: [DONE]') continue
        if (!trimmed.startsWith('data: ')) continue
        try {
          const data = JSON.parse(trimmed.slice(6)) as {
            choices?: {
              delta?: {
                content?: string
                tool_calls?: {
                  index?: number
                  function?: { name?: string; arguments?: string }
                }[]
              }
            }[]
            error?: { message?: string }
          }
          if (data.error?.message) {
            throw new AppException('API_ERROR', `${providerName}: ${data.error.message}`)
          }
          const delta = data.choices?.[0]?.delta
          if (delta?.content) {
            const visible = thinkFilter.push(delta.content)
            if (visible) {
              fullText += visible
              onToken(visible)
            }
          }
          if (delta?.tool_calls) {
            for (const tc of delta.tool_calls) {
              const idx = tc.index ?? 0
              const cur = pendingTools.get(idx) ?? { name: '', argsRaw: '' }
              if (tc.function?.name) cur.name += tc.function.name
              if (tc.function?.arguments) cur.argsRaw += tc.function.arguments
              pendingTools.set(idx, cur)
            }
          }
        } catch (e) {
          if (e instanceof AppException) throw e
        }
      }
    }

    if (!signal.aborted) {
      const tail = thinkFilter.flush()
      if (tail) {
        fullText += tail
        onToken(tail)
      }
    }
  } finally {
    reader.releaseLock()
  }

  const toolCalls: ToolCall[] = []
  for (const [, tc] of pendingTools.entries()) {
    if (!tc.name) continue
    try {
      const args = tc.argsRaw.trim() ? (JSON.parse(tc.argsRaw) as Record<string, unknown>) : {}
      toolCalls.push({ name: tc.name, args })
    } catch {
      // bỏ qua tool call JSON vỡ
    }
  }

  return { text: stripThinking(fullText), toolCalls }
}

async function streamGeminiWithTools(
  opts: {
    system: string
    contents: Content[]
    temperature?: number
    maxTokens?: number
    tools?: ToolDefinition[]
  },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<StreamWithToolsResult> {
  let emitted = false
  let lastFull = ''
  let lastTools: ToolCall[] = []

  const toolsConfig =
    opts.tools && opts.tools.length > 0
      ? [{ functionDeclarations: opts.tools as unknown as FunctionDeclaration[] }]
      : undefined

  for (let attempt = 0; attempt < 2; attempt++) {
    let full = ''
    let emittedInAttempt = false
    const collectedTools: ToolCall[] = []
    try {
      const stream = await withRetry(
        () =>
          getAi().models.generateContentStream({
            model: getModelNames().llm,
            contents: opts.contents,
            config: {
              systemInstruction: opts.system,
              temperature: opts.temperature ?? 0.2,
              ...(opts.maxTokens ? { maxOutputTokens: opts.maxTokens } : {}),
              ...(toolsConfig ? { tools: toolsConfig } : {}),
              abortSignal: signal
            }
          }),
        undefined,
        signal
      )

      for await (const chunk of stream) {
        if (signal.aborted) break
        const t = chunk.text
        if (t) {
          full += t
          emitted = true
          emittedInAttempt = true
          onToken(t)
        }
        const fcs = chunk.functionCalls
        if (Array.isArray(fcs)) {
          for (const fc of fcs) {
            if (fc.name) {
              collectedTools.push({
                name: fc.name,
                args: (fc.args as Record<string, unknown>) ?? {}
              })
            }
          }
        }
      }
      return { text: full, toolCalls: collectedTools }
    } catch (err) {
      if (signal.aborted) {
        return { text: full || lastFull, toolCalls: collectedTools.length ? collectedTools : lastTools }
      }
      if (!isIncompleteStreamError(err)) throw err
      if (
        (full.trim().length > 0 && !isLikelyTruncatedResponse(full)) ||
        collectedTools.length > 0
      ) {
        return { text: full, toolCalls: collectedTools }
      }
      if (full.length > lastFull.length) lastFull = full
      if (collectedTools.length > lastTools.length) lastTools = collectedTools
      if (!emittedInAttempt && attempt === 0) {
        continue
      }
      break
    }
  }

  const res = await withRetry(
    () =>
      getAi().models.generateContent({
        model: getModelNames().llm,
        contents: opts.contents,
        config: {
          systemInstruction: opts.system,
          temperature: opts.temperature ?? 0.2,
          ...(opts.maxTokens ? { maxOutputTokens: opts.maxTokens } : {}),
          ...(toolsConfig ? { tools: toolsConfig } : {}),
          abortSignal: signal
        }
      }),
    undefined,
    signal
  )

  const fallbackText = res.text ?? ''
  const fallbackTools: ToolCall[] = []
  if (Array.isArray(res.functionCalls)) {
    for (const fc of res.functionCalls) {
      if (fc.name) {
        fallbackTools.push({
          name: fc.name,
          args: (fc.args as Record<string, unknown>) ?? {}
        })
      }
    }
  }
  if (!emitted && fallbackText) {
    onToken(fallbackText)
  }
  return {
    text: fallbackText || lastFull,
    toolCalls: fallbackTools.length > 0 ? fallbackTools : lastTools
  }
}

export async function streamTextWithTools(
  opts: {
    system: string
    contents: Content[]
    temperature?: number
    disableThinking?: boolean
    maxTokens?: number
    tools?: ToolDefinition[]
  },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<StreamWithToolsResult> {
  const provider = getProvider()
  if (provider === 'local' || provider === 'openrouter') {
    return await streamOpenAiWithTools(provider, opts, onToken, signal)
  }
  return await streamGeminiWithTools(opts, onToken, signal)
}

export async function streamText(
  opts: {
    system: string
    contents: Content[]
    temperature?: number
    disableThinking?: boolean
    maxTokens?: number
  },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<string> {
  const res = await streamTextWithTools(opts, onToken, signal)
  return res.text
}

export async function generateOnce(
  opts: {
    system: string
    contents: Content[]
    json?: boolean
    temperature?: number
    disableThinking?: boolean
    maxTokens?: number
  },
  signal?: AbortSignal
): Promise<string> {
  const provider = getProvider()
  if (provider === 'local' || provider === 'openrouter') {
    return await generateOnceOpenAi(provider, opts, signal)
  }

  const res = await withRetry(
    () =>
      getAi().models.generateContent({
        model: getModelNames().llm,
        contents: opts.contents,
        config: {
          systemInstruction: opts.system,
          temperature: opts.temperature ?? 0,
          ...(opts.maxTokens ? { maxOutputTokens: opts.maxTokens } : {}),
          ...(opts.json ? { responseMimeType: 'application/json' } : {}),
          ...(signal ? { abortSignal: signal } : {})
        }
      }),
    undefined,
    signal
  )

  return res.text ?? ''
}
