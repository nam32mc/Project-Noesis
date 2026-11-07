import React from 'react'

interface State {
  error: Error | null
}

// Bao toàn bộ App: lỗi React không bắt được → màn hình lỗi + nút tải lại (plan W9-T3 dòng 17)
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    // Ghi ra console để nhìn thấy khi debug CDP; renderer không có logger file
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render(): React.ReactNode {
    if (this.state.error) {
      return (
        <div
          style={{
            height: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            padding: 24,
            textAlign: 'center',
            color: 'var(--text, #ddd)'
          }}
        >
          <h2 style={{ margin: 0 }}>Có lỗi xảy ra</h2>
          <p
            style={{
              margin: 0,
              maxWidth: 480,
              fontFamily: 'monospace',
              fontSize: 12,
              opacity: 0.8,
              wordBreak: 'break-word'
            }}
          >
            {this.state.error.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              padding: '8px 20px',
              cursor: 'pointer',
              borderRadius: 6
            }}
          >
            Tải lại
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
