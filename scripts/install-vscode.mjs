import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'vscode')
const { version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))
const home = os.homedir()

if (!fs.existsSync(path.join(source, 'dist', 'extension.js'))) {
  console.error('vscode/dist/extension.js is missing. Run `npm run build` first.')
  process.exit(1)
}

const candidates = [
  path.join(home, '.vscode', 'extensions'),
  path.join(home, '.vscode-oss', 'extensions'),
  path.join(home, '.vscode-server', 'extensions'),
  path.join(home, '.cursor', 'extensions'),
  path.join(home, '.windsurf', 'extensions'),
]
const extensionsDirectory = candidates.find(directory => fs.existsSync(directory)) || candidates[0]
const target = path.join(extensionsDirectory, `local.codesnap-local-${version}`)

fs.mkdirSync(extensionsDirectory, { recursive: true })
fs.rmSync(target, { recursive: true, force: true })
fs.mkdirSync(target, { recursive: true })

for (const file of ['package.json', 'icon.png', 'README.md', 'LICENSE']) {
  const from = path.join(source, file)
  if (fs.existsSync(from)) fs.copyFileSync(from, path.join(target, file))
}
const assets = path.join(root, 'assets')
if (fs.existsSync(assets)) fs.cpSync(assets, path.join(target, 'assets'), { recursive: true })
fs.cpSync(path.join(source, 'dist'), path.join(target, 'dist'), { recursive: true })

console.log(`Installed CodeSnap Local to:\n  ${target}\n`)
console.log('Restart the editor, or run "Developer: Reload Window" from the command palette.')
