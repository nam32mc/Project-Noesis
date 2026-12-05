import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockGenerateContentStream = vi.fn()
const mockGenerateContent = vi.fn()

vi.mock('./client', () => ({
  getProvider: () => 'gemini',
  getModelNames: () => ({ llm: 'gemini-3.5-flash-lite', embedding: 'gemini-embedding-001' }),
  getLocalUrl: () => 'http://localhost:1234/v1',
  getOpenRouterUrl: () => 'https://openrouter.ai/api/v1',
  getOpenRouterKey: () => '',
  getAi: () => ({
    models: {
      generateContentStream: mockGenerateContentStream,
      generateContent: mockGenerateContent
    }
  })
}))

import { streamText, streamTextWithTools, isLikelyTruncatedResponse } from './generate'
import { toAppError } from './errors'

function makeAsyncStream(items: string[], throwAfter?: Error): AsyncIterable<{ text?: string }> {
  return {
    async *[Symbol.asyncIterator]() {
      for (const text of items) {
        yield { text }
      }
      if (throwAfter) {
        throw throwAfter
      }
    }
  }
}

describe('Gemini streamText resilience', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('falls back to non-streaming generateContent when stream fails at 0 tokens with Incomplete JSON segment', async () => {
    mockGenerateContentStream.mockImplementation(() =>
      Promise.resolve(makeAsyncStream([], new Error('Incomplete JSON segment at the end')))
    )
    mockGenerateContent.mockResolvedValue({
      text: 'Lực hồi chuyển (gyroscopic) giúp bảo toàn mô-men động lượng trong hệ quy chiếu vật thể.'
    })

    const tokens: string[] = []
    const controller = new AbortController()
    const result = await streamText(
      {
        system: 'sys',
        contents: [{ role: 'user', parts: [{ text: 'gyro là gì?' }] }]
      },
      (t) => tokens.push(t),
      controller.signal
    )

    expect(mockGenerateContentStream).toHaveBeenCalledTimes(2)
    expect(mockGenerateContent).toHaveBeenCalledTimes(1)
    expect(result).toContain('Lực hồi chuyển (gyroscopic)')
    expect(tokens.join('')).toBe(result)
  })

  it('keeps streamed text when Incomplete JSON segment occurs after a complete response', async () => {
    const completeAnswer = 'Đây là câu trả lời hoàn chỉnh về động lực học SE(3).'
    mockGenerateContentStream.mockResolvedValueOnce(
      makeAsyncStream([completeAnswer], new Error('Incomplete JSON segment at the end'))
    )

    const tokens: string[] = []
    const controller = new AbortController()
    const result = await streamText(
      {
        system: 'sys',
        contents: [{ role: 'user', parts: [{ text: 'SE(3)' }] }]
      },
      (t) => tokens.push(t),
      controller.signal
    )

    expect(mockGenerateContentStream).toHaveBeenCalledTimes(1)
    expect(mockGenerateContent).not.toHaveBeenCalled()
    expect(result).toBe(completeAnswer)
    expect(tokens).toEqual([completeAnswer])
  })

  it('falls back to generateContent when stream truncates mid-HTML block', async () => {
    mockGenerateContentStream.mockResolvedValueOnce(
      makeAsyncStream(
        ['Giải thích\n```html\n<html><body><script>const x ='],
        new Error('Incomplete JSON segment at the end')
      )
    )
    const fullReply =
      'Giải thích chi tiết.\n\n```html\n<!doctype html><html><body><canvas id="cv"></canvas><script>console.log(1)</script></body></html>\n```'
    mockGenerateContent.mockResolvedValueOnce({ text: fullReply })

    const tokens: string[] = []
    const controller = new AbortController()
    const result = await streamText(
      {
        system: 'sys',
        contents: [{ role: 'user', parts: [{ text: 'mô phỏng' }] }]
      },
      (t) => tokens.push(t),
      controller.signal
    )

    expect(mockGenerateContent).toHaveBeenCalledTimes(1)
    expect(result).toBe(fullReply)
    // Không emit lặp lại nếu stream trước đã đẩy token
    expect(tokens).toEqual(['Giải thích\n```html\n<html><body><script>const x ='])
  })

  it('maps residual Incomplete JSON segment errors to friendly API_ERROR in toAppError', () => {
    const mapped = toAppError(new Error('Incomplete JSON segment at the end'), 'gemini')
    expect(mapped.code).toBe('API_ERROR')
    expect(mapped.message).toContain('bị ngắt giữa chừng')
  })

  it('collects native functionCalls alongside streamed prose in streamTextWithTools (single turn)', async () => {
    mockGenerateContentStream.mockResolvedValueOnce({
      async *[Symbol.asyncIterator]() {
        yield { text: 'Giải thích trực giác về đạo hàm.' }
        yield {
          functionCalls: [
            {
              name: 'render_visual',
              args: {
                spec: {
                  kind: 'calculus_2d',
                  title: 'Đạo hàm',
                  expr: 'x^2',
                  xRange: [-3, 3],
                  feature: 'tangent',
                  x0: 1
                }
              }
            }
          ]
        }
      }
    })

    const tokens: string[] = []
    const res = await streamTextWithTools(
      {
        system: 'sys',
        contents: [{ role: 'user', parts: [{ text: 'đạo hàm' }] }],
        tools: [
          {
            name: 'render_visual',
            description: 'render',
            parameters: { type: 'object', properties: {} }
          }
        ]
      },
      (t) => tokens.push(t),
      new AbortController().signal
    )

    expect(res.text).toBe('Giải thích trực giác về đạo hàm.')
    expect(tokens).toEqual(['Giải thích trực giác về đạo hàm.'])
    expect(res.toolCalls).toHaveLength(1)
    expect(res.toolCalls[0].name).toBe('render_visual')
    expect((res.toolCalls[0].args.spec as { kind: string }).kind).toBe('calculus_2d')
  })

  it('detects mid-sentence truncation and falls back to generateContent', async () => {
    const partial =
      'Dựa vào nội dung ma trận mở rộng và phép biến đổi tương đương trong ảnh (thường gặp trong môn Đại số tuyến tính, phần Các phép'
    expect(isLikelyTruncatedResponse(partial)).toBe(true)
    expect(isLikelyTruncatedResponse('Câu trả lời đầy đủ về ma trận mở rộng.')).toBe(false)

    mockGenerateContentStream.mockResolvedValueOnce(
      makeAsyncStream([partial], new Error('Incomplete JSON segment at the end'))
    )
    const fullReply = 'Dưới đây là 3 câu hỏi trắc nghiệm dựa trên ma trận trong ảnh.'
    mockGenerateContent.mockResolvedValueOnce({ text: fullReply })

    const tokens: string[] = []
    const result = await streamText(
      {
        system: 'sys',
        contents: [{ role: 'user', parts: [{ text: 'tạo câu hỏi' }] }]
      },
      (t) => tokens.push(t),
      new AbortController().signal
    )

    expect(mockGenerateContent).toHaveBeenCalledTimes(1)
    expect(result).toBe(fullReply)
  })
})
