import React from 'react'
import { Files, Search, MessageSquare, CheckSquare, BarChart3, Settings, User } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useSettingsStore } from '../../store/settingsStore'

export const ActivityBar: React.FC = () => {
  const activeSidebarTab = useWorkspaceStore((state) => state.activeSidebarTab)
  const setActiveSidebarTab = useWorkspaceStore((state) => state.setActiveSidebarTab)
  const openSettings = useSettingsStore((state) => state.openSettings)

  return (
    <div className="vsc-activity-bar">
      {/* 1. Explorer */}
      <button
        className={`activity-action ${activeSidebarTab === 'explorer' ? 'active' : ''}`}
        title="Explorer (Ctrl+Shift+E)"
        onClick={() => setActiveSidebarTab('explorer')}
        type="button"
      >
        <Files size={22} strokeWidth={1.6} />
      </button>

      {/* 2. Global Semantic Search */}
      <button
        className="activity-action"
        title="Search & Vector Query (Ctrl+Shift+F)"
        onClick={() => setActiveSidebarTab('explorer')}
        type="button"
      >
        <Search size={22} strokeWidth={1.6} />
      </button>

      {/* 3. Chat Sessions */}
      <button
        className={`activity-action ${activeSidebarTab === 'chat_history' ? 'active' : ''}`}
        title="Chat Sessions (Lịch sử hội thoại)"
        onClick={() => setActiveSidebarTab('chat_history')}
        type="button"
      >
        <MessageSquare size={22} strokeWidth={1.6} />
      </button>

      {/* 4. Quiz Bank */}
      <button
        className={`activity-action ${activeSidebarTab === 'quiz' ? 'active' : ''}`}
        title="Ngân hàng đề thi trắc nghiệm (Smart Quiz)"
        onClick={() => setActiveSidebarTab('quiz')}
        type="button"
      >
        <CheckSquare size={22} strokeWidth={1.6} />
      </button>

      {/* 5. RAGAS Analytics */}
      <button
        className={`activity-action ${activeSidebarTab === 'ragas' ? 'active' : ''}`}
        title="Đánh giá chất lượng RAGAS (Evaluation Dashboard)"
        onClick={() => setActiveSidebarTab('ragas')}
        type="button"
      >
        <BarChart3 size={22} strokeWidth={1.6} />
      </button>

      <div className="activity-spacer" />

      {/* 6. User Profile Avatar */}
      <button className="activity-action" title="Sinh Viên Toán - Tin (Profile)" type="button">
        <User size={20} strokeWidth={1.6} />
      </button>

      {/* 7. Settings Gear */}
      <button
        className="activity-action"
        title="Cài đặt & API Key (Settings)"
        onClick={openSettings}
        type="button"
      >
        <Settings size={20} strokeWidth={1.6} />
      </button>
    </div>
  )
}
