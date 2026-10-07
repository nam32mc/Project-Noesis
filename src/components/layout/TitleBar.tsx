import React from 'react';
import { Search } from 'lucide-react';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { useSettingsStore } from '../../store/settingsStore';

export const TitleBar: React.FC = () => {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const modelName = useSettingsStore((state) => state.modelName);
  const openSettings = useSettingsStore((state) => state.openSettings);

  const handleMinimize = (): void => {
    window.electronAPI?.minimize();
  };

  const handleMaximize = (): void => {
    window.electronAPI?.maximize();
  };

  const handleClose = (): void => {
    window.electronAPI?.close();
  };

  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace);
  const setFiles = useWorkspaceStore((state) => state.setFiles);
  const setFileTree = useWorkspaceStore((state) => state.setFileTree);
  const openTabs = useWorkspaceStore((state) => state.openTabs);
  const closeTab = useWorkspaceStore((state) => state.closeTab);

  const handleOpenFolder = async (): Promise<void> => {
    try {
      if (window.electronAPI?.openWorkspaceAndScan) {
        const res = await window.electronAPI.openWorkspaceAndScan();
        if (res) {
          openTabs.forEach((t) => closeTab(t.id));
          setCurrentWorkspace(res.workspace);
          setFiles(res.files);
          setFileTree(res.tree);
        }
      } else if (typeof (window as any).showDirectoryPicker === 'function') {
        const dirHandle = await (window as any).showDirectoryPicker();
        const validFiles: File[] = [];
        for await (const entry of dirHandle.values()) {
          if (entry.kind === 'file') {
            const ext = entry.name.split('.').pop()?.toLowerCase();
            if (ext === 'pdf' || ext === 'pptx' || ext === 'docx') {
              const file = await entry.getFile();
              validFiles.push(file);
            }
          }
        }
        if (validFiles.length > 0) {
          if (!(window as any).__browserFiles) {
            (window as any).__browserFiles = new Map<string, File>();
          }
          validFiles.forEach((f) => (window as any).__browserFiles.set(f.name, f));
          const ws = {
            id: `ws_web_${Date.now()}`,
            name: dirHandle.name || 'Tài Liệu Học Tập',
            path: dirHandle.name,
            created_at: Date.now(),
            last_indexed: 0
          };
          const indexedFiles = validFiles.map((f, idx) => ({
            id: `file_web_${idx}_${Date.now()}`,
            workspace_id: ws.id,
            filename: f.name,
            file_type: f.name.split('.').pop()?.toLowerCase() as 'pdf' | 'pptx' | 'docx',
            file_path: f.name,
            total_pages: 1,
            chunk_count: 0
          }));
          const tree: any = {
            id: ws.id,
            name: ws.name,
            path: ws.path,
            kind: 'directory',
            children: indexedFiles.map((f) => ({
              id: f.id,
              name: f.filename,
              path: f.file_path,
              kind: 'file',
              fileType: f.file_type
            }))
          };
          openTabs.forEach((t) => closeTab(t.id));
          setCurrentWorkspace(ws);
          setFiles(indexedFiles);
          setFileTree(tree);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('[TitleBar] Error opening folder:', err);
    }
  };

  return (
    <div className="vsc-titlebar">
      {/* 1. Left: Brand & VS Code Standard Menus */}
      <div className="titlebar-left">
        <div className="titlebar-brand" onClick={openSettings} title="Noesis AI Study IDE">
          <span className="titlebar-icon-greek">Ν</span>
          <span className="titlebar-brand-name">Noesis</span>
        </div>

        <div className="titlebar-menus">
          <span className="menu-trigger" onClick={handleOpenFolder} title="Mở thư mục tài liệu">
            File
          </span>
          <span className="menu-trigger" onClick={openSettings} title="Cài đặt">
            Edit
          </span>
          <span className="menu-trigger">View</span>
          <span className="menu-trigger">Index</span>
          <span className="menu-trigger">Terminal</span>
          <span className="menu-trigger">Help</span>
        </div>
      </div>

      {/* 2. Center: Command Palette Pill (1:1 Cursor / VS Code Search) */}
      <div className="titlebar-search-pill" onClick={openSettings} title="Tìm kiếm tài liệu hoặc mở Command Palette">
        <Search size={12} color="#858585" />
        <span>
          {currentWorkspace ? `${currentWorkspace.name} — Search files or ask AI` : 'Noesis — Search or ask AI...'}
        </span>
        <span className="kbd-shortcut">Ctrl + P</span>
      </div>

      {/* 3. Right: Model Badge & Windows 11 Controls */}
      <div className="titlebar-right">
        <div className="ai-engine-badge" onClick={openSettings} title="Cấu hình LLM & API Key">
          <div className="ai-pulse-dot" />
          <span>{modelName}</span>
        </div>

        <div className="window-controls-group">
          {/* Windows Minimize SVG */}
          <button className="win-ctl-btn" onClick={handleMinimize} title="Minimize" type="button">
            <svg width="10" height="1" viewBox="0 0 10 1">
              <rect width="10" height="1" fill="currentColor" />
            </svg>
          </button>

          {/* Windows Maximize SVG */}
          <button className="win-ctl-btn" onClick={handleMaximize} title="Maximize" type="button">
            <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M0,0v10h10V0H0z M9,9H1V1h8V9z" fill="currentColor" />
            </svg>
          </button>

          {/* Windows Close SVG */}
          <button className="win-ctl-btn close-btn" onClick={handleClose} title="Close" type="button">
            <svg width="10" height="10" viewBox="0 0 10 10">
              <polygon points="10,0.7 9.3,0 5,4.3 0.7,0 0,0.7 4.3,5 0,9.3 0.7,10 5,5.7 9.3,10 10,9.3 5.7,5" fill="currentColor" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
