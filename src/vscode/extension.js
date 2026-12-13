import * as vscode from 'vscode'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildPreviewHtml } from './preview.js'
import { copyPngToClipboard } from '../core/clipboard.js'
import { readVscodeEditorSettings } from '../core/editor.js'
import { configure, getTheme, listThemes, renderCode } from '../core/render.js'

const here =
  typeof __dirname !== 'undefined' ? __dirname : path.join(process.cwd(), 'src', 'vscode')
const bundledFonts = path.join(here, 'fonts')
configure({
  fontDir: fs.existsSync(bundledFonts) ? bundledFonts : path.join(here, '..', 'core', 'fonts'),
})

let extensionContext = null
let outputChannel = null
let previewPanel = null
let previewState = null
let lastCapture = null

function readSettings() {
  const config = vscode.workspace.getConfiguration('codesnapLocal')
  const detected = readVscodeEditorSettings({
    get: (key, fallback) => vscode.workspace.getConfiguration().get(key, fallback),
  }) || {}
  // Codesnap settings win; untouched ones inherit the editor's own look.
  const setting = (key, fallback) => {
    const inspected = config.inspect(key)
    const configured =
      inspected &&
      [inspected.globalValue, inspected.workspaceValue, inspected.workspaceFolderValue].some(
        value => value !== undefined,
      )
    return configured ? config.get(key) : fallback
  }
  return {
    theme: setting('theme', detected.theme || 'github-dark'),
    fontFamily: setting('fontFamily', '') || detected.fontFamily || 'JetBrains Mono',
    scale: setting('scale', 2),
    fontSize: setting('fontSize', detected.fontSize || 15),
    lineHeight: setting('lineHeight', detected.lineHeight || 1.55),
    padding: setting('padding', 48),
    codePadding: setting('codePadding', 26),
    radius: setting('radius', 12),
    wrap: setting('wrap', 0),
    tabSize: setting('tabSize', detected.tabSize || 4),
    showWindow: config.get('showWindow', true),
    showTitle: config.get('showTitle', true),
    showTrafficLights: config.get('showTrafficLights', true),
    showLineNumbers: config.get('showLineNumbers', true),
    showShadow: config.get('showShadow', true),
    background: config.get('background', 'auto'),
    backgroundColorFrom: config.get('backgroundColorFrom', ''),
    backgroundColorTo: config.get('backgroundColorTo', ''),
    backgroundAngle: config.get('backgroundAngle', 135),
    watermark: config.get('watermark', ''),
    outputDirectory: config.get('outputDirectory', ''),
    copyToClipboard: config.get('copyToClipboard', true),
    openPreview: config.get('openPreview', true),
  }
}

function toRenderOptions(settings) {
  const custom = settings.background === 'custom'
  return {
    theme: settings.theme,
    fontFamily: settings.fontFamily,
    scale: settings.scale,
    fontSize: settings.fontSize,
    lineHeight: settings.lineHeight,
    padding: settings.padding,
    codePaddingX: settings.codePadding,
    codePaddingY: settings.codePadding,
    radius: settings.radius,
    wrap: settings.wrap,
    tabSize: settings.tabSize,
    showWindow: settings.showWindow,
    showTitle: settings.showTitle,
    showTrafficLights: settings.showTrafficLights,
    showLineNumbers: settings.showLineNumbers,
    showShadow: settings.showShadow,
    background: settings.background,
    backgroundFrom: custom ? settings.backgroundColorFrom || null : null,
    backgroundTo: custom ? settings.backgroundColorTo || null : null,
    backgroundAngle: settings.backgroundAngle,
    watermark: settings.watermark || null,
  }
}

function timestamp() {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

function outputDirectory(settings) {
  const raw = String(settings.outputDirectory || '').trim()
  if (!raw) return path.join(os.tmpdir(), 'codesnap-local')
  let value = raw.replace(/^~(?=$|\/)/, os.homedir())
  if (!path.isAbsolute(value)) {
    const folder = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || os.homedir()
    value = path.resolve(folder, value)
  }
  return value
}

function nextFilePath(settings) {
  const directory = outputDirectory(settings)
  fs.mkdirSync(directory, { recursive: true })
  const base = path.join(directory, `codesnap-${timestamp()}`)
  let candidate = `${base}.png`
  let counter = 2
  while (fs.existsSync(candidate)) {
    candidate = `${base}-${counter}.png`
    counter += 1
  }
  return candidate
}

function toDataUri(buffer) {
  return `data:image/png;base64,${buffer.toString('base64')}`
}

async function renderState(state, { copy }) {
  const result = await renderCode({
    code: state.code,
    lang: state.lang,
    title: state.title,
    startLine: state.startLine,
    ...toRenderOptions(state.settings),
  })
  state.png = result.png
  state.width = result.width
  state.height = result.height
  state.lineCount = result.lineCount
  state.theme = result.theme
  state.themeLabel = result.themeLabel
  state.themeDescriptor = result.themeDescriptor
  state.lang = result.lang
  if (!state.filePath) state.filePath = nextFilePath(state.settings)
  fs.mkdirSync(path.dirname(state.filePath), { recursive: true })
  fs.writeFileSync(state.filePath, result.png)
  state.clipboard = null

  if (copy) {
    state.clipboard = await copyPngToClipboard(state.filePath)
  }

  lastCapture = state
  return result
}

function themeLabel(state) {
  if (state.themeLabel) return state.themeLabel
  return state.theme && typeof state.theme === 'object' && state.theme.label
    ? state.theme.label
    : getTheme(state.theme).label
}

function postToPreview(message) {
  if (!previewPanel) return
  try {
    const pending = previewPanel.webview.postMessage(message)
    if (pending && typeof pending.catch === 'function') pending.catch(() => {})
  } catch {
    // panel closed between checks
  }
}

function updatePreview(state) {
  if (!previewPanel || !state) return
  postToPreview({
    type: 'rendered',
    dataUri: toDataUri(state.png),
    width: state.width,
    height: state.height,
    lineCount: state.lineCount,
    themeLabel: themeLabel(state),
    scale: state.settings.scale,
  })
}

function showPreview(state) {
  previewState = state
  if (!previewPanel) {
    previewPanel = vscode.window.createWebviewPanel(
      'codesnapLocal.preview',
      'CodeSnap Local',
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [],
      },
    )
    const icon = vscode.Uri.joinPath(extensionContext.extensionUri, 'icon.png')
    if (fs.existsSync(icon.fsPath)) previewPanel.iconPath = icon
    previewPanel.webview.onDidReceiveMessage(
      message => onPreviewMessage(message),
      null,
      extensionContext.subscriptions,
    )
    previewPanel.onDidDispose(
      () => {
        previewPanel = null
        previewState = null
      },
      null,
      extensionContext.subscriptions,
    )
  }
  previewPanel.title = `CodeSnap Local \u2014 ${state.title}`
  previewPanel.webview.html = buildPreviewHtml({
    dataUri: toDataUri(state.png),
    title: state.title,
    filePath: state.filePath,
    width: state.width,
    height: state.height,
    lineCount: state.lineCount,
    theme: state.theme,
    themeLabel: themeLabel(state),
    options: toRenderOptions(state.settings),
    themes: [...listThemes(), ...(state.themeDescriptor ? [state.themeDescriptor] : [])],
  })
  previewPanel.reveal(vscode.ViewColumn.Beside, true)
}

async function onPreviewMessage(message) {
  const state = previewState
  if (!state || !message || typeof message.type !== 'string') return

  if (message.type === 'update') {
    const patch = message.patch && typeof message.patch === 'object' ? message.patch : {}
    const allowed = [
      'theme',
      'scale',
      'background',
      'showWindow',
      'showLineNumbers',
      'showTrafficLights',
    ]
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) state.settings[key] = patch[key]
    }
    try {
      await renderState(state, { copy: false })
      updatePreview(state)
    } catch (error) {
      postToPreview({ type: 'error', text: String(error.message || error) })
    }
    return
  }

  if (message.type === 'copy') {
    const result = await copyPngToClipboard(state.filePath)
    postToPreview(
      result.ok
        ? { type: 'toast', text: 'Copied to the clipboard.' }
        : { type: 'error', text: `Could not copy: ${result.error}` },
    )
    return
  }

  if (message.type === 'save') {
    try {
      const target = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(state.filePath),
        filters: { PNG: ['png'] },
        saveLabel: 'Save PNG',
      })
      if (!target) return
      fs.writeFileSync(target.fsPath, state.png)
      postToPreview({ type: 'toast', text: `Saved ${path.basename(target.fsPath)}.` })
    } catch (error) {
      postToPreview({ type: 'error', text: String(error.message || error) })
    }
    return
  }

  if (message.type === 'reveal') {
    try {
      await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(state.filePath))
    } catch {
      postToPreview({ type: 'error', text: 'Could not reveal the file.' })
    }
  }
}

async function capture(wholeFile) {
  const editor = vscode.window.activeTextEditor
  if (!editor) {
    vscode.window.showErrorMessage('CodeSnap Local: open a file first.')
    return
  }
  const document = editor.document
  const selection = editor.selection
  const useSelection = !wholeFile && !selection.isEmpty
  const documentRange = new vscode.Range(
    new vscode.Position(0, 0),
    document.positionAt(document.getText().length),
  )
  const range = useSelection ? new vscode.Range(selection.start, selection.end) : documentRange
  const code = document.getText(range)
  if (code.trim() === '') {
    vscode.window.showInformationMessage('CodeSnap Local: nothing to capture.')
    return
  }

  if (!useSelection && !wholeFile && document.lineCount > 250) {
    const answer = await vscode.window.showWarningMessage(
      `No selection. Capture the whole file (${document.lineCount} lines)?`,
      { modal: true },
      'Capture',
    )
    if (answer !== 'Capture') return
  }

  const title = document.isUntitled
    ? 'untitled'
    : path.basename(document.fileName) || document.fileName || 'snippet'

  const state = {
    code,
    lang: document.languageId,
    title,
    startLine: range.start.line + 1,
    settings: readSettings(),
    filePath: null,
    png: null,
    width: 0,
    height: 0,
    lineCount: 0,
    theme: 'github-dark',
  }

  await renderState(state, { copy: state.settings.copyToClipboard })

  if (state.settings.openPreview) {
    showPreview(state)
  } else {
    previewState = state
  }

  const bits = [`${state.width}\u00d7${state.height}px`]
  if (state.clipboard?.ok) bits.push(state.clipboard.error ? 'copied (X11 only)' : 'copied')
  else bits.push(`saved to ${path.basename(state.filePath)}`)
  vscode.window.setStatusBarMessage(`CodeSnap Local: ${bits.join(' \u00b7 ')}`, 5000)

  if (state.settings.copyToClipboard && state.clipboard && !state.clipboard.ok) {
    const action = await vscode.window.showWarningMessage(
      `CodeSnap Local saved the image, but could not copy it: ${state.clipboard.error}`,
      'Show File',
    )
    if (action === 'Show File') {
      await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(state.filePath))
    }
  } else if (state.clipboard?.ok && state.clipboard.error) {
    vscode.window.showWarningMessage(`CodeSnap Local: ${state.clipboard.error}`)
  }
}

function openPreview() {
  if (previewState) showPreview(previewState)
  else vscode.window.showInformationMessage('CodeSnap Local: capture something first.')
}

function guard(fn) {
  return async (...args) => {
    try {
      await fn(...args)
    } catch (error) {
      const text = error && error.stack ? error.stack : String(error)
      if (outputChannel) outputChannel.appendLine(text)
      vscode.window.showErrorMessage(
        `CodeSnap Local: ${error && error.message ? error.message : error}`,
      )
    }
  }
}

export function activate(context) {
  extensionContext = context
  outputChannel = vscode.window.createOutputChannel('CodeSnap Local')
  context.subscriptions.push(outputChannel)
  context.subscriptions.push(
    vscode.commands.registerCommand('codesnapLocal.capture', guard(() => capture(false))),
    vscode.commands.registerCommand('codesnapLocal.captureFile', guard(() => capture(true))),
    vscode.commands.registerCommand('codesnapLocal.openPreview', guard(openPreview)),
  )
}

export function deactivate() {
  if (previewPanel) {
    previewPanel.dispose()
    previewPanel = null
  }
}
