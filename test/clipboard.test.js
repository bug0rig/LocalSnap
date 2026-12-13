import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modulePath = path.join(root, 'src', 'core', 'clipboard.js')

function fakeHelperDirectory(directory, scripts) {
  fs.symlinkSync('/bin/sh', path.join(directory, 'sh'))
  for (const [name, body] of Object.entries(scripts)) {
    const file = path.join(directory, name)
    fs.writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 })
  }
  return directory
}

function copy(pngPath, env) {
  const script =
    `import { copyPngToClipboard } from ${JSON.stringify(modulePath)}; ` +
    `process.stdout.write(JSON.stringify(await copyPngToClipboard(${JSON.stringify(pngPath)})))`
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 15000,
  })
  assert.equal(result.status, 0, result.stderr)
  return JSON.parse(result.stdout)
}

test('Wayland uses wl-copy when it is available', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-copy-'))
  try {
    const helpers = path.join(directory, 'bin')
    fs.mkdirSync(helpers)
    fakeHelperDirectory(helpers, { 'wl-copy': 'cat >/dev/null', xclip: 'cat >/dev/null' })
    const png = path.join(directory, 'shot.png')
    fs.writeFileSync(png, 'fake png')

    const result = copy(png, {
      PATH: helpers,
      WAYLAND_DISPLAY: 'wayland-99',
      DISPLAY: ':0',
    })
    assert.equal(result.ok, true)
    assert.equal(result.method, 'wl-copy')
    assert.equal(result.error, undefined)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('X11 fallback on Wayland reports that the copy may not be visible', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-copy-'))
  try {
    const helpers = path.join(directory, 'bin')
    fs.mkdirSync(helpers)
    fakeHelperDirectory(helpers, { xclip: 'cat >/dev/null' })
    const png = path.join(directory, 'shot.png')
    fs.writeFileSync(png, 'fake png')

    const result = copy(png, {
      PATH: helpers,
      WAYLAND_DISPLAY: 'wayland-99',
      DISPLAY: ':0',
    })
    assert.equal(result.ok, true)
    assert.equal(result.method, 'xclip (X11 only)')
    assert.match(result.error, /wl-clipboard/)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('missing clipboard helpers produce a clear error', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-copy-'))
  try {
    const png = path.join(directory, 'shot.png')
    fs.writeFileSync(png, 'fake png')
    const result = copy(png, {
      PATH: path.join(directory, 'empty'),
      WAYLAND_DISPLAY: 'wayland-99',
      DISPLAY: '',
    })
    assert.equal(result.ok, false)
    assert.match(result.error, /Install wl-clipboard/)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
