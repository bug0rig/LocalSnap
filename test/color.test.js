import assert from 'node:assert/strict'
import test from 'node:test'
import { isDark, luminance, mix, parseHex, pickAccent, saturation, toHex, toRgba } from '../src/core/color.js'

test('parseHex handles hex and rgb colours', () => {
  assert.deepEqual(parseHex('#abc'), { r: 170, g: 187, b: 204, a: 1 })
  assert.deepEqual(parseHex('#112233'), { r: 17, g: 34, b: 51, a: 1 })
  assert.deepEqual(parseHex('#11223380'), { r: 17, g: 34, b: 51, a: 128 / 255 })
  assert.deepEqual(parseHex('rgba(10, 20, 30, 0.5)'), { r: 10, g: 20, b: 30, a: 0.5 })
  assert.deepEqual(parseHex('rgb(10, 20, 30)'), { r: 10, g: 20, b: 30, a: 1 })
  assert.deepEqual(parseHex('not a colour', '#abcdef'), { r: 171, g: 205, b: 239, a: 1 })
})

test('toHex and toRgba round trip colours', () => {
  assert.equal(toHex({ r: 17, g: 34, b: 51 }), '#112233')
  assert.equal(toRgba({ r: 17, g: 34, b: 51, a: 0.5 }), 'rgba(17,34,51,0.5)')
  assert.equal(toRgba({ r: 17, g: 34, b: 51, a: 0.5 }, 1), 'rgba(17,34,51,1)')
})

test('mix blends two colours', () => {
  assert.deepEqual(mix('#000000', '#ffffff', 0.5), { r: 127.5, g: 127.5, b: 127.5, a: 1 })
  assert.equal(toHex(mix('#000000', '#ffffff', 0)), '#000000')
  assert.equal(toHex(mix('#000000', '#ffffff', 1)), '#ffffff')
})

test('luminance and isDark distinguish light from dark', () => {
  assert.ok(luminance('#000000') < luminance('#ffffff'))
  assert.equal(isDark('#111111'), true)
  assert.equal(isDark('#eeeeee'), false)
  assert.equal(saturation('#808080'), 0)
  assert.ok(saturation('#ff0000') > 0.9)
})

test('pickAccent prefers theme UI colours and falls back', () => {
  assert.equal(pickAccent({ colors: { focusBorder: '#123456' } }), '#123456')
  assert.equal(
    pickAccent({ settings: [{ settings: { foreground: '#ff00aa' }, scope: 'keyword' }] }),
    '#ff00aa',
  )
  assert.equal(pickAccent({}, '#7aa2f7'), '#7aa2f7')
})
