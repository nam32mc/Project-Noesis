import { create } from 'zustand'

interface SettingsState {
  apiProvider: 'gemini' | 'local'
  geminiApiKey: string
  localApiUrl: string
  modelName: string
  localEmbeddingModel: string
  chunkSize: number
  isSettingsOpen: boolean

  setApiProvider: (provider: 'gemini' | 'local') => void
  setGeminiApiKey: (key: string) => void
  setLocalApiUrl: (url: string) => void
  setModelName: (model: string) => void
  setLocalEmbeddingModel: (model: string) => void
  setChunkSize: (size: number) => void
  openSettings: () => void
  closeSettings: () => void
  loadSettings: () => Promise<void>
  saveSettings: () => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  apiProvider: 'gemini',
  geminiApiKey: '',
  localApiUrl: 'http://localhost:1234/v1', // LM Studio default for example
  modelName: 'gemini-2.0-flash',
  localEmbeddingModel: 'nomic-embed-text-v1.5',
  chunkSize: 384,
  isSettingsOpen: false,

  setApiProvider: (provider) => set({ apiProvider: provider }),
  setGeminiApiKey: (key) => set({ geminiApiKey: key }),
  setLocalApiUrl: (url) => set({ localApiUrl: url }),
  setModelName: (model) => set({ modelName: model }),
  setLocalEmbeddingModel: (model) => set({ localEmbeddingModel: model }),
  setChunkSize: (size) => set({ chunkSize: size }),
  openSettings: () => set({ isSettingsOpen: true }),
  closeSettings: () => set({ isSettingsOpen: false }),

  loadSettings: async () => {
    try {
      if (window.electronAPI?.getAllSettings) {
        const settings = await window.electronAPI.getAllSettings()
        set({
          apiProvider: (settings['api_provider'] as 'gemini' | 'local') || 'gemini',
          geminiApiKey: settings['gemini_api_key'] || '',
          localApiUrl: settings['local_api_url'] || 'http://localhost:1234/v1',
          modelName: settings['model_name'] || 'gemini-2.0-flash',
          localEmbeddingModel: settings['local_embedding_model'] || 'nomic-embed-text-v1.5',
          chunkSize: settings['chunk_size'] ? parseInt(settings['chunk_size'], 10) : 384
        })
      }
    } catch (error) {
      console.warn('[SettingsStore] Failed to load settings from SQLite:', error)
    }
  },

  saveSettings: async () => {
    const { apiProvider, geminiApiKey, localApiUrl, modelName, localEmbeddingModel, chunkSize } = get()
    try {
      if (window.electronAPI?.setSetting) {
        await window.electronAPI.setSetting('api_provider', apiProvider)
        await window.electronAPI.setSetting('gemini_api_key', geminiApiKey)
        await window.electronAPI.setSetting('local_api_url', localApiUrl)
        await window.electronAPI.setSetting('model_name', modelName)
        await window.electronAPI.setSetting('local_embedding_model', localEmbeddingModel)
        await window.electronAPI.setSetting('chunk_size', chunkSize.toString())
      }
      set({ isSettingsOpen: false })
    } catch (error) {
      console.error('[SettingsStore] Failed to save settings:', error)
    }
  }
}))
