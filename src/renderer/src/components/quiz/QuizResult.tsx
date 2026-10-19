import React from 'react'
import { Award, RotateCcw, X, CheckCircle, AlertTriangle } from 'lucide-react'
import { useQuizStore } from '../../stores/quizStore'
import { QuizQuestion } from './QuizQuestion'

export const QuizResult: React.FC = () => {
  const quiz = useQuizStore((s) => s.quiz)
  const answers = useQuizStore((s) => s.answers)
  const result = useQuizStore((s) => s.result)
  const retake = useQuizStore((s) => s.retake)
  const close = useQuizStore((s) => s.close)

  if (!quiz || !result) return null

  const percentage = Math.round((result.score / result.total) * 100)
  const isExcellent = percentage >= 80
  const isGood = percentage >= 50

  return (
    <div
      style={{
        height: '100%',
        overflowY: 'auto',
        background: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '24px 16px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '780px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px'
        }}
      >
        {/* Card điểm số tổng quan */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '12px',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)'
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: isExcellent
                ? 'rgba(137, 209, 133, 0.2)'
                : isGood
                  ? 'rgba(204, 167, 0, 0.2)'
                  : 'rgba(241, 76, 76, 0.2)',
              color: isExcellent ? 'var(--success)' : isGood ? 'var(--warning)' : 'var(--danger)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Award size={32} />
          </div>

          <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-strong)' }}>
            Kết quả bài làm: {quiz.title}
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span
              style={{
                fontSize: '36px',
                fontWeight: 800,
                color: isExcellent ? 'var(--success)' : isGood ? 'var(--warning)' : 'var(--danger)'
              }}
            >
              {result.score} / {result.total}
            </span>
            <span style={{ fontSize: '18px', color: 'var(--text-muted)' }}>({percentage}%)</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
              color: 'var(--text)'
            }}
          >
            {isExcellent ? (
              <>
                <CheckCircle size={16} style={{ color: 'var(--success)' }} />
                <span>Xuất sắc! Bạn đã nắm rất vững kiến thức trong phần tài liệu này.</span>
              </>
            ) : isGood ? (
              <>
                <CheckCircle size={16} style={{ color: 'var(--warning)' }} />
                <span>
                  Khá tốt! Bạn đã trả lời đúng đa số câu hỏi, hãy xem lại các câu sai bên dưới.
                </span>
              </>
            ) : (
              <>
                <AlertTriangle size={16} style={{ color: 'var(--danger)' }} />
                <span>Cần ôn tập thêm! Hãy đọc kỹ giải thích và xem lại tài liệu gốc.</span>
              </>
            )}
          </div>

          {/* Nhóm nút hành động */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
            <button
              type="button"
              onClick={retake}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'var(--accent)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius)',
                padding: '8px 16px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={14} />
              <span>Làm lại đề này</span>
            </button>

            <button
              type="button"
              onClick={close}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'var(--bg-active)',
                color: 'var(--text)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '8px 16px',
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              <X size={14} />
              <span>Đóng bài làm</span>
            </button>
          </div>
        </div>

        {/* Danh sách câu hỏi chi tiết */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-strong)' }}>
            Chi tiết từng câu hỏi & Lời giải:
          </div>

          {quiz.questions.map((q, idx) => (
            <QuizQuestion
              key={q.id}
              question={q}
              selectedOption={answers[idx] ?? null}
              mode="result"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
