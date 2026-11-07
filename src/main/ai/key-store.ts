import { safeStorage } from 'electron'
import { getMeta, setMeta, deleteMeta } from '../db/meta-repo'
import { AppException } from './errors'

function getMetaKey(provider?: string): string {
  return provider === 'openrouter' ? 'openrouter_key_enc' : 'gemini_key_enc'
}

export function saveKey(plain: string, provider?: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new AppException('INTERNAL', 'Hệ điều hành không hỗ trợ mã hoá khoá.')
  }
  const metaKey = getMetaKey(provider)
  setMeta(metaKey, safeStorage.encryptString(plain.trim()).toString('base64'))
}

export function loadKey(provider?: string): string | null {
  const metaKey = getMetaKey(provider)
  const b64 = getMeta(metaKey)
  if (!b64) return null
  try {
    return safeStorage.decryptString(Buffer.from(b64, 'base64'))
  } catch {
    return null
  }
}

export function clearKey(provider?: string): void {
  deleteMeta(getMetaKey(provider))
}

export function hasKey(provider?: string): boolean {
  return loadKey(provider) !== null
}

export function saveOpenRouterKey(plain: string): void {
  saveKey(plain, 'openrouter')
}

export function loadOpenRouterKey(): string | null {
  return loadKey('openrouter')
}

export function clearOpenRouterKey(): void {
  clearKey('openrouter')
}

export function hasOpenRouterKey(): boolean {
  return hasKey('openrouter')
}
