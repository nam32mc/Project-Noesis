/**
 * ===================================================================================
 * LLM CLIENT & STREAMING HANDLER (electron-services/llm/gemini-client.ts)
 * ===================================================================================
 * Vai trò:
 *  - Xử lý việc giao tiếp với mô hình ngôn ngữ lớn (LLM):
 *      1. Gemini Cloud API (Google Generative AI SDK, BYOK).
 *      2. Local API (Ollama / LM Studio tương thích chuẩn OpenAI /chat/completions).
 *  - Ghép các đoạn trích (`SearchResult[]`) thành ngữ cảnh tham khảo (Context Prompt).
 *  - Stream từng token sinh ra về Renderer Process theo thời gian thực (Server-Sent Events / IPC).
 *  - Lưu tin nhắn người dùng và tin nhắn phản hồi của AI (kèm citations) vào CSDL SQLite.
 * ===================================================================================
 */

import { GoogleGenerativeAI } from '@google/generative-ai'
import { getSetting } from '../db/settings-repo'
import { SearchResult } from '../indexing/vector-store'
import { WebContents } from 'electron'
import { chatRepo } from '../db/chat-repo'
import { SYSTEM_PROMPTS } from './prompt-templates'

/**
 * Gửi câu hỏi và các đoạn trích liên quan tới LLM và stream kết quả về giao diện UI
 * @param sessionId ID phiên chat hiện tại
 * @param query Câu hỏi của sinh viên
 * @param contextChunks Danh sách các đoạn trích từ tài liệu tìm được bằng Vector Search
 * @param sender Đối tượng WebContents của Electron để bắn sự kiện stream về UI
 * @param isSocratic Cờ kích hoạt chế độ gia sư gợi mở (Socratic Mode)
 */
export async function askGeminiStream(
  sessionId: string,
  query: string,
  contextChunks: SearchResult[],
  sender: WebContents,
  isSocratic: boolean = false
): Promise<string> {
  const apiProvider = getSetting('api_provider') || 'gemini'
  const modelName = getSetting('model_name') || (apiProvider === 'gemini' ? 'gemini-2.0-flash' : 'llama-3-8b')
  
  // BƯỚC 1: XÂY DỰNG NGỮ CẢNH TRÍCH DẪN (Đánh số [Nguồn 1 - Trang X], [Nguồn 2 - Trang Y])
  let contextText = ''
  contextChunks.forEach((chunk, index) => {
    contextText += `[Nguồn ${index + 1} - Trang ${chunk.page_num}]:\n${chunk.content}\n\n`
  })

  const rawTemplate = isSocratic ? SYSTEM_PROMPTS.socratic : SYSTEM_PROMPTS.rag
  const systemPrompt = rawTemplate.replace('{{CONTEXT}}', contextText)

  // Get previous messages for context
  const previousMessages = chatRepo.getMessages(sessionId).map(m => ({
    role: m.role === 'ai' ? 'assistant' : 'user', // standard role mapping
    content: m.content
  }))

  chatRepo.addMessage({
    session_id: sessionId,
    role: 'user',
    content: query
  })

  sender.send('rag:stream-start')
  let fullResponse = ''

  if (apiProvider === 'gemini') {
    const apiKey = getSetting('gemini_api_key')
    if (!apiKey) {
      throw new Error('Gemini API key is not configured. Please add it in Settings.')
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: modelName })

    const geminiHistory = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: 'Tôi đã hiểu và sẵn sàng hỗ trợ bạn.' }] },
      ...previousMessages.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }))
    ]

    const chat = model.startChat({ history: geminiHistory })
    const result = await chat.sendMessageStream(query)

    for await (const chunk of result.stream) {
      const chunkText = chunk.text()
      fullResponse += chunkText
      sender.send('rag:stream-chunk', chunkText)
    }
  } else {
    // Local API (OpenAI Compatible)
    let localUrl = getSetting('local_api_url') || 'http://localhost:1234/v1'
    localUrl = localUrl.replace(/\/$/, '')
    if (!localUrl.endsWith('/v1')) {
      localUrl += '/v1'
    }
    const endpoint = `${localUrl}/chat/completions`

    const messages = [
      { role: 'system', content: systemPrompt },
      ...previousMessages,
      { role: 'user', content: query }
    ]

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: modelName,
          messages,
          stream: true
        })
      })

      if (!response.ok) {
        const errText = await response.text().catch(() => '')
        throw new Error(`Local API HTTP error! status: ${response.status} - ${errText}`)
      }

      if (!response.body) throw new Error('No response body stream available')
      
      const reader = response.body.getReader()
      const decoder = new TextDecoder("utf-8")

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        
        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n').filter(line => line.trim() !== '')
        
        for (const line of lines) {
          if (line === 'data: [DONE]') continue
          if (line.startsWith('data: ')) {
            try {
              const parsed = JSON.parse(line.slice(6))
              const token = parsed.choices[0]?.delta?.content || ''
              if (token) {
                fullResponse += token
                sender.send('rag:stream-chunk', token)
              }
            } catch (e) {
              console.warn('[Local API] Failed to parse stream chunk', e)
            }
          }
        }
      }
    } catch (err: any) {
      console.error('[Local API] Error streaming:', err)
      const errorMsg = `\n\n[Lỗi Local API: ${err.message}]`
      fullResponse += errorMsg
      sender.send('rag:stream-chunk', errorMsg)
    }
  }

  sender.send('rag:stream-end')

  chatRepo.addMessage({
    session_id: sessionId,
    role: 'ai',
    content: fullResponse,
    citations_json: JSON.stringify(contextChunks.map(c => ({
      id: c.id,
      file_id: c.file_id,
      page_num: c.page_num,
      bbox_json: c.bbox_json
    })))
  })

  return fullResponse
}
