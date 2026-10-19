import { registerWindowIpc } from './window'
import { registerSettingsIpc } from './settings'
import { registerWorkspaceIpc } from './workspace'
import { registerFilesIpc } from './files'

export function registerAllIpc(): void {
  registerWindowIpc()
  registerSettingsIpc()
  registerWorkspaceIpc()
  registerFilesIpc()
}
