import React, { useState, useEffect } from 'react'
import { Key, Cpu, Server, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import type { ApiProvider } from '@shared/types'

export const SettingsPanel: React.FC = () => {
  const {
    hasKey,
    llmModel,
    embeddingModel,
    provider,
    localUrl,
    availableModels,
    isTesting,
    testResult,
    loadSettings,
    saveKey,
    clearKey,
    saveProvider,
    testConnection,
    saveModels,
    loadAvailableModels
  } = useSettingsStore()

  const [inputKey, setInputKey] = useState('')
  const [customLocalUrl, setCustomLocalUrl] = useState<string | null>(null)
  const [selectedLlm, setSelectedLlm] = useState<string | null>(null)
  const [selectedEmb, setSelectedEmb] = useState<string | null>(null)
  const [modelSaved, setModelSaved] = useState(false)

  const currentLocalUrl = customLocalUrl ?? localUrl
  const currentLlm = selectedLlm ?? llmModel
  const currentEmb = selectedEmb ?? embeddingModel

  useEffect(() => {
    loadSettings()
    loadAvailableModels()
  }, [loadSettings, loadAvailableModels])

  const handleProviderChange = async (newProvider: ApiProvider): Promise<void> => {
    await saveProvider(newProvider, currentLocalUrl)
    await loadAvailableModels()
  }

  const handleSaveLocalUrl = async (): Promise<void> => {
    if (!currentLocalUrl.trim()) return
    await saveProvider('local', currentLocalUrl.trim())
    setCustomLocalUrl(null)
    await loadAvailableModels()
  }

  const handleSaveKey = async (): Promise<void> => {
    if (!inputKey.trim()) return
    await saveKey(inputKey)
    setInputKey('')
  }

  const handleSaveModels = async (): Promise<void> => {
    await saveModels(currentLlm, currentEmb)
    setSelectedLlm(null)
    setSelectedEmb(null)
    setModelSaved(true)
    setTimeout(() => setModelSaved(false), 2000)
  }

  return (
    <div style={{ padding: '16px', overflowY: 'auto', height: '100%', color: 'var(--text)' }}>
      <h3
        style={{
          margin: '0 0 16px 0',
          fontSize: '14px',
          fontWeight: 600,
          color: 'var(--text-strong)'
        }}
      >
        Cài đặt Hệ thống & AI
      </h3>

      {/* 0. Provider Switcher */}
      <div
        style={{
          background: 'var(--bg-card)',
          borderRadius: 'var(--radius)',
          padding: '16px',
          marginBottom: '16px',
          border: '1px solid var(--border)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Server size={16} color="var(--accent)" />
          <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
            Nguồn Cung Cấp Mô Hình AI (Provider)
          </span>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => handleProviderChange('gemini')}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 'var(--radius)',
              border: provider === 'gemini' ? '1px solid var(--accent)' : '1px solid var(--border)',
              background: provider === 'gemini' ? 'rgba(14, 99, 156, 0.2)' : 'var(--bg-input)',
              color: provider === 'gemini' ? 'var(--text-strong)' : 'var(--text)',
              cursor: 'pointer',
              fontWeight: 500,
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            Google Gemini (Cloud)
          </button>

          <button
            onClick={() => handleProviderChange('local')}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 'var(--radius)',
              border: provider === 'local' ? '1px solid var(--accent)' : '1px solid var(--border)',
              background: provider === 'local' ? 'rgba(14, 99, 156, 0.2)' : 'var(--bg-input)',
              color: provider === 'local' ? 'var(--text-strong)' : 'var(--text)',
              cursor: 'pointer',
              fontWeight: 500,
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            LM Studio / Local Host
          </button>
        </div>
      </div>

      {/* 1. API Configuration Section */}
      {provider === 'gemini' ? (
        <div
          style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius)',
            padding: '16px',
            marginBottom: '16px',
            border: '1px solid var(--border)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Key size={16} color="var(--accent)" />
            <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
              Google Gemini API Key
            </span>
          </div>

          <p
            style={{
              margin: '0 0 12px 0',
              fontSize: '12px',
              color: 'var(--text-muted)',
              lineHeight: 1.4
            }}
          >
            Khóa API được mã hoá bảo mật bằng Windows DPAPI (safeStorage) và chỉ lưu trữ trên thiết
            bị của bạn.
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
            <input
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder={hasKey ? '•••••••••••••••••••••••• (Đã lưu key)' : 'Nhập API Key...'}
              style={{
                flex: 1,
                padding: '6px 10px',
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                fontSize: '12px'
              }}
            />
            <button
              onClick={handleSaveKey}
              style={{
                padding: '6px 12px',
                background: 'var(--accent)',
                border: 'none',
                borderRadius: 'var(--radius)',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              Lưu
            </button>
            {hasKey && (
              <button
                onClick={clearKey}
                style={{
                  padding: '6px 12px',
                  background: 'var(--bg-hover)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  color: 'var(--danger)',
                  cursor: 'pointer'
                }}
              >
                Xóa key
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '12px' }}>
            <button
              onClick={testConnection}
              disabled={!hasKey || isTesting}
              style={{
                padding: '6px 14px',
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                cursor: hasKey && !isTesting ? 'pointer' : 'not-allowed',
                opacity: hasKey && !isTesting ? 1 : 0.6,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px'
              }}
            >
              {isTesting && <Loader2 size={14} className="spin" />}
              Kiểm tra kết nối Gemini
            </button>

            {testResult && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  color: testResult.ok ? 'var(--success)' : 'var(--danger)'
                }}
              >
                {testResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div
          style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius)',
            padding: '16px',
            marginBottom: '16px',
            border: '1px solid var(--border)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Server size={16} color="var(--accent)" />
            <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
              Cấu hình LM Studio (Local Host)
            </span>
          </div>

          <p
            style={{
              margin: '0 0 12px 0',
              fontSize: '12px',
              color: 'var(--text-muted)',
              lineHeight: 1.4
            }}
          >
            Chạy LM Studio, bật <strong>Local Server</strong> (chuẩn OpenAI API, cổng mặc định
            1234).
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
            <input
              type="text"
              value={currentLocalUrl}
              onChange={(e) => setCustomLocalUrl(e.target.value)}
              placeholder="http://localhost:1234/v1"
              style={{
                flex: 1,
                padding: '6px 10px',
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                fontSize: '12px'
              }}
            />
            <button
              onClick={handleSaveLocalUrl}
              style={{
                padding: '6px 12px',
                background: 'var(--accent)',
                border: 'none',
                borderRadius: 'var(--radius)',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              Lưu URL
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '12px' }}>
            <button
              onClick={testConnection}
              disabled={isTesting}
              style={{
                padding: '6px 14px',
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                cursor: !isTesting ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px'
              }}
            >
              {isTesting && <Loader2 size={14} className="spin" />}
              Kiểm tra LM Studio
            </button>

            {testResult && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  color: testResult.ok ? 'var(--success)' : 'var(--danger)'
                }}
              >
                {testResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Models Selection Section */}
      <div
        style={{
          background: 'var(--bg-card)',
          borderRadius: 'var(--radius)',
          padding: '16px',
          border: '1px solid var(--border)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <Cpu size={16} color="var(--accent)" />
          <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
            Cấu hình Mô hình ({provider === 'gemini' ? 'Google Gemini' : 'LM Studio'})
          </span>
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              color: 'var(--text-muted)',
              marginBottom: '4px'
            }}
          >
            Model Hội thoại (LLM):
          </label>
          <input
            list="llm-options"
            value={currentLlm}
            onChange={(e) => setSelectedLlm(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 10px',
              background: 'var(--bg-input)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              fontSize: '12px'
            }}
          />
          <datalist id="llm-options">
            {availableModels.llm.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              color: 'var(--text-muted)',
              marginBottom: '4px'
            }}
          >
            Model Vector Embedding:
          </label>
          <input
            list="emb-options"
            value={currentEmb}
            onChange={(e) => setSelectedEmb(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 10px',
              background: 'var(--bg-input)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              fontSize: '12px'
            }}
          />
          <datalist id="emb-options">
            {availableModels.embedding.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            * Lưu ý: Đổi model embedding sẽ yêu cầu index lại toàn bộ tài liệu.
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={handleSaveModels}
            style={{
              padding: '6px 14px',
              background: 'var(--accent)',
              border: 'none',
              borderRadius: 'var(--radius)',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 500
            }}
          >
            Lưu cấu hình Model
          </button>
          {modelSaved && <span style={{ fontSize: '12px', color: 'var(--success)' }}>Đã lưu!</span>}
        </div>
      </div>
    </div>
  )
}
