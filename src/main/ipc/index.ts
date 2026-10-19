import { registerWindowIpc } from './window'
import { registerSettingsIpc } from './settings'

export function registerAllIpc(): void {
  registerWindowIpc()
  registerSettingsIpc()
}
