// Extract the visual settings (theme colours, font, sizes) from the editor the
// screenshot is taken in. Everything is read from local config files; nothing
// is uploaded or downloaded.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseJsonc } from './jsonc.mjs'

const COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

function color(value, fallback = null) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return COLOR.test(trimmed) ? trimmed : fallback
}

function slug(value) {
  return (
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'editor'
  )
}

function readJson(file) {
  try {
    return parseJsonc(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function jsonFiles(directory) {
  if (!directory || !fs.existsSync(directory)) return []
  try {
    return fs
      .readdirSync(directory, { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
      .map(entry => path.join(directory, entry.name))
  } catch {
    return []
  }
}

/** VS Code font families are comma separated CSS-style lists. */
function firstFontFamily(value) {
  if (typeof value !== 'string') return null
  const quoted = value.match(/["']([^"']+)["']/)
  const family = (quoted ? quoted[1] : value.split(',')[0]).trim()
  return family || null
}

function shikiFontStyle(entry) {
  const parts = []
  const style = String(entry?.font_style || entry?.fontStyle || '').toLowerCase()
  if (style.includes('italic')) parts.push('italic')
  const weight = entry?.font_weight ?? entry?.fontWeight
  if (weight === 'bold' || weight === 700 || Number(weight) >= 600) parts.push('bold')
  const text = String(entry?.font_style || '').toLowerCase()
  if (text.includes('underline')) parts.push('underline')
  return parts.join(' ') || null
}

function themeDescriptor({ name, label, type, bg, fg, tokenColors }) {
  const appearance = type === 'light' ? 'light' : 'dark'
  const id = `editor-${slug(name || label)}`
  const settings = [
    { settings: { foreground: fg, background: bg } },
    ...(tokenColors || []).filter(Boolean),
  ]
  return {
    id,
    label: label || name || 'Editor theme',
    type: appearance,
    bg,
    fg,
    registration: {
      name: id,
      type: appearance,
      colors: { 'editor.background': bg, 'editor.foreground': fg },
      settings,
    },
  }
}

// Zed's syntax keys are semantic; map them to the TextMate scopes used by the
// bundled grammars so the extracted colours actually land on tokens.
const ZED_SCOPES = {
  comment: ['comment', 'punctuation.definition.comment'],
  'comment.doc': ['comment.block.documentation', 'comment.line.documentation'],
  keyword: ['keyword', 'storage', 'storage.type', 'storage.modifier'],
  operator: ['keyword.operator'],
  string: ['string'],
  'string.regex': ['string.regexp'],
  'string.escape': ['constant.character.escape'],
  number: ['constant.numeric'],
  boolean: ['constant.language.boolean'],
  constant: ['constant.language'],
  function: ['entity.name.function', 'support.function'],
  type: ['entity.name.type', 'support.type', 'entity.name.class'],
  variable: ['variable'],
  'variable.parameter': ['variable.parameter'],
  'variable.special': ['variable.language'],
  property: ['variable.other.property', 'support.type.property-name'],
  punctuation: ['punctuation'],
  'punctuation.bracket': ['punctuation.definition.begin', 'punctuation.definition.end'],
  'punctuation.delimiter': ['punctuation.separator', 'punctuation.terminator'],
  'punctuation.special': ['punctuation.definition.entity'],
  tag: ['entity.name.tag', 'support.class.component'],
  emphasis: ['markup.italic'],
  link: ['markup.underline.link'],
}

function zedTokenColors(syntax) {
  const rules = []
  for (const [key, entry] of Object.entries(syntax || {})) {
    const scopes = ZED_SCOPES[key]
    if (!scopes || !entry || typeof entry !== 'object') continue
    const foreground = color(entry.color)
    const fontStyle = shikiFontStyle(entry)
    if (!foreground && !fontStyle) continue
    rules.push({
      scope: scopes,
      settings: {
        ...(foreground ? { foreground } : {}),
        ...(fontStyle ? { fontStyle } : {}),
      },
    })
  }
  return rules
}

function zedConfigDirectory() {
  return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'zed')
}

function zedThemeFiles() {
  const config = zedConfigDirectory()
  const data = path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'zed')
  const files = [...jsonFiles(path.join(config, 'themes'))]
  const installed = path.join(data, 'extensions', 'installed')
  try {
    for (const entry of fs.readdirSync(installed, { withFileTypes: true })) {
      if (entry.isDirectory()) files.push(...jsonFiles(path.join(installed, entry.name, 'themes')))
    }
  } catch {
    // no installed extensions
  }
  return files
}

function findZedTheme(name) {
  if (!name) return null
  const wanted = String(name).toLowerCase()
  for (const file of zedThemeFiles()) {
    const raw = readJson(file)
    if (!raw) continue
    const themes = Array.isArray(raw.themes) ? raw.themes : [raw]
    for (const theme of themes) {
      if (!theme || String(theme.name || raw.name || '').toLowerCase() !== wanted) continue
      const style = theme.style || {}
      const type = theme.appearance || raw.appearance || 'dark'
      const bg = color(style['editor.background'] || style.background || style['panel.background'])
      const fg = color(style['editor.foreground'] || style.text || style.foreground)
      if (!bg) continue
      return themeDescriptor({
        name: theme.name || raw.name,
        label: theme.name || raw.name,
        type,
        bg,
        fg: fg || (type === 'light' ? '#383a42' : '#d4d4d4'),
        tokenColors: zedTokenColors(style.syntax),
      })
    }
  }
  return null
}

const ZED_LINE_HEIGHTS = {
  compact: 1.3,
  standard: 1.4,
  comfortable: 1.5,
  relaxed: 1.7,
}

/** Read ~/.config/zed/settings.json and resolve the selected theme. */
export function readZedEditorSettings() {
  const settings = readJson(path.join(zedConfigDirectory(), 'settings.json'))
  if (!settings) return null

  let themeName = null
  if (typeof settings.theme === 'string') themeName = settings.theme
  else if (settings.theme && typeof settings.theme === 'object') {
    const mode = String(settings.theme.mode || 'dark').toLowerCase()
    themeName = settings.theme[mode === 'light' ? 'light' : 'dark'] || settings.theme.dark
  }

  const configuredHeight = settings.buffer_line_height
  const lineHeight =
    typeof configuredHeight === 'string'
      ? ZED_LINE_HEIGHTS[configuredHeight.toLowerCase()]
      : Number(configuredHeight)

  return {
    editor: 'zed',
    themeName,
    theme: findZedTheme(themeName),
    fontFamily: firstFontFamily(settings.buffer_font_family),
    fontSize: Number(settings.buffer_font_size),
    lineHeight: Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : undefined,
    tabSize: Number(settings.tab_size || settings.editor?.tab_size),
  }
}

function vscodeConfigFiles() {
  const home = os.homedir()
  const config = process.env.XDG_CONFIG_HOME || path.join(home, '.config')
  return ['Code', 'Code - OSS', 'VSCodium', 'Cursor', 'Windsurf'].map(name =>
    path.join(config, name, 'User', 'settings.json'),
  )
}

function vscodeExtensionDirectories() {
  const home = os.homedir()
  return [
    path.join(home, '.vscode', 'extensions'),
    path.join(home, '.vscode-oss', 'extensions'),
    path.join(home, '.vscode-server', 'extensions'),
    path.join(home, '.cursor', 'extensions'),
    path.join(home, '.windsurf', 'extensions'),
    '/opt/code/resources/app/extensions',
    '/usr/share/code/resources/app/extensions',
    '/usr/share/codium/resources/app/extensions',
  ]
}

const vscodeThemeCache = new Map()

function readVscodeThemeFile(file, seen = new Set()) {
  if (seen.has(file)) return null
  seen.add(file)
  const raw = readJson(file)
  if (!raw) return null
  // `include` is relative to the theme file itself, not the extension root.
  const base = raw.include
    ? readVscodeThemeFile(path.resolve(path.dirname(file), raw.include), seen) || {}
    : {}
  return {
    name: raw.name || base.name,
    colors: { ...(base.colors || {}), ...(raw.colors || {}) },
    tokenColors: [...(base.tokenColors || base.settings || []), ...(raw.tokenColors || raw.settings || [])],
  }
}

function findVscodeTheme(name, extensionDirectories = vscodeExtensionDirectories()) {
  if (!name) return null
  const wanted = String(name).toLowerCase()
  const cacheKey = `${wanted}\u0000${extensionDirectories.join('\u0000')}`
  if (vscodeThemeCache.has(cacheKey)) return vscodeThemeCache.get(cacheKey)
  let result = null
  for (const extensions of extensionDirectories) {
    let packages
    try {
      packages = fs.readdirSync(extensions, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .map(entry => path.join(extensions, entry.name, 'package.json'))
    } catch {
      continue
    }
    for (const packageFile of packages) {
      const manifest = readJson(packageFile)
      const themes = manifest?.contributes?.themes
      if (!Array.isArray(themes)) continue
      const nls = readJson(path.join(path.dirname(packageFile), 'package.nls.json')) || {}
      for (const theme of themes) {
        const label = String(theme.label || '').replace(/^%(.+)%$/, (_, key) => nls[key] || key)
        const matches =
          String(theme.id || '').toLowerCase() === wanted ||
          label.toLowerCase() === wanted ||
          String(theme.label || '').toLowerCase() === wanted
        if (!matches || !theme.path) continue
        const loaded = readVscodeThemeFile(path.resolve(path.dirname(packageFile), theme.path))
        if (!loaded) continue
        const uiTheme = String(theme.uiTheme || '').toLowerCase()
        // `vs` is VS Code's light theme; `vs-dark` is dark.
        const type = uiTheme === 'vs' || uiTheme.includes('light') ? 'light' : 'dark'
        const bg = color(loaded.colors?.['editor.background'])
        if (!bg) continue
        result = themeDescriptor({
          name: loaded.name || label,
          label,
          type,
          bg,
          fg: color(loaded.colors?.['editor.foreground']) || (type === 'light' ? '#383a42' : '#d4d4d4'),
          tokenColors: loaded.tokenColors,
        })
        break
      }
      if (result) break
    }
    if (result) break
  }
  vscodeThemeCache.set(cacheKey, result)
  return result
}

/**
 * Read VS Code settings. Pass `get(key, fallback)` to use the extension API;
 * without it, settings.json files on disk are used (for the standalone CLI).
 */
export function readVscodeEditorSettings({ get, extensionDirs } = {}) {
  let settings = null
  if (typeof get === 'function') {
    settings = {
      theme: get('workbench.colorTheme'),
      fontFamily: get('editor.fontFamily'),
      fontSize: get('editor.fontSize'),
      lineHeight: get('editor.lineHeight'),
      tabSize: get('editor.tabSize'),
    }
  } else {
    for (const file of vscodeConfigFiles()) {
      const value = readJson(file)
      if (value) {
        settings = value
        break
      }
    }
  }
  if (!settings) return null

  const themeName = settings.theme || settings.workbench?.colorTheme || settings['workbench.colorTheme']
  const configuredFont = settings.fontFamily || settings['editor.fontFamily']
  const fontSize = Number(settings.fontSize ?? settings['editor.fontSize'])
  const configuredHeight = Number(settings.lineHeight ?? settings['editor.lineHeight'])
  const lineHeight =
    Number.isFinite(configuredHeight) && configuredHeight > 0
      ? configuredHeight > 8 && Number.isFinite(fontSize) && fontSize > 0
        ? configuredHeight / fontSize
        : configuredHeight
      : undefined

  return {
    editor: 'vscode',
    themeName,
    theme: findVscodeTheme(themeName, extensionDirs),
    fontFamily: firstFontFamily(configuredFont),
    fontSize: Number.isFinite(fontSize) && fontSize > 0 ? fontSize : undefined,
    lineHeight: Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : undefined,
    tabSize: Number(settings.tabSize ?? settings['editor.tabSize']) || undefined,
  }
}

/** Read settings from a named editor. Returns null when unavailable. */
export function readEditorSettings(editor) {
  if (editor === 'zed') return readZedEditorSettings()
  if (editor === 'vscode') return readVscodeEditorSettings()
  return null
}
