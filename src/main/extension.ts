import * as path from 'path'
import * as fs from 'fs-extra'
import { request } from 'undici'
import { unzip } from 'zlib'
import tar from 'tar-stream'
import AdmZip from 'adm-zip'
import { USER_EXTENSION_DIR } from './constant'
import { getAction } from './action'
import { Readable } from 'stream'
import config from './config'

const RE_EXTENSION_ID = /^[@$a-z0-9-_]+$/

const configKey = 'extensions'

let abortcontroller: AbortController | null = null

function getExtensionPath (id: string) {
  const dir = id.replace(/\//g, '$')

  if (!RE_EXTENSION_ID.test(dir)) {
    throw new Error('Invalid extension id')
  }

  return path.join(USER_EXTENSION_DIR, dir)
}

export function dirnameToId (dirname: string) {
  return dirname.replace(/\$/g, '/')
}

async function checkDirectory (dirPath: string) {
  if (!(await fs.lstat(dirPath)).isDirectory()) {
    throw new Error('Extension path is not a directory')
  }
}

function isPathInside (baseDir: string, targetPath: string) {
  const resolvedBase = path.resolve(baseDir)
  const resolvedTarget = path.resolve(targetPath)
  return resolvedTarget === resolvedBase || resolvedTarget.startsWith(resolvedBase + path.sep)
}

function changeExtensionConfig (id: string, val: { enabled: boolean }) {
  const extensions = config.get(configKey, {}) || {}
  extensions[id] = { ...extensions[id], ...val }
  config.set(configKey, extensions)
}

async function extractTarGzBuffer (buffer: Buffer | ArrayBuffer, destDir: string, stripLeadingPackage = false) {
  await new Promise<void>((resolve, reject) => {
    unzip(Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer), (err, data) => {
      if (err) {
        reject(err)
        return
      }

      const extract = tar.extract()

      extract.on('entry', (header, stream, next) => {
        const normalizedName = header.name.replace(/\\/g, '/')
        if (normalizedName.split('/').includes('..')) {
          console.log('[extension] invalid file name', header.name)
          stream.resume()
          next()
          return
        }

        const relName = stripLeadingPackage ? normalizedName.replace(/^package\/?/, '') : normalizedName
        const filePath = path.resolve(destDir, relName)

        if (!isPathInside(destDir, filePath)) {
          console.log('[extension] blocked path traversal entry', header.name)
          stream.resume()
          next()
          return
        }

        if (header.type === 'file') {
          fs.ensureFile(filePath).then(() => {
            const fileStream = fs.createWriteStream(filePath)
            fileStream.on('error', reject)
            stream.pipe(fileStream)
            stream.on('end', next)
          }).catch(reject)
        } else {
          stream.resume()
          next()
        }
      })

      extract.on('finish', () => {
        resolve()
      })

      extract.on('error', reject)

      Readable.from(data).on('error', reject).pipe(extract)
    })
  })
}

async function extractZipFile (zipPath: string, destDir: string) {
  const zip = new AdmZip(zipPath)
  const entries = zip.getEntries()
  for (const entry of entries) {
    const normalizedName = entry.entryName.replace(/\\/g, '/')
    if (!normalizedName || normalizedName.split('/').includes('..')) {
      throw new Error(`Unsafe archive entry: ${entry.entryName}`)
    }
    const targetPath = path.resolve(destDir, normalizedName)
    if (!isPathInside(destDir, targetPath)) {
      throw new Error(`Archive entry escapes target directory: ${entry.entryName}`)
    }
    if (entry.isDirectory) {
      await fs.ensureDir(targetPath)
    } else {
      await fs.ensureFile(targetPath)
      await fs.writeFile(targetPath, entry.getData())
    }
  }
}

async function resolveExtensionRoot (stagingDir: string): Promise<string> {
  if (await fs.pathExists(path.join(stagingDir, 'package.json'))) {
    return stagingDir
  }

  const entries = (await fs.readdir(stagingDir, { withFileTypes: true }))
    .filter(e => e.isDirectory() && e.name !== '__MACOSX' && !e.name.startsWith('.'))

  if (entries.length === 1) {
    const nested = path.join(stagingDir, entries[0].name)
    if (await fs.pathExists(path.join(nested, 'package.json'))) {
      return nested
    }
  }

  throw new Error('Invalid extension package: package.json not found')
}

export async function list () {
  const list = (await fs.readdir(USER_EXTENSION_DIR, { withFileTypes: true }))
    .filter(x => (x.isDirectory() || x.isSymbolicLink()) && RE_EXTENSION_ID.test(x.name))

  const extensionsSettings = config.get(configKey, {})

  Object.keys(extensionsSettings).forEach(key => {
    if (!list.some(x => dirnameToId(x.name) === key)) {
      delete extensionsSettings[key]
    }
  })

  config.set(configKey, extensionsSettings)

  return list.map(x => {
    const id = dirnameToId(x.name)
    const ext = extensionsSettings[id]
    return { id, enabled: (ext && ext.enabled), isDev: x.isSymbolicLink() }
  })
}

export async function install (id: string, url: string) {
  console.log('[extension] install', id, url)

  if (abortcontroller) {
    throw new Error('Another extension is being installed')
  }

  const extensionPath = getExtensionPath(id)
  const tempExtensionPath = `${extensionPath}.tmp-${Date.now()}`
  const backupExtensionPath = `${extensionPath}.backup-${Date.now()}`
  const exists = await fs.pathExists(extensionPath)
  if (exists) {
    console.log('[extension] already installed. upgrade:', id)
    await checkDirectory(extensionPath)
  }

  const dispatcher = await getAction('get-proxy-dispatcher')(url)
  try {
    abortcontroller = new AbortController()
    const res = await request(url, { dispatcher, signal: abortcontroller.signal, maxRedirections: 3 })
    const body = await res.body.arrayBuffer()

    await extractTarGzBuffer(body, tempExtensionPath, true)

    if (exists) {
      await fs.move(extensionPath, backupExtensionPath)
    }

    try {
      await fs.move(tempExtensionPath, extensionPath, { overwrite: true })
      await fs.remove(backupExtensionPath)
    } catch (error) {
      if (exists && await fs.pathExists(backupExtensionPath)) {
        await fs.move(backupExtensionPath, extensionPath, { overwrite: true })
      }
      throw error
    }
  } catch (error) {
    await fs.remove(tempExtensionPath)
    throw error
  } finally {
    abortcontroller = null
  }
}

export async function installLocal (sourcePath: string) {
  if (!sourcePath || typeof sourcePath !== 'string') {
    throw new Error('Invalid local extension path')
  }

  const resolvedSource = path.resolve(sourcePath)
  if (!(await fs.pathExists(resolvedSource))) {
    throw new Error(`Extension source not found: ${resolvedSource}`)
  }

  await fs.ensureDir(USER_EXTENSION_DIR)
  const stagingDir = path.join(USER_EXTENSION_DIR, `.local-install-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
  await fs.ensureDir(stagingDir)

  try {
    const stat = await fs.stat(resolvedSource)
    if (stat.isDirectory()) {
      await fs.copy(resolvedSource, stagingDir, {
        filter: (src) => path.basename(src) !== '.git',
      })
    } else if (/\.zip$/i.test(resolvedSource)) {
      await extractZipFile(resolvedSource, stagingDir)
    } else if (/\.(tgz|tar\.gz)$/i.test(resolvedSource)) {
      const buf = await fs.readFile(resolvedSource)
      await extractTarGzBuffer(buf, stagingDir, false)
    } else {
      throw new Error('Unsupported extension package format. Use a directory, .tgz, .tar.gz, or .zip file.')
    }

    const extensionRoot = await resolveExtensionRoot(stagingDir)
    const pkg = await fs.readJSON(path.join(extensionRoot, 'package.json'))
    const id = typeof pkg?.name === 'string' ? pkg.name.trim() : ''
    if (!id) {
      throw new Error('Extension package.json is missing a valid "name" field')
    }

    const extensionPath = getExtensionPath(id)
    const backupExtensionPath = `${extensionPath}.backup-${Date.now()}`
    const exists = await fs.pathExists(extensionPath)
    if (exists) {
      await checkDirectory(extensionPath)
      await fs.move(extensionPath, backupExtensionPath)
    }

    try {
      await fs.move(extensionRoot, extensionPath, { overwrite: true })
      await fs.remove(backupExtensionPath)
    } catch (error) {
      if (exists && await fs.pathExists(backupExtensionPath)) {
        await fs.move(backupExtensionPath, extensionPath, { overwrite: true })
      }
      throw error
    }

    changeExtensionConfig(id, { enabled: true })

    return {
      id,
      version: typeof pkg?.version === 'string' ? pkg.version : '',
      displayName: typeof pkg?.displayName === 'string' ? pkg.displayName : id,
    }
  } finally {
    await fs.remove(stagingDir).catch(() => {})
  }
}

export async function abortInstallation () {
  console.log('[extension] abort installation')

  if (abortcontroller) {
    abortcontroller.abort()
    abortcontroller = null
  }
}

export async function uninstall (id: string) {
  const extensionPath = getExtensionPath(id)
  if (await fs.pathExists(extensionPath)) {
    await checkDirectory(extensionPath)
    await fs.remove(extensionPath)
  }
}

export async function enable (id: string) {
  changeExtensionConfig(id, { enabled: true })
}

export async function disable (id: string) {
  changeExtensionConfig(id, { enabled: false })
}
