import { registerWindowIpc } from './window'
import { registerSettingsIpc } from './settings'
import { registerWorkspaceIpc } from './workspace'
import { registerFilesIpc } from './files'
import { registerIndexingIpc } from './indexing'
import { registerChatIpc } from './chat'
import { registerSnapshotIpc } from './snapshot'
import { registerQuizIpc } from './quiz'
import { registerEvalIpc } from './eval'
import { registerLessonIpc } from './lesson'
import { registerSideQuestionIpc } from './side-question'

export function registerAllIpc(): void {
  registerWindowIpc()
  registerSettingsIpc()
  registerWorkspaceIpc()
  registerFilesIpc()
  registerIndexingIpc()
  registerChatIpc()
  registerSnapshotIpc()
  registerQuizIpc()
  registerEvalIpc()
  registerLessonIpc()
  registerSideQuestionIpc()
}
