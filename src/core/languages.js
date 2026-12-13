// Curated, bundled TextMate grammars. Nothing is downloaded at runtime.

import javascript from '@shikijs/langs/javascript'
import typescript from '@shikijs/langs/typescript'
import jsx from '@shikijs/langs/jsx'
import tsx from '@shikijs/langs/tsx'
import json from '@shikijs/langs/json'
import jsonc from '@shikijs/langs/jsonc'
import html from '@shikijs/langs/html'
import css from '@shikijs/langs/css'
import scss from '@shikijs/langs/scss'
import sass from '@shikijs/langs/sass'
import less from '@shikijs/langs/less'
import python from '@shikijs/langs/python'
import rust from '@shikijs/langs/rust'
import go from '@shikijs/langs/go'
import java from '@shikijs/langs/java'
import c from '@shikijs/langs/c'
import cpp from '@shikijs/langs/cpp'
import csharp from '@shikijs/langs/csharp'
import shellscript from '@shikijs/langs/shellscript'
import yaml from '@shikijs/langs/yaml'
import toml from '@shikijs/langs/toml'
import markdown from '@shikijs/langs/markdown'
import mdx from '@shikijs/langs/mdx'
import sql from '@shikijs/langs/sql'
import php from '@shikijs/langs/php'
import ruby from '@shikijs/langs/ruby'
import kotlin from '@shikijs/langs/kotlin'
import swift from '@shikijs/langs/swift'
import lua from '@shikijs/langs/lua'
import glsl from '@shikijs/langs/glsl'
import xml from '@shikijs/langs/xml'
import diff from '@shikijs/langs/diff'
import ini from '@shikijs/langs/ini'
import docker from '@shikijs/langs/docker'
import makefile from '@shikijs/langs/makefile'
import powershell from '@shikijs/langs/powershell'
import vue from '@shikijs/langs/vue'
import svelte from '@shikijs/langs/svelte'
import zig from '@shikijs/langs/zig'
import haskell from '@shikijs/langs/haskell'
import elixir from '@shikijs/langs/elixir'
import dart from '@shikijs/langs/dart'
import r from '@shikijs/langs/r'
import scala from '@shikijs/langs/scala'
import clojure from '@shikijs/langs/clojure'
import nim from '@shikijs/langs/nim'
import asm from '@shikijs/langs/asm'
import tex from '@shikijs/langs/tex'
import graphql from '@shikijs/langs/graphql'
import prisma from '@shikijs/langs/prisma'
import groovy from '@shikijs/langs/groovy'
import objectiveC from '@shikijs/langs/objective-c'
import perl from '@shikijs/langs/perl'
import julia from '@shikijs/langs/julia'
import ocaml from '@shikijs/langs/ocaml'
import fsharp from '@shikijs/langs/fsharp'
import erlang from '@shikijs/langs/erlang'
import nix from '@shikijs/langs/nix'
import proto from '@shikijs/langs/proto'
import regexp from '@shikijs/langs/regexp'
import http from '@shikijs/langs/http'
import csv from '@shikijs/langs/csv'
import astro from '@shikijs/langs/astro'
import gdscript from '@shikijs/langs/gdscript'

const BY_ID = {
  javascript,
  typescript,
  jsx,
  tsx,
  json,
  jsonc,
  html,
  css,
  scss,
  sass,
  less,
  python,
  rust,
  go,
  java,
  c,
  cpp,
  csharp,
  shellscript,
  yaml,
  toml,
  markdown,
  mdx,
  sql,
  php,
  ruby,
  kotlin,
  swift,
  lua,
  glsl,
  xml,
  diff,
  ini,
  docker,
  makefile,
  powershell,
  vue,
  svelte,
  zig,
  haskell,
  elixir,
  dart,
  r,
  scala,
  clojure,
  nim,
  asm,
  tex,
  graphql,
  prisma,
  groovy,
  'objective-c': objectiveC,
  perl,
  julia,
  ocaml,
  fsharp,
  erlang,
  nix,
  proto,
  regexp,
  http,
  csv,
  astro,
  gdscript,
}

function norm(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
}

// Every grammar (including embedded ones) is needed by the tokenizer.
export const LANG_MODULES = Object.values(BY_ID).flat()

const ALIASES = new Map()
const DISPLAY = new Map()
const GROUPS = new Map()

for (const [id, module] of Object.entries(BY_ID)) {
  const grammars = Array.isArray(module) ? module : [module]
  const target = grammars.find(g => g.name === id) || grammars[grammars.length - 1]
  if (!target) continue
  GROUPS.set(id, grammars)
  GROUPS.set(target.name, grammars)
  ALIASES.set(norm(id), target.name)
  ALIASES.set(norm(target.name), target.name)
  for (const alias of target.aliases || []) {
    ALIASES.set(norm(alias), target.name)
    GROUPS.set(norm(alias), grammars)
  }
  DISPLAY.set(target.name, target.displayName || target.name)
}

// Names that editors use but grammars do not always expose as aliases.
const EXTRA = {
  javascriptreact: 'jsx',
  typescriptreact: 'tsx',
  plaintext: 'text',
  plain: 'text',
  text: 'text',
  gitcommit: 'text',
  gitrebase: 'text',
  log: 'text',
  dotenv: 'ini',
  properties: 'ini',
  makefile: 'make',
  dockerfile: 'docker',
  objectivec: 'objective-c',
  objc: 'objective-c',
  c: 'c',
  'c++': 'cpp',
  cplusplus: 'cpp',
  'c#': 'csharp',
  cs: 'csharp',
  'f#': 'fsharp',
  fs: 'fsharp',
  shellscript: 'shellscript',
  shell: 'shellscript',
  sh: 'shellscript',
  bash: 'shellscript',
  zsh: 'shellscript',
  protocolbuffer: 'proto',
  protobuf: 'proto',
  latex: 'tex',
  assembly: 'asm',
  asm: 'asm',
  glsl: 'glsl',
  jsonwithcomments: 'jsonc',
  json5: 'json',
  markdown: 'markdown',
  md: 'markdown',
  vue: 'vue',
  svelte: 'svelte',
  astro: 'astro',
  gdscript: 'gdscript',
  visualbasic: 'text',
  vb: 'text',
  plaintextfile: 'text',
}

export function resolveLanguage(value) {
  if (!value) return 'text'
  const raw = String(value).trim().toLowerCase()
  const key = norm(raw)
  if (!key) return 'text'
  if (EXTRA[key]) return EXTRA[key]
  if (ALIASES.has(key)) return ALIASES.get(key)
  // Accept editor-style labels such as "JavaScript (React)" or "Rust file":
  // try the longest known prefix of the label before falling back to text.
  const words = raw.split(/[^a-z0-9+#.-]+/).filter(Boolean)
  for (let count = words.length; count >= 1; count -= 1) {
    const candidate = norm(words.slice(0, count).join(''))
    if (candidate === key) continue
    if (EXTRA[candidate]) return EXTRA[candidate]
    if (ALIASES.has(candidate)) return ALIASES.get(candidate)
  }
  const first = key.split(/[()[\],]/)[0]
  if (first && first !== key) {
    if (EXTRA[first]) return EXTRA[first]
    if (ALIASES.has(first)) return ALIASES.get(first)
  }
  return 'text'
}

export function listLanguages() {
  return [...DISPLAY.entries()]
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

/** Grammar set needed to tokenize a language (includes embedded dependencies). */
export function languageGrammars(language) {
  return GROUPS.get(language) || null
}
