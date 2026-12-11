import * as crypto from 'crypto'
import * as os from 'os'
import * as path from 'path'
import * as fs from 'fs-extra'
import { SECRETS_FILE, USER_DIR } from '../constant'

interface SecretEntry {
  method: 'safeStorage' | 'aes-256-gcm'
  payload: string
  iv?: string
  tag?: string
  updatedAt: number
}

type SecretStore = Record<string, SecretEntry>

function getElectronSafeStorage (): {
  isEncryptionAvailable: () => boolean
  encryptString: (plainText: string) => Buffer
  decryptString: (encrypted: Buffer) => string
} | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron')
    if (electron?.safeStorage && typeof electron.safeStorage.isEncryptionAvailable === 'function') {
      return electron.safeStorage
    }
  } catch {
    // Running outside Electron (e.g., tests or CLI)
  }
  return null
}

function getFallbackKey (filePath: string): Buffer {
  const user = (() => {
    try {
      return os.userInfo().username
    } catch {
      return 'local-user'
    }
  })()
  const seed = `${os.hostname()}:${user}:${USER_DIR}:${path.resolve(filePath)}`
  return crypto.scryptSync(seed, 'yank-note-ce-local-secret-salt-v1', 32)
}

function encryptValue (plainText: string, filePath: string): SecretEntry {
  const safeStorage = getElectronSafeStorage()
  if (safeStorage?.isEncryptionAvailable()) {
    const buf = safeStorage.encryptString(plainText)
    return {
      method: 'safeStorage',
      payload: buf.toString('base64'),
      updatedAt: Date.now(),
    }
  }

  const key = getFallbackKey(filePath)
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return {
    method: 'aes-256-gcm',
    payload: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    updatedAt: Date.now(),
  }
}

function decryptValue (entry: SecretEntry, filePath: string): string {
  if (entry.method === 'safeStorage') {
    const safeStorage = getElectronSafeStorage()
    if (!safeStorage?.isEncryptionAvailable()) {
      throw new Error('OS safeStorage is unavailable to decrypt stored key')
    }
    return safeStorage.decryptString(Buffer.from(entry.payload, 'base64'))
  }

  if (!entry.iv || !entry.tag) {
    throw new Error('Corrupted secret entry')
  }

  const key = getFallbackKey(filePath)
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(entry.iv, 'base64'))
  decipher.setAuthTag(Buffer.from(entry.tag, 'base64'))
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(entry.payload, 'base64')),
    decipher.final(),
  ])
  return decrypted.toString('utf8')
}

function readStore (filePath: string): SecretStore {
  if (!fs.existsSync(filePath)) {
    return {}
  }
  try {
    const data = fs.readJSONSync(filePath)
    return data && typeof data === 'object' ? data : {}
  } catch {
    return {}
  }
}

function writeStore (store: SecretStore, filePath: string) {
  fs.ensureDirSync(path.dirname(filePath))
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 })
}

export function maskSecret (plainText: string): string {
  const trimmed = plainText.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}****`
  }
  return `${trimmed.slice(0, 4)}****${trimmed.slice(-4)}`
}

export function setSecret (name: string, value: string, filePath = SECRETS_FILE): { configured: boolean; masked: string } {
  const store = readStore(filePath)
  const trimmed = (value || '').trim()
  if (!trimmed) {
    delete store[name]
    writeStore(store, filePath)
    return { configured: false, masked: '' }
  }
  store[name] = encryptValue(trimmed, filePath)
  writeStore(store, filePath)
  return { configured: true, masked: maskSecret(trimmed) }
}

export function getSecret (name: string, filePath = SECRETS_FILE): string {
  const store = readStore(filePath)
  const entry = store[name]
  if (!entry) return ''
  try {
    return decryptValue(entry, filePath)
  } catch {
    return ''
  }
}

export function deleteSecret (name: string, filePath = SECRETS_FILE): void {
  const store = readStore(filePath)
  if (name in store) {
    delete store[name]
    writeStore(store, filePath)
  }
}

export function getSecretStatus (name: string, filePath = SECRETS_FILE): { configured: boolean; masked: string } {
  const val = getSecret(name, filePath)
  return {
    configured: !!val,
    masked: maskSecret(val),
  }
}
