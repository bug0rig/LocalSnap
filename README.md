# CodeSnap Local

Beautiful code screenshots rendered **entirely on your machine**. No uploads, no accounts, no telemetry, no network calls at runtime. Works in VS Code and Zed, and also as a standalone CLI.

The renderer generates an SVG from syntax-highlighted code and rasterises it with [resvg](https://github.com/linebender/resvg). Syntax highlighting uses locally bundled [Shiki](https://shiki.style) grammars and themes. Screenshots inherit the current editor's theme colours, font family, font size, line height and tab size; bundled JetBrains Mono and GitHub Dark remain the fallbacks.

## Features

- Selection or whole-file capture, with correct starting line numbers
- Uses your editor's current theme, font, sizes and tab width by default
- 33 bundled Shiki themes and 64 bundled language grammars
- Gradient, transparent, solid and custom-colour backgrounds
- Adjustable scale, font size, line height, padding, radius, wrapping and tab size
- Optional window frame, title, macOS-style dots, line numbers and shadow
- Preview panel in VS Code with live theme/scale/background toggles
- Copy to clipboard, save as PNG, or both
- Zero runtime network access

## Requirements

- Node.js 18 or newer
- For clipboard support on Linux: `wl-clipboard` (Wayland) or `xclip` (X11). The PNG is always saved to disk even if no clipboard tool is available. On Wayland, `xclip` only fills the X11/XWayland clipboard, which native apps such as Zed may not read; `wl-copy` is strongly preferred.

```sh
npm install
npm run build
npm run install:clipboard   # optional: builds wl-clipboard into ~/.local/bin on Wayland
```

## VS Code

Install the extension into the first detected editor extensions directory (`~/.vscode/extensions`, `~/.vscode-oss/extensions`, `~/.vscode-server/extensions`, `~/.cursor/extensions` or `~/.windsurf/extensions`):

```sh
npm run install:vscode
```

Then reload the window. Alternatively build a VSIX with `npm run package:vscode` and install it with `code --install-extension codesnap-local-0.1.0.vsix`.

Commands:

| Command | What it does | Keybinding |
| --- | --- | --- |
| `CodeSnap Local: Capture Selection` | Capture the current selection (or prompt for the whole file) | `Ctrl+Alt+C` / `Cmd+Alt+C` |
| `CodeSnap Local: Capture Whole File` | Capture the entire document | — |
| `CodeSnap Local: Open Last Preview` | Reopen the preview for the last capture | — |

Both capture commands are also in the editor context menu.

Settings are under `codesnapLocal.*`: `theme`, `fontFamily`, `scale`, `fontSize`, `lineHeight`, `padding`, `codePadding`, `radius`, `wrap`, `tabSize`, `showWindow`, `showTitle`, `showTrafficLights`, `showLineNumbers`, `showShadow`, `background` (`auto` / `transparent` / `custom`), `backgroundColorFrom`, `backgroundColorTo`, `backgroundAngle`, `watermark`, `outputDirectory`, `copyToClipboard` and `openPreview`.

By default the extension reads `workbench.colorTheme`, `editor.fontFamily`, `editor.fontSize`, `editor.lineHeight` and `editor.tabSize` from your VS Code settings and uses them for captures. Any `codesnapLocal.*` setting you explicitly configure takes precedence; untouched settings keep inheriting from the editor.

The preview panel lets you change the theme, scale, background and decorations without leaving the editor. **Copy PNG**, **Save As…** and **Show File** are available in its toolbar.

## Zed

Install the CLI wrapper and merge the tasks/keybindings into your Zed configuration:

```sh
npm run install:zed
```

Existing `tasks.json` and `keymap.json` files are backed up before modification. Restart Zed if the tasks do not appear immediately.

| Keybinding | Task |
| --- | --- |
| `Alt+C` | `CodeSnap: capture selection or file` |
| `Alt+Shift+C` | `CodeSnap: capture whole file` |

The tasks pass `--zed` to the CLI, which reads `ZED_FILE`, `ZED_SELECTED_TEXT`, `ZED_ROW` and `ZED_LANGUAGE` from Zed. The selection's start line is located in the file so line numbers stay accurate. `--zed` also reads `~/.config/zed/settings.json` and the selected theme extension to inherit the theme colours, `buffer_font_family`, `buffer_font_size`, `buffer_line_height` and `tab_size`. The tasks use `--require-clipboard`, so a missing clipboard utility produces a visible error instead of silently succeeding.

On Wayland, run `npm run install:clipboard` once if `wl-copy` is missing — without it, the CLI falls back to `xclip`, and Zed may not see the image even though the CLI reports a successful copy. The CLI now prints a warning for that case.

PNG files are written to `~/.cache/codesnap-local` by Zed and to the system temp folder by the VS Code extension unless `outputDirectory` is configured.

## CLI

The bundled binary is available as `codesnap-local` after `npm run install:zed`, or directly from this folder:

```sh
./bin/codesnap-local --file src/main.rs --lines 10-40
./bin/codesnap-local --stdin --lang python < script.py
./bin/codesnap-local --text 'const x = 1' --lang js --theme dracula --out ./shot.png
./bin/codesnap-local --zed --whole-file --no-clipboard --print-path
```

Input: `--file`, `--lines`, `--line`, `--stdin`, `--text`, `--zed` / `--whole-file`, `--lang`, `--title`.

Output: `--out`, `--no-clipboard`, `--require-clipboard`, `--open`, `--print-path`, `--quiet`.

Appearance: `--theme`, `--font-family`, `--scale`, `--font-size`, `--line-height`, `--padding`, `--code-padding`, `--radius`, `--wrap`, `--tab-size`, `--bg auto|transparent|#hex`, `--bg-from`, `--bg-to`, `--bg-angle`, `--no-window`, `--no-title`, `--no-traffic-lights`, `--no-line-numbers`, `--no-shadow`, `--watermark`.

Editor inheritance: `--editor <zed|vscode>` reads that editor's settings file and installed themes. Explicit flags always win: for example `--editor vscode --theme dracula --font-family "Iosevka"` uses VS Code's sizes but the requested theme and font. `--zed` implies `--editor zed`.

Other: `--list-themes`, `--list-languages`, `--help`, `--version`. Run `codesnap-local --help` for the full reference.

## Development

```sh
npm test           # unit + end-to-end tests
npm run build      # bundles the CLI and the VS Code extension
```

Source layout:

- `src/core/` — renderer, themes, languages, colour helpers, clipboard
- `src/cli.js` — standalone CLI
- `src/vscode/` — extension host and preview webview
- `zed/` — task and keymap templates
- `scripts/` — build, install and VSIX packaging scripts

## License

MIT. See the `LICENSE` file. Bundled fonts are JetBrains Mono (SIL Open Font License; see `src/core/fonts/OFL.txt`).
