import React from 'react'
import { useUiStore } from '../../stores/uiStore'
import { SettingsPanel } from '../settings/SettingsPanel'
import { FileExplorer } from '../explorer/FileExplorer'
import { QuizConfig } from '../quiz/QuizConfig'

export const Sidebar: React.FC = () => {
  const activity = useUiStore((s) => s.activity)

  return (
    <div
      style={{
        height: '100%',
        background: 'var(--bg-sidebar)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {activity === 'files' && <FileExplorer />}
      {activity === 'quiz' && <QuizConfig />}
      {activity === 'settings' && <SettingsPanel />}
    </div>
  )
}
