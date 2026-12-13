# CodeSnap Local

![CodeSnap Local output: a Rust snippet on a Catppuccin Mocha background](assets/hero.png)

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh-CN.md) · [Website](https://bug0rig.github.io/LocalSnap/)

**Beautiful code screenshots, rendered entirely on your machine.** No uploads, no accounts, no telemetry, and no network calls at runtime. Built for VS Code and Zed, with a standalone CLI for everything else.

[![Platforms](https://img.shields.io/badge/platforms-Linux%20%7C%20macOS%20%7C%20Windows-2f81f7?style=flat-square)](#requirements)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-3fb950?style=flat-square)](#requirements)
[![License](https://img.shields.io/badge/license-MIT-a371f7?style=flat-square)](#license)
[![CI](https://github.com/bug0rig/LocalSnap/actions/workflows/ci.yml/badge.svg)](https://github.com/bug0rig/LocalSnap/actions/workflows/ci.yml)
[![Site](https://github.com/bug0rig/LocalSnap/actions/workflows/pages.yml/badge.svg)](https://bug0rig.github.io/LocalSnap/)

Your source code is turned into an SVG, then rasterised to PNG with [resvg](https://github.com/linebender/resvg). Syntax highlighting comes from locally bundled [Shiki](https://shiki.style) grammars and themes. There is no browser, no screenshot service, and nothing to log into.

---

## Why CodeSnap Local

| | Cloud screenshot tools | CodeSnap Local |
| --- | --- | --- |
| Where your code goes | Uploaded to someone else's server | Never leaves your disk |
| Account required | Usually | Never |
| Works offline | No | Yes |
| Theme | Picked manually | Inherited from your editor |
| Automation | Web UI | CLI, scripts, editor tasks |
| Rendering | Browser or remote worker | Local SVG → PNG with resvg |

It also looks like the editor you are already using. Captures inherit your current theme colours, font family, font size, line height and tab size. Bundled GitHub Dark and JetBrains Mono are only fallbacks.

## Features

- Selection or whole-file capture, with correct starting line numbers
- Inherits your editor's theme, font, sizes and tab width by default
- 33 bundled themes and 64 bundled language grammars, all offline
- Gradient, transparent, solid and custom backgrounds
- Window frame, title, macOS-style dots, line numbers, shadow and watermark
- Adjustable scale, padding, radius, wrapping and tab size
- Live preview panel in VS Code with theme, scale and background controls
- Copy to clipboard, save as PNG, or both — plus a scripting-friendly CLI
- No uploads, no telemetry and no runtime network access

## Quick start

```sh
git clone https://github.com/bug0rig/LocalSnap.git
cd LocalSnap
npm install
npm run build
```

Then pick your front end:

```sh
npm run install:vscode   # install the VS Code / Cursor / Windsurf extension
npm run install:zed      # install the Zed task + keybindings and the CLI wrapper
```

Or try the CLI immediately, without installing anything:

```sh
./bin/codesnap-local --file src/core/render.js --lines 1-12 --out shot.png
```

```
Saved /home/you/LocalSnap/shot.png (1768x910)
Copied to clipboard (wl-copy)
```

## Requirements

- **Node.js 20 or newer.** Needed to build the CLI and extension.
- **A clipboard helper on Linux.** Wayland uses `wl-copy` (from `wl-clipboard`), X11 uses `xclip`. Without one, the PNG is still saved to disk; only the clipboard copy is skipped.
- On Wayland, `xclip` can only fill the X11/XWayland clipboard. Native Wayland apps such as Zed may not see the image, so `wl-copy` is strongly preferred.

If `wl-copy` is missing, the repo can build wl-clipboard from source into `~/.local/bin` without installing anything system-wide:

```sh
npm run install:clipboard
```

This is the only script that downloads anything (the wl-clipboard source tarball). The screenshot pipeline itself never touches the network.

## VS Code

```sh
npm run install:vscode
```

The installer copies the extension into the first extensions directory it finds:

`~/.vscode/extensions`, `~/.vscode-oss/extensions`, `~/.vscode-server/extensions`, `~/.cursor/extensions` or `~/.windsurf/extensions`.

Reload the window afterwards (**Developer: Reload Window** from the command palette).

Prefer a distributable package? After `npm run build`, create a VSIX and install it by hand:

```sh
npm run package:vscode
code --install-extension codesnap-local-0.1.0.vsix
```

### Commands

| Command | What it does | Keybinding |
| --- | --- | --- |
| `CodeSnap Local: Capture Selection` | Capture the selection, or the whole file when nothing is selected | `Ctrl+Alt+C` / `Cmd+Alt+C` |
| `CodeSnap Local: Capture Whole File` | Capture the entire document | — |
| `CodeSnap Local: Open Last Preview` | Reopen the preview for the most recent capture | — |

Both capture commands are also in the editor context menu.

### Preview panel

Every capture opens in a preview tab where you can change the theme, scale and background, toggle decorations, then **Copy PNG**, **Save As…** or **Show File**. The preview enforces a strict content security policy and loads no remote resources.

### Settings that are not appearance options

| Setting | Default | Description |
| --- | --- | --- |
| `codesnapLocal.outputDirectory` | `""` | Where to save PNGs. Relative paths resolve against the workspace; empty means `<system temp>/codesnap-local` |
| `codesnapLocal.copyToClipboard` | `true` | Copy each capture to the clipboard |
| `codesnapLocal.openPreview` | `true` | Open the preview panel after capturing |

A small `settings.json` example:

```json
{
  "codesnapLocal.theme": "catppuccin-mocha",
  "codesnapLocal.background": "custom",
  "codesnapLocal.backgroundColorFrom": "#1e1e2e",
  "codesnapLocal.backgroundColorTo": "#11111b",
  "codesnapLocal.watermark": "@yourhandle"
}
```

### Editor inheritance

By default, CodeSnap Local reads `workbench.colorTheme`, `editor.fontFamily`, `editor.fontSize`, `editor.lineHeight` and `editor.tabSize` from VS Code and uses them for captures. Only settings you explicitly configure under `codesnapLocal.*` override the editor. Untouched settings keep following the editor, including when you switch themes.

If the selected theme cannot be found in your installed extensions, the bundled GitHub Dark theme is used. You can always set `codesnapLocal.theme` to a bundled theme from [the list below](#themes).

## Zed

```sh
npm run install:zed
```

This installs a `codesnap-local` wrapper in `~/.local/bin`, adds two tasks to `~/.config/zed/tasks.json`, and adds the keybindings to `~/.config/zed/keymap.json`. Existing files are backed up first. Existing bindings for the same keys are left untouched, and reinstalling replaces only the CodeSnap tasks.

| Keybinding | Task |
| --- | --- |
| `Alt+C` | `CodeSnap: capture selection or file` |
| `Alt+Shift+C` | `CodeSnap: capture whole file` |

Restart Zed if the tasks do not appear immediately.

The tasks pass `--zed` to the CLI, which reads `ZED_FILE`, `ZED_SELECTED_TEXT`, `ZED_ROW` and `ZED_LANGUAGE`. It locates the selection in the file so line numbers stay accurate. Zed settings are read from `~/.config/zed/settings.json`, including `buffer_font_family`, `buffer_font_size`, `buffer_line_height`, `tab_size` and the selected theme extension. The task uses `--require-clipboard`, so a missing clipboard utility produces a visible error instead of a silent success.

## CLI

The wrapper lives at `./bin/codesnap-local`. After `npm run install:zed` it is also linked as `codesnap-local` in `~/.local/bin`:

```sh
codesnap-local --file src/main.rs --lines 10-40
codesnap-local --stdin --lang python < script.py
codesnap-local --text 'const x = 1' --lang js --theme dracula --out ./shot.png
codesnap-local --zed --whole-file --no-clipboard --print-path
```

### Input

| Flag | Description |
| --- | --- |
| `--file <path>` | Read code from a file. `~` is expanded |
| `--lines <a-b>` | Line range in `--file` (1-based, inclusive). `10` captures one line |
| `--line <n>` | A single line in `--file` |
| `--stdin` | Read code from standard input |
| `--text <code>` | Inline code |
| `--zed` | Read the current file/selection from Zed's environment variables |
| `--whole-file` | With `--zed`, ignore the selection |
| `--lang <id>` | Language id. Otherwise inferred from the file extension or Zed |
| `--title <text>` | Window title. Defaults to the file name |

### Output

| Flag | Description |
| --- | --- |
| `--out <path\|dir>` | PNG path, or a directory for an auto-named file. Default: `~/.cache/codesnap-local` |
| `--no-clipboard` | Do not copy the PNG to the clipboard |
| `--require-clipboard` | Exit with code `2` if the clipboard copy fails |
| `--open` | Open the PNG in the default image viewer |
| `--print-path` | Print only the output path, for scripts |
| `--quiet` | Suppress status messages |

### Editor settings

| Flag | Description |
| --- | --- |
| `--editor <zed\|vscode>` | Inherit theme, font and sizes from that editor's local settings |
| `--zed` | Implies `--editor zed` |

Explicit flags always win. For example, `--editor vscode --theme dracula --font-family "Iosevka"` uses VS Code's sizes with the requested theme and font.

### Appearance

| CLI flag | `codesnapLocal.*` setting | Default |
| --- | --- | --- |
| `--theme <id>` | `theme` | Editor theme, else GitHub Dark |
| `--font-family <name>` | `fontFamily` | Editor font, else JetBrains Mono |
| `--font-size <px>` | `fontSize` | Editor font size, else `15` |
| `--line-height <n>` | `lineHeight` | Editor line height, else `1.55` |
| `--tab-size <n>` | `tabSize` | Editor tab size, else `4` |
| `--scale <n>` | `scale` | `2` (retina) |
| `--padding <px>` | `padding` | `48` |
| `--code-padding <px>` | `codePadding` | `26` |
| `--radius <px>` | `radius` | `12` |
| `--wrap <cols>` | `wrap` | Off (`0`) |
| `--bg <auto\|transparent\|#hex>` | `background` (`auto` / `transparent` / `custom`) | `auto` |
| `--bg-from <#hex>` | `backgroundColorFrom` | Theme accent |
| `--bg-to <#hex>` | `backgroundColorTo` | Darkened theme background |
| `--bg-angle <deg>` | `backgroundAngle` | `135` |
| `--no-window` | `showWindow` | On |
| `--no-title` | `showTitle` | On |
| `--no-traffic-lights` | `showTrafficLights` | On |
| `--no-line-numbers` | `showLineNumbers` | On |
| `--no-shadow` | `showShadow` | On |
| `--watermark <text>` | `watermark` | None |

### Other

| Flag | Description |
| --- | --- |
| `--list-themes` | Print every bundled theme id |
| `--list-languages` | Print every bundled language id |
| `--help` | Full reference |
| `--version` | Print the version |

## Where files are written

| Front end | Default location |
| --- | --- |
| VS Code | `<system temp>/codesnap-local/` unless `codesnapLocal.outputDirectory` is set |
| Zed | `~/.cache/codesnap-local/` (respects `XDG_CACHE_HOME`) |
| CLI | `~/.cache/codesnap-local/`, or exactly what `--out` says |

Files are named `codesnap-YYYYMMDD-HHMMSS.png`; collisions get `-2`, `-3`, and so on.

## Themes

Thirty-three curated themes and sixty-four grammars are bundled at build time. Use `codesnap-local --list-themes` and `--list-languages` for the exact ids.

![Four themes: Catppuccin Mocha, GitHub Dark, Tokyo Night and Gruvbox Light](assets/themes.png)

<details>
<summary><strong>Dark themes (21)</strong></summary>

| | | |
| --- | --- | --- |
| `github-dark` | `one-dark-pro` | `dracula` |
| `nord` | `catppuccin-mocha` | `tokyo-night` |
| `vitesse-dark` | `ayu-dark` | `min-dark` |
| `rose-pine` | `solarized-dark` | `material-theme-palenight` |
| `synthwave-84` | `everforest-dark` | `kanagawa-wave` |
| `monokai` | `night-owl` | `poimandres` |
| `gruvbox-dark-medium` | `dark-plus` | `vesper` |

</details>

<details>
<summary><strong>Light themes (12)</strong></summary>

| | | |
| --- | --- | --- |
| `github-light` | `one-light` | `catppuccin-latte` |
| `vitesse-light` | `ayu-light` | `min-light` |
| `rose-pine-dawn` | `solarized-light` | `everforest-light` |
| `kanagawa-lotus` | `gruvbox-light-medium` | `light-plus` |

</details>

<details>
<summary><strong>Languages (64)</strong></summary>

| | | | |
| --- | --- | --- | --- |
| Assembly | Astro | C | C# |
| C++ | Clojure | CSS | CSV |
| Dart | Diff | Dockerfile | Elixir |
| Erlang | F# | GDScript | GLSL |
| Go | GraphQL | Groovy | Haskell |
| HTML | HTTP | INI | Java |
| JavaScript | JSON | JSON with Comments | JSX |
| Julia | Kotlin | Less | Lua |
| Makefile | Markdown | MDX | Nim |
| Nix | Objective-C | OCaml | Perl |
| PHP | PowerShell | Prisma | Protocol Buffer 3 |
| Python | R | RegExp | Ruby |
| Rust | Sass | Scala | SCSS |
| Shell | SQL | Svelte | Swift |
| TeX | TOML | TSX | TypeScript |
| Vue | XML | YAML | Zig |

</details>

## Troubleshooting

**The PNG is saved but the clipboard is empty.**
Install `wl-clipboard` on Wayland or `xclip` on X11. On Wayland, `xclip` is not enough for Zed and other native Wayland apps; use `wl-copy` or run `npm run install:clipboard`. The CLI reports which clipboard method it used.

**A Zed task does nothing.**
Run `npm run install:zed` after `npm run build`, then restart Zed. Check that the task exists in `~/.config/zed/tasks.json`. If the keybinding was already used in your keymap, the installer leaves it alone and prints the skipped keys.

**The wrong theme or font is used.**
The editor theme and font must be discoverable on disk. Custom themes are read from your editor's settings and installed theme extensions; otherwise CodeSnap Local falls back to GitHub Dark and JetBrains Mono. Pass `--theme` or `--font-family` to force a specific choice. A font also has to be installed for resvg to render it.

**I only want the file path.**
Add `--print-path`. Combine with `--quiet` so nothing else is printed:

```sh
codesnap-local --file main.go --out shot.png --print-path --quiet
```

## What stays local

Everything in the screenshot path is local:

- **Shiki grammars and themes** are bundled into the build. Nothing is fetched from a CDN.
- **Rendering** is SVG generation plus a local native resvg rasteriser. No browser engine, no headless Chrome, no canvas service.
- **Editor settings** are read from local config files (`~/.config/zed`, VS Code's `settings.json` and installed extensions).
- **The VS Code preview** has a strict CSP and no remote assets; a test enforces this.
- **The CLI and extension** make no runtime HTTP requests. The only optional network access is `npm install` and the `install:clipboard` source download.

```
 editor / CLI / stdin
        │  code + editor settings
        ▼
   Shiki highlighter        bundled grammars + themes
        │  themed tokens
        ▼
    SVG layout              window, frame, background, shadow
        │
        ▼
      resvg  ──▶  PNG  ──▶  clipboard and/or disk
```

## Development

```sh
npm test           # unit + end-to-end tests
npm run build      # bundle the CLI and the VS Code extension
npm run package:vscode
npm run build:site # generate the GitHub Pages site into _site/
npm run preview:site
```

Source layout:

- `src/core/` — renderer, theme/language catalogs, colour helpers, editor settings, clipboard
- `src/cli.js` — standalone CLI
- `src/vscode/` — extension host and preview webview
- `zed/` — task and keymap templates
- `site/` — GitHub Pages template and English/Russian/Chinese copy
- `scripts/` — build, install, VSIX packaging and site generation scripts
- `.github/workflows/` — CI, Pages deployment and tagged releases

GitHub Actions runs the tests and builds the CLI on Node 20 and 22, packages the VSIX, deploys the site from `main`, and attaches a VSIX to every `v*` tag.

To add a theme, import it in `src/core/themes.js` and add it to the dark or light module list. To add a language, import its grammar in `src/core/languages.js`, register it in `BY_ID`, and add any file extensions to `EXTENSIONS` in `src/cli.js`.

## License

MIT. See [LICENSE](LICENSE).

Bundled fonts are JetBrains Mono under the SIL Open Font License; see `src/core/fonts/OFL.txt`.
