import type { Content } from '@google/genai'
import {
  getAi,
  getModelNames,
  getProvider,
  getLocalUrl,
  getOpenRouterUrl,
  getOpenRouterKey
} from './client'
import { withRetry } from '../core/retry'
import { AppException } from './errors'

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

function convertContentsToOpenAi(system: string, contents: Content[]): OpenAiMessage[] {
  const messages: OpenAiMessage[] = [{ role: 'system', content: system }]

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
  opts: { system: string; contents: Content[]; temperature?: number },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<string> {
  const { baseUrl, headers, providerName } = getOpenAiConfig(provider)
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(opts.system, opts.contents)

  const res = await withRetry(
    async () => {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: llm,
          messages,
          temperature: opts.temperature ?? 0.2,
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
            const delta = data.choices?.[0]?.delta
            const token = delta?.content || delta?.reasoning_content || delta?.reasoning
            if (token) {
              fullText += token
              onToken(token)
            }
          } catch (e) {
            if (e instanceof AppException) throw e
            // bỏ qua dòng json không hợp lệ
          }
        }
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

  return fullText
}

async function generateOnceOpenAi(
  provider: 'local' | 'openrouter',
  opts: { system: string; contents: Content[]; json?: boolean; temperature?: number },
  signal?: AbortSignal
): Promise<string> {
  const { baseUrl, headers, providerName } = getOpenAiConfig(provider)
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(opts.system, opts.contents)

  const res = await withRetry(
    async () => {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: llm,
          messages,
          temperature: opts.temperature ?? 0,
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
  return (res.choices?.[0]?.message?.content || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<\/?think>/gi, '')
    .trim()
}

export async function streamText(
  opts: { system: string; contents: Content[]; temperature?: number },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<string> {
  const provider = getProvider()
  if (provider === 'local' || provider === 'openrouter') {
    return await streamOpenAiText(provider, opts, onToken, signal)
  }

  const stream = await withRetry(
    () =>
      getAi().models.generateContentStream({
        model: getModelNames().llm,
        contents: opts.contents,
        config: {
          systemInstruction: opts.system,
          temperature: opts.temperature ?? 0.2,
          abortSignal: signal
        }
      }),
    undefined,
    signal
  )

  let full = ''
  for await (const chunk of stream) {
    if (signal.aborted) break
    const t = chunk.text
    if (t) {
      full += t
      onToken(t)
    }
  }
  return full
}

export async function generateOnce(
  opts: { system: string; contents: Content[]; json?: boolean; temperature?: number },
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
          ...(opts.json ? { responseMimeType: 'application/json' } : {}),
          ...(signal ? { abortSignal: signal } : {})
        }
      }),
    undefined,
    signal
  )

  return res.text ?? ''
}
