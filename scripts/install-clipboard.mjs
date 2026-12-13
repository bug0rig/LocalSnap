// On Wayland, xclip only owns the X11 (XWayland) clipboard. Native Wayland
// apps such as Zed read the Wayland clipboard, so wl-copy is needed for image
// copies to actually work. Build wl-clipboard locally into ~/.local/bin.
// Nothing is installed system-wide and no binaries are downloaded.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const SOURCE = 'https://api.github.com/repos/bugaevc/wl-clipboard/tarball/v2.3.0'
const binDirectory = path.join(os.homedir(), '.local', 'bin')

function hasCommand(command) {
  return spawnSync('sh', ['-c', `command -v ${JSON.stringify(command)}`], {
    stdio: 'ignore',
    timeout: 2000,
  }).status === 0
}

function run(command, args, options = {}) {
  const child = spawnSync(command, args, { encoding: 'utf8', ...options })
  if (child.status !== 0) {
    const detail = (child.stderr || child.stdout || '').trim()
    throw new Error(`${command} ${args.join(' ')} failed${detail ? `: ${detail}` : ''}`)
  }
  return child
}

if (process.platform !== 'linux' || !process.env.WAYLAND_DISPLAY) {
  console.log('No Wayland session detected; wl-clipboard is not needed.')
  process.exit(0)
}

if (hasCommand('wl-copy')) {
  console.log(`wl-copy is already available (${spawnSync('sh', ['-c', 'command -v wl-copy'], { encoding: 'utf8' }).stdout.trim()}).`)
  process.exit(0)
}

const required = ['tar', 'meson', 'ninja', 'cc', 'wayland-scanner', 'pkg-config']
const missing = required.filter(command => !hasCommand(command))
if (missing.length) {
  console.error(
    `Cannot build wl-clipboard: missing ${missing.join(', ')}. ` +
      'Install wl-clipboard with your package manager instead.',
  )
  process.exit(1)
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'codesnap-wl-clipboard-'))
try {
  console.log('Downloading wl-clipboard source…')
  const response = await fetch(SOURCE, {
    headers: { 'user-agent': 'codesnap-local' },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`download failed with HTTP ${response.status}`)
  const archive = path.join(work, 'wl-clipboard.tar.gz')
  fs.writeFileSync(archive, Buffer.from(await response.arrayBuffer()))

  const source = path.join(work, 'src')
  fs.mkdirSync(source)
  run('tar', ['-xzf', archive, '-C', source, '--strip-components=1'])
  run('meson', ['setup', 'build'], { cwd: source })
  run('ninja', ['-C', 'build'], { cwd: source })

  fs.mkdirSync(binDirectory, { recursive: true })
  for (const name of ['wl-copy', 'wl-paste']) {
    const from = path.join(source, 'build', 'src', name)
    const to = path.join(binDirectory, name)
    fs.copyFileSync(from, to)
    fs.chmodSync(to, 0o755)
    console.log(`Installed ${to}`)
  }
} catch (error) {
  console.error(`wl-clipboard setup failed: ${error.message}`)
  console.error('Install wl-clipboard with your package manager, then re-run npm run install:zed.')
  process.exitCode = 1
} finally {
  fs.rmSync(work, { recursive: true, force: true })
}
