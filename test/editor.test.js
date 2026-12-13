import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  readVscodeEditorSettings,
  readZedEditorSettings,
} from '../src/core/editor.js'

function tempSettings(variables) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-editor-'))
  const previous = {}
  for (const [key, value] of Object.entries(variables)) {
    previous[key] = process.env[key]
    process.env[key] = value
  }
  return {
    directory,
    restore() {
      for (const key of Object.keys(variables)) {
        if (previous[key] === undefined) delete process.env[key]
        else process.env[key] = previous[key]
      }
      fs.rmSync(directory, { recursive: true, force: true })
    },
  }
}

test('reads the Zed theme, font and spacing settings', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-zed-'))
  const env = tempSettings({
    XDG_CONFIG_HOME: path.join(directory, 'config'),
    XDG_DATA_HOME: path.join(directory, 'data'),
  })
  try {
    const zed = path.join(directory, 'config', 'zed')
    fs.mkdirSync(path.join(zed, 'themes'), { recursive: true })
    fs.writeFileSync(
      path.join(zed, 'settings.json'),
      `// Zed settings
      {
        "theme": { "mode": "dark", "dark": "Test Theme", "light": "Test Light" },
        "buffer_font_family": "'Test Mono', monospace",
        "buffer_font_size": 13,
        "buffer_line_height": "relaxed",
        "tab_size": 2,
      }`,
    )
    fs.writeFileSync(
      path.join(zed, 'themes', 'test.json'),
      JSON.stringify({
        name: 'Test Themes',
        themes: [
          {
            name: 'Test Theme',
            appearance: 'dark',
            style: {
              'editor.background': '#101010',
              'editor.foreground': '#eeeeee',
              syntax: {
                keyword: { color: '#ff0000', font_style: 'italic' },
                comment: { color: '#00ff00' },
                function: { color: '#0000ff', font_weight: 700 },
              },
            },
          },
        ],
      }),
    )

    const settings = readZedEditorSettings()
    assert.equal(settings.themeName, 'Test Theme')
    assert.equal(settings.theme.bg, '#101010')
    assert.equal(settings.theme.fg, '#eeeeee')
    assert.equal(settings.theme.type, 'dark')
    assert.equal(settings.fontFamily, 'Test Mono')
    assert.equal(settings.fontSize, 13)
    assert.equal(settings.lineHeight, 1.7)
    assert.equal(settings.tabSize, 2)

    const rules = settings.theme.registration.settings
    assert.deepEqual(rules[0].settings, { foreground: '#eeeeee', background: '#101010' })
    const keyword = rules.find(rule => String(rule.scope).includes('keyword'))
    assert.equal(keyword.settings.foreground, '#ff0000')
    assert.equal(keyword.settings.fontStyle, 'italic')
    const fn = rules.find(rule => String(rule.scope).includes('entity.name.function'))
    assert.equal(fn.settings.fontStyle, 'bold')
  } finally {
    env.restore()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('reads VS Code settings from the API-style getter', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-vscode-'))
  try {
    const extension = path.join(directory, 'extensions', 'test-theme')
    fs.mkdirSync(path.join(extension, 'themes'), { recursive: true })
    fs.writeFileSync(
      path.join(extension, 'package.json'),
      JSON.stringify({
        name: 'test-theme',
        contributes: {
          themes: [
            { id: 'Test Dark', label: '%label%', uiTheme: 'vs-dark', path: './themes/main.json' },
          ],
        },
      }),
    )
    fs.writeFileSync(path.join(extension, 'package.nls.json'), JSON.stringify({ label: 'Test Dark Label' }))
    fs.writeFileSync(
      path.join(extension, 'themes', 'base.json'),
      JSON.stringify({
        colors: { 'editor.background': '#111111', 'editor.foreground': '#dddddd' },
        tokenColors: [{ scope: 'comment', settings: { foreground: '#888888' } }],
      }),
    )
    fs.writeFileSync(
      path.join(extension, 'themes', 'main.json'),
      JSON.stringify({
        name: 'Test Dark',
        include: './base.json',
        tokenColors: [{ scope: 'keyword', settings: { foreground: '#abcdef' } }],
      }),
    )

    const values = {
      'workbench.colorTheme': 'Test Dark',
      'editor.fontFamily': "'Test Mono', monospace",
      'editor.fontSize': 16,
      'editor.lineHeight': 24,
      'editor.tabSize': 4,
    }
    const settings = readVscodeEditorSettings({
      get: key => values[key],
      extensionDirs: [path.join(directory, 'extensions')],
    })

    assert.equal(settings.theme.label, 'Test Dark Label')
    assert.equal(settings.theme.bg, '#111111')
    assert.equal(settings.theme.fg, '#dddddd')
    assert.equal(settings.fontFamily, 'Test Mono')
    assert.equal(settings.fontSize, 16)
    assert.equal(settings.lineHeight, 1.5)
    assert.equal(settings.tabSize, 4)

    const rules = settings.theme.registration.settings
    assert.ok(rules.some(rule => rule.settings.foreground === '#888888'))
    assert.ok(rules.some(rule => rule.settings.foreground === '#abcdef'))
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('reads VS Code settings.json from disk', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'localsnap-vscode-'))
  const env = tempSettings({ XDG_CONFIG_HOME: path.join(directory, 'config') })
  try {
    const user = path.join(directory, 'config', 'Code', 'User')
    fs.mkdirSync(user, { recursive: true })
    fs.writeFileSync(
      path.join(user, 'settings.json'),
      `{
        // comments are allowed
        "workbench.colorTheme": "Test Dark",
        "editor.fontFamily": "Test Mono, monospace",
        "editor.fontSize": 12,
      }`,
    )

    const extension = path.join(directory, 'extensions', 'test-theme')
    fs.mkdirSync(path.join(extension, 'themes'), { recursive: true })
    fs.writeFileSync(
      path.join(extension, 'package.json'),
      JSON.stringify({
        contributes: {
          themes: [{ id: 'Test Dark', uiTheme: 'vs', path: './themes/main.json' }],
        },
      }),
    )
    fs.writeFileSync(
      path.join(extension, 'themes', 'main.json'),
      JSON.stringify({
        name: 'Test Dark',
        colors: { 'editor.background': '#ffffff', 'editor.foreground': '#222222' },
        tokenColors: [],
      }),
    )

    const settings = readVscodeEditorSettings({
      extensionDirs: [path.join(directory, 'extensions')],
    })
    assert.equal(settings.theme.type, 'light')
    assert.equal(settings.theme.bg, '#ffffff')
    assert.equal(settings.fontFamily, 'Test Mono')
    assert.equal(settings.fontSize, 12)
  } finally {
    env.restore()
    fs.rmSync(directory, { recursive: true, force: true })
  }
})
