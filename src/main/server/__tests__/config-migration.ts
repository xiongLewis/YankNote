import * as os from 'os'
import * as path from 'path'
import * as fs from 'fs-extra'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  backupConfigFile,
  ensureConfigSchemaUpgrade,
  listConfigBackups,
  migrateFromLegacy,
  restoreConfigBackup,
} from '../config-migration'
import { COMMUNITY_CONFIG_SCHEMA_VERSION } from '../../../share/community'

describe('config-migration module', () => {
  let tmpRoot = ''
  let legacyDir = ''
  let targetDir = ''
  let backupDir = ''

  beforeEach(async () => {
    tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'yn-ce-mig-'))
    legacyDir = path.join(tmpRoot, 'yank-note')
    targetDir = path.join(tmpRoot, 'yank-note-ce')
    backupDir = path.join(targetDir, 'backups')
    await fs.ensureDir(legacyDir)
    await fs.ensureDir(targetDir)
  })

  afterEach(async () => {
    await fs.remove(tmpRoot)
  })

  test('backs up, upgrades schema, and restores config files safely', async () => {
    const configFile = path.join(targetDir, 'config.json')
    await fs.writeJSON(configFile, { theme: 'dark', 'editor.font-size': 15 })

    const upgrade = ensureConfigSchemaUpgrade(configFile, backupDir)
    expect(upgrade.upgraded).toBe(true)
    expect(upgrade.backupFile).toBeTruthy()

    const upgraded = await fs.readJSON(configFile)
    expect(upgraded._ceSchemaVersion).toBe(COMMUNITY_CONFIG_SCHEMA_VERSION)
    expect(upgraded['updater.enabled']).toBe(false)
    expect(upgraded.theme).toBe('dark')

    // Second run is a no-op
    const second = ensureConfigSchemaUpgrade(configFile, backupDir)
    expect(second.upgraded).toBe(false)

    // Modify config and restore from backup
    await fs.writeJSON(configFile, { theme: 'monokai' })
    const backups = listConfigBackups(backupDir)
    expect(backups.length).toBeGreaterThanOrEqual(1)

    await restoreConfigBackup(backups[0].filename, configFile, backupDir)
    const restored = await fs.readJSON(configFile)
    expect(restored.theme).toBe('dark')
    expect(restored['editor.font-size']).toBe(15)
  })

  test('migrates legacy ~/yank-note data non-destructively without modifying legacy source', async () => {
    const legacyConfig = path.join(legacyDir, 'config.json')
    await fs.writeJSON(legacyConfig, {
      theme: 'dark',
      repositories: { notes: { name: 'notes', path: '/notes' } },
      license: 'should-not-copy',
      'updater.enabled': true,
    })
    await fs.ensureDir(path.join(legacyDir, 'themes'))
    await fs.writeFile(path.join(legacyDir, 'themes', 'custom.css'), 'body { color: teal; }')
    await fs.ensureDir(path.join(legacyDir, 'plugins'))
    await fs.writeFile(path.join(legacyDir, 'plugins', 'my-plugin.js'), 'console.log("hi")')

    const manualBackup = backupConfigFile(path.join(targetDir, 'config.json'), backupDir, 'empty')
    expect(manualBackup).toBeNull()

    const res = await migrateFromLegacy({
      includeConfig: true,
      includeThemes: true,
      includePlugins: true,
      includeHistories: false,
      includeExtensions: false,
    }, {
      legacyDir,
      userDir: targetDir,
      configFile: path.join(targetDir, 'config.json'),
      backupDir,
      themeDir: path.join(targetDir, 'themes'),
      historyDir: path.join(targetDir, 'histories'),
      pluginDir: path.join(targetDir, 'plugins'),
      extensionDir: path.join(targetDir, 'extensions'),
    })

    expect(res.migrated).toContain('config')
    expect(res.migrated).toContain('themes')
    expect(res.migrated).toContain('plugins')

    // Target config migrated cleanly, license excluded, updater disabled by default
    const migratedConfig = await fs.readJSON(path.join(targetDir, 'config.json'))
    expect(migratedConfig.theme).toBe('dark')
    expect(migratedConfig.repositories).toEqual({ notes: { name: 'notes', path: '/notes' } })
    expect(migratedConfig.license).toBeUndefined()
    expect(migratedConfig['updater.enabled']).toBe(false)
    expect(await fs.pathExists(path.join(targetDir, 'themes', 'custom.css'))).toBe(true)
    expect(await fs.pathExists(path.join(targetDir, 'plugins', 'my-plugin.js'))).toBe(true)

    // Legacy directory remains completely intact and unmodified
    const legacyAfter = await fs.readJSON(legacyConfig)
    expect(legacyAfter.license).toBe('should-not-copy')
    expect(legacyAfter['updater.enabled']).toBe(true)
  })
})
