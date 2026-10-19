import React, { useEffect } from 'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { TitleBar } from './components/layout/TitleBar'
import { ActivityBar } from './components/layout/ActivityBar'
import { Sidebar } from './components/layout/Sidebar'
import { StatusBar } from './components/layout/StatusBar'
import { useUiStore } from './stores/uiStore'
import { useSettingsStore } from './stores/settingsStore'

export const App: React.FC = () => {
  const sidebarVisible = useUiStore((s) => s.sidebarVisible)
  const loadSettings = useSettingsStore((s) => s.loadSettings)

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  return (
    <div className="app">
      <TitleBar />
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
            <div
              style={{
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)',
                background: 'var(--bg)'
              }}
            >
              Document Viewer
            </div>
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
