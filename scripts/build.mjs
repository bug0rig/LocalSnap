import esbuild from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function size(file) {
  const bytes = fs.statSync(file).size
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function copyFonts(destination) {
  fs.mkdirSync(destination, { recursive: true })
  fs.cpSync(path.join(root, 'src', 'core', 'fonts'), destination, { recursive: true })
}

async function buildCli() {
  fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true })
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
  const outfile = path.join(root, 'dist', 'codesnap.cjs')
  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'cli.js')],
    outfile,
    bundle: true,
    platform: 'node',
    target: 'node18',
    format: 'cjs',
    external: ['@resvg/resvg-js'],
    minify: true,
    legalComments: 'inline',
    logLevel: 'warning',
  })
  copyFonts(path.join(root, 'dist', 'fonts'))
  fs.chmodSync(path.join(root, 'bin', 'codesnap-local'), 0o755)
  console.log(`CLI      dist/codesnap.cjs (${size(outfile)})`)
}

function stageResvg(destination) {
  const source = path.join(root, 'node_modules', '@resvg')
  if (!fs.existsSync(source)) {
    throw new Error('@resvg/resvg-js is not installed. Run npm install first.')
  }
  fs.mkdirSync(destination, { recursive: true })
  for (const name of fs.readdirSync(source)) {
    if (name === 'resvg-js' || name.startsWith('resvg-js-')) {
      fs.cpSync(path.join(source, name), path.join(destination, name), {
        recursive: true,
        dereference: true,
      })
    }
  }
}

async function buildExtension() {
  fs.rmSync(path.join(root, 'vscode', 'dist'), { recursive: true, force: true })
  fs.mkdirSync(path.join(root, 'vscode', 'dist'), { recursive: true })
  const outfile = path.join(root, 'vscode', 'dist', 'extension.js')
  await esbuild.build({
    entryPoints: [path.join(root, 'src', 'vscode', 'extension.js')],
    outfile,
    bundle: true,
    platform: 'node',
    target: 'node18',
    format: 'cjs',
    external: ['vscode', '@resvg/resvg-js'],
    minify: true,
    legalComments: 'inline',
    logLevel: 'warning',
  })
  copyFonts(path.join(root, 'vscode', 'dist', 'fonts'))
  stageResvg(path.join(root, 'vscode', 'dist', 'node_modules', '@resvg'))
  console.log(`VS Code  vscode/dist/extension.js (${size(outfile)})`)
}

await buildCli()
await buildExtension()
console.log('Done. Run `npm run install:vscode` and/or `npm run install:zed`.')
