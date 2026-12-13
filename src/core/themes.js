// Curated, bundled Shiki themes. No theme is fetched at runtime.

import githubDark from '@shikijs/themes/github-dark'
import githubLight from '@shikijs/themes/github-light'
import oneDarkPro from '@shikijs/themes/one-dark-pro'
import oneLight from '@shikijs/themes/one-light'
import dracula from '@shikijs/themes/dracula'
import nord from '@shikijs/themes/nord'
import catppuccinMocha from '@shikijs/themes/catppuccin-mocha'
import catppuccinLatte from '@shikijs/themes/catppuccin-latte'
import tokyoNight from '@shikijs/themes/tokyo-night'
import vitesseDark from '@shikijs/themes/vitesse-dark'
import vitesseLight from '@shikijs/themes/vitesse-light'
import ayuDark from '@shikijs/themes/ayu-dark'
import ayuLight from '@shikijs/themes/ayu-light'
import minDark from '@shikijs/themes/min-dark'
import minLight from '@shikijs/themes/min-light'
import rosePine from '@shikijs/themes/rose-pine'
import rosePineDawn from '@shikijs/themes/rose-pine-dawn'
import solarizedDark from '@shikijs/themes/solarized-dark'
import solarizedLight from '@shikijs/themes/solarized-light'
import materialPalenight from '@shikijs/themes/material-theme-palenight'
import synthwave84 from '@shikijs/themes/synthwave-84'
import everforestDark from '@shikijs/themes/everforest-dark'
import everforestLight from '@shikijs/themes/everforest-light'
import kanagawaWave from '@shikijs/themes/kanagawa-wave'
import kanagawaLotus from '@shikijs/themes/kanagawa-lotus'
import monokai from '@shikijs/themes/monokai'
import nightOwl from '@shikijs/themes/night-owl'
import poimandres from '@shikijs/themes/poimandres'
import gruvboxDark from '@shikijs/themes/gruvbox-dark-medium'
import gruvboxLight from '@shikijs/themes/gruvbox-light-medium'
import darkPlus from '@shikijs/themes/dark-plus'
import lightPlus from '@shikijs/themes/light-plus'
import vesper from '@shikijs/themes/vesper'

const DARK_MODULES = [
  githubDark,
  oneDarkPro,
  dracula,
  nord,
  catppuccinMocha,
  tokyoNight,
  vitesseDark,
  ayuDark,
  minDark,
  rosePine,
  solarizedDark,
  materialPalenight,
  synthwave84,
  everforestDark,
  kanagawaWave,
  monokai,
  nightOwl,
  poimandres,
  gruvboxDark,
  darkPlus,
  vesper,
]

const LIGHT_MODULES = [
  githubLight,
  oneLight,
  catppuccinLatte,
  vitesseLight,
  ayuLight,
  minLight,
  rosePineDawn,
  solarizedLight,
  everforestLight,
  kanagawaLotus,
  gruvboxLight,
  lightPlus,
]

const ALL_MODULES = [...DARK_MODULES, ...LIGHT_MODULES]

const LABEL_OVERRIDES = {
  'github-dark': 'GitHub Dark',
  'github-light': 'GitHub Light',
  'one-dark-pro': 'One Dark Pro',
  'one-light': 'One Light',
  'tokyo-night': 'Tokyo Night',
  'material-theme-palenight': 'Material Palenight',
  'synthwave-84': 'Synthwave \u201984',
  'dark-plus': 'Dark+',
  'light-plus': 'Light+',
  'gruvbox-dark-medium': 'Gruvbox Dark',
  'gruvbox-light-medium': 'Gruvbox Light',
  'rose-pine': 'Ros\u00e9 Pine',
  'rose-pine-dawn': 'Ros\u00e9 Pine Dawn',
}

function labelFor(theme) {
  if (LABEL_OVERRIDES[theme.name]) return LABEL_OVERRIDES[theme.name]
  if (theme.displayName) return theme.displayName
  return theme.name
    .split('-')
    .map(w => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ')
}

function normalize(theme) {
  const bg = theme.colors?.['editor.background'] || '#1e1e1e'
  const fg = theme.colors?.['editor.foreground'] || '#d4d4d4'
  return {
    id: theme.name,
    label: labelFor(theme),
    type: theme.type === 'light' ? 'light' : 'dark',
    bg,
    fg,
    theme,
  }
}

const THEME_MAP = new Map(ALL_MODULES.map(t => [t.name, normalize(t)]))
const THEME_ALIASES = new Map()
for (const t of THEME_MAP.values()) {
  THEME_ALIASES.set(t.id.toLowerCase(), t.id)
  THEME_ALIASES.set(t.label.toLowerCase().replace(/\s+/g, '-'), t.id)
}

export const DEFAULT_THEME = 'github-dark'
export const THEME_MODULES = ALL_MODULES

export function resolveThemeId(id) {
  if (!id) return DEFAULT_THEME
  const key = String(id).trim().toLowerCase()
  return THEME_ALIASES.get(key) || THEME_ALIASES.get(key.replace(/\s+/g, '-')) || DEFAULT_THEME
}

export function getTheme(id) {
  return THEME_MAP.get(resolveThemeId(id))
}

export function listThemes() {
  return [...THEME_MAP.values()].map(({ id, label, type, bg, fg }) => ({ id, label, type, bg, fg }))
}
