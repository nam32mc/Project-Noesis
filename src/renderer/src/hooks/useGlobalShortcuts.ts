import { useEffect } from 'react'
import { useUiStore } from '../stores/uiStore'
import { useWorkspaceStore } from '../stores/workspaceStore'

// Sự kiện để Ctrl+K focus ô chat (ChatInput lắng nghe)
export const FOCUS_CHAT_EVENT = 'noesis:focus-chat'

// Gắn 1 lần ở App (plan W9-T5). Phím không Ctrl chỉ dành cho viewer tự xử lý (vd "S" bật cắt ảnh
// đã có trong PDFViewer) — hook này chỉ xử lý tổ hợp Ctrl/Cmd+... để không xung đột.
// Dùng capture để kịp preventDefault trước hành vi mặc định của Chromium (vd Ctrl+W).
export function useGlobalShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return

      const key = e.key.toLowerCase()

      if (key === 'k') {
        e.preventDefault()
        window.dispatchEvent(new Event(FOCUS_CHAT_EVENT))
        return
      }
      if (key === 'b') {
        e.preventDefault()
        useUiStore.getState().toggleSidebar()
        return
      }
      if (key === 'o') {
        e.preventDefault()
        void useWorkspaceStore.getState().openFolder()
        return
      }
      if (key === 'w') {
        e.preventDefault()
        const { activeFileId, closeTab } = useWorkspaceStore.getState()
        if (activeFileId) closeTab(activeFileId)
        return
      }
      if (e.key === 'Tab') {
        e.preventDefault()
        const { openTabs, activeFileId, setActive } = useWorkspaceStore.getState()
        if (openTabs.length < 2 || !activeFileId) return
        const idx = openTabs.findIndex((t) => t.fileId === activeFileId)
        if (idx === -1) return
        const next = e.shiftKey
          ? (idx - 1 + openTabs.length) % openTabs.length
          : (idx + 1) % openTabs.length
        setActive(openTabs[next].fileId)
      }
    }

    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [])
}
