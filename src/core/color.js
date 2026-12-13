// Small colour helpers used by the renderer. Everything is local and dependency-free.

export function parseHex(input, fallback = '#000000') {
  if (typeof input !== 'string') return parseHex(fallback, '#000000')
  let s = input.trim()
  if (!s.startsWith('#')) {
    const m = s.match(/^rgba?\(([^)]+)\)$/i)
    if (m) {
      const parts = m[1].split(',').map(v => v.trim())
      const r = clamp255(parseFloat(parts[0]))
      const g = clamp255(parseFloat(parts[1]))
      const b = clamp255(parseFloat(parts[2]))
      const a = parts[3] === undefined ? 1 : Math.max(0, Math.min(1, parseFloat(parts[3])))
      return { r, g, b, a }
    }
    if (/^[0-9a-f]{3,8}$/i.test(s)) s = '#' + s
    else return parseHex(fallback, '#000000')
  }
  s = s.slice(1)
  if (s.length === 3 || s.length === 4) s = s.split('').map(c => c + c).join('')
  if (s.length !== 6 && s.length !== 8) return parseHex(fallback, '#000000')
  const r = parseInt(s.slice(0, 2), 16)
  const g = parseInt(s.slice(2, 4), 16)
  const b = parseInt(s.slice(4, 6), 16)
  const a = s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1
  if ([r, g, b].some(Number.isNaN)) return parseHex(fallback, '#000000')
  return { r, g, b, a }
}

function clamp255(n) {
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(255, Math.round(n)))
}

export function toHex({ r, g, b }) {
  return '#' + [r, g, b].map(v => clamp255(v).toString(16).padStart(2, '0')).join('')
}

export function toRgba({ r, g, b, a }, alpha = a) {
  const A = Math.max(0, Math.min(1, alpha ?? 1))
  return `rgba(${clamp255(r)},${clamp255(g)},${clamp255(b)},${round(A)})`
}

function round(n) {
  return Math.round(n * 1000) / 1000
}

export function mix(a, b, t) {
  const ca = typeof a === 'string' ? parseHex(a) : a
  const cb = typeof b === 'string' ? parseHex(b) : b
  const k = Math.max(0, Math.min(1, t))
  return {
    r: ca.r + (cb.r - ca.r) * k,
    g: ca.g + (cb.g - ca.g) * k,
    b: ca.b + (cb.b - ca.b) * k,
    a: ca.a + (cb.a - ca.a) * k,
  }
}

export function luminance(color) {
  const { r, g, b } = typeof color === 'string' ? parseHex(color) : color
  const srgb = [r, g, b].map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2]
}

export function isDark(color) {
  return luminance(color) < 0.42
}

export function saturation(color) {
  const { r, g, b } = typeof color === 'string' ? parseHex(color) : color
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  if (max === min) return 0
  const l = (max + min) / 2
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min)
}

/**
 * Pick a reasonably saturated accent from a Shiki theme's token rules.
 * Used only to tint the backdrop gradient, so any pleasant colour works.
 */
export function pickAccent(theme, fallback = '#7aa2f7') {
  const colors = theme?.colors || {}
  for (const key of [
    'textLink.foreground',
    'editorLink.activeForeground',
    'focusBorder',
    'button.background',
  ]) {
    const color = colors[key]
    if (typeof color === 'string' && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) return color
  }
  const rules = Array.isArray(theme?.settings)
    ? theme.settings
    : Array.isArray(theme?.tokenColors)
      ? theme.tokenColors
      : []
  let best = null
  let bestScore = -1
  for (const rule of rules) {
    if (!rule || typeof rule.settings?.foreground !== 'string') continue
    const color = rule.settings.foreground
    if (!/^#[0-9a-f]{6}$/i.test(color)) continue
    const sat = saturation(color)
    const lum = luminance(color)
    if (lum < 0.08 || lum > 0.9) continue
    const scope = Array.isArray(rule.scope) ? rule.scope.join(' ') : String(rule.scope || '')
    let bonus = 0
    if (/keyword|storage|entity\.name\.(function|type)|support\.(function|type)/.test(scope)) bonus = 0.15
    const score = sat + bonus
    if (score > bestScore) {
      bestScore = score
      best = color
    }
  }
  return best || fallback
}
