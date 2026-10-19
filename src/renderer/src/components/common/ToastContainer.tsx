import React from 'react'
import { AlertCircle, CheckCircle, Info, AlertTriangle, X } from 'lucide-react'
import { useUiStore, type ToastItem } from '../../stores/uiStore'

function getToastIcon(type: ToastItem['type']): React.ReactElement {
  switch (type) {
    case 'success':
      return <CheckCircle size={16} style={{ color: 'var(--success)' }} />
    case 'error':
      return <AlertCircle size={16} style={{ color: 'var(--danger)' }} />
    case 'warning':
      return <AlertTriangle size={16} style={{ color: 'var(--warning)' }} />
    case 'info':
    default:
      return <Info size={16} style={{ color: 'var(--accent)' }} />
  }
}

export const ToastContainer: React.FC = () => {
  const toasts = useUiStore((s) => s.toasts)
  const removeToast = useUiStore((s) => s.removeToast)

  if (toasts.length === 0) return null

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '32px',
        right: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        zIndex: 9999,
        maxWidth: '360px',
        pointerEvents: 'none'
      }}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          style={{
            pointerEvents: 'auto',
            background: 'var(--bg-card)',
            color: 'var(--text-strong)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '10px 14px',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            fontSize: '12px',
            lineHeight: '1.4'
          }}
        >
          <div style={{ flexShrink: 0, marginTop: '1px' }}>{getToastIcon(toast.type)}</div>
          <div style={{ flex: 1 }}>{toast.message}</div>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => removeToast(toast.id)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              flexShrink: 0
            }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
