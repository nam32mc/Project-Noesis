import { create } from 'zustand'
import { ipc } from '../lib/ipc'
import { LLM_MODEL_DEFAULT, EMBEDDING_MODEL_DEFAULT } from '@shared/constants'

interface SettingsState {
  hasKey: boolean
  llmModel: string
  embeddingModel: string
  availableModels: { llm: string[]; embedding: string[] }
  isTesting: boolean
  testResult: { ok: boolean; message: string } | null
  loadSettings: () => Promise<void>
  saveKey: (key: string) => Promise<void>
  clearKey: () => Promise<void>
  testConnection: () => Promise<void>
  saveModels: (llm: string, emb: string) => Promise<void>
  loadAvailableModels: () => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set) => ({
  hasKey: false,
  llmModel: LLM_MODEL_DEFAULT,
  embeddingModel: EMBEDDING_MODEL_DEFAULT,
  availableModels: { llm: [], embedding: [] },
  isTesting: false,
  testResult: null,

  loadSettings: async () => {
    try {
      const res = await ipc('settings:get', undefined)
      set({
        hasKey: res.hasKey,
        llmModel: res.llmModel,
        embeddingModel: res.embeddingModel
      })
    } catch (err) {
      console.error('Failed to load settings:', err)
    }
  },

  saveKey: async (apiKey: string) => {
    await ipc('settings:setKey', { apiKey })
    set({ hasKey: true })
  },

  clearKey: async () => {
    await ipc('settings:clearKey', undefined)
    set({ hasKey: false, testResult: null })
  },

  testConnection: async () => {
    set({ isTesting: true, testResult: null })
    try {
      const res = await ipc('settings:testKey', undefined)
      set({ testResult: res, isTesting: false })
    } catch (err) {
      set({
        testResult: {
          ok: false,
          message: err instanceof Error ? err.message : 'Lỗi khi kiểm tra kết nối'
        },
        isTesting: false
      })
    }
  },

  saveModels: async (llmModel: string, embeddingModel: string) => {
    await ipc('settings:setModels', { llmModel, embeddingModel })
    set({ llmModel, embeddingModel })
  },

  loadAvailableModels: async () => {
    try {
      const models = await ipc('models:list', undefined)
      set({ availableModels: models })
    } catch (err) {
      console.error('Failed to load available models:', err)
    }
  }
}))
