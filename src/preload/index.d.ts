import type { NoesisApi } from './index'

declare global {
  interface Window {
    noesis: NoesisApi
  }
}
