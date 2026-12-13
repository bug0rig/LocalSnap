// Copy a PNG to the system clipboard without any third-party binaries beyond
// the ones already present on the desktop (wl-copy / xclip / osascript / PowerShell).
// On Wayland, xclip only owns the X11 (XWayland) clipboard, which native
// Wayland apps such as Zed may not read, so wl-copy is strongly preferred.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'

function hasCommand(command) {
  try {
    if (process.platform === 'win32') {
      return spawnSync('where', [command], { stdio: 'ignore' }).status === 0
    }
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

function result(ok, method, error) {
  return { ok, method, error: error ? String(error.message || error) : undefined }
}

/** Feed a PNG to a detached clipboard helper and report whether it started. */
function spawnImageHelper(command, args, png) {
  return new Promise(resolve => {
    let child
    try {
      child = spawn(command, args, { detached: true, stdio: ['pipe', 'ignore', 'ignore'] })
    } catch (error) {
      resolve(result(false, command, error))
      return
    }
    let settled = false
    let timer
    const finish = value => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    timer = setTimeout(() => finish(result(false, command, 'timed out')), 3000)
    timer.unref?.()
    child.once('error', error => finish(result(false, command, error)))
    // A helper may exit before reading the image (for example when the display
    // is unavailable). Without this listener the stream's EPIPE becomes an
    // unhandled 'error' event and takes the whole process down.
    child.stdin.on('error', error => finish(result(false, command, error)))
    child.once('spawn', () => {
      child.stdin.end(png, error => {
        if (error) finish(result(false, command, error))
        else {
          child.unref()
          finish(result(true, command))
        }
      })
    })
  })
}

async function copyLinux(png) {
  if (process.env.WAYLAND_DISPLAY && hasCommand('wl-copy')) {
    const copied = await spawnImageHelper('wl-copy', ['--type', 'image/png'], png)
    if (copied.ok) return copied
    // fall through to X11
  }

  if (process.env.DISPLAY && hasCommand('xclip')) {
    const copied = await spawnImageHelper(
      'xclip',
      ['-selection', 'clipboard', '-t', 'image/png', '-i'],
      png,
    )
    if (copied.ok && process.env.WAYLAND_DISPLAY) {
      return {
        ok: true,
        method: 'xclip (X11 only)',
        error:
          'Wayland apps may not see this clipboard. Install wl-clipboard (wl-copy) for reliable image copies.',
      }
    }
    return copied
  }

  const hint = process.env.WAYLAND_DISPLAY
    ? 'Install wl-clipboard (wl-copy) to copy images to the Wayland clipboard. ' +
      'The PNG was still saved to disk.'
    : 'Install wl-clipboard (Wayland) or xclip (X11) to copy images to the clipboard. ' +
      'The PNG was still saved to disk.'
  return result(false, null, hint)
}

async function copyMac(pngPath) {
  const escaped = pngPath.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  const script = `set the clipboard to (read (POSIX file "${escaped}") as \u00abclass PNGf\u00bb)`
  const child = spawnSync('osascript', ['-e', script], { timeout: 10000, encoding: 'utf8' })
  if (child.status === 0) return result(true, 'osascript')
  return result(false, 'osascript', child.stderr || 'osascript failed')
}

async function copyWindows(pngPath) {
  const scriptPath = path.join(
    os.tmpdir(),
    `localsnap-clipboard-${process.pid}-${Date.now()}.ps1`,
  )
  const escaped = pngPath.replace(/'/g, "''")
  const script = [
    'Add-Type -AssemblyName System.Windows.Forms',
    'Add-Type -AssemblyName System.Drawing',
    `$image = [System.Drawing.Image]::FromFile('${escaped}')`,
    '[System.Windows.Forms.Clipboard]::SetImage($image)',
    '$image.Dispose()',
  ].join('\r\n')
  try {
    fs.writeFileSync(scriptPath, script, 'utf8')
    const child = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      { timeout: 15000, encoding: 'utf8' },
    )
    if (child.status === 0) return result(true, 'powershell')
    return result(false, 'powershell', child.stderr || 'PowerShell failed')
  } catch (error) {
    return result(false, 'powershell', error)
  } finally {
    try {
      fs.unlinkSync(scriptPath)
    } catch {
      // ignore
    }
  }
}

/**
 * Put a PNG file on the system clipboard.
 * Never throws; returns { ok, method, error }.
 */
export async function copyPngToClipboard(pngPath) {
  try {
    if (!fs.existsSync(pngPath)) return result(false, null, 'PNG file does not exist')
    if (process.platform === 'darwin') return await copyMac(pngPath)
    if (process.platform === 'win32') return await copyWindows(pngPath)
    return await copyLinux(fs.readFileSync(pngPath))
  } catch (error) {
    return result(false, null, error)
  }
}

/** Open a file with the desktop's default image viewer. */
export function openFile(filePath) {
  try {
    const command =
      process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open'
    const child = spawn(command, [filePath], { detached: true, stdio: 'ignore' })
    child.unref()
    return true
  } catch {
    return false
  }
}
