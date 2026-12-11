import * as path from 'path'
import * as fs from 'fs-extra'
import {
  CONFIG_BACKUP_DIR,
  CONFIG_FILE,
  HISTORY_DIR,
  LEGACY_USER_DIR,
  USER_DIR,
  USER_EXTENSION_DIR,
  USER_PLUGIN_DIR,
  USER_THEME_DIR,
} from '../constant'
import { COMMUNITY_CONFIG_SCHEMA_VERSION } from '../../share/community'

const MAX_BACKUPS = 20

export interface BackupEntry {
  filename: string
  path: string
  mtimeMs: number
  size: number
}

export interface MigrationStatus {
  userDir: string
  legacyDir: string
  legacyExists: boolean
  legacyItems: {
    config: boolean
    themes: boolean
    histories: boolean
    plugins: boolean
    extensions: boolean
  }
  backups: BackupEntry[]
  schemaVersion: number
}

export interface MigrationOptions {
  includeConfig?: boolean
  includeThemes?: boolean
  includeHistories?: boolean
  includePlugins?: boolean
  includeExtensions?: boolean
}

export interface MigrationResult {
  migrated: string[]
  backupFile: string | null
  legacyDir: string
  targetDir: string
}

function formatBackupTimestamp (date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${String(date.getMilliseconds()).padStart(3, '0')}`
}

export function listConfigBackups (backupDir = CONFIG_BACKUP_DIR): BackupEntry[] {
  if (!fs.existsSync(backupDir)) {
    return []
  }

  return fs.readdirSync(backupDir)
    .filter(name => /^config-.*\.json$/.test(name))
    .map(filename => {
      const fullPath = path.join(backupDir, filename)
      const stat = fs.statSync(fullPath)
      return {
        filename,
        path: fullPath,
        mtimeMs: stat.mtimeMs,
        size: stat.size,
      }
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
}

export function backupConfigFile (
  configFile = CONFIG_FILE,
  backupDir = CONFIG_BACKUP_DIR,
  reason = 'auto'
): string | null {
  if (!fs.existsSync(configFile)) {
    return null
  }

  fs.ensureDirSync(backupDir)
  const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'auto'
  const filename = `config-${formatBackupTimestamp()}-${safeReason}.json`
  const target = path.join(backupDir, filename)
  fs.copyFileSync(configFile, target)

  const backups = listConfigBackups(backupDir)
  if (backups.length > MAX_BACKUPS) {
    backups.slice(MAX_BACKUPS).forEach(entry => {
      fs.removeSync(entry.path)
    })
  }

  return filename
}

export function ensureConfigSchemaUpgrade (
  configFile = CONFIG_FILE,
  backupDir = CONFIG_BACKUP_DIR
): { upgraded: boolean; backupFile: string | null } {
  if (!fs.existsSync(configFile)) {
    return { upgraded: false, backupFile: null }
  }

  try {
    const raw = fs.readJSONSync(configFile)
    const currentVersion = typeof raw?._ceSchemaVersion === 'number' ? raw._ceSchemaVersion : 1
    if (currentVersion >= COMMUNITY_CONFIG_SCHEMA_VERSION) {
      return { upgraded: false, backupFile: null }
    }

    const backupFile = backupConfigFile(configFile, backupDir, `pre-v${COMMUNITY_CONFIG_SCHEMA_VERSION}`)
    const upgraded = {
      ...raw,
      _ceSchemaVersion: COMMUNITY_CONFIG_SCHEMA_VERSION,
      'updater.enabled': typeof raw['updater.enabled'] === 'boolean' ? raw['updater.enabled'] : false,
    }
    fs.writeJsonSync(configFile, upgraded, { spaces: 2 })
    return { upgraded: true, backupFile }
  } catch (error) {
    console.error('Failed to upgrade config schema:', error)
    return { upgraded: false, backupFile: null }
  }
}

export function getMigrationStatus (
  opts: {
    userDir?: string
    legacyDir?: string
    configFile?: string
    backupDir?: string
  } = {}
): MigrationStatus {
  const userDir = opts.userDir || USER_DIR
  const legacyDir = opts.legacyDir || LEGACY_USER_DIR
  const configFile = opts.configFile || CONFIG_FILE
  const backupDir = opts.backupDir || CONFIG_BACKUP_DIR

  const legacyExists = path.resolve(userDir) !== path.resolve(legacyDir) && fs.existsSync(legacyDir)
  let schemaVersion = COMMUNITY_CONFIG_SCHEMA_VERSION
  if (fs.existsSync(configFile)) {
    try {
      const parsed = fs.readJSONSync(configFile)
      schemaVersion = typeof parsed?._ceSchemaVersion === 'number' ? parsed._ceSchemaVersion : 1
    } catch {
      schemaVersion = 1
    }
  }

  return {
    userDir,
    legacyDir,
    legacyExists,
    legacyItems: {
      config: legacyExists && fs.existsSync(path.join(legacyDir, 'config.json')),
      themes: legacyExists && fs.existsSync(path.join(legacyDir, 'themes')),
      histories: legacyExists && fs.existsSync(path.join(legacyDir, 'histories')),
      plugins: legacyExists && fs.existsSync(path.join(legacyDir, 'plugins')),
      extensions: legacyExists && fs.existsSync(path.join(legacyDir, 'extensions')),
    },
    backups: listConfigBackups(backupDir),
    schemaVersion,
  }
}

export async function migrateFromLegacy (
  options: MigrationOptions = {},
  dirs: {
    userDir?: string
    legacyDir?: string
    configFile?: string
    backupDir?: string
    themeDir?: string
    historyDir?: string
    pluginDir?: string
    extensionDir?: string
  } = {}
): Promise<MigrationResult> {
  const userDir = dirs.userDir || USER_DIR
  const legacyDir = dirs.legacyDir || LEGACY_USER_DIR
  const configFile = dirs.configFile || CONFIG_FILE
  const backupDir = dirs.backupDir || CONFIG_BACKUP_DIR
  const themeDir = dirs.themeDir || USER_THEME_DIR
  const historyDir = dirs.historyDir || HISTORY_DIR
  const pluginDir = dirs.pluginDir || USER_PLUGIN_DIR
  const extensionDir = dirs.extensionDir || USER_EXTENSION_DIR

  if (path.resolve(userDir) === path.resolve(legacyDir)) {
    throw new Error('Target directory is the same as legacy directory')
  }

  if (!fs.existsSync(legacyDir)) {
    throw new Error(`Legacy directory does not exist: ${legacyDir}`)
  }

  const {
    includeConfig = true,
    includeThemes = true,
    includeHistories = true,
    includePlugins = true,
    includeExtensions = false,
  } = options

  const migrated: string[] = []
  const backupFile = backupConfigFile(configFile, backupDir, 'pre-migration')

  if (includeConfig) {
    const legacyConfigFile = path.join(legacyDir, 'config.json')
    if (fs.existsSync(legacyConfigFile)) {
      const legacyConfig = await fs.readJSON(legacyConfigFile)
      const safeLegacyConfig = { ...(legacyConfig || {}) }
      delete safeLegacyConfig.license
      const currentConfig = fs.existsSync(configFile) ? await fs.readJSON(configFile) : {}
      const merged = {
        ...safeLegacyConfig,
        ...currentConfig,
        repos: Array.isArray(currentConfig.repos) && currentConfig.repos.length > 0
          ? currentConfig.repos
          : (safeLegacyConfig.repos || []),
        'updater.enabled': false,
        _ceSchemaVersion: COMMUNITY_CONFIG_SCHEMA_VERSION,
      }
      await fs.ensureFile(configFile)
      await fs.writeJson(configFile, merged, { spaces: 2 })
      migrated.push('config')
    }
  }

  const copyDirIfPresent = async (sub: string, target: string, label: string) => {
    const src = path.join(legacyDir, sub)
    if (await fs.pathExists(src)) {
      await fs.ensureDir(target)
      await fs.copy(src, target, { overwrite: false, errorOnExist: false })
      migrated.push(label)
    }
  }

  if (includeThemes) await copyDirIfPresent('themes', themeDir, 'themes')
  if (includeHistories) await copyDirIfPresent('histories', historyDir, 'histories')
  if (includePlugins) await copyDirIfPresent('plugins', pluginDir, 'plugins')
  if (includeExtensions) await copyDirIfPresent('extensions', extensionDir, 'extensions')

  return {
    migrated,
    backupFile,
    legacyDir,
    targetDir: userDir,
  }
}

export async function restoreConfigBackup (
  filename: string,
  configFile = CONFIG_FILE,
  backupDir = CONFIG_BACKUP_DIR
): Promise<{ restored: string; safetyBackup: string | null }> {
  const safeName = path.basename(filename)
  if (!safeName || safeName !== filename || !/^config-.*\.json$/.test(safeName)) {
    throw new Error('Invalid backup filename')
  }

  const sourcePath = path.join(backupDir, safeName)
  if (!(await fs.pathExists(sourcePath))) {
    throw new Error(`Backup file not found: ${safeName}`)
  }

  const data = await fs.readJSON(sourcePath)
  const safetyBackup = backupConfigFile(configFile, backupDir, 'pre-restore')
  await fs.ensureFile(configFile)
  await fs.writeJson(configFile, data, { spaces: 2 })

  return { restored: safeName, safetyBackup }
}
