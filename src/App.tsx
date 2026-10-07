/**
 * ===================================================================================
 * MASTER APPLICATION LAYOUT (src/App.tsx)
 * ===================================================================================
 * Vai trò:
 *  - Component gốc (Root Component) của giao diện người dùng React.
 *  - Cấu trúc layout 4 cột chuẩn phong cách IDE (như VS Code):
 *      1. ActivityBar: Thanh icon dọc ngoài cùng bên trái (chuyển đổi tab Explorer, Chat, Quiz...).
 *      2. Sidebar (FileExplorer): Cây thư mục tài liệu học tập.
 *      3. DocumentViewer: Khu vực hiển thị nội dung tài liệu (PDF inline, DOCX, PPTX slide).
 *      4. ChatPanel: Khung chat RAG, hỗ trợ stream câu trả lời, chế độ Socratic và trích dẫn.
 *  - Quản lý TitleBar (trên cùng), StatusBar (dưới cùng) và modal Settings.
 * ===================================================================================
 */

import React, { useEffect } from 'react'
import { TitleBar } from './components/layout/TitleBar'
import { SplitPane } from './components/layout/SplitPane'
import { StatusBar } from './components/layout/StatusBar'
import { SettingsPanel } from './components/settings/SettingsPanel'
import { useSettingsStore } from './store/settingsStore'
import { useWorkspaceStore } from './store/workspaceStore'

export const App: React.FC = () => {
  const loadSettings = useSettingsStore((state) => state.loadSettings)
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace)
  const setFiles = useWorkspaceStore((state) => state.setFiles)
  const setFileTree = useWorkspaceStore((state) => state.setFileTree)
  const openFile = useWorkspaceStore((state) => state.openFile)

  useEffect(() => {
    // Load persisted settings from SQLite on initial app startup
    loadSettings()

    // Auto-restore last workspace removed as per user request
    // to prevent confusion of opening a cached folder on startup.
  }, [loadSettings, setCurrentWorkspace, setFiles, setFileTree, openFile])

  const isWebMode = typeof window !== 'undefined' && !window.electronAPI

  return (
    <div className="app-container">
      {/* Web Mode Banner if running in browser */}
      {isWebMode && (
        <div
          style={{
            backgroundColor: '#0284c7',
            color: '#ffffff',
            padding: '4px 12px',
            fontSize: '0.74rem',
            textAlign: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            zIndex: 9999
          }}
        >
          <span>
            🌐 <strong>Chế độ Trình Duyệt Web:</strong> Bạn đang mở tại <code>localhost:5173</code>.
            Hãy mở cửa sổ <strong>Noesis Desktop</strong> (trên thanh Taskbar của Windows) để có
            trải nghiệm gốc đầy đủ nhất!
          </span>
        </div>
      )}

      {/* 1. Custom VS Code TitleBar (Frameless drag region & window controls) */}
      <TitleBar />

      {/* 2. Main 4-Column Layout (ActivityBar | Explorer | Viewer | Chat) */}
      <div className="app-body">
        <SplitPane />
      </div>

      {/* 3. Bottom Status Bar */}
      <StatusBar />

      {/* 4. Global Settings Modal */}
      <SettingsPanel />
    </div>
  )
}

export default App
