import React from 'react'
import { GitBranch, FolderGit2, Check, Cpu, Bell } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useSettingsStore } from '../../store/settingsStore'

export const StatusBar: React.FC = () => {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace)
  const files = useWorkspaceStore((state) => state.files)
  const modelName = useSettingsStore((state) => state.modelName)
  const openSettings = useSettingsStore((state) => state.openSettings)

  const totalChunks = files?.reduce((acc, f) => acc + (f.chunk_count || 0), 0) || 0

  return (
    <div className="vsc-statusbar">
      {/* 1. Left Block: Workspace & Sync */}
      <div className="statusbar-block">
        <div
          className="statusbar-segment clickable"
          style={{ background: '#7c3aed', color: '#fff', borderRadius: 0, padding: '0 8px' }}
        >
          <GitBranch size={12} />
          <span>main*</span>
        </div>

        <div className="statusbar-segment clickable">
          <FolderGit2 size={12} color="#94a3b8" />
          <span>{currentWorkspace ? currentWorkspace.name : 'CS201_Toan_Roi_Rac'}</span>
        </div>

        <div className="statusbar-segment">
          <Check size={12} color={totalChunks > 0 ? "#10b981" : "#94a3b8"} />
          <span>{totalChunks.toLocaleString()} Chunks Indexed</span>
        </div>
      </div>

      {/* 2. Right Block: Document Info & AI Model */}
      <div className="statusbar-block">
        <div
          className="statusbar-segment clickable"
          onClick={openSettings}
          title="Bấm để cấu hình API Key & Model"
        >
          <Cpu size={12} color="#38bdf8" />
          <span>{modelName}</span>
        </div>

        <div className="statusbar-segment">
          <span>Ln 14, Col 28</span>
        </div>

        <div className="statusbar-segment">
          <span>UTF-8</span>
        </div>

        <div className="statusbar-segment">
          <span>TypeScript React</span>
        </div>

        <div className="statusbar-segment clickable" title="Không có thông báo mới">
          <Bell size={12} />
        </div>
      </div>
    </div>
  )
}
