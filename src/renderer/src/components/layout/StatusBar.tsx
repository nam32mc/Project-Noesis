import React from 'react'
import { Cpu, Server, AlertTriangle } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'

export const StatusBar: React.FC = () => {
  const { llmModel, provider } = useSettingsStore()
  const workspace = useWorkspaceStore((s) => s.workspace)
  const files = useWorkspaceStore((s) => s.files)

  const indexedCount = files.filter((f) => f.status === 'indexed').length
  const needsOcrCount = files.filter((f) => f.status === 'needs_ocr').length
  const errorCount = files.filter((f) => f.status === 'error').length

  const hasIssues = needsOcrCount > 0 || errorCount > 0

  return (
    <div
      style={{
        height: '22px',
        background: 'var(--bg-status)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 10px',
        fontSize: '11px',
        userSelect: 'none'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>Noesis</span>
        <span>•</span>
        {workspace ? (
          <>
            <span>{workspace.name}</span>
            <span>•</span>
            <span>
              Đã index {indexedCount}/{files.length} file
            </span>
          </>
        ) : (
          <span>Chưa mở workspace</span>
        )}

        {hasIssues && (
          <div
            title={`${needsOcrCount > 0 ? `${needsOcrCount} file cần OCR. ` : ''}${errorCount > 0 ? `${errorCount} file lỗi.` : ''}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#cca700',
              color: '#000000',
              padding: '1px 6px',
              borderRadius: '3px',
              fontWeight: 600,
              fontSize: '10px',
              cursor: 'default',
              marginLeft: '4px'
            }}
          >
            <AlertTriangle size={11} />
            <span>
              {needsOcrCount > 0 && `${needsOcrCount} cần OCR`}
              {needsOcrCount > 0 && errorCount > 0 && ', '}
              {errorCount > 0 && `${errorCount} lỗi`}
            </span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <Server size={12} />
          <span>
            {provider === 'local' ? 'LM Studio' : provider === 'openrouter' ? 'OpenRouter' : 'Gemini'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <Cpu size={12} />
          <span>{llmModel}</span>
        </div>
      </div>
    </div>
  )
}
