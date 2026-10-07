import React, { useState } from 'react'
import { X, Key, Cpu, Server, Check, Eye, EyeOff } from 'lucide-react'
import { useSettingsStore } from '../../store/settingsStore'

export const SettingsPanel: React.FC = () => {
  const isSettingsOpen = useSettingsStore((state) => state.isSettingsOpen)
  const closeSettings = useSettingsStore((state) => state.closeSettings)
  
  const apiProvider = useSettingsStore((state) => state.apiProvider)
  const setApiProvider = useSettingsStore((state) => state.setApiProvider)
  const geminiApiKey = useSettingsStore((state) => state.geminiApiKey)
  const setGeminiApiKey = useSettingsStore((state) => state.setGeminiApiKey)
  const localApiUrl = useSettingsStore((state) => state.localApiUrl)
  const setLocalApiUrl = useSettingsStore((state) => state.setLocalApiUrl)
  
  const modelName = useSettingsStore((state) => state.modelName)
  const setModelName = useSettingsStore((state) => state.setModelName)
  const localEmbeddingModel = useSettingsStore((state) => state.localEmbeddingModel)
  const setLocalEmbeddingModel = useSettingsStore((state) => state.setLocalEmbeddingModel)
  const chunkSize = useSettingsStore((state) => state.chunkSize)
  const setChunkSize = useSettingsStore((state) => state.setChunkSize)
  const saveSettings = useSettingsStore((state) => state.saveSettings)

  const [showKey, setShowKey] = useState<boolean>(false)
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false)

  if (!isSettingsOpen) return null

  const handleSave = async (): Promise<void> => {
    await saveSettings()
    setSaveSuccess(true)
    setTimeout(() => {
      setSaveSuccess(false)
      closeSettings()
    }, 600)
  }

  return (
    <div className="modal-overlay" onClick={closeSettings}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title">
            <Key size={18} color="#8b5cf6" />
            <span>Cài Đặt Hệ Thống & Cấu Hình AI</span>
          </div>
          <button className="window-btn" onClick={closeSettings} type="button" title="Đóng">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Provider Selection */}
          <div className="form-group">
            <label className="form-label" htmlFor="apiProviderSelect">
              <Server size={14} style={{ display: 'inline', marginRight: 6 }} />
              Nhà cung cấp AI:
            </label>
            <select
              id="apiProviderSelect"
              className="form-input"
              value={apiProvider}
              onChange={(e) => setApiProvider(e.target.value as 'gemini' | 'local')}
            >
              <option value="gemini">Google Gemini (Cloud)</option>
              <option value="local">Local API (OpenAI Compatible - LM Studio, Ollama)</option>
            </select>
          </div>

          {/* Conditional Input based on Provider */}
          {apiProvider === 'gemini' ? (
            <div className="form-group">
              <label className="form-label" htmlFor="apiKeyInput">
                Gemini API Key (BYOK):
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="apiKeyInput"
                  className="form-input"
                  style={{ width: '100%', paddingRight: '40px' }}
                  type={showKey ? 'text' : 'password'}
                  placeholder="AIzaSy..."
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                />
                <button
                  type="button"
                  className="window-btn"
                  style={{ position: 'absolute', right: '4px' }}
                  onClick={() => setShowKey(!showKey)}
                  title={showKey ? 'Ẩn API Key' : 'Hiện API Key'}
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Lấy API Key miễn phí tại{' '}
                <a
                  href="https://aistudio.google.com"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--brand-purple)', textDecoration: 'none' }}
                >
                  Google AI Studio
                </a>
              </span>
            </div>
          ) : (
            <div className="form-group">
              <label className="form-label" htmlFor="localApiInput">
                Local API Base URL:
              </label>
              <input
                id="localApiInput"
                className="form-input"
                type="text"
                placeholder="http://localhost:1234/v1"
                value={localApiUrl}
                onChange={(e) => setLocalApiUrl(e.target.value)}
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Dùng cho LM Studio (1234) hoặc Ollama (11434). Cần endpoint tương thích OpenAI.
              </span>
            </div>
          )}

          {/* Model Selection */}
          <div className="form-group">
            <label className="form-label" htmlFor="modelSelect">
              <Cpu size={14} style={{ display: 'inline', marginRight: 6 }} />
              Mô hình LLM:
            </label>
            <input
              id="modelSelect"
              className="form-input"
              type="text"
              placeholder={apiProvider === 'gemini' ? "gemini-2.0-flash" : "llama-3-8b-instruct"}
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
            />
          </div>

          {apiProvider === 'local' && (
            <div className="form-group">
              <label className="form-label" htmlFor="localEmbeddingModel">
                Mô hình Embedding (Local):
              </label>
              <input
                id="localEmbeddingModel"
                className="form-input"
                type="text"
                placeholder="nomic-embed-text-v1.5"
                value={localEmbeddingModel}
                onChange={(e) => setLocalEmbeddingModel(e.target.value)}
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Tên mô hình nhúng (ví dụ: nomic-embed-text-v1.5).
              </span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="chunkSize">
              Chunk Size (Số tokens/chunk):
            </label>
            <input
              id="chunkSize"
              className="form-input"
              type="number"
              min="100"
              max="1000"
              value={chunkSize}
              onChange={(e) => setChunkSize(parseInt(e.target.value, 10))}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="btn-secondary" onClick={closeSettings} type="button">
            Hủy
          </button>
          <button
            className="btn-primary"
            onClick={handleSave}
            disabled={saveSuccess}
            style={{ width: '100px', display: 'flex', justifyContent: 'center' }}
            type="button"
          >
            {saveSuccess ? <Check size={16} /> : 'Lưu lại'}
          </button>
        </div>
      </div>
    </div>
  )
}
