import React, { useEffect } from 'react'
import { History, Award, CheckCircle, Clock } from 'lucide-react'
import { useQuizStore } from '../../stores/quizStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'

export const QuizHistory: React.FC = () => {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const history = useQuizStore((s) => s.history)
  const loadHistory = useQuizStore((s) => s.loadHistory)
  const openQuiz = useQuizStore((s) => s.open)
  const isLoading = useQuizStore((s) => s.isLoadingHistory)

  useEffect(() => {
    if (workspace) {
      void loadHistory(workspace.id)
    }
  }, [workspace, loadHistory])

  if (!workspace) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.5px'
        }}
      >
        <History size={13} />
        <span>Lịch sử đề thi</span>
      </div>

      {isLoading && history.length === 0 ? (
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', padding: '6px 0' }}>
          Đang tải lịch sử đề...
        </div>
      ) : history.length === 0 ? (
        <div
          style={{
            fontSize: '11px',
            color: 'var(--text-muted)',
            padding: '12px 8px',
            textAlign: 'center',
            background: 'var(--bg-active)',
            borderRadius: 'var(--radius)'
          }}
        >
          Chưa có đề thi nào được tạo trong thư mục này.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {history.map((item) => {
            const hasAttempted = item.attempts > 0
            const scorePercent =
              hasAttempted && item.bestScore !== null && item.total > 0
                ? Math.round((item.bestScore / item.total) * 100)
                : null

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void openQuiz(item.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  padding: '8px 10px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--accent)'
                  e.currentTarget.style.background = 'var(--bg-hover)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)'
                  e.currentTarget.style.background = 'var(--bg-card)'
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'var(--text-strong)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {item.title}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: 'var(--text-muted)'
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={11} />
                    {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                  </span>

                  {hasAttempted ? (
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        color:
                          scorePercent !== null && scorePercent >= 80
                            ? 'var(--success)'
                            : scorePercent !== null && scorePercent >= 50
                              ? 'var(--warning)'
                              : 'var(--text)'
                      }}
                    >
                      <Award size={11} />
                      <span>
                        {item.bestScore}/{item.total} ({scorePercent}%)
                      </span>
                    </span>
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                      <CheckCircle size={11} style={{ opacity: 0.5 }} />
                      <span>Chưa làm ({item.total} câu)</span>
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
