import React from 'react'
import { Loader2, CheckSquare, Send, X } from 'lucide-react'
import { useQuizStore } from '../../stores/quizStore'
import { QuizQuestion } from './QuizQuestion'
import { QuizResult } from './QuizResult'

export const QuizPanel: React.FC = () => {
  const phase = useQuizStore((s) => s.phase)
  const quiz = useQuizStore((s) => s.quiz)
  const answers = useQuizStore((s) => s.answers)
  const answer = useQuizStore((s) => s.answer)
  const submit = useQuizStore((s) => s.submit)
  const close = useQuizStore((s) => s.close)

  if (phase === 'generating') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: '16px',
          color: 'var(--text-muted)',
          background: 'var(--bg)'
        }}
      >
        <Loader2 size={32} className="animate-spin" style={{ color: 'var(--accent)' }} />
        <div style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-strong)' }}>
          Đang tạo đề thi ôn tập từ tài liệu...
        </div>
        <div style={{ fontSize: '12px', opacity: 0.8 }}>
          AI đang đọc và tổng hợp các câu hỏi trắc nghiệm kèm công thức toán (10–30s)...
        </div>
      </div>
    )
  }

  if (phase === 'result') {
    return <QuizResult />
  }

  if (!quiz) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: 'var(--text-muted)',
          fontSize: '13px'
        }}
      >
        Chưa có đề thi nào được mở
      </div>
    )
  }

  const answeredCount = answers.filter((a) => a !== null).length
  const totalCount = quiz.questions.length
  const percent = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0

  const handleSubmit = (): void => {
    const unAnswered = totalCount - answeredCount
    if (unAnswered > 0) {
      const ok = window.confirm(
        `Bạn vẫn còn ${unAnswered} câu hỏi chưa trả lời. Bạn có chắc chắn muốn nộp bài ngay bây giờ?`
      )
      if (!ok) return
    }
    void submit()
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        background: 'var(--bg)',
        overflow: 'hidden'
      }}
    >
      {/* Thanh Header tiến độ và nút nộp bài */}
      <div
        style={{
          height: '48px',
          background: 'var(--bg-card)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          userSelect: 'none',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-strong)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {quiz.title}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '160px' }}>
            <div
              style={{
                flex: 1,
                height: '6px',
                background: 'var(--bg-active)',
                borderRadius: '3px',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${percent}%`,
                  background: 'var(--accent)',
                  transition: 'width 0.2s ease'
                }}
              />
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              {answeredCount}/{totalCount} câu
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={handleSubmit}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'var(--accent)',
              color: '#ffffff',
              border: 'none',
              borderRadius: 'var(--radius)',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <Send size={13} />
            <span>Nộp bài</span>
          </button>

          <button
            type="button"
            title="Đóng bài làm"
            onClick={close}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              borderRadius: '4px'
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Vùng cuộn danh sách câu hỏi */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '780px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}
        >
          {quiz.questions.map((q, idx) => (
            <QuizQuestion
              key={q.id}
              question={q}
              selectedOption={answers[idx] ?? null}
              mode="taking"
              onSelect={(optIdx) => answer(idx, optIdx)}
            />
          ))}

          {/* Nút nộp bài lớn ở cuối */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              marginTop: '16px',
              marginBottom: '32px'
            }}
          >
            <button
              type="button"
              onClick={handleSubmit}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: 'var(--accent)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '10px 28px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)'
              }}
            >
              <CheckSquare size={16} />
              <span>Nộp bài & Xem kết quả</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
