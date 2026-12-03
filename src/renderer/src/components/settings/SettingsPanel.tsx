import React, { useState, useEffect, useMemo } from 'react'
import { Key, Cpu, Server, CheckCircle2, AlertCircle, Loader2, Globe, Sparkles } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import { DevEvalPanel } from './DevEvalPanel'
import type { ApiProvider } from '@shared/types'

export const SettingsPanel: React.FC = () => {
  const {
    hasKey,
    llmModel,
    embeddingModel,
    provider,
    localUrl,
    rerankEnabled,
    availableModels,
    isTesting,
    testResult,
    loadSettings,
    saveKey,
    clearKey,
    saveProvider,
    saveRerank,
    testConnection,
    saveModels,
    loadAvailableModels
  } = useSettingsStore()

  const [inputKey, setInputKey] = useState('')
  const [customLocalUrl, setCustomLocalUrl] = useState<string | null>(null)
  const [selectedLlm, setSelectedLlm] = useState<string | null>(null)
  const [selectedEmb, setSelectedEmb] = useState<string | null>(null)
  const [modelSaved, setModelSaved] = useState(false)
  const [selectedVendor, setSelectedVendor] = useState<string>('all')
  const [onlyFree, setOnlyFree] = useState<boolean>(false)

  const currentLocalUrl = customLocalUrl ?? localUrl
  const currentLlm = selectedLlm ?? llmModel
  const currentEmb = selectedEmb ?? embeddingModel

  useEffect(() => {
    loadSettings()
    loadAvailableModels()
  }, [loadSettings, loadAvailableModels])

  const handleProviderChange = async (newProvider: ApiProvider): Promise<void> => {
    setInputKey('')
    setSelectedLlm(null)
    setSelectedEmb(null)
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

  const handleTestGemini = async (): Promise<void> => {
    setSelectedLlm(null)
    setSelectedEmb(null)
    await testConnection()
  }

  // Danh sách nhà cung cấp & thống kê cho OpenRouter
  const modelOptions = availableModels.modelOptions || []

  const vendorList = useMemo(() => {
    const map = new Map<string, { count: number; freeCount: number }>()
    for (const m of modelOptions) {
      const v = m.vendor || 'Khác'
      const cur = map.get(v) || { count: 0, freeCount: 0 }
      cur.count++
      if (m.isFree) cur.freeCount++
      map.set(v, cur)
    }
    return Array.from(map.entries())
      .map(([name, stat]) => ({ name, ...stat }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [modelOptions])

  const filteredModels = useMemo(() => {
    if (modelOptions.length === 0) {
      return availableModels.llm.map((id) => ({
        id,
        name: id,
        vendor: 'Khác',
        isFree: id.endsWith(':free')
      }))
    }
    return modelOptions.filter((m) => {
      if (onlyFree && !m.isFree) return false
      if (selectedVendor !== 'all' && m.vendor !== selectedVendor) return false
      return true
    })
  }, [modelOptions, availableModels.llm, selectedVendor, onlyFree])

  const totalFreeModels = useMemo(() => {
    return modelOptions.filter((m) => m.isFree).length
  }, [modelOptions])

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
              border:
                provider === 'gemini' ? '1px solid var(--accent)' : '1px solid var(--border)',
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

          <button
            onClick={() => handleProviderChange('openrouter')}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 'var(--radius)',
              border:
                provider === 'openrouter' ? '1px solid var(--accent)' : '1px solid var(--border)',
              background: provider === 'openrouter' ? 'rgba(14, 99, 156, 0.2)' : 'var(--bg-input)',
              color: provider === 'openrouter' ? 'var(--text-strong)' : 'var(--text)',
              cursor: 'pointer',
              fontWeight: 500,
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <Globe size={14} />
            OpenRouter (API Gateway)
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
              onClick={() => void handleTestGemini()}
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
              Kiểm tra &amp; Tự dò model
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
      ) : provider === 'openrouter' ? (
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
              OpenRouter API Key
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
            Khóa API mã hoá bảo mật (safeStorage). Kết nối hàng trăm mô hình từ OpenAI, Anthropic,
            Google, DeepSeek, Meta... thông qua cổng OpenRouter.
          </p>

          <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
            <input
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder={
                hasKey
                  ? '•••••••••••••••••••••••• (Đã lưu key OpenRouter)'
                  : 'sk-or-v1-...'
              }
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
              Kiểm tra OpenRouter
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              fontSize: '12px',
              color: 'var(--text)'
            }}
            title="Bật để LLM xếp hạng lại 12 đoạn ứng viên trước khi lấy top 5 — chậm hơn một lần gọi API mỗi câu"
          >
            <input
              type="checkbox"
              checked={rerankEnabled}
              onChange={(e) => void saveRerank(e.target.checked)}
            />
            <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
              Xếp hạng lại bằng AI (rerank)
            </span>
            <span style={{ color: 'var(--text-muted)' }}>— chậm hơn, mặc định tắt</span>
          </label>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Cpu size={16} color="var(--accent)" />
          <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
            Cấu hình Mô hình (
            {provider === 'gemini'
              ? 'Google Gemini'
              : provider === 'openrouter'
                ? 'OpenRouter API'
                : 'LM Studio'}
            )
          </span>
        </div>

        {/* BỘ LỌC DÀNH CHO OPENROUTER: NHÀ CUNG CẤP & CHECKBOX FREE */}
        {provider === 'openrouter' && (
          <div
            style={{
              background: 'var(--bg-input)',
              padding: '10px 12px',
              borderRadius: 'var(--radius)',
              marginBottom: '14px',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px'
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-strong)' }}>
                Bộ lọc mô hình OpenRouter:
              </span>

              {/* Tích chọn model dùng được Free */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  background: onlyFree ? 'rgba(46, 160, 67, 0.15)' : 'transparent',
                  border: onlyFree ? '1px solid var(--success)' : '1px solid transparent'
                }}
              >
                <input
                  type="checkbox"
                  checked={onlyFree}
                  onChange={(e) => setOnlyFree(e.target.checked)}
                />
                <Sparkles size={13} color="var(--success)" />
                <span
                  style={{
                    fontWeight: 600,
                    color: onlyFree ? 'var(--success)' : 'var(--text-strong)'
                  }}
                >
                  Chỉ hiện model Miễn phí (:free)
                </span>
                {totalFreeModels > 0 && (
                  <span
                    style={{
                      background: 'var(--success)',
                      color: '#ffffff',
                      fontSize: '10px',
                      padding: '1px 5px',
                      borderRadius: '10px',
                      fontWeight: 700
                    }}
                  >
                    {totalFreeModels}
                  </span>
                )}
              </label>
            </div>

            {/* Chọn Nhà Cung Cấp (Vendor) */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                  marginBottom: '4px'
                }}
              >
                Chọn Nhà cung cấp (Vendor):
              </label>
              <select
                value={selectedVendor}
                onChange={(e) => setSelectedVendor(e.target.value)}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--bg-card)',
                  color: 'var(--text-strong)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="all">
                  Tất cả nhà cung cấp ({vendorList.length} nhà cung cấp, {filteredModels.length}{' '}
                  model)
                </option>
                {vendorList.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.count} model{v.freeCount > 0 ? `, ${v.freeCount} free` : ''})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* LLM Model Input & Quick Selector */}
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

          {provider === 'gemini' && availableModels.llm.length > 0 && (
            <div style={{ marginBottom: '6px' }}>
              <select
                value={availableModels.llm.includes(currentLlm) ? currentLlm : ''}
                onChange={(e) => {
                  if (e.target.value) setSelectedLlm(e.target.value)
                }}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--bg-input)',
                  color: 'var(--text-strong)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="">-- Chọn nhanh model Gemini --</option>
                {availableModels.llm.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {provider === 'openrouter' && filteredModels.length > 0 && (
            <div style={{ marginBottom: '6px' }}>
              <select
                value={filteredModels.some((m) => m.id === currentLlm) ? currentLlm : ''}
                onChange={(e) => {
                  if (e.target.value) setSelectedLlm(e.target.value)
                }}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--bg-input)',
                  color: 'var(--text-strong)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="">
                  -- Chọn nhanh model từ danh sách lọc ({filteredModels.length} model) --
                </option>
                {filteredModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.isFree ? '🎁 [FREE] ' : ''}
                    {m.name || m.id}
                  </option>
                ))}
              </select>
            </div>
          )}

          <input
            list="llm-options"
            value={currentLlm}
            onChange={(e) => setSelectedLlm(e.target.value)}
            placeholder={
              provider === 'openrouter'
                ? 'Nhập hoặc chọn model (vd: google/gemini-2.0-flash-exp:free)...'
                : 'Tên model LLM...'
            }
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

        {/* Embedding Model Input */}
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

          {provider === 'gemini' && availableModels.embedding.length > 0 && (
            <div style={{ marginBottom: '6px' }}>
              <select
                value={availableModels.embedding.includes(currentEmb) ? currentEmb : ''}
                onChange={(e) => {
                  if (e.target.value) setSelectedEmb(e.target.value)
                }}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--bg-input)',
                  color: 'var(--text-strong)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="">-- Chọn nhanh model Embedding Gemini --</option>
                {availableModels.embedding.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {provider === 'openrouter' && (availableModels.embeddingOptions?.length ?? 0) > 0 && (
            <div style={{ marginBottom: '6px' }}>
              <select
                value={
                  availableModels.embeddingOptions?.some((m) => m.id === currentEmb)
                    ? currentEmb
                    : ''
                }
                onChange={(e) => {
                  if (e.target.value) setSelectedEmb(e.target.value)
                }}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--bg-input)',
                  color: 'var(--text-strong)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  fontSize: '12px',
                  cursor: 'pointer'
                }}
              >
                <option value="">
                  -- Chọn nhanh model Embedding ({availableModels.embeddingOptions?.length} model) --
                </option>
                {availableModels.embeddingOptions?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.isFree ? '🎁 [FREE] ' : ''}
                    {m.name || m.id}
                  </option>
                ))}
              </select>
            </div>
          )}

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
            * Lưu ý: Model embedding cần trả về vector 768 chiều (gợi ý: openai/text-embedding-3-small,
            baai/bge-base-en-v1.5, sentence-transformers/all-mpnet-base-v2). Đổi model embedding sẽ yêu cầu
            index lại toàn bộ tài liệu.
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

      {/* 3. Phím tắt (plan W9-T5) */}
      <div
        style={{
          background: 'var(--bg-card)',
          borderRadius: 'var(--radius)',
          padding: '16px',
          marginTop: '16px',
          border: '1px solid var(--border)'
        }}
      >
        <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>Phím tắt</span>
        <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
          <tbody>
            {[
              ['Enter / Ctrl+Enter', 'Gửi tin (Shift+Enter xuống dòng)'],
              ['Ctrl+K', 'Focus ô chat'],
              ['Ctrl+B', 'Ẩn/hiện sidebar'],
              ['Ctrl+O', 'Mở thư mục'],
              ['Ctrl+W', 'Đóng tab hiện tại'],
              ['Ctrl+Tab / Ctrl+Shift+Tab', 'Tab kế / tab trước'],
              ['S (khi viewer PDF đang mở)', 'Bật/tắt chế độ cắt ảnh'],
              ['Esc', 'Đóng popup/Modal; thoát chế độ cắt']
            ].map(([k, v]) => (
              <tr key={k}>
                <td
                  style={{
                    padding: '4px 8px 4px 0',
                    color: 'var(--text-muted)',
                    fontFamily: 'monospace',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {k}
                </td>
                <td style={{ padding: '4px 0' }}>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {import.meta.env.DEV && <DevEvalPanel />}
    </div>
  )
}
