import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPreviewHtml } from '../src/vscode/preview.js'
import { getTheme, listThemes } from '../src/core/render.js'

function build(overrides = {}) {
  return buildPreviewHtml({
    dataUri: 'data:image/png;base64,iVBORw0KGgo=',
    title: 'main.ts',
    filePath: '/tmp/localsnap-main.png',
    width: 800,
    height: 400,
    lineCount: 12,
    theme: 'github-dark',
    themeLabel: 'GitHub Dark',
    options: {
      scale: 2,
      background: 'auto',
      showWindow: true,
      showLineNumbers: true,
      showTrafficLights: true,
    },
    themes: listThemes(),
    ...overrides,
  })
}

test('preview HTML has a strict CSP and no remote resources', () => {
  const html = build()
  assert.match(html, /Content-Security-Policy/)
  assert.match(html, /default-src 'none'/)
  assert.match(html, /img-src data:/)
  assert.match(html, /script-src 'nonce-/)
  assert.doesNotMatch(html, /https?:\/\//)
})

test('preview HTML escapes user-controlled strings', () => {
  const html = build({ title: '<img src=x onerror=alert(1)>', filePath: '/tmp/"quoted".png' })
  assert.doesNotMatch(html, /<img src=x/)
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/)
  assert.match(html, /&quot;quoted&quot;/)
})

test('preview HTML reflects the current options', () => {
  const html = build({
    width: 1234,
    height: 567,
    lineCount: 7,
    options: {
      scale: 3,
      background: 'transparent',
      showWindow: false,
      showLineNumbers: false,
      showTrafficLights: true,
    },
  })
  assert.match(html, /7 lines · 1234×567px · GitHub Dark/)
  assert.match(html, /value="3" selected/)
  assert.match(html, /value="transparent" selected/)
  assert.doesNotMatch(html, /data-option="showWindow" checked/)
  assert.match(html, /data-option="showTrafficLights" checked/)
  assert.match(html, /data:image\/png;base64,iVBORw0KGgo=/)
})

test('preview carries the initial state as escaped JSON', () => {
  const html = build()
  const match = html.match(/<script id="initial" type="application\/json">(.*?)<\/script>/s)
  assert.ok(match)
  const state = JSON.parse(match[1])
  assert.equal(state.theme, getTheme('github-dark').id)
  assert.equal(state.scale, 2)
  assert.equal(state.lineCount, 12)
})
