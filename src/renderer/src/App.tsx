import React, { useEffect } from 'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { TitleBar } from './components/layout/TitleBar'
import { ActivityBar } from './components/layout/ActivityBar'
import { Sidebar } from './components/layout/Sidebar'
import { StatusBar } from './components/layout/StatusBar'
import { useUiStore } from './stores/uiStore'
import { useSettingsStore } from './stores/settingsStore'
import { useWorkspaceStore } from './stores/workspaceStore'
import { DocumentViewer } from './components/viewer/DocumentViewer'
import { ToastContainer } from './components/common/ToastContainer'

export const App: React.FC = () => {
  const sidebarVisible = useUiStore((s) => s.sidebarVisible)
  const addToast = useUiStore((s) => s.addToast)
  const loadSettings = useSettingsStore((s) => s.loadSettings)
  const loadInitial = useWorkspaceStore((s) => s.loadInitial)
  const setIndexProgress = useWorkspaceStore((s) => s.setIndexProgress)

  useEffect(() => {
    loadSettings()
    loadInitial()

    const unsubscribe = window.noesis.on('index:progress', (progress) => {
      setIndexProgress(progress)
      if (progress.phase === 'error') {
        addToast('error', progress.message || 'Lỗi lập chỉ mục tài liệu')
      } else if (progress.phase === 'done') {
        addToast('success', progress.message || 'Đã lập chỉ mục xong!')
      }
    })

    return () => {
      unsubscribe()
    }
  }, [loadSettings, loadInitial, setIndexProgress, addToast])

  return (
    <div className="app">
      <TitleBar />
      <ToastContainer />
      <div className="workbench">
        <ActivityBar />
        <PanelGroup direction="horizontal" autoSaveId="noesis-main">
          {sidebarVisible && (
            <>
              <Panel id="sidebar" order={1} defaultSize={18} minSize={12} maxSize={30}>
                <Sidebar />
              </Panel>
              <PanelResizeHandle className="resize-h" />
            </>
          )}

          <Panel id="center" order={2} minSize={25}>
            <DocumentViewer />
          </Panel>

          <PanelResizeHandle className="resize-h" />

          <Panel id="chat" order={3} defaultSize={30} minSize={20}>
            <div
              style={{
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
                background: 'var(--bg-card)'
              }}
            >
              Chat Panel
            </div>
          </Panel>
        </PanelGroup>
      </div>
      <StatusBar />
    </div>
  )
}
export default App
