import assert from 'node:assert/strict'
import test from 'node:test'
import { parseJsonc } from '../scripts/jsonc.mjs'

test('parseJsonc strips comments and trailing commas', () => {
  const text = `
  {
    // a line comment
    "tasks": [
      { "label": "one", "command": "node" }, // trailing
      { "label": "two", "command": "node", },
    ],
    /* a block
       comment */
    "enabled": true,
  }
  `
  assert.deepEqual(parseJsonc(text), {
    tasks: [
      { label: 'one', command: 'node' },
      { label: 'two', command: 'node' },
    ],
    enabled: true,
  })
})

test('parseJsonc keeps comment markers inside strings', () => {
  const text = `{"url": "https://example.com/a,b", "quote": "a\\"//b", "path": "C:\\\\tmp\\\\" }`
  const value = parseJsonc(text)
  assert.equal(value.url, 'https://example.com/a,b')
  assert.equal(value.quote, 'a"//b')
  assert.equal(value.path, 'C:\\tmp\\')
})

test('parseJsonc handles a BOM and rejects malformed JSON', () => {
  assert.deepEqual(parseJsonc('\uFEFF{"a": 1}'), { a: 1 })
  assert.throws(() => parseJsonc('{"a": }'), SyntaxError)
})

test('parseJsonc leaves arrays intact', () => {
  assert.deepEqual(parseJsonc('["a", "b",]'), ['a', 'b'])
})
