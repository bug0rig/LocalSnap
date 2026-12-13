// Local code-to-PNG renderer. SVG is generated directly, then rasterised with
// resvg. No browser, no network, no telemetry.

import fs from 'node:fs'
import path from 'node:path'
import { createHighlighterCore, createJavaScriptRegexEngine } from 'shiki'
import { Resvg } from '@resvg/resvg-js'
import {
  DEFAULT_THEME,
  THEME_MODULES,
  getTheme,
  listThemes,
  resolveThemeId,
} from './themes.js'
import { languageGrammars, listLanguages, resolveLanguage } from './languages.js'
import { isDark, mix, parseHex, pickAccent, toHex, toRgba } from './color.js'

export { getTheme, listThemes, listLanguages, resolveLanguage, resolveThemeId }

// JetBrains Mono metrics (unitsPerEm = 1000). The advance is only a fallback:
// other monospace fonts differ (Miracode is 0.667em, not 0.6em), so the real
// advance of the selected font is measured before laying out code.
const ADVANCE = 0.6
const ASCENT = 1.02
const DESCENT = 0.3

export const DEFAULT_OPTIONS = Object.freeze({
  theme: DEFAULT_THEME,
  fontFamily: 'JetBrains Mono',
  lang: 'text',
  title: '',
  startLine: 1,
  fontSize: 15,
  lineHeight: 1.55,
  padding: 48,
  codePaddingX: 26,
  codePaddingY: 22,
  radius: 12,
  scale: 2,
  showWindow: true,
  showTitle: true,
  showTrafficLights: true,
  showLineNumbers: true,
  showShadow: true,
  tabSize: 4,
  wrap: 0,
  background: 'auto',
  backgroundColor: null,
  backgroundFrom: null,
  backgroundTo: null,
  backgroundAngle: 135,
  watermark: null,
})

let fontDirectory = process.env.CODESNAP_FONT_DIR || null

/** Point the renderer at the directory containing the bundled JetBrains Mono files. */
export function configure(options = {}) {
  if (options.fontDir) fontDirectory = options.fontDir
}

function fontFiles() {
  const dir = fontDirectory || path.join(process.cwd(), 'src', 'core', 'fonts')
  const files = ['Regular', 'Bold', 'Italic', 'BoldItalic'].map(weight =>
    path.join(dir, `JetBrainsMono-${weight}.ttf`),
  )
  for (const file of files) {
    if (!fs.existsSync(file)) {
      throw new Error(
        `Bundled font not found: ${file}. Reinstall codesnap-local or set CODESNAP_FONT_DIR.`,
      )
    }
  }
  return files
}

const advanceCache = new Map()

function inkWidth(pixels, width, top, bottom) {
  let min = Infinity
  let max = -Infinity
  for (let y = top; y < bottom; y += 1) {
    const row = y * width * 4
    for (let x = 0; x < width; x += 1) {
      if (pixels[row + x * 4 + 3] > 8) {
        if (x < min) min = x
        if (x > max) max = x
      }
    }
  }
  return max >= min ? max - min + 1 : 0
}

/**
 * Measure the monospace advance (in em) of a font family by rendering one
 * glyph and a run of glyphs at a large size and comparing ink widths:
 * advance = (ink(run) - ink(one)) / (run.length - 1). This uses the same
 * font resolution as the final render, so editor fonts (e.g. Miracode at
 * 0.667em) lay out correctly instead of drifting at every token boundary.
 * Falls back to the JetBrains Mono advance when measurement fails.
 */
export function measureFontAdvance(fontFamily) {
  const family = String(fontFamily || '').trim() || DEFAULT_OPTIONS.fontFamily
  if (advanceCache.has(family)) return advanceCache.get(family)
  let advance = ADVANCE
  try {
    const size = 100
    const run = 'M'.repeat(16)
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="2200" height="430" viewBox="0 0 2200 430">` +
      `<text x="0" y="130" fill="#ffffff" font-family="${escapeXml(family)}" font-size="${size}">M</text>` +
      `<text x="0" y="330" fill="#ffffff" font-family="${escapeXml(family)}" font-size="${size}">${run}</text>` +
      `</svg>`
    const resvg = new Resvg(svg, {
      font: { fontFiles: fontFiles(), loadSystemFonts: true, defaultFontFamily: family },
      background: 'rgba(0,0,0,0)',
      logLevel: 'error',
    })
    const image = resvg.render()
    // Split halfway between the two baselines (130 and 330) so tall glyphs
    // from either probe never leak into the other's band.
    const single = inkWidth(image.pixels, image.width, 0, 230)
    const many = inkWidth(image.pixels, image.width, 230, image.height)
    if (single > 0 && many > single) {
      const measured = (many - single) / (run.length - 1) / size
      if (measured > 0.3 && measured < 1.2) advance = measured
    }
  } catch {
    advance = ADVANCE
  }
  advanceCache.set(family, advance)
  return advance
}

// Shiki expects a single highlighter instance. Grammars are loaded on demand,
// so the first capture stays cheap and long-running editor sessions do not leak
// one highlighter per language.
let highlighterPromise = null
const languagePromises = new Map()
const loadedGrammars = new Set()

function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: THEME_MODULES,
      langs: [],
      engine: createJavaScriptRegexEngine({ forgiving: true }),
    })
  }
  return highlighterPromise
}

function getLanguageHighlighter(language) {
  if (!languagePromises.has(language)) {
    languagePromises.set(
      language,
      (async () => {
        const grammars = languageGrammars(language)
        if (!grammars) return null
        const highlighter = await getHighlighter()
        const missing = grammars.filter(grammar => grammar?.name && !loadedGrammars.has(grammar.name))
        if (missing.length) {
          await highlighter.loadLanguage(...missing)
          for (const grammar of missing) loadedGrammars.add(grammar.name)
        }
        return highlighter
      })(),
    )
  }
  return languagePromises.get(language)
}

function clamp(value, min, max, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, n))
}

function bool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback
}

/** Accept a bundled theme id or a descriptor extracted from an editor. */
function resolveThemeValue(value) {
  if (value && typeof value === 'object' && value.registration) {
    return {
      id: value.id,
      label: value.label || value.id,
      type: value.type,
      bg: value.bg,
      fg: value.fg,
      theme: value.registration,
      registration: value.registration,
    }
  }
  return getTheme(value)
}

export function normalizeOptions(input = {}) {
  const options = { ...DEFAULT_OPTIONS, ...input }
  const theme = resolveThemeValue(options.theme)
  const background = String(options.background || 'auto').toLowerCase()

  let backgroundMode = 'auto'
  let backgroundColor = null
  const hexColor = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
  if (background === 'transparent' || background === 'none') backgroundMode = 'transparent'
  else if (background === 'custom' || options.backgroundFrom || options.backgroundTo) backgroundMode = 'custom'
  else if (background === 'solid' && hexColor.test(options.backgroundColor || '')) {
    backgroundMode = 'solid'
    backgroundColor = options.backgroundColor
  } else if (hexColor.test(background)) {
    backgroundMode = 'solid'
    backgroundColor = background
  }

  return {
    theme: theme.id,
    themeDescriptor: theme.registration
      ? {
          id: theme.id,
          label: theme.label,
          type: theme.type,
          bg: theme.bg,
          fg: theme.fg,
          registration: theme.registration,
        }
      : null,
    fontFamily: String(options.fontFamily || DEFAULT_OPTIONS.fontFamily).trim() || DEFAULT_OPTIONS.fontFamily,
    lang: options.lang || 'text',
    title: String(options.title || ''),
    startLine: Math.max(1, Math.round(Number(options.startLine) || 1)),
    fontSize: clamp(options.fontSize, 8, 48, 15),
    lineHeight: clamp(options.lineHeight, 1.2, 2.6, 1.55),
    padding: clamp(options.padding, 0, 240, 48),
    codePaddingX: clamp(options.codePaddingX, 0, 160, 26),
    codePaddingY: clamp(options.codePaddingY, 0, 160, 22),
    radius: clamp(options.radius, 0, 48, 12),
    scale: clamp(options.scale, 0.5, 4, 2),
    showWindow: bool(options.showWindow, true),
    showTitle: bool(options.showTitle, true),
    showTrafficLights: bool(options.showTrafficLights, true),
    showLineNumbers: bool(options.showLineNumbers, true),
    showShadow: bool(options.showShadow, true),
    tabSize: Math.round(clamp(options.tabSize, 1, 12, 4)),
    wrap: Math.round(clamp(options.wrap, 0, 500, 0)),
    background: backgroundMode,
    backgroundColor,
    backgroundFrom: options.backgroundFrom || null,
    backgroundTo: options.backgroundTo || null,
    backgroundAngle: clamp(options.backgroundAngle, 0, 360, 135),
    watermark: options.watermark ? String(options.watermark) : null,
  }
}

function normalizeCode(code) {
  let text = String(code ?? '')
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (text.endsWith('\n')) text = text.slice(0, -1)
  return text
}

function expandTabs(line, tabSize) {
  if (!line.includes('\t')) return line
  let out = ''
  let column = 0
  for (const char of line) {
    if (char === '\t') {
      const spaces = tabSize - (column % tabSize)
      out += ' '.repeat(spaces)
      column += spaces
    } else {
      out += char
      column += 1
    }
  }
  return out
}

function plainLines(lines, foreground) {
  return lines.map(line => (line ? [{ content: line, color: foreground, fontStyle: 0 }] : []))
}

function tokenLines(result) {
  const lines = []
  for (const row of result.tokens) {
    const current = []
    lines.push(current)
    for (const token of row) {
      if (!token || typeof token.content !== 'string' || token.content === '') continue
      const parts = token.content.split('\n')
      parts.forEach((part, index) => {
        if (index > 0) lines.push([])
        if (part === '') return
        lines[lines.length - 1].push({
          content: part,
          color: token.color,
          fontStyle: token.fontStyle || 0,
        })
      })
    }
  }
  return lines
}

async function highlight(code, lang, themeId, foreground) {
  const lines = code.split('\n')
  if (lang === 'text') return plainLines(lines, foreground)
  try {
    const highlighter = await getLanguageHighlighter(lang)
    if (!highlighter) return plainLines(lines, foreground)
    const result = highlighter.codeToTokens(code, { lang, theme: themeId })
    return tokenLines(result)
  } catch {
    return plainLines(lines, foreground)
  }
}

function buildRows(lines, wrap) {
  const rows = []
  lines.forEach((tokens, lineIndex) => {
    let pieces = []
    let columns = 0
    let firstRow = true
    const flush = () => {
      rows.push({ pieces, columns, lineIndex: firstRow ? lineIndex : null })
      pieces = []
      columns = 0
      firstRow = false
    }
    for (const token of tokens) {
      for (const char of token.content) {
        if (wrap > 0 && columns >= wrap) flush()
        const last = pieces[pieces.length - 1]
        if (last && last.color === token.color && last.fontStyle === token.fontStyle) {
          last.content += char
        } else {
          pieces.push({ content: char, color: token.color, fontStyle: token.fontStyle })
        }
        columns += 1
      }
    }
    rows.push({ pieces, columns, lineIndex: firstRow ? lineIndex : null })
  })
  return rows
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function gradientVector(angle) {
  // CSS-style angle: 0deg points up, 90deg points right.
  const radians = ((angle - 90) * Math.PI) / 180
  const dx = Math.cos(radians)
  const dy = Math.sin(radians)
  return {
    x1: 0.5 - dx / 2,
    y1: 0.5 - dy / 2,
    x2: 0.5 + dx / 2,
    y2: 0.5 + dy / 2,
  }
}

function truncateTitle(title, maxWidth, fontSize, advanceEm = ADVANCE) {
  const advance = advanceEm * fontSize
  const maxChars = Math.max(4, Math.floor(maxWidth / advance))
  const chars = [...title]
  if (chars.length <= maxChars) return title
  return chars.slice(0, maxChars - 1).join('') + '\u2026'
}

/**
 * Render code to a PNG.
 * @returns {Promise<{png: Buffer, svg: string, width: number, height: number, cssWidth: number, cssHeight: number, theme: string, lang: string, lineCount: number, startLine: number}>}
 */
export async function renderCode(input = {}) {
  const options = normalizeOptions(input)
  const theme = resolveThemeValue(options.themeDescriptor || options.theme)
  const code = normalizeCode(input.code)
  if (code.trim() === '') throw new Error('Nothing to capture.')

  const lang = resolveLanguage(input.lang || options.lang)
  const sourceLines = code
    .split('\n')
    .map(line => expandTabs(line.replace(/[ \t]+$/u, ''), options.tabSize))
  const highlighted = await highlight(
    sourceLines.join('\n'),
    lang,
    theme.registration || theme.id,
    theme.fg,
  )
  const rows = buildRows(highlighted, options.wrap)

  const maxColumns = Math.max(1, ...rows.map(row => row.columns))
  const lineCount = sourceLines.length
  const lastLineNumber = options.startLine + lineCount - 1
  const digits = options.showLineNumbers ? Math.max(2, String(lastLineNumber).length) : 0

  const advanceEm = measureFontAdvance(options.fontFamily)
  const advance = advanceEm * options.fontSize
  const lineHeight = options.fontSize * options.lineHeight
  const gutterGap = options.showLineNumbers ? 16 : 0
  const gutterWidth = digits * advance + gutterGap

  const titleBarHeight =
    options.showWindow && (options.showTitle || options.showTrafficLights)
      ? Math.max(34, Math.round(options.fontSize * 2.4))
      : 0

  const codeWidth = gutterWidth + maxColumns * advance
  const windowWidth = Math.max(260, Math.ceil(options.codePaddingX * 2 + codeWidth))
  const windowHeight = Math.max(
    96,
    Math.ceil(titleBarHeight + options.codePaddingY * 2 + rows.length * lineHeight),
  )
  const width = Math.ceil(windowWidth + options.padding * 2)
  const height = Math.ceil(windowHeight + options.padding * 2)

  if (width * options.scale > 16000 || height * options.scale > 16000) {
    throw new Error(
      `Image would be ${Math.round(width * options.scale)}x${Math.round(height * options.scale)}px, which is too large. ` +
        'Use --wrap to wrap long lines, or reduce --font-size/--scale.',
    )
  }

  const windowX = options.padding
  const windowY = options.padding
  const radius = Math.min(options.radius, windowWidth / 2, windowHeight / 2)
  const dark = theme.type === 'dark' || isDark(theme.bg)
  const border = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'
  const foreground = parseHex(theme.fg)
  const titleColor = toRgba(foreground, 0.55)
  const lineNumberColor = toRgba(foreground, 0.3)
  const baselineOffset =
    (lineHeight - (ASCENT + DESCENT) * options.fontSize) / 2 + ASCENT * options.fontSize

  const accent = pickAccent(theme.theme, dark ? '#7aa2f7' : '#0969da')
  let backgroundFrom = options.backgroundFrom
  let backgroundTo = options.backgroundTo
  if (!backgroundFrom) backgroundFrom = toHex(mix(theme.bg, accent, dark ? 0.13 : 0.1))
  if (!backgroundTo) backgroundTo = toHex(mix(theme.bg, '#000000', dark ? 0.22 : 0.06))

  const parts = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" shape-rendering="geometricPrecision">`,
  )

  const defs = ['<defs>']
  if (options.background !== 'transparent' && options.background !== 'solid') {
    const vector = gradientVector(options.backgroundAngle)
    defs.push(
      `<linearGradient id="cs-bg" x1="${vector.x1}" y1="${vector.y1}" x2="${vector.x2}" y2="${vector.y2}">` +
        `<stop offset="0" stop-color="${escapeXml(backgroundFrom)}"/>` +
        `<stop offset="1" stop-color="${escapeXml(backgroundTo)}"/>` +
        `</linearGradient>`,
    )
  }
  if (options.showShadow) {
    defs.push(
      `<filter id="cs-shadow" x="-30%" y="-30%" width="160%" height="180%">` +
        `<feDropShadow dx="0" dy="${Math.round(options.fontSize * 1.1)}" stdDeviation="${Math.round(options.fontSize * 1.5)}" flood-color="#000000" flood-opacity="${dark ? 0.45 : 0.22}"/>` +
        `</filter>`,
    )
  }
  defs.push('</defs>')
  parts.push(defs.join(''))

  if (options.background === 'transparent') {
    // transparent canvas
  } else if (options.background === 'solid') {
    parts.push(
      `<rect width="${width}" height="${height}" fill="${escapeXml(options.backgroundColor || backgroundFrom)}"/>`,
    )
  } else {
    parts.push(`<rect width="${width}" height="${height}" fill="url(#cs-bg)"/>`)
  }

  const windowRect = `<rect x="${windowX}" y="${windowY}" width="${windowWidth}" height="${windowHeight}" rx="${radius}" ry="${radius}" fill="${escapeXml(theme.bg)}" stroke="${border}" stroke-width="1"/>`
  if (options.showShadow) {
    parts.push(`<g filter="url(#cs-shadow)">${windowRect}</g>`)
  } else {
    parts.push(windowRect)
  }

  if (titleBarHeight > 0) {
    parts.push(
      `<line x1="${windowX}" y1="${windowY + titleBarHeight}" x2="${windowX + windowWidth}" y2="${windowY + titleBarHeight}" stroke="${border}" stroke-width="1"/>`,
    )
    const lightRadius = Math.max(4, options.fontSize * 0.36)
    const lightY = windowY + titleBarHeight / 2
    if (options.showTrafficLights) {
      const startX = windowX + Math.max(16, options.codePaddingX * 0.8)
      const gap = lightRadius * 3.6
      const colors = ['#ff5f57', '#febc2e', '#28c840']
      colors.forEach((color, index) => {
        parts.push(
          `<circle cx="${startX + index * gap}" cy="${lightY}" r="${lightRadius}" fill="${color}"/>`,
        )
      })
    }
    if (options.showTitle && options.title) {
      const titleSize = Math.max(11, Math.round(options.fontSize * 0.82))
      const title = truncateTitle(options.title, windowWidth - 150, titleSize, advanceEm)
      parts.push(
        `<text x="${windowX + windowWidth / 2}" y="${lightY + titleSize * 0.35}" fill="${titleColor}" font-family="${escapeXml(options.fontFamily)}" font-size="${titleSize}" text-anchor="middle">${escapeXml(title)}</text>`,
      )
    }
  }

  const codeX = windowX + options.codePaddingX + gutterWidth
  const firstBaseline = windowY + titleBarHeight + options.codePaddingY + baselineOffset

  rows.forEach((row, rowIndex) => {
    const baseline = firstBaseline + rowIndex * lineHeight
    if (options.showLineNumbers && row.lineIndex !== null) {
      const lineNumber = options.startLine + row.lineIndex
      parts.push(
        `<text x="${windowX + options.codePaddingX + digits * advance}" y="${baseline}" fill="${lineNumberColor}" font-family="${escapeXml(options.fontFamily)}" font-size="${options.fontSize}" text-anchor="end">${lineNumber}</text>`,
      )
    }
    let column = 0
    for (const piece of row.pieces) {
      const attributes = []
      if (piece.fontStyle & 1) attributes.push('font-style="italic"')
      if (piece.fontStyle & 2) attributes.push('font-weight="700"')
      if (piece.fontStyle & 4) attributes.push('text-decoration="underline"')
      parts.push(
        `<text x="${codeX + column * advance}" y="${baseline}" fill="${escapeXml(piece.color || theme.fg)}" font-family="${escapeXml(options.fontFamily)}" font-size="${options.fontSize}" xml:space="preserve" ${attributes.join(' ')}>${escapeXml(piece.content)}</text>`,
      )
      column += [...piece.content].length
    }
  })

  if (options.watermark) {
    const size = Math.max(9, options.fontSize * 0.68)
    parts.push(
      `<text x="${windowX + windowWidth - options.codePaddingX}" y="${windowY + windowHeight - Math.max(8, options.codePaddingY * 0.4)}" fill="${toRgba(foreground, 0.32)}" font-family="${escapeXml(options.fontFamily)}" font-size="${size}" text-anchor="end">${escapeXml(options.watermark)}</text>`,
    )
  }

  parts.push('</svg>')
  const svg = parts.join('')

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: options.scale },
    font: {
      fontFiles: fontFiles(),
      loadSystemFonts: true,
      defaultFontFamily: options.fontFamily,
    },
    background: 'rgba(0,0,0,0)',
    logLevel: 'error',
  })
  const image = resvg.render()
  const png = image.asPng()

  return {
    png,
    svg,
    width: image.width,
    height: image.height,
    cssWidth: width,
    cssHeight: height,
    theme: theme.id,
    themeLabel: theme.label,
    themeDescriptor: options.themeDescriptor,
    lang,
    lineCount,
    startLine: options.startLine,
    options,
  }
}
