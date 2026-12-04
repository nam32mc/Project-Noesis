import React from 'react'
import { FileQuestion } from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { TabBar } from './TabBar'
import { PDFViewer } from './PDFViewer'
import { DocxViewer } from './DocxViewer'
import { PptxViewer } from './PptxViewer'
import { LessonViewer } from './LessonViewer'

export const DocumentViewer: React.FC = () => {
  const openTabs = useWorkspaceStore((s) => s.openTabs)
  const activeFileId = useWorkspaceStore((s) => s.activeFileId)
  const files = useWorkspaceStore((s) => s.files)
  const workspace = useWorkspaceStore((s) => s.workspace)

  if (openTabs.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: 'var(--text-muted)',
          background: 'var(--bg)',
          gap: '12px',
          userSelect: 'none'
        }}
      >
        <FileQuestion size={40} style={{ opacity: 0.3 }} />
        {!workspace ? (
          <>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text)' }}>
              Chưa mở thư mục tài liệu
            </div>
            <div style={{ fontSize: '12px', opacity: 0.8, textAlign: 'center', maxWidth: 320 }}>
              Bấm <kbd>Ctrl</kbd>+<kbd>O</kbd> hoặc nút «Mở thư mục» ở phía trên để chọn thư mục
              chứa PDF / DOCX / PPTX của bạn, sau đó bấm Index để AI đọc tài liệu.
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text)' }}>
              Chưa mở tài liệu nào
            </div>
            <div style={{ fontSize: '12px', opacity: 0.8, textAlign: 'center', maxWidth: 320 }}>
              Chọn một tài liệu ở danh sách bên trái để bắt đầu đọc. Hỏi AI ở khung chat bên phải —
              câu trả lời kèm trích dẫn bấm được để nhảy tới đúng trang.
            </div>
          </>
        )}
      </div>
    )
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
      <TabBar />

      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {openTabs.map((tab) => {
          const isLesson = tab.fileId.startsWith('lesson:')
          const file = isLesson ? undefined : files.find((f) => f.id === tab.fileId)
          const isActive = activeFileId === tab.fileId

          return (
            <div
              key={tab.fileId}
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                visibility: isActive ? 'visible' : 'hidden',
                pointerEvents: isActive ? 'auto' : 'none',
                zIndex: isActive ? 1 : 0
              }}
            >
              {isLesson && (
                <LessonViewer lessonId={tab.fileId.slice('lesson:'.length)} active={isActive} />
              )}
              {file?.ext === 'pdf' && <PDFViewer fileId={tab.fileId} active={isActive} />}
              {file?.ext === 'docx' && <DocxViewer fileId={tab.fileId} active={isActive} />}
              {file?.ext === 'pptx' && <PptxViewer fileId={tab.fileId} active={isActive} />}
              {!file && !isLesson && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    color: 'var(--text-muted)',
                    fontSize: '12px'
                  }}
                >
                  Không tìm thấy thông tin tài liệu
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
