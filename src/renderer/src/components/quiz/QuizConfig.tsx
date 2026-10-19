import React, { useEffect } from 'react'
import { Sparkles, FileText, CheckSquare, Square, AlertCircle } from 'lucide-react'
import { useQuizStore, type QuizDifficulty } from '../../stores/quizStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { QuizHistory } from './QuizHistory'

export const QuizConfig: React.FC = () => {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const files = useWorkspaceStore((s) => s.files)
  const activeFileId = useWorkspaceStore((s) => s.activeFileId)

  const count = useQuizStore((s) => s.count)
  const setCount = useQuizStore((s) => s.setCount)
  const difficulty = useQuizStore((s) => s.difficulty)
  const setDifficulty = useQuizStore((s) => s.setDifficulty)
  const selectedFileIds = useQuizStore((s) => s.selectedFileIds)
  const setSelectedFileIds = useQuizStore((s) => s.setSelectedFileIds)
  const toggleFileId = useQuizStore((s) => s.toggleFileId)
  const generate = useQuizStore((s) => s.generate)
  const phase = useQuizStore((s) => s.phase)

  // Lọc các file đã index
  const indexedFiles = files.filter((f) => f.status === 'indexed')

  // Mặc định chọn file đang mở nếu đã index, hoặc chọn tất cả file đã index
  useEffect(() => {
    if (selectedFileIds.length === 0 && indexedFiles.length > 0) {
      if (activeFileId && indexedFiles.some((f) => f.id === activeFileId)) {
        setSelectedFileIds([activeFileId])
      } else {
        setSelectedFileIds(indexedFiles.map((f) => f.id))
      }
    }
  }, [activeFileId, indexedFiles, selectedFileIds.length, setSelectedFileIds])

  const handleSelectAll = (): void => {
    if (selectedFileIds.length === indexedFiles.length) {
      setSelectedFileIds([])
    } else {
      setSelectedFileIds(indexedFiles.map((f) => f.id))
    }
  }

  const handleGenerate = (): void => {
    if (!workspace) return
    void generate(workspace.id)
  }

  if (!workspace) {
    return (
      <div style={{ padding: '20px 16px', color: 'var(--text-muted)', fontSize: '12px' }}>
        Vui lòng mở thư mục workspace để tạo đề thi.
      </div>
    )
  }

  return (
    <div
      style={{
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        height: '100%',
        overflowY: 'auto'
      }}
    >
      {/* Khối cấu hình tạo đề */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-strong)' }}>
          Tạo đề ôn tập trắc nghiệm
        </div>

        {/* Danh sách file đã index */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px',
              color: 'var(--text-muted)'
            }}
          >
            <span>
              TÀI LIỆU RA ĐỀ ({selectedFileIds.length}/{indexedFiles.length})
            </span>
            {indexedFiles.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAll}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--accent)',
                  cursor: 'pointer',
                  fontSize: '11px',
                  padding: 0
                }}
              >
                {selectedFileIds.length === indexedFiles.length ? 'Bỏ chọn hết' : 'Chọn tất cả'}
              </button>
            )}
          </div>

          {indexedFiles.length === 0 ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                background: 'rgba(204, 167, 0, 0.1)',
                border: '1px solid var(--warning)',
                borderRadius: 'var(--radius)',
                color: 'var(--warning)',
                fontSize: '12px'
              }}
            >
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>Chưa có tài liệu nào được index. Vui lòng bấm Index ở Explorer trước.</span>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                maxHeight: '160px',
                overflowY: 'auto',
                background: 'var(--bg-active)',
                borderRadius: 'var(--radius)',
                padding: '6px'
              }}
            >
              {indexedFiles.map((file) => {
                const isSelected = selectedFileIds.includes(file.id)
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => toggleFileId(file.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: isSelected ? 'var(--bg-hover)' : 'transparent',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '5px 8px',
                      color: isSelected ? 'var(--text-strong)' : 'var(--text-muted)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontSize: '12px'
                    }}
                  >
                    {isSelected ? (
                      <CheckSquare size={14} style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Square size={14} style={{ color: 'var(--text-muted)' }} />
                    )}
                    <FileText size={13} style={{ opacity: 0.7 }} />
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1
                      }}
                    >
                      {file.name}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Số lượng câu hỏi */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>SỐ CÂU HỎI</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
            {[5, 10, 15].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setCount(val)}
                style={{
                  background: count === val ? 'var(--accent)' : 'var(--bg-active)',
                  color: count === val ? '#ffffff' : 'var(--text)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  padding: '6px 0',
                  fontSize: '12px',
                  fontWeight: count === val ? 600 : 400,
                  cursor: 'pointer'
                }}
              >
                {val} câu
              </button>
            ))}
          </div>
        </div>

        {/* Độ khó */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>ĐỘ KHÓ</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
            {(
              [
                { id: 'easy', label: 'Dễ' },
                { id: 'medium', label: 'Vừa' },
                { id: 'hard', label: 'Khó' }
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDifficulty(item.id as QuizDifficulty)}
                style={{
                  background: difficulty === item.id ? 'var(--accent)' : 'var(--bg-active)',
                  color: difficulty === item.id ? '#ffffff' : 'var(--text)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  padding: '6px 0',
                  fontSize: '12px',
                  fontWeight: difficulty === item.id ? 600 : 400,
                  cursor: 'pointer'
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nút Tạo đề */}
        <button
          type="button"
          disabled={
            indexedFiles.length === 0 || selectedFileIds.length === 0 || phase === 'generating'
          }
          onClick={handleGenerate}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            background:
              selectedFileIds.length === 0 || phase === 'generating'
                ? 'var(--bg-active)'
                : 'var(--accent)',
            color:
              selectedFileIds.length === 0 || phase === 'generating'
                ? 'var(--text-muted)'
                : '#ffffff',
            border: 'none',
            borderRadius: 'var(--radius)',
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: 600,
            cursor:
              selectedFileIds.length === 0 || phase === 'generating' ? 'not-allowed' : 'pointer',
            transition: 'all 0.15s ease',
            marginTop: '4px'
          }}
        >
          <Sparkles size={15} />
          <span>{phase === 'generating' ? 'Đang tạo đề thi...' : 'Tạo đề thi mới'}</span>
        </button>
      </div>

      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
        <QuizHistory />
      </div>
    </div>
  )
}
