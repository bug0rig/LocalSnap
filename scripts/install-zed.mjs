import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseJsonc } from './jsonc.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const home = os.homedir()
const configRoot = process.env.XDG_CONFIG_HOME || path.join(home, '.config')
const zedDirectory = path.join(configRoot, 'zed')
const tasksPath = path.join(zedDirectory, 'tasks.json')
const keymapPath = path.join(zedDirectory, 'keymap.json')
const binDirectory = path.join(home, '.local', 'bin')

function hasCommand(command) {
  try {
    return (
      spawnSync('sh', ['-c', `command -v ${JSON.stringify(command)}`], {
        stdio: 'ignore',
        timeout: 2000,
      }).status === 0
    )
  } catch {
    return false
  }
}

function stamp() {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

function backup(file) {
  if (!fs.existsSync(file)) return null
  const target = `${file}.bak-${stamp()}`
  fs.copyFileSync(file, target)
  return target
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

function installBinary() {
  const built = path.join(root, 'dist', 'localsnap.cjs')
  if (!fs.existsSync(built)) {
    console.error('dist/localsnap.cjs is missing. Run `npm run build` first.')
    process.exit(1)
  }
  fs.mkdirSync(binDirectory, { recursive: true })

  if (process.platform === 'win32') {
    const wrapper = path.join(binDirectory, 'localsnap.cmd')
    const backupFile = backup(wrapper)
    fs.writeFileSync(wrapper, `@echo off\r\nnode "${built}" %*\r\n`, 'utf8')
    return { command: 'localsnap', wrapper, backup: backupFile }
  }

  const link = path.join(binDirectory, 'localsnap')
  const target = path.join(root, 'bin', 'localsnap')
  let backupFile = null
  try {
    const stat = fs.lstatSync(link)
    if (!stat.isSymbolicLink()) {
      backupFile = backup(link)
      fs.rmSync(link, { force: true })
    } else if (fs.readlinkSync(link) === target) {
      fs.chmodSync(target, 0o755)
      return { command: 'localsnap', wrapper: link, backup: null }
    } else {
      fs.rmSync(link, { force: true })
    }
  } catch {
    // link does not exist
  }
  fs.symlinkSync(target, link)
  fs.chmodSync(target, 0o755)
  return { command: 'localsnap', wrapper: link, backup: backupFile }
}

function installTasks(command) {
  const template = JSON.parse(fs.readFileSync(path.join(root, 'zed', 'tasks.json'), 'utf8'))
  for (const task of template) task.command = command

  let existing = []
  if (fs.existsSync(tasksPath)) {
    const raw = fs.readFileSync(tasksPath, 'utf8')
    if (raw.trim() !== '') {
      try {
        existing = parseJsonc(raw)
      } catch (error) {
        throw new Error(`Could not parse ${tasksPath}: ${error.message}`)
      }
    }
  }
  if (!Array.isArray(existing)) throw new Error(`${tasksPath} is not a JSON array.`)

  const kept = existing.filter(task => {
    const label = String(task?.label || '')
    // Drop our own tasks before re-adding them. "CodeSnap:" was the old name.
    return !label.startsWith('LocalSnap:') && !label.startsWith('CodeSnap:')
  })
  const backupFile = backup(tasksPath)
  writeJson(tasksPath, [...kept, ...template])
  return { count: template.length, backup: backupFile }
}

function installKeymap() {
  const template = JSON.parse(fs.readFileSync(path.join(root, 'zed', 'keymap.json'), 'utf8'))
  const bindings = template[0].bindings

  let keymap = []
  if (fs.existsSync(keymapPath)) {
    const raw = fs.readFileSync(keymapPath, 'utf8')
    if (raw.trim() !== '') {
      try {
        keymap = parseJsonc(raw)
      } catch (error) {
        throw new Error(`Could not parse ${keymapPath}: ${error.message}`)
      }
    }
  }
  if (!Array.isArray(keymap)) throw new Error(`${keymapPath} is not a JSON array.`)

  // Remove bindings that point at the pre-rename "CodeSnap:" tasks so the
  // keys can be rebound to LocalSnap below.
  for (const entry of keymap) {
    if (!entry || typeof entry !== 'object') continue
    if (!entry.bindings || typeof entry.bindings !== 'object') continue
    for (const [key, value] of Object.entries(entry.bindings)) {
      if (JSON.stringify(value).includes('CodeSnap:')) delete entry.bindings[key]
    }
  }

  const alreadyBound = new Set()
  for (const entry of keymap) {
    if (entry && typeof entry === 'object' && entry.bindings && typeof entry.bindings === 'object') {
      for (const key of Object.keys(entry.bindings)) {
        if (Object.prototype.hasOwnProperty.call(bindings, key)) alreadyBound.add(key)
      }
    }
  }

  const toAdd = Object.fromEntries(
    Object.entries(bindings).filter(([key]) => !alreadyBound.has(key)),
  )
  if (Object.keys(toAdd).length === 0) {
    return { added: [], skipped: [...alreadyBound], backup: null }
  }

  let workspaceEntry = keymap.find(
    entry =>
      entry &&
      entry.context === 'Workspace' &&
      entry.bindings &&
      typeof entry.bindings === 'object' &&
      !Array.isArray(entry.bindings),
  )
  if (!workspaceEntry) {
    workspaceEntry = { context: 'Workspace', bindings: {} }
    keymap.push(workspaceEntry)
  }
  Object.assign(workspaceEntry.bindings, toAdd)

  const backupFile = backup(keymapPath)
  writeJson(keymapPath, keymap)
  return { added: Object.keys(toAdd), skipped: [...alreadyBound], backup: backupFile }
}

const binary = installBinary()
console.log(`Binary   ${binary.wrapper}${binary.backup ? ` (backup: ${binary.backup})` : ''}`)

if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY && !hasCommand('wl-copy')) {
  console.warn(
    'Clipboard Wayland session detected without wl-copy. Image copies may not be visible ' +
      'to Zed. Run `npm run install:clipboard` to build wl-clipboard locally.',
  )
}

const pathEntries = (process.env.PATH || '').split(path.delimiter)
if (!pathEntries.includes(binDirectory)) {
  console.warn(
    `Note: ${binDirectory} is not on PATH. The installed task uses an absolute path, so this is fine.`,
  )
}

try {
  const tasks = installTasks(binary.command)
  console.log(
    `Tasks    ${tasks.count} LocalSnap tasks in ${tasksPath}${tasks.backup ? ` (backup: ${tasks.backup})` : ''}`,
  )
} catch (error) {
  console.error(`Tasks: ${error.message}`)
  process.exitCode = 1
}

try {
  const keymap = installKeymap()
  if (keymap.added.length > 0) {
    console.log(
      `Keymap   ${keymap.added.join(', ')} in ${keymapPath}${keymap.backup ? ` (backup: ${keymap.backup})` : ''}`,
    )
  } else {
    console.log('Keymap   already bound; left untouched.')
  }
  if (keymap.skipped.length > 0) {
    console.log(`         existing bindings kept: ${keymap.skipped.join(', ')}`)
  }
} catch (error) {
  console.error(`Keymap: ${error.message}`)
  process.exitCode = 1
}

console.log('Done. Restart Zed if the tasks or key bindings do not appear.')
