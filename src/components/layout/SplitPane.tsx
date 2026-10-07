import React from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { ActivityBar } from './ActivityBar'
import { FileExplorer } from '../explorer/FileExplorer'
import { DocumentViewer } from '../viewer/DocumentViewer'
import { ChatPanel } from '../chat/ChatPanel'

export const SplitPane: React.FC = () => {
  return (
    <div className="panels-container">
      {/* 1. Activity Bar (Fixed left icon column ~50px) */}
      <ActivityBar />

      {/* 2, 3, 4. Three Resizable Panels */}
      <Group orientation="horizontal" style={{ flex: 1, height: '100%' }}>
        {/* Col 2: Explorer / Sidebar (VS Code 1:1 ~22% width) */}
        <Panel
          id="sidebar-panel"
          defaultSize="22%"
          minSize="15%"
          maxSize="45%"
          className="panel-section"
        >
          <FileExplorer />
        </Panel>

        <Separator className="resize-handle" />

        {/* Col 3: Document Viewer (~50% width) */}
        <Panel id="viewer-panel" defaultSize="50%" minSize="30%" className="panel-section">
          <DocumentViewer />
        </Panel>

        <Separator className="resize-handle" />

        {/* Col 4: Chat Panel (~28% width) */}
        <Panel
          id="chat-panel"
          defaultSize="28%"
          minSize="20%"
          maxSize="50%"
          className="panel-section"
        >
          <ChatPanel />
        </Panel>
      </Group>
    </div>
  )
}
