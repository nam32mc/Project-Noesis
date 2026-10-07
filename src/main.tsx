// Polyfill TC39 proposal Map.prototype.getOrInsert / getOrInsertComputed for PDF.js compatibility in Electron
if (!(Map.prototype as any).getOrInsertComputed) {
  ;(Map.prototype as any).getOrInsertComputed = function (key: any, callbackFn: (k: any) => any) {
    if (this.has(key)) {
      return this.get(key)
    }
    const value = callbackFn(key)
    this.set(key, value)
    return value
  }
}

if (!(Map.prototype as any).getOrInsert) {
  ;(Map.prototype as any).getOrInsert = function (key: any, defaultValue: any) {
    if (this.has(key)) {
      return this.get(key)
    }
    this.set(key, defaultValue)
    return defaultValue
  }
}

if (!(Promise as any).withResolvers) {
  ;(Promise as any).withResolvers = function () {
    let resolve: any, reject: any
    const promise = new Promise((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }
}

import './index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
