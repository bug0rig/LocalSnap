import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'vscode')
const { version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))

if (!fs.existsSync(path.join(source, 'dist', 'extension.js'))) {
  console.error('vscode/dist/extension.js is missing. Run `npm run build` first.')
  process.exit(1)
}

for (const file of ['README.md', 'LICENSE']) {
  const from = path.join(root, file)
  if (fs.existsSync(from)) fs.copyFileSync(from, path.join(source, file))
}

// The README references screenshots with relative paths. og.png is the social
// preview for the website and does not belong in the extension package.
const assets = path.join(root, 'assets')
if (fs.existsSync(assets)) {
  fs.rmSync(path.join(source, 'assets'), { recursive: true, force: true })
  fs.cpSync(assets, path.join(source, 'assets'), {
    recursive: true,
    filter: (file) => path.basename(file) !== 'og.png',
  })
}

const vsce = path.join(
  root,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'vsce.cmd' : 'vsce',
)
if (!fs.existsSync(vsce)) {
  console.error('vsce is not installed. Run `npm install` first.')
  process.exit(1)
}

const output = path.join(root, `codesnap-local-${version}.vsix`)
fs.rmSync(output, { force: true })
const result = spawnSync(
  vsce,
  [
    'package',
    '--no-dependencies',
    '--allow-missing-repository',
    '--out',
    output,
  ],
  { cwd: source, stdio: 'inherit' },
)
if (result.status !== 0) process.exit(result.status || 1)
const size = fs.statSync(output).size
console.log(`\nVSIX: ${output} (${(size / 1024 / 1024).toFixed(2)} MB)`)
console.log(`Install with: code --install-extension "${output}"`)
