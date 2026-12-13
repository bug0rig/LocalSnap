import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import {
  configure,
  getTheme,
  listLanguages,
  listThemes,
  measureFontAdvance,
  normalizeOptions,
  renderCode,
  resolveLanguage,
  resolveThemeId,
} from '../src/core/render.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
configure({ fontDir: path.join(root, 'src', 'core', 'fonts') })

function pngSize(buffer) {
  assert.equal(buffer.subarray(1, 4).toString('ascii'), 'PNG', 'expected a PNG')
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

test('normalizeOptions applies defaults and clamps numeric values', () => {
  const options = normalizeOptions()
  assert.equal(options.theme, 'github-dark')
  assert.equal(options.lang, 'text')
  assert.equal(options.fontSize, 15)
  assert.equal(options.scale, 2)
  assert.equal(options.background, 'auto')

  const clamped = normalizeOptions({
    fontSize: 1000,
    scale: -1,
    padding: -20,
    tabSize: 99,
    wrap: 900,
    radius: 900,
  })
  assert.equal(clamped.fontSize, 48)
  assert.equal(clamped.scale, 0.5)
  assert.equal(clamped.padding, 0)
  assert.equal(clamped.tabSize, 12)
  assert.equal(clamped.wrap, 500)
  assert.equal(clamped.radius, 48)
})

test('normalizeOptions resolves background modes', () => {
  assert.equal(normalizeOptions({ background: 'transparent' }).background, 'transparent')
  assert.equal(normalizeOptions({ background: 'none' }).background, 'transparent')
  assert.equal(normalizeOptions({ background: '#fff' }).background, 'solid')
  assert.equal(normalizeOptions({ background: '#fff' }).backgroundColor, '#fff')
  assert.equal(normalizeOptions({ background: '#12345' }).background, 'auto')
  assert.equal(normalizeOptions({ background: '#ff0000', backgroundFrom: '#00ff00' }).background, 'custom')
  assert.equal(normalizeOptions({ backgroundFrom: '#00ff00' }).background, 'custom')
  assert.equal(normalizeOptions({ background: 'garbage' }).background, 'auto')
})

test('theme and language helpers resolve aliases', () => {
  assert.equal(resolveThemeId('GitHub Dark'), 'github-dark')
  assert.equal(resolveThemeId('one dark pro'), 'one-dark-pro')
  assert.equal(resolveThemeId('nope'), 'github-dark')
  assert.equal(getTheme('github-dark').type, 'dark')
  assert.ok(listThemes().length >= 30)
  assert.ok(listThemes().some(theme => theme.id === 'gruvbox-light-medium' && theme.type === 'light'))

  assert.equal(resolveLanguage('JavaScript (React)'), 'jsx')
  assert.equal(resolveLanguage('c++'), 'cpp')
  assert.equal(resolveLanguage('plaintext'), 'text')
  assert.ok(listLanguages().some(language => language.id === 'rust'))
})

test('renderCode produces a PNG and an SVG with the expected metadata', async () => {
  const result = await renderCode({
    code: 'const x = 1\nconst y = 2\n',
    lang: 'javascript',
    title: 'main.js',
    startLine: 42,
  })
  const size = pngSize(result.png)
  assert.deepEqual(size, { width: result.width, height: result.height })
  assert.ok(result.width > 400 && result.height > 200)
  assert.equal(result.theme, 'github-dark')
  assert.equal(result.lang, 'javascript')
  assert.equal(result.lineCount, 2)
  assert.equal(result.startLine, 42)
  assert.match(result.svg, /<svg[^>]+viewBox=/)
  assert.match(result.svg, /main\.js/)
  assert.match(result.svg, /<text[^>]+>42<\/text>/)
  assert.match(result.svg, /font-family="JetBrains Mono"/)
})

test('renderCode respects appearance toggles', async () => {
  const plain = await renderCode({
    code: 'hello world',
    title: 'secret-title',
    watermark: 'made locally',
    showWindow: false,
    showLineNumbers: false,
    showShadow: false,
  })
  assert.doesNotMatch(plain.svg, /secret-title/)
  assert.doesNotMatch(plain.svg, /cs-shadow/)
  assert.match(plain.svg, /made locally/)

  const solid = await renderCode({ code: 'x', background: 'solid', backgroundColor: '#ff0000' })
  assert.match(solid.svg, /<rect width="\d+" height="\d+" fill="#ff0000"\/>/)

  const transparent = await renderCode({ code: 'x', background: 'transparent' })
  assert.doesNotMatch(transparent.svg, /url\(#cs-bg\)/)
})

test('renderCode wraps long lines into more rows', async () => {
  const code = 'const value = ' + 'x'.repeat(120)
  const wide = await renderCode({ code, wrap: 0, padding: 0, codePaddingY: 0, title: '' })
  const wrapped = await renderCode({ code, wrap: 30, padding: 0, codePaddingY: 0, title: '' })
  assert.ok(wrapped.height > wide.height, 'wrapping should add rows')
  assert.ok(wrapped.width < wide.width, 'wrapping should make the image narrower')
})

test('renderCode accepts an editor theme descriptor and font family', async () => {
  const theme = {
    id: 'editor-test',
    label: 'Test Editor',
    type: 'dark',
    bg: '#101010',
    fg: '#eeeeee',
    registration: {
      name: 'editor-test',
      type: 'dark',
      colors: { 'editor.background': '#101010', 'editor.foreground': '#eeeeee' },
      settings: [
        { settings: { foreground: '#eeeeee', background: '#101010' } },
        { scope: ['keyword', 'storage'], settings: { foreground: '#ff0000' } },
      ],
    },
  }
  const result = await renderCode({
    code: 'const x = 1',
    lang: 'javascript',
    theme,
    fontFamily: 'Test Mono',
  })
  assert.equal(result.theme, 'editor-test')
  assert.equal(result.themeLabel, 'Test Editor')
  assert.deepEqual(result.themeDescriptor.registration, theme.registration)
  assert.match(result.svg, /font-family="Test Mono"/)
  assert.match(result.svg, /fill="#ff0000"/i)
})

test('measureFontAdvance measures the bundled font and wide mono fonts', () => {
  assert.ok(Math.abs(measureFontAdvance('JetBrains Mono') - 0.6) < 0.01)
  // Only meaningful when Miracode is installed; otherwise resvg falls back
  // to another monospace font at ~0.6em.
  const miracode = measureFontAdvance('Miracode')
  if (miracode > 0.65) assert.ok(Math.abs(miracode - 2 / 3) < 0.01, `Miracode advance ${miracode}`)
})

test('renderCode spacing follows the measured advance, not a fixed 0.6em', async t => {
  const advanceEm = measureFontAdvance('Miracode')
  if (Math.abs(advanceEm - 0.6) < 0.02) {
    t.skip('Miracode not installed')
    return
  }
  const result = await renderCode({
    code: 'const user = await loadUser(42)',
    lang: 'javascript',
    fontFamily: 'Miracode',
    title: 'main.js',
  })
  const pieces = [
    ...result.svg.matchAll(
      /<text x="([\d.]+)" y="([\d.]+)"[^>]*xml:space="preserve"[^>]*>([^<]*)<\/text>/g,
    ),
  ].map(match => ({ x: Number(match[1]), y: match[2], content: match[3] }))
  assert.ok(pieces.length > 3, 'expected several highlighted pieces on one line')
  const step = advanceEm * result.options.fontSize
  for (let i = 1; i < pieces.length; i += 1) {
    assert.equal(pieces[i].y, pieces[0].y)
    const expected = pieces[i - 1].x + [...pieces[i - 1].content].length * step
    assert.ok(
      Math.abs(pieces[i].x - expected) < 0.6,
      `piece ${i} at x=${pieces[i].x}, expected ${expected}`,
    )
  }
  // The longest line must fit inside the window rect.
  const window = result.svg.match(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/)
  assert.ok(window, 'window rect not found')
  const windowRight = Number(window[1]) + Number(window[2])
  const last = pieces[pieces.length - 1]
  const end = last.x + [...last.content].length * step
  assert.ok(end <= windowRight - result.options.codePaddingX + 1, `code ends at ${end}, window right ${windowRight}`)
})

test('renderCode rejects empty input', async () => {
  await assert.rejects(() => renderCode({ code: '  \n  ' }), /Nothing to capture/)
})
