import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cli = path.join(root, 'src', 'cli.js')

function run(args, options = {}) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: 'utf8',
    input: '',
    timeout: 20000,
    ...options,
  })
}

function isPng(file) {
  const buffer = fs.readFileSync(file)
  return buffer.length > 100 && buffer.subarray(1, 4).toString('ascii') === 'PNG'
}

test('CLI prints version, help and catalogues', () => {
  assert.equal(run(['--version']).stdout, '0.1.0\n')
  assert.match(run(['--help']).stdout, /Usage:\s+codesnap-local/)
  assert.match(run(['--list-themes']).stdout, /github-dark/)
  assert.match(run(['--list-languages']).stdout, /javascript/)
})

test('CLI renders inline text to an explicit PNG path', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codesnap-cli-'))
  try {
    const output = path.join(directory, 'shot.png')
    const result = run([
      '--text', 'const answer = 42',
      '--lang', 'javascript',
      '--title', 'answer.js',
      '--no-clipboard',
      '--out', output,
      '--print-path',
      '--quiet',
    ])
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), output)
    assert.ok(isPng(output))
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('CLI renders a line range from a file', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codesnap-cli-'))
  try {
    const source = path.join(directory, 'sample.rs')
    fs.writeFileSync(source, 'fn one() {}\nfn two() {}\nfn three() {}\n')
    const output = path.join(directory, 'range.png')
    const result = run([
      '--file', source,
      '--lines', '2-3',
      '--no-clipboard',
      '--out', output,
      '--quiet',
    ])
    assert.equal(result.status, 0, result.stderr)
    assert.ok(isPng(output))
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('CLI supports Zed environment variables', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codesnap-cli-'))
  try {
    const source = path.join(directory, 'main.py')
    fs.writeFileSync(source, 'a = 1\nb = 2\nc = 3\n')
    const output = path.join(directory, 'zed.png')
    const result = run(['--zed', '--no-clipboard', '--out', output, '--quiet'], {
      env: {
        ...process.env,
        ZED_FILE: source,
        ZED_SELECTED_TEXT: 'b = 2\nc = 3',
        ZED_LANGUAGE: 'Python',
      },
    })
    assert.equal(result.status, 0, result.stderr)
    assert.ok(isPng(output))

    const whole = path.join(directory, 'whole.png')
    const wholeResult = run(['--zed', '--whole-file', '--no-clipboard', '--out', whole, '--quiet'], {
      env: { ...process.env, ZED_FILE: source, ZED_LANGUAGE: 'Python' },
    })
    assert.equal(wholeResult.status, 0, wholeResult.stderr)
    assert.ok(isPng(whole))
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('CLI creates unique names when --out points to a directory', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codesnap-cli-'))
  try {
    for (let index = 0; index < 2; index += 1) {
      const result = run([
        '--text', `const n = ${index}`,
        '--lang', 'javascript',
        '--no-clipboard',
        '--out', directory,
        '--print-path',
        '--quiet',
      ])
      assert.equal(result.status, 0, result.stderr)
      assert.ok(isPng(result.stdout.trim()))
    }
    assert.equal(fs.readdirSync(directory).length, 2)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('the wrapper resolves symlinks before locating the bundle', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'codesnap-wrapper-'))
  try {
    const packageRoot = path.join(directory, 'package')
    const bin = path.join(packageRoot, 'bin')
    const dist = path.join(packageRoot, 'dist')
    fs.mkdirSync(bin, { recursive: true })
    fs.mkdirSync(dist, { recursive: true })
    const wrapper = path.join(bin, 'codesnap-local')
    fs.copyFileSync(path.join(root, 'bin', 'codesnap-local'), wrapper)
    fs.chmodSync(wrapper, 0o755)
    fs.writeFileSync(path.join(dist, 'codesnap.cjs'), 'process.stdout.write("resolved\\n")\n')

    const link = path.join(directory, 'installed-link')
    fs.symlinkSync(wrapper, link)
    const result = spawnSync(link, [], { cwd: directory, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout, 'resolved\n')
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('CLI reports errors with a non-zero exit code', () => {
  const unknown = run(['--not-an-option'])
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /Unknown option/)

  const empty = run(['--text', '   '], { input: '' })
  assert.equal(empty.status, 1)
  assert.match(empty.stderr, /Nothing to capture/)

  const missing = run(['--file'])
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /Missing value/)
})
