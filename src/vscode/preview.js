// The preview webview. It is plain HTML/CSS/JS with a strict CSP and no
// network access. The PNG is passed in as a data: URI.

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function themeOptions(themes, selected) {
  const groups = [
    { type: 'dark', label: 'Dark' },
    { type: 'light', label: 'Light' },
  ]
  return groups
    .map(group => {
      const items = themes.filter(theme => theme.type === group.type)
      if (items.length === 0) return ''
      return (
        `<optgroup label="${group.label}">` +
        items
          .map(
            theme =>
              `<option value="${escapeHtml(theme.id)}"${theme.id === selected ? ' selected' : ''}>${escapeHtml(theme.label)}</option>`,
          )
          .join('') +
        '</optgroup>'
      )
    })
    .join('')
}

function selected(value, expected) {
  return value === expected ? ' selected' : ''
}

export function buildPreviewHtml({
  dataUri,
  title,
  filePath,
  width,
  height,
  lineCount,
  theme,
  themeLabel,
  options,
  themes,
}) {
  const nonce = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
  const initial = {
    width,
    height,
    lineCount,
    theme,
    scale: options.scale,
  }
  const initialJson = JSON.stringify(initial).replace(/</g, '\\u003c')
  const scaleOptions = [1, 2, 3, 4]
    .map(scale => `<option value="${scale}"${selected(options.scale, scale)}>${scale}\u00d7</option>`)
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CodeSnap Local</title>
<style nonce="${nonce}">
  :root {
    --bg: var(--vscode-editor-background, #1e1e1e);
    --fg: var(--vscode-foreground, #cccccc);
    --muted: var(--vscode-descriptionForeground, #9d9d9d);
    --border: var(--vscode-panel-border, rgba(128,128,128,.28));
    --button: var(--vscode-button-background, #0e639c);
    --button-fg: var(--vscode-button-foreground, #ffffff);
    --button-hover: var(--vscode-button-hoverBackground, #1177bb);
    --secondary: var(--vscode-button-secondaryBackground, #3a3d41);
    --secondary-fg: var(--vscode-button-secondaryForeground, #ffffff);
    --secondary-hover: var(--vscode-button-secondaryHoverBackground, #45494e);
    --input-bg: var(--vscode-dropdown-background, #3c3c3c);
    --input-fg: var(--vscode-dropdown-foreground, #cccccc);
    --input-border: var(--vscode-dropdown-border, #3c3c3c);
    --focus: var(--vscode-focusBorder, #007fd4);
    --error: var(--vscode-inputValidation-errorBackground, #5a1d1d);
    --error-border: var(--vscode-inputValidation-errorBorder, #be1100);
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    color: var(--fg);
    font-family: var(--vscode-font-family, system-ui, sans-serif);
    font-size: var(--vscode-font-size, 13px);
    overflow: hidden;
  }
  header {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 46px;
    padding: 6px 12px 6px 14px;
    border-bottom: 1px solid var(--border);
  }
  .heading { min-width: 0; flex: 1 1 auto; }
  .heading .name {
    display: block;
    font-weight: 600;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .heading .meta {
    display: block;
    margin-top: 1px;
    color: var(--muted);
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .actions { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
  button {
    height: 26px;
    padding: 0 11px;
    border: 1px solid transparent;
    border-radius: 2px;
    background: var(--secondary);
    color: var(--secondary-fg);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
  }
  button:hover { background: var(--secondary-hover); }
  button.primary { background: var(--button); color: var(--button-fg); }
  button.primary:hover { background: var(--button-hover); }
  button:focus-visible, select:focus-visible, input:focus-visible {
    outline: 1px solid var(--focus);
    outline-offset: 1px;
  }
  main {
    position: relative;
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background-color: var(--bg);
    background-image: radial-gradient(var(--vscode-editorIndentGuide-background1, rgba(128,128,128,.16)) 1px, transparent 1px);
    background-size: 12px 12px;
  }
  main img {
    display: block;
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    box-shadow: 0 10px 34px rgba(0,0,0,.38);
    transition: opacity .12s ease;
  }
  body[data-busy="true"] main img { opacity: .55; }
  .busy {
    position: absolute;
    top: 10px;
    right: 14px;
    padding: 3px 8px;
    border-radius: 3px;
    background: var(--bg);
    border: 1px solid var(--border);
    color: var(--muted);
    font-size: 11px;
    opacity: 0;
    pointer-events: none;
    transition: opacity .12s ease;
  }
  body[data-busy="true"] .busy { opacity: 1; }
  footer {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 14px;
    padding: 8px 12px;
    border-top: 1px solid var(--border);
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
    font-size: 11px;
    white-space: nowrap;
  }
  label.check { color: var(--fg); cursor: pointer; }
  select {
    height: 24px;
    padding: 0 6px;
    border: 1px solid var(--input-border);
    border-radius: 2px;
    background: var(--input-bg);
    color: var(--input-fg);
    font: inherit;
    font-size: 11px;
  }
  input[type="checkbox"] { width: 14px; height: 14px; margin: 0; accent-color: var(--focus); }
  #message {
    display: none;
    flex: 0 0 auto;
    padding: 7px 12px;
    background: var(--error);
    border-bottom: 1px solid var(--error-border);
    font-size: 12px;
  }
  #message.visible { display: block; }
  .spacer { flex: 1 1 auto; }
  @media (max-width: 640px) {
    .actions button:not(.primary) { display: none; }
  }
</style>
</head>
<body data-busy="false">
<header>
  <div class="heading">
    <span class="name" title="${escapeHtml(filePath)}">${escapeHtml(title)}</span>
    <span class="meta" id="meta">${lineCount} lines \u00b7 ${width}\u00d7${height}px \u00b7 ${escapeHtml(themeLabel)}</span>
  </div>
  <div class="actions">
    <button id="reveal" type="button">Show File</button>
    <button id="save" type="button">Save As\u2026</button>
    <button id="copy" class="primary" type="button">Copy PNG</button>
  </div>
</header>
<div id="message"></div>
<main>
  <img id="shot" src="${dataUri}" alt="Code screenshot">
  <div class="busy">Rendering\u2026</div>
</main>
<footer>
  <label>Theme
    <select id="theme" data-option="theme">${themeOptions(themes, theme)}</select>
  </label>
  <label>Scale
    <select id="scale" data-option="scale">${scaleOptions}</select>
  </label>
  <label>Background
    <select id="background" data-option="background">
      <option value="auto"${selected(options.background, 'auto')}>Gradient</option>
      <option value="transparent"${selected(options.background, 'transparent')}>Transparent</option>
      <option value="custom"${selected(options.background, 'custom')}>Custom</option>
    </select>
  </label>
  <label class="check"><input type="checkbox" data-option="showWindow"${options.showWindow ? ' checked' : ''}> Window</label>
  <label class="check"><input type="checkbox" data-option="showLineNumbers"${options.showLineNumbers ? ' checked' : ''}> Line numbers</label>
  <label class="check"><input type="checkbox" data-option="showTrafficLights"${options.showTrafficLights ? ' checked' : ''}> Dots</label>
  <span class="spacer"></span>
</footer>
<script id="initial" type="application/json">${initialJson}</script>
<script nonce="${nonce}">
  const api = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;
  const $ = id => document.getElementById(id);
  const initial = JSON.parse($('initial').textContent);
  let messageTimer = null;

  function post(type, payload) {
    if (api) api.postMessage(Object.assign({ type }, payload || {}));
  }

  function setBusy(value) {
    document.body.dataset.busy = value ? 'true' : 'false';
  }

  function showMessage(text, isError) {
    const box = $('message');
    box.textContent = text;
    box.style.background = isError ? 'var(--error)' : 'var(--bg)';
    box.style.borderBottom = isError ? '1px solid var(--error-border)' : '1px solid var(--border)';
    box.classList.add('visible');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => box.classList.remove('visible'), 3200);
  }

  document.querySelectorAll('[data-option]').forEach(element => {
    element.addEventListener('change', () => {
      const patch = {};
      const key = element.dataset.option;
      if (element.type === 'checkbox') patch[key] = element.checked;
      else if (key === 'scale') patch[key] = Number(element.value);
      else patch[key] = element.value;
      setBusy(true);
      post('update', { patch });
    });
  });

  $('copy').addEventListener('click', () => post('copy'));
  $('save').addEventListener('click', () => post('save'));
  $('reveal').addEventListener('click', () => post('reveal'));

  window.addEventListener('message', event => {
    const data = event.data || {};
    if (data.type === 'rendered') {
      $('shot').src = data.dataUri;
      $('meta').textContent = data.lineCount + ' lines \\u00b7 ' + data.width + '\\u00d7' + data.height + 'px \\u00b7 ' + data.themeLabel;
      if (data.scale !== undefined) $('scale').value = String(data.scale);
      setBusy(false);
    } else if (data.type === 'toast') {
      showMessage(data.text, false);
      setBusy(false);
    } else if (data.type === 'error') {
      showMessage(data.text, true);
      setBusy(false);
    }
  });

  window.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      post('save');
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c' && !window.getSelection().toString()) {
      event.preventDefault();
      post('copy');
    }
  });
</script>
</body>
</html>`
}
