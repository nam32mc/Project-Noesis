import React, { useState, useEffect, useRef } from 'react'
import { MessageSquareQuote, HelpCircle, Send, X } from 'lucide-react'
import { useSideQuestionStore } from '../../stores/sideQuestionStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { FOCUS_CHAT_EVENT } from '../../hooks/useGlobalShortcuts'

function computeFloatingPosition(
  rect: { left: number; top: number; right: number; bottom: number },
  boxW: number,
  boxH: number
): { left: number; top: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const left = Math.min(Math.max(rect.left, 12), vw - boxW - 12)
  let top = rect.bottom + 8
  if (top + boxH > vh - 12) {
    top = Math.max(12, rect.top - boxH - 8)
  }
  return { left, top }
}

export const SelectionActionBar: React.FC = () => {
  const selectionDraft = useSideQuestionStore((s) => s.selectionDraft)
  const setSelectionDraft = useSideQuestionStore((s) => s.setSelectionDraft)
  const setPendingQuote = useSideQuestionStore((s) => s.setPendingQuote)
  const createThread = useSideQuestionStore((s) => s.createThread)
  const workspace = useWorkspaceStore((s) => s.workspace)

  const [asking, setAsking] = useState(false)
  const [question, setQuestion] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onMouseDown = (e: MouseEvent): void => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setAsking(false)
        setQuestion('')
        setSelectionDraft(null)
      }
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setAsking(false)
        setQuestion('')
        setSelectionDraft(null)
      }
    }
    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [setSelectionDraft])

  if (!selectionDraft) return null

  const { anchor, quoteText, rect } = selectionDraft
  const pos = computeFloatingPosition(rect, asking ? 330 : 210, asking ? 128 : 38)

  const handleQuote = (): void => {
    if (anchor.kind === 'pdf-text') {
      setPendingQuote({
        kind: 'pdf-text',
        fileId: anchor.fileId,
        fileName: anchor.fileName,
        page: anchor.page,
        text: quoteText
      })
    } else if (anchor.kind === 'chat') {
      setPendingQuote({
        kind: 'chat',
        messageId: anchor.messageId,
        text: quoteText
      })
    }
    setAsking(false)
    setQuestion('')
    setSelectionDraft(null)
    window.getSelection()?.removeAllRanges()
    window.dispatchEvent(new CustomEvent(FOCUS_CHAT_EVENT))
  }

  const handleOpenAsk = (): void => {
    setAsking(true)
    setQuestion('')
    setTimeout(() => inputRef.current?.focus(), 20)
  }

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!workspace || submitting) return
    const q = question.trim() || 'Giải thích ngắn gọn đoạn này giúp tôi.'
    setSubmitting(true)
    try {
      await createThread(workspace.id, anchor, q)
      setAsking(false)
      setQuestion('')
      setSelectionDraft(null)
      window.getSelection()?.removeAllRanges()
    } catch (err) {
      console.error('Failed to create side question:', err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      ref={rootRef}
      style={{
        position: 'fixed',
        left: pos.left,
        top: pos.top,
        zIndex: 90,
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: asking ? '10px' : '8px',
        boxShadow: '0 8px 28px rgba(0, 0, 0, 0.55)',
        overflow: 'hidden'
      }}
    >
      {!asking ? (
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            type="button"
            onClick={handleQuote}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 11px',
              background: 'transparent',
              border: 'none',
              borderRight: '1px solid var(--border)',
              color: 'var(--text-strong)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            <MessageSquareQuote size={13} />
            <span>Quote</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAsk}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 11px',
              background: 'transparent',
              border: 'none',
              color: '#60a5fa',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            <HelpCircle size={13} />
            <span>Side Question</span>
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          style={{
            width: '320px',
            padding: '10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px',
              fontWeight: 600,
              color: '#60a5fa'
            }}
          >
            <span>Side Question tại chỗ</span>
            <button
              type="button"
              onClick={() => {
                setAsking(false)
                setSelectionDraft(null)
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex'
              }}
            >
              <X size={13} />
            </button>
          </div>
          <div
            style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              padding: '5px 8px',
              background: 'var(--bg)',
              borderLeft: '2px solid #f59e0b',
              borderRadius: '0 4px 4px 0',
              maxHeight: '42px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical'
            }}
          >
            “{quoteText}”
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Hỏi nhanh về đoạn này... (Enter để gửi)"
              disabled={submitting}
              style={{
                flex: 1,
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '6px 9px',
                fontSize: '12px',
                color: 'var(--text-strong)',
                outline: 'none'
              }}
            />
            <button
              type="submit"
              disabled={submitting}
              title="Gửi Side Question"
              style={{
                background: 'var(--accent)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 10px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: submitting ? 'default' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Send size={12} />
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
