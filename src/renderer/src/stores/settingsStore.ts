import { create } from 'zustand'
import { ipc } from '../lib/ipc'
import {
  LLM_MODEL_DEFAULT,
  EMBEDDING_MODEL_DEFAULT,
  LOCAL_API_URL_DEFAULT
} from '@shared/constants'
import type { ApiProvider, ModelOption } from '@shared/types'

interface SettingsState {
  hasKey: boolean
  llmModel: string
  embeddingModel: string
  provider: ApiProvider
  localUrl: string
  rerankEnabled: boolean
  availableModels: {
    llm: string[]
    embedding: string[]
    modelOptions?: ModelOption[]
    embeddingOptions?: ModelOption[]
  }
  isTesting: boolean
  testResult: { ok: boolean; message: string } | null
  loadSettings: () => Promise<void>
  saveKey: (key: string) => Promise<void>
  clearKey: () => Promise<void>
  saveProvider: (provider: ApiProvider, localUrl?: string) => Promise<void>
  saveRerank: (enabled: boolean) => Promise<void>
  testConnection: () => Promise<void>
  saveModels: (llm: string, emb: string) => Promise<void>
  loadAvailableModels: () => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hasKey: false,
  llmModel: LLM_MODEL_DEFAULT,
  embeddingModel: EMBEDDING_MODEL_DEFAULT,
  provider: 'gemini',
  localUrl: LOCAL_API_URL_DEFAULT,
  rerankEnabled: false,
  availableModels: { llm: [], embedding: [] },
  isTesting: false,
  testResult: null,

  loadSettings: async () => {
    try {
      const res = await ipc('settings:get', undefined)
      set({
        hasKey: res.hasKey,
        llmModel: res.llmModel,
        embeddingModel: res.embeddingModel,
        provider: res.provider,
        localUrl: res.localUrl,
        rerankEnabled: res.rerankEnabled
      })
    } catch (err) {
      console.error('Failed to load settings:', err)
    }
  },

  saveKey: async (apiKey: string) => {
    await ipc('settings:setKey', { apiKey })
    set({ hasKey: true })
    try {
      const models = await ipc('models:list', undefined)
      set({ availableModels: models })
    } catch {
      // ignore
    }
  },

  clearKey: async () => {
    await ipc('settings:clearKey', undefined)
    set({ hasKey: false, testResult: null })
  },

  saveProvider: async (provider: ApiProvider, localUrl?: string) => {
    await ipc('settings:setProvider', { provider, localUrl })
    try {
      const settings = await ipc('settings:get', undefined)
      set({
        provider,
        hasKey: settings.hasKey,
        llmModel: settings.llmModel,
        embeddingModel: settings.embeddingModel,
        testResult: null,
        ...(localUrl ? { localUrl } : {})
      })
      const models = await ipc('models:list', undefined)
      set({ availableModels: models })
    } catch {
      // ignore
    }
  },

  saveRerank: async (enabled) => {
    await ipc('settings:setRerank', { enabled })
    set({ rerankEnabled: enabled })
  },

  testConnection: async () => {
    set({ isTesting: true, testResult: null })
    try {
      const res = await ipc('settings:testKey', undefined)
      set({ testResult: res, isTesting: false })
      if (res.ok) {
        await get().loadSettings()
        await get().loadAvailableModels()
      }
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
