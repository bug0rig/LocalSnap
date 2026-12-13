#!/usr/bin/env node
// Command line front-end used by the Zed task and by anyone who wants a PNG
// from a shell. Everything runs locally.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { copyPngToClipboard, openFile } from './core/clipboard.js'
import { readEditorSettings } from './core/editor.js'
import {
  configure,
  listLanguages,
  listThemes,
  renderCode,
  resolveLanguage,
} from './core/render.js'

const VERSION = '0.1.0'

// Piping into `head` should not produce an EPIPE stack trace.
for (const stream of [process.stdout, process.stderr]) {
  stream.on('error', error => {
    if (error && error.code === 'EPIPE') process.exit(0)
    throw error
  })
}

const here = typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'src')
const fontDirectory = fs.existsSync(path.join(here, 'fonts'))
  ? path.join(here, 'fonts')
  : path.join(here, 'core', 'fonts')
configure({ fontDir: process.env.CODESNAP_FONT_DIR || fontDirectory })

const VALUE_FLAGS = new Set([
  'file',
  'lines',
  'line',
  'text',
  'lang',
  'title',
  'editor',
  'font-family',
  'out',
  'scale',
  'theme',
  'font-size',
  'line-height',
  'padding',
  'code-padding',
  'radius',
  'wrap',
  'tab-size',
  'bg',
  'bg-from',
  'bg-to',
  'bg-angle',
  'watermark',
])

const BOOLEAN_FLAGS = new Set([
  'stdin',
  'zed',
  'whole-file',
  'no-window',
  'no-title',
  'no-traffic-lights',
  'no-line-numbers',
  'no-shadow',
  'no-clipboard',
  'require-clipboard',
  'open',
  'quiet',
  'print-path',
  'list-themes',
  'list-languages',
  'help',
  'version',
])

const HELP = `codesnap-local ${VERSION} — fully local code screenshots

Usage:
  codesnap-local --file <path> [--lines 10-30] [options]
  codesnap-local --stdin --lang rust [options] < main.rs
  codesnap-local --zed [options]          # for the Zed task
  codesnap-local --text 'const x = 1' --lang js

Input:
  --file <path>          Read code from a file
  --lines <a-b>          Line range in --file (1-based, inclusive)
  --line <n>             A single line in --file
  --stdin                Read code from stdin
  --zed                  Read ZED_FILE / ZED_SELECTED_TEXT / ZED_LANGUAGE
  --whole-file           With --zed, ignore the selection
  --text <code>          Inline code
  --lang <id>            Language id (default: infer from the file extension)
  --title <text>         Window title (default: file name)

Editor settings:
  --editor <zed|vscode>  Use that editor's theme, font and sizes
  --font-family <name>   Override the detected font family
  With --zed, Zed settings are used automatically.

Output:
  --out <path|dir>       Output PNG, or a directory (default: ~/.cache/codesnap-local)
  --no-clipboard         Do not put the PNG on the clipboard
  --require-clipboard    Exit with code 2 if the clipboard copy fails
  --open                 Open the PNG in the default viewer
  --print-path           Print only the output path (good for scripts)
  --quiet                Suppress status messages

Appearance:
  --theme <id>           Theme (default: github-dark; see --list-themes)
  --scale <n>            Pixel density (default: 2)
  --font-size <px>       (default: 15)
  --line-height <n>      (default: 1.55)
  --padding <px>         Space around the window (default: 48)
  --code-padding <px>    Space inside the window (default: 26)
  --radius <px>          Window corner radius (default: 12)
  --wrap <cols>          Wrap lines at N columns (default: off)
  --tab-size <n>         (default: 4)
  --bg <auto|transparent|#hex>
  --bg-from <#hex>       Custom gradient start
  --bg-to <#hex>         Custom gradient end
  --bg-angle <deg>       (default: 135)
  --no-window            Hide the window frame
  --no-title             Hide the title
  --no-traffic-lights    Hide the macOS-style dots
  --no-line-numbers      Hide line numbers
  --no-shadow            Hide the drop shadow
  --watermark <text>     Small text in the bottom-right corner

Other:
  --list-themes          Print available themes
  --list-languages       Print bundled languages
  --help                 Show this help
  --version              Show the version
`

function parseArgs(argv) {
  const opts = {}
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (!argument.startsWith('--')) {
      throw new Error(`Unexpected argument: ${argument}`)
    }
    let name = argument.slice(2)
    let value
    const equals = name.indexOf('=')
    if (equals !== -1) {
      value = name.slice(equals + 1)
      name = name.slice(0, equals)
    }
    if (VALUE_FLAGS.has(name)) {
      if (value === undefined) {
        index += 1
        value = argv[index]
      }
      if (value === undefined) throw new Error(`Missing value for --${name}`)
      opts[name] = value
    } else if (BOOLEAN_FLAGS.has(name)) {
      opts[name] = value === undefined ? true : value !== 'false'
    } else {
      throw new Error(`Unknown option: --${name}`)
    }
  }
  return opts
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let data = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', chunk => {
      data += chunk
    })
    process.stdin.on('end', () => resolve(data))
    process.stdin.on('error', reject)
  })
}

const EXTENSIONS = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'tsx',
  json: 'json',
  jsonc: 'jsonc',
  json5: 'json',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'sass',
  less: 'less',
  py: 'python',
  pyw: 'python',
  rs: 'rust',
  go: 'go',
  java: 'java',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  cs: 'csharp',
  sh: 'shellscript',
  bash: 'shellscript',
  zsh: 'shellscript',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  md: 'markdown',
  markdown: 'markdown',
  mdx: 'mdx',
  sql: 'sql',
  php: 'php',
  rb: 'ruby',
  kt: 'kotlin',
  kts: 'kotlin',
  swift: 'swift',
  lua: 'lua',
  glsl: 'glsl',
  vert: 'glsl',
  frag: 'glsl',
  geom: 'glsl',
  comp: 'glsl',
  xml: 'xml',
  svg: 'xml',
  diff: 'diff',
  patch: 'diff',
  ini: 'ini',
  cfg: 'ini',
  conf: 'ini',
  properties: 'ini',
  env: 'ini',
  ps1: 'powershell',
  psm1: 'powershell',
  vue: 'vue',
  svelte: 'svelte',
  zig: 'zig',
  hs: 'haskell',
  ex: 'elixir',
  exs: 'elixir',
  dart: 'dart',
  r: 'r',
  scala: 'scala',
  clj: 'clojure',
  cljs: 'clojure',
  cljc: 'clojure',
  nim: 'nim',
  asm: 'asm',
  s: 'asm',
  tex: 'tex',
  graphql: 'graphql',
  gql: 'graphql',
  prisma: 'prisma',
  groovy: 'groovy',
  m: 'objective-c',
  mm: 'objective-c',
  pl: 'perl',
  pm: 'perl',
  jl: 'julia',
  ml: 'ocaml',
  mli: 'ocaml',
  fs: 'fsharp',
  fsx: 'fsharp',
  erl: 'erlang',
  hrl: 'erlang',
  nix: 'nix',
  proto: 'proto',
  http: 'http',
  csv: 'csv',
  astro: 'astro',
  gd: 'gdscript',
}

function languageFromFile(file) {
  if (!file) return 'text'
  const base = path.basename(file).toLowerCase()
  if (base === 'dockerfile' || base.startsWith('dockerfile.')) return 'docker'
  if (base === 'makefile' || base === 'gnumakefile') return 'make'
  const extension = path.extname(base).slice(1)
  return EXTENSIONS[extension] || 'text'
}

function parseRange(value) {
  const match = String(value).trim().match(/^(\d+)(?:\s*[-:]\s*(\d+))?$/)
  if (!match) throw new Error(`Invalid line range: ${value}. Use 10-20 or 10.`)
  const start = Number(match[1])
  const end = match[2] === undefined ? start : Number(match[2])
  if (start < 1 || end < start) throw new Error(`Invalid line range: ${value}`)
  return { start, end }
}

function findSelectionStart(file, selection) {
  if (!file) return 1
  try {
    const source = fs.readFileSync(file, 'utf8')
    let index = source.indexOf(selection)
    if (index === -1) {
      const normalized = source.replace(/\r\n?/g, '\n')
      const normalizedSelection = selection.replace(/\r\n?/g, '\n')
      index = normalized.indexOf(normalizedSelection)
      if (index !== -1) return normalized.slice(0, index).split('\n').length
    } else {
      return source.slice(0, index).split('\n').length
    }
    const firstLine = selection.split('\n')[0].trim()
    const row = Number(process.env.ZED_ROW)
    if (Number.isFinite(row) && firstLine) {
      const sourceLines = source.replace(/\r\n?/g, '\n').split('\n')
      for (const candidate of [row, row + 1]) {
        const line = sourceLines[candidate - 1]
        if (line !== undefined && line.includes(firstLine)) return candidate
      }
    }
  } catch {
    // fall through
  }
  return 1
}

function resolveZed(opts) {
  const file = process.env.ZED_FILE || ''
  const selection = process.env.ZED_SELECTED_TEXT || ''
  const zedLanguage = process.env.ZED_LANGUAGE || ''
  const useSelection = !opts['whole-file'] && selection.trim() !== ''

  let code
  let startLine = 1
  let title
  if (useSelection) {
    code = selection
    startLine = findSelectionStart(file, selection)
    title = file ? path.basename(file) : 'selection'
  } else if (file) {
    code = fs.readFileSync(file, 'utf8')
    title = path.basename(file)
  } else if (!process.stdin.isTTY) {
    return readStdin().then(text => ({
      code: text,
      lang: opts.lang || resolveLanguage(zedLanguage) || 'text',
      title: opts.title || 'selection',
      startLine: 1,
    }))
  } else {
    throw new Error(
      'Zed did not provide a file or selection. Open a file or select some code, then run the task again.',
    )
  }

  return {
    code,
    lang: opts.lang || resolveLanguage(zedLanguage || languageFromFile(file)),
    title: opts.title || title,
    startLine,
  }
}

function resolveFile(opts) {
  const file = path.resolve(opts.file.replace(/^~(?=$|\/)/, os.homedir()))
  const source = fs.readFileSync(file, 'utf8')
  let code = source
  let startLine = 1
  if (opts.line !== undefined) {
    const line = Number(opts.line)
    if (!Number.isFinite(line) || line < 1) throw new Error(`Invalid line: ${opts.line}`)
    code = source.split(/\r?\n/)[line - 1] || ''
    startLine = line
  } else if (opts.lines !== undefined) {
    const range = parseRange(opts.lines)
    const lines = source.split(/\r?\n/)
    code = lines.slice(range.start - 1, range.end).join('\n')
    startLine = range.start
  }
  return {
    code,
    lang: opts.lang || languageFromFile(file),
    title: opts.title || path.basename(file),
    startLine,
  }
}

function defaultOutputDirectory() {
  const base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache')
  return path.join(base, 'codesnap-local')
}

function timestamp() {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

function uniquePath(directory) {
  const base = path.join(directory, `codesnap-${timestamp()}`)
  let candidate = `${base}.png`
  let counter = 2
  while (fs.existsSync(candidate)) {
    candidate = `${base}-${counter}.png`
    counter += 1
  }
  return candidate
}

function resolveOutputPath(output) {
  if (!output) {
    const directory = defaultOutputDirectory()
    fs.mkdirSync(directory, { recursive: true })
    return uniquePath(directory)
  }
  const expanded = output.replace(/^~(?=$|\/)/, os.homedir())
  const absolute = path.resolve(expanded)
  if (fs.existsSync(absolute) && fs.statSync(absolute).isDirectory()) {
    return uniquePath(absolute)
  }
  if (absolute.endsWith(path.sep)) {
    fs.mkdirSync(absolute, { recursive: true })
    return uniquePath(absolute)
  }
  if (path.extname(absolute).toLowerCase() === '.png') {
    fs.mkdirSync(path.dirname(absolute), { recursive: true })
    return absolute
  }
  fs.mkdirSync(absolute, { recursive: true })
  return uniquePath(absolute)
}

function numberOrUndefined(value) {
  if (value === undefined) return undefined
  const n = Number(value)
  if (!Number.isFinite(n)) throw new Error(`Expected a number, got: ${value}`)
  return n
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))

  if (opts.help) {
    process.stdout.write(HELP)
    return
  }
  if (opts.version) {
    process.stdout.write(`${VERSION}\n`)
    return
  }
  if (opts['list-themes']) {
    for (const theme of listThemes()) {
      process.stdout.write(`${theme.id.padEnd(28)} ${theme.label} (${theme.type})\n`)
    }
    return
  }
  if (opts['list-languages']) {
    for (const language of listLanguages()) {
      process.stdout.write(`${language.id.padEnd(20)} ${language.label}\n`)
    }
    return
  }

  let input
  if (opts.text !== undefined) {
    input = {
      code: opts.text,
      lang: opts.lang || 'text',
      title: opts.title || 'snippet',
      startLine: 1,
    }
  } else if (opts.zed) {
    input = await resolveZed(opts)
  } else if (opts.file) {
    input = resolveFile(opts)
  } else if (opts.stdin || !process.stdin.isTTY) {
    input = {
      code: await readStdin(),
      lang: opts.lang || 'text',
      title: opts.title || 'snippet',
      startLine: 1,
    }
  } else {
    throw new Error('No input. Use --file, --stdin, --text, or --zed. See --help.')
  }

  const editorName = opts.editor || (opts.zed ? 'zed' : null)
  let editorSettings = null
  if (editorName) {
    try {
      editorSettings = readEditorSettings(editorName)
    } catch {
      editorSettings = null
    }
  }
  const explicit = key => Object.prototype.hasOwnProperty.call(opts, key)

  const background = opts.bg
  const renderOptions = {
    code: input.code,
    lang: input.lang,
    title: input.title,
    startLine: input.startLine,
    theme: opts.theme || editorSettings?.theme || undefined,
    fontFamily: opts['font-family'] || editorSettings?.fontFamily || undefined,
    scale: numberOrUndefined(opts.scale),
    fontSize: explicit('font-size')
      ? numberOrUndefined(opts['font-size'])
      : editorSettings?.fontSize,
    lineHeight: explicit('line-height')
      ? numberOrUndefined(opts['line-height'])
      : editorSettings?.lineHeight,
    padding: numberOrUndefined(opts.padding),
    codePaddingX: numberOrUndefined(opts['code-padding']),
    codePaddingY: numberOrUndefined(opts['code-padding']),
    radius: numberOrUndefined(opts.radius),
    wrap: numberOrUndefined(opts.wrap),
    tabSize: explicit('tab-size') ? numberOrUndefined(opts['tab-size']) : editorSettings?.tabSize,
    background: background === undefined ? undefined : background,
    backgroundFrom: opts['bg-from'],
    backgroundTo: opts['bg-to'],
    backgroundAngle: numberOrUndefined(opts['bg-angle']),
    watermark: opts.watermark,
    showWindow: opts['no-window'] ? false : undefined,
    showTitle: opts['no-title'] ? false : undefined,
    showTrafficLights: opts['no-traffic-lights'] ? false : undefined,
    showLineNumbers: opts['no-line-numbers'] ? false : undefined,
    showShadow: opts['no-shadow'] ? false : undefined,
  }

  const result = await renderCode(renderOptions)
  const outputPath = resolveOutputPath(opts.out)
  fs.writeFileSync(outputPath, result.png)

  let clipboard = { ok: false }
  if (!opts['no-clipboard']) {
    clipboard = await copyPngToClipboard(outputPath)
  }

  if (opts.open) openFile(outputPath)

  if (opts['print-path']) {
    process.stdout.write(`${outputPath}\n`)
  } else if (!opts.quiet) {
    if (editorSettings) {
      process.stdout.write(
        `Editor: theme ${result.themeLabel} · font ${result.options.fontFamily}\n`,
      )
    }
    process.stdout.write(`Saved ${outputPath} (${result.width}x${result.height})\n`)
    if (clipboard.ok) {
      process.stdout.write(`Copied to clipboard (${clipboard.method})\n`)
      if (clipboard.error) process.stderr.write(`Clipboard: ${clipboard.error}\n`)
    } else if (!opts['no-clipboard']) {
      process.stderr.write(`Clipboard: ${clipboard.error}\n`)
    }
  }

  if (opts['require-clipboard'] && !clipboard.ok) {
    process.stderr.write(
      'codesnap-local: the PNG was saved but could not be copied to the clipboard.\n',
    )
    process.exitCode = 2
  }
}

main().catch(error => {
  process.stderr.write(`codesnap-local: ${error.message || error}\n`)
  process.exitCode = 1
})
