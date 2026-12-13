// Minimal JSONC reader for Zed's tasks.json / keymap.json (comments and
// trailing commas). It deliberately does not try to preserve formatting; the
// installer writes a clean file and keeps a timestamped backup.

export function parseJsonc(text) {
  const source = String(text).replace(/^\uFEFF/, '')
  let withoutComments = ''
  let inString = false
  let escaped = false
  let lineComment = false
  let blockComment = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    const next = source[index + 1]

    if (lineComment) {
      if (char === '\n') {
        lineComment = false
        withoutComments += char
      }
      continue
    }
    if (blockComment) {
      if (char === '*' && next === '/') {
        blockComment = false
        index += 1
      }
      continue
    }
    if (inString) {
      withoutComments += char
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      withoutComments += char
      continue
    }
    if (char === '/' && next === '/') {
      lineComment = true
      index += 1
      continue
    }
    if (char === '/' && next === '*') {
      blockComment = true
      index += 1
      continue
    }
    withoutComments += char
  }

  let cleaned = ''
  inString = false
  escaped = false
  for (let index = 0; index < withoutComments.length; index += 1) {
    const char = withoutComments[index]
    if (inString) {
      cleaned += char
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      cleaned += char
      continue
    }
    if (char === ',') {
      let lookahead = index + 1
      while (lookahead < withoutComments.length && /\s/.test(withoutComments[lookahead])) {
        lookahead += 1
      }
      const next = withoutComments[lookahead]
      if (next === '}' || next === ']') continue
    }
    cleaned += char
  }

  return JSON.parse(cleaned)
}
