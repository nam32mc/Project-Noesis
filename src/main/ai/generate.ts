import type { Content } from '@google/genai'
import { getAi, getModelNames, getProvider, getLocalUrl } from './client'
import { withRetry } from '../core/retry'
import { AppException } from './errors'

interface OpenAiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

function convertContentsToOpenAi(system: string, contents: Content[]): OpenAiMessage[] {
  const messages: OpenAiMessage[] = [{ role: 'system', content: system }]

  for (const c of contents) {
    const role = c.role === 'model' ? 'assistant' : 'user'
    let text = ''
    if (c.parts) {
      for (const p of c.parts) {
        if ('text' in p && typeof p.text === 'string') {
          text += p.text
        }
      }
    }
    messages.push({ role, content: text })
  }

  return messages
}

async function streamLocalText(
  opts: { system: string; contents: Content[]; temperature?: number },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<string> {
  const localUrl = getLocalUrl()
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(opts.system, opts.contents)

  const res = await withRetry(
    async () => {
      const response = await fetch(`${localUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        const err = new Error(`Local API chat thất bại: ${response.status} - ${text}`)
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
    throw new AppException('API_ERROR', 'Không thể đọc luồng phản hồi từ Local API')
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
              choices?: { delta?: { content?: string } }[]
            }
            const token = data.choices?.[0]?.delta?.content
            if (token) {
              fullText += token
              onToken(token)
            }
          } catch {
            // bỏ qua dòng json không hợp lệ
          }
        }
      }
    }
  } finally {
    reader.releaseLock()
  }

  return fullText
}

async function generateOnceLocal(
  opts: { system: string; contents: Content[]; json?: boolean; temperature?: number },
  signal?: AbortSignal
): Promise<string> {
  const localUrl = getLocalUrl()
  const { llm } = getModelNames()
  const messages = convertContentsToOpenAi(opts.system, opts.contents)

  const res = await withRetry(
    async () => {
      const response = await fetch(`${localUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: llm,
          messages,
          temperature: opts.temperature ?? 0,
          response_format: opts.json ? { type: 'json_object' } : undefined,
          stream: false
        }),
        signal
      })

      if (!response.ok) {
        const text = await response.text()
        const err = new Error(`Local API generate thất bại: ${response.status} - ${text}`)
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

  return res.choices?.[0]?.message?.content || ''
}

export async function streamText(
  opts: { system: string; contents: Content[]; temperature?: number },
  onToken: (t: string) => void,
  signal: AbortSignal
): Promise<string> {
  const provider = getProvider()
  if (provider === 'local') {
    return await streamLocalText(opts, onToken, signal)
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
  if (provider === 'local') {
    return await generateOnceLocal(opts, signal)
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
