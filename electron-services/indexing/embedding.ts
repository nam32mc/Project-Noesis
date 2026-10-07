import { GoogleGenerativeAI } from '@google/generative-ai'
import { getSetting } from '../db/settings-repo'

export async function generateEmbedding(text: string): Promise<Float32Array> {
  const apiProvider = getSetting('api_provider') || 'gemini'

  if (apiProvider === 'gemini') {
    const apiKey = getSetting('gemini_api_key')
    if (!apiKey) {
      throw new Error('Gemini API key is not configured. Please add it in Settings.')
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004' })

    const result = await model.embedContent(text)
    const embedding = result.embedding.values
    return new Float32Array(embedding)
  } else {
    // Local API
    let localUrl = getSetting('local_api_url') || 'http://localhost:1234/v1'
    localUrl = localUrl.replace(/\/$/, '')
    if (!localUrl.endsWith('/v1')) {
      localUrl += '/v1'
    }
    const endpoint = `${localUrl}/embeddings`
    // User can put embedding model name here or just default to text-embedding-nomic-embed-text
    const modelName = getSetting('local_embedding_model') || 'nomic-embed-text-v1.5'

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: text,
        model: modelName
      })
    })

    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      throw new Error(`Local API Embedding HTTP error! status: ${response.status} - ${errText}`)
    }

    const data = await response.json()
    const embedding = data.data[0].embedding
    return new Float32Array(embedding)
  }
}

export async function generateEmbeddingsBatch(texts: string[]): Promise<Float32Array[]> {
  const apiProvider = getSetting('api_provider') || 'gemini'

  if (apiProvider === 'gemini') {
    const apiKey = getSetting('gemini_api_key')
    if (!apiKey) {
      throw new Error('Gemini API key is not configured. Please add it in Settings.')
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004' })

    const requests = texts.map((text) => ({
      content: { role: 'user', parts: [{ text }] }
    }))

    const result = await model.batchEmbedContents({
      requests
    })
    
    return result.embeddings.map((e: any) => new Float32Array(e.values))
  } else {
    // Local API Batch (some local servers support batch by sending an array to 'input')
    let localUrl = getSetting('local_api_url') || 'http://localhost:1234/v1'
    localUrl = localUrl.replace(/\/$/, '')
    if (!localUrl.endsWith('/v1')) {
      localUrl += '/v1'
    }
    const endpoint = `${localUrl}/embeddings`
    const modelName = getSetting('local_embedding_model') || 'nomic-embed-text-v1.5'

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: texts,
        model: modelName
      })
    })

    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      throw new Error(`Local API Batch Embedding HTTP error! status: ${response.status} - ${errText}`)
    }

    const data = await response.json()
    // Sort by index just in case
    const sorted = data.data.sort((a: any, b: any) => a.index - b.index)
    return sorted.map((d: any) => new Float32Array(d.embedding))
  }
}
