import React from 'react'
import { Cpu, Server } from 'lucide-react'
import { useSettingsStore } from '../../stores/settingsStore'

export const StatusBar: React.FC = () => {
  const { llmModel, provider } = useSettingsStore()

  return (
    <div
      style={{
        height: '22px',
        background: 'var(--bg-status)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 10px',
        fontSize: '11px',
        userSelect: 'none'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>Noesis</span>
        <span>•</span>
        <span>Chưa mở workspace</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <Server size={12} />
          <span>{provider === 'local' ? 'LM Studio' : 'Gemini'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <Cpu size={12} />
          <span>{llmModel}</span>
        </div>
      </div>
    </div>
  )
}
