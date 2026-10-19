import React from 'react'
import { CheckCircle2, XCircle, FileText } from 'lucide-react'
import type { QuizQuestion as QuizQuestionType } from '@shared/types'
import { MarkdownView } from '../chat/MarkdownView'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface QuizQuestionProps {
  question: QuizQuestionType
  selectedOption: number | null
  mode: 'taking' | 'result'
  onSelect?: (index: number) => void
}

const OPTION_PREFIXES = ['A', 'B', 'C', 'D']

export const QuizQuestion: React.FC<QuizQuestionProps> = ({
  question,
  selectedOption,
  mode,
  onSelect
}) => {
  const jumpToSource = useWorkspaceStore((s) => s.jumpToSource)
  const isResult = mode === 'result'

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)'
      }}
    >
      {/* Tiêu đề câu hỏi */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
        <span
          style={{
            fontSize: '13px',
            fontWeight: 700,
            color: 'var(--accent)',
            background: 'var(--bg-active)',
            padding: '2px 8px',
            borderRadius: '4px',
            flexShrink: 0,
            marginTop: '2px'
          }}
        >
          Câu {question.idx}
        </span>
        <div style={{ flex: 1, fontSize: '14px', fontWeight: 500, color: 'var(--text-strong)' }}>
          <MarkdownView content={question.question} />
        </div>
      </div>

      {/* 4 lựa chọn A-D */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {question.options.map((optText, i) => {
          const isChosen = selectedOption === i
          const isCorrect = i === question.correctIndex

          let borderColor = 'var(--border)'
          let background = 'var(--bg-active)'
          let textColor = 'var(--text)'

          if (isResult) {
            if (isCorrect) {
              borderColor = 'var(--success)'
              background = 'rgba(137, 209, 133, 0.15)'
              textColor = 'var(--success)'
            } else if (isChosen) {
              borderColor = 'var(--danger)'
              background = 'rgba(241, 76, 76, 0.15)'
              textColor = 'var(--danger)'
            }
          } else if (isChosen) {
            borderColor = 'var(--accent)'
            background = 'rgba(14, 99, 156, 0.2)'
            textColor = 'var(--text-strong)'
          }

          return (
            <button
              key={i}
              type="button"
              disabled={isResult}
              onClick={() => onSelect?.(i)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '10px 14px',
                borderRadius: '6px',
                border: `1.5px solid ${borderColor}`,
                background,
                color: textColor,
                cursor: isResult ? 'default' : 'pointer',
                textAlign: 'left',
                transition: 'all 0.1s ease',
                userSelect: 'text'
              }}
              onMouseEnter={(e) => {
                if (!isResult && !isChosen) {
                  e.currentTarget.style.borderColor = 'var(--accent)'
                  e.currentTarget.style.background = 'var(--bg-hover)'
                }
              }}
              onMouseLeave={(e) => {
                if (!isResult && !isChosen) {
                  e.currentTarget.style.borderColor = 'var(--border)'
                  e.currentTarget.style.background = 'var(--bg-active)'
                }
              }}
            >
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  border: `1.5px solid ${borderColor}`,
                  background: isChosen || (isResult && isCorrect) ? borderColor : 'transparent',
                  color: isChosen || (isResult && isCorrect) ? '#ffffff' : 'inherit',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: 700,
                  flexShrink: 0
                }}
              >
                {OPTION_PREFIXES[i]}
              </div>

              <div style={{ flex: 1, fontSize: '13px', lineHeight: '1.4' }}>
                <MarkdownView content={optText} />
              </div>

              {isResult && isCorrect && (
                <CheckCircle2 size={16} style={{ color: 'var(--success)', flexShrink: 0 }} />
              )}
              {isResult && isChosen && !isCorrect && (
                <XCircle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
              )}
            </button>
          )
        })}
      </div>

      {/* Phần giải thích và trích nguồn khi xem kết quả */}
      {isResult && (
        <div
          style={{
            marginTop: '8px',
            padding: '12px 14px',
            background: 'var(--bg-hover)',
            borderRadius: '6px',
            borderLeft: '3px solid var(--accent)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-strong)' }}>
            Giải thích chi tiết:
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text)' }}>
            <MarkdownView content={question.explanation} />
          </div>

          {/* Chip nguồn tài liệu */}
          {question.source && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Căn cứ tài liệu:</span>
              <button
                type="button"
                onClick={() => jumpToSource(question.source!)}
                title={`${question.source.fileName} · ${question.source.label}\n\n"${question.source.snippet}"`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'var(--bg-active)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '2px 8px',
                  fontSize: '11px',
                  color: 'var(--accent)',
                  cursor: 'pointer'
                }}
              >
                <FileText size={11} />
                <span>{question.source.fileName}</span>
                <span style={{ opacity: 0.5 }}>·</span>
                <span>{question.source.label}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
