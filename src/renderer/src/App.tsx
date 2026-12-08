import React, { useEffect } from 'react'
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels'
import { TitleBar } from './components/layout/TitleBar'
import { ActivityBar } from './components/layout/ActivityBar'
import { Sidebar } from './components/layout/Sidebar'
import { StatusBar } from './components/layout/StatusBar'
import { useUiStore } from './stores/uiStore'
import { useSettingsStore } from './stores/settingsStore'
import { useWorkspaceStore } from './stores/workspaceStore'
import { useChatStore } from './stores/chatStore'
import { useSideQuestionStore } from './stores/sideQuestionStore'
import { DocumentViewer } from './components/viewer/DocumentViewer'
import { QuizPanel } from './components/quiz/QuizPanel'
import { ChatPanel } from './components/chat/ChatPanel'
import { ToastContainer } from './components/common/ToastContainer'
import { SelectionActionBar } from './components/sideq/SelectionActionBar'
import { SideQuestionPopover } from './components/sideq/SideQuestionPopover'
import { SideQuestionDrawer } from './components/sideq/SideQuestionDrawer'
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts'

export const App: React.FC = () => {
  const sidebarVisible = useUiStore((s) => s.sidebarVisible)
  const centerView = useUiStore((s) => s.centerView)
  const addToast = useUiStore((s) => s.addToast)
  const loadSettings = useSettingsStore((s) => s.loadSettings)
  const loadInitial = useWorkspaceStore((s) => s.loadInitial)
  const workspace = useWorkspaceStore((s) => s.workspace)
  const setIndexProgress = useWorkspaceStore((s) => s.setIndexProgress)
  const handleChatEvent = useChatStore((s) => s.handleEvent)
  const handleSideQEvent = useSideQuestionStore((s) => s.handleEvent)
  const loadSideThreads = useSideQuestionStore((s) => s.loadThreads)

  useGlobalShortcuts()

  useEffect(() => {
    loadSettings()
    loadInitial()

    const unsubIndex = window.noesis.on('index:progress', (progress) => {
      setIndexProgress(progress)
      if (progress.phase === 'error') {
        addToast('error', progress.message || 'Lỗi lập chỉ mục tài liệu')
      } else if (progress.phase === 'done') {
        addToast('success', progress.message || 'Đã lập chỉ mục xong!')
      }
    })

    const unsubChat = window.noesis.on('chat:event', (ev) => {
      handleChatEvent(ev)
      if (ev.type === 'error') {
        addToast('error', ev.error.message || 'Lỗi xử lý phản hồi AI')
      }
    })

    const unsubSideQ = window.noesis.on('sideq:event', (ev) => {
      handleSideQEvent(ev)
      if (ev.type === 'error') {
        addToast('error', ev.error.message || 'Lỗi xử lý Side Question')
      }
    })

    return () => {
      unsubIndex()
      unsubChat()
      unsubSideQ()
    }
  }, [loadSettings, loadInitial, setIndexProgress, handleChatEvent, handleSideQEvent, addToast])

  useEffect(() => {
    if (workspace) {
      void loadSideThreads(workspace.id)
    }
  }, [workspace, loadSideThreads])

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
            {centerView === 'quiz' ? <QuizPanel /> : <DocumentViewer />}
          </Panel>

          <PanelResizeHandle className="resize-h" />

          <Panel id="chat" order={3} defaultSize={30} minSize={20}>
            <ChatPanel />
          </Panel>
        </PanelGroup>
      </div>
      <StatusBar />
      <SelectionActionBar />
      <SideQuestionPopover />
      <SideQuestionDrawer />
    </div>
  )
}
export default App
