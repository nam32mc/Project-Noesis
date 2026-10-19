import { safeStorage } from 'electron'
import { getMeta, setMeta, deleteMeta } from '../db/meta-repo'
import { AppException } from './errors'

export function saveKey(plain: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new AppException('INTERNAL', 'Hệ điều hành không hỗ trợ mã hoá khoá.')
  }
  setMeta('gemini_key_enc', safeStorage.encryptString(plain.trim()).toString('base64'))
}

export function loadKey(): string | null {
  const b64 = getMeta('gemini_key_enc')
  if (!b64) return null
  try {
    return safeStorage.decryptString(Buffer.from(b64, 'base64'))
  } catch {
    return null
  }
}

export function clearKey(): void {
  deleteMeta('gemini_key_enc')
}

export function hasKey(): boolean {
  return loadKey() !== null
}
