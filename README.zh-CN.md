# CodeSnap Local

![CodeSnap Local 输出：Catppuccin Mocha 背景上的一段 Rust 代码](assets/hero.png)

[English](README.md) · [Русский](README.ru.md) · **简体中文** · [网站](https://bug0rig.github.io/LocalSnap/)

**漂亮的代码截图，完全在你的电脑上渲染。** 不上传、不注册、无遥测，运行时也没有任何网络请求。为 VS Code 和 Zed 打造，另外提供独立的 CLI。

[![平台](https://img.shields.io/badge/platforms-Linux%20%7C%20macOS%20%7C%20Windows-2f81f7?style=flat-square)](#环境要求)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-3fb950?style=flat-square)](#环境要求)
[![许可证](https://img.shields.io/badge/license-MIT-a371f7?style=flat-square)](#许可证)
[![CI](https://github.com/bug0rig/LocalSnap/actions/workflows/ci.yml/badge.svg)](https://github.com/bug0rig/LocalSnap/actions/workflows/ci.yml)
[![网站](https://github.com/bug0rig/LocalSnap/actions/workflows/pages.yml/badge.svg)](https://bug0rig.github.io/LocalSnap/)

源代码先转成 SVG，再用 [resvg](https://github.com/linebender/resvg) 光栅化为 PNG。语法高亮来自随构建打包的本地 [Shiki](https://shiki.style) 语法和主题。没有浏览器，没有截图服务，也不需要登录任何账号。

---

## 为什么选择 CodeSnap Local

| | 云端截图工具 | CodeSnap Local |
| --- | --- | --- |
| 代码去了哪里 | 上传到别人的服务器 | 始终留在你的磁盘上 |
| 需要账号 | 通常需要 | 从不需要 |
| 能否离线使用 | 不能 | 可以 |
| 主题 | 手动挑选 | 从编辑器继承 |
| 自动化 | 网页界面 | CLI、脚本、编辑器任务 |
| 渲染方式 | 浏览器或远程 worker | 本地 SVG → PNG，由 resvg 完成 |

它看起来也像你正在使用的编辑器。截图会继承当前主题、字体、字号、行高和 Tab 宽度。内置的 GitHub Dark 和 JetBrains Mono 只是回退方案。

## 功能

- 截取选区或整个文件，行号准确
- 默认从编辑器继承主题、字体、字号和 Tab 宽度
- 33 个内置主题和 64 种语言语法，全部离线
- 渐变、透明、纯色和自定义背景
- 窗口边框、标题、macOS 风格圆点、行号、阴影和水印
- 可调缩放、边距、圆角、自动换行和 Tab 宽度
- VS Code 中的实时预览，可调整主题、缩放和背景
- 复制到剪贴板、保存为 PNG，或两者都做，并配有适合脚本的 CLI
- 无上传、无遥测、运行时不访问网络

## 快速开始

```sh
git clone https://github.com/bug0rig/LocalSnap.git
cd LocalSnap
npm install
npm run build
```

然后选择你的界面：

```sh
npm run install:vscode   # VS Code / Cursor / Windsurf 扩展
npm run install:zed      # Zed 任务和快捷键，加上 CLI 包装脚本
```

或者不安装任何东西，直接试用 CLI：

```sh
./bin/codesnap-local --file src/core/render.js --lines 1-12 --out shot.png
```

```
Saved /home/you/LocalSnap/shot.png (1768x910)
Copied to clipboard (wl-copy)
```

## 环境要求

- **Node.js 20 或更高版本。** 用于构建 CLI 和扩展。
- **Linux 上需要剪贴板工具。** Wayland 使用 `wl-copy`（来自 `wl-clipboard`），X11 使用 `xclip`。没有它，PNG 仍会保存到磁盘，只是跳过剪贴板复制。
- 在 Wayland 下，`xclip` 只能写入 X11/XWayland 剪贴板，Zed 等原生 Wayland 应用可能读不到图像，因此强烈建议使用 `wl-copy`。

如果没有 `wl-copy`，仓库可以在不向系统安装任何东西的情况下，从源码构建 wl-clipboard 到 `~/.local/bin`：

```sh
npm run install:clipboard
```

这是唯一会下载东西的脚本（wl-clipboard 源码压缩包）。截图流程本身从不访问网络。

## VS Code

```sh
npm run install:vscode
```

安装器会把扩展复制到第一个找到的扩展目录：

`~/.vscode/extensions`、`~/.vscode-oss/extensions`、`~/.vscode-server/extensions`、`~/.cursor/extensions` 或 `~/.windsurf/extensions`。

之后重载窗口（命令面板中的 **Developer: Reload Window**）。

想要可分发的安装包？在 `npm run build` 之后生成 VSIX 并手动安装：

```sh
npm run package:vscode
code --install-extension codesnap-local-0.1.0.vsix
```

### 命令

| 命令 | 作用 | 快捷键 |
| --- | --- | --- |
| `CodeSnap Local: Capture Selection` | 截取选区；没有选区时截取整个文件 | `Ctrl+Alt+C` / `Cmd+Alt+C` |
| `CodeSnap Local: Capture Whole File` | 截取整个文档 | — |
| `CodeSnap Local: Open Last Preview` | 重新打开最近一次截图的预览 | — |

两个截图命令也出现在编辑器右键菜单中。

### 预览面板

每次截图都会在预览标签页中打开。你可以在这里更换主题、缩放和背景，开关装饰元素，然后点击 **Copy PNG**、**Save As…** 或 **Show File**。预览使用严格的内容安全策略，不加载任何远程资源。

### 外观之外的设置

| 设置 | 默认值 | 说明 |
| --- | --- | --- |
| `codesnapLocal.outputDirectory` | `""` | PNG 保存位置。相对路径基于工作区；空值表示 `<系统临时目录>/codesnap-local` |
| `codesnapLocal.copyToClipboard` | `true` | 每次截图都复制到剪贴板 |
| `codesnapLocal.openPreview` | `true` | 截图后打开预览面板 |

一个简单的 `settings.json` 示例：

```json
{
  "codesnapLocal.theme": "catppuccin-mocha",
  "codesnapLocal.background": "custom",
  "codesnapLocal.backgroundColorFrom": "#1e1e2e",
  "codesnapLocal.backgroundColorTo": "#11111b",
  "codesnapLocal.watermark": "@yourhandle"
}
```

### 继承编辑器设置

默认情况下，CodeSnap Local 会从 VS Code 读取 `workbench.colorTheme`、`editor.fontFamily`、`editor.fontSize`、`editor.lineHeight` 和 `editor.tabSize` 并用于截图。只有你明确配置的 `codesnapLocal.*` 设置才会覆盖编辑器。未设置的项会继续跟随编辑器，包括切换主题时。

如果所选主题没有在已安装的扩展中找到，会使用内置的 GitHub Dark。你也可以随时把 `codesnapLocal.theme` 设为[下方列表](#主题)中的内置主题。

## Zed

```sh
npm run install:zed
```

这会在 `~/.local/bin` 中安装 `codesnap-local` 包装脚本，向 `~/.config/zed/tasks.json` 添加两个任务，并把快捷键写入 `~/.config/zed/keymap.json`。现有文件会先备份。已经占用相同按键的绑定不会被改动，重复安装只会替换 CodeSnap 任务。

| 快捷键 | 任务 |
| --- | --- |
| `Alt+C` | `CodeSnap: capture selection or file` |
| `Alt+Shift+C` | `CodeSnap: capture whole file` |

如果任务没有立即出现，请重启 Zed。

任务会向 CLI 传入 `--zed`，CLI 读取 `ZED_FILE`、`ZED_SELECTED_TEXT`、`ZED_ROW` 和 `ZED_LANGUAGE`。它会在文件中定位选区，因此行号保持准确。Zed 设置从 `~/.config/zed/settings.json` 读取，包括 `buffer_font_family`、`buffer_font_size`、`buffer_line_height`、`tab_size` 和所选主题扩展。任务使用 `--require-clipboard`，缺少剪贴板工具时会显示错误，而不是静默成功。

## CLI

包装脚本位于 `./bin/codesnap-local`。运行 `npm run install:zed` 后，它也会以 `codesnap-local` 链接到 `~/.local/bin`：

```sh
codesnap-local --file src/main.rs --lines 10-40
codesnap-local --stdin --lang python < script.py
codesnap-local --text 'const x = 1' --lang js --theme dracula --out ./shot.png
codesnap-local --zed --whole-file --no-clipboard --print-path
```

### 输入

| 参数 | 说明 |
| --- | --- |
| `--file <path>` | 从文件读取代码。会展开 `~` |
| `--lines <a-b>` | `--file` 中的行范围（从 1 开始，包含首尾）。`10` 表示一行 |
| `--line <n>` | `--file` 中的单行 |
| `--stdin` | 从标准输入读取代码 |
| `--text <code>` | 直接传入代码 |
| `--zed` | 从 Zed 的环境变量读取当前文件和选区 |
| `--whole-file` | 与 `--zed` 一起使用时忽略选区 |
| `--lang <id>` | 语言 id。否则根据文件扩展名或 Zed 推断 |
| `--title <text>` | 窗口标题。默认为文件名 |

### 输出

| 参数 | 说明 |
| --- | --- |
| `--out <path\|dir>` | PNG 路径，或用于自动命名文件的目录。默认：`~/.cache/codesnap-local` |
| `--no-clipboard` | 不把 PNG 复制到剪贴板 |
| `--require-clipboard` | 剪贴板复制失败时以代码 `2` 退出 |
| `--open` | 用默认图片查看器打开 PNG |
| `--print-path` | 只输出文件路径，方便脚本使用 |
| `--quiet` | 不输出状态信息 |

### 编辑器设置

| 参数 | 说明 |
| --- | --- |
| `--editor <zed\|vscode>` | 从该编辑器的本地设置继承主题、字体和尺寸 |
| `--zed` | 等同于 `--editor zed` |

显式参数始终优先。例如 `--editor vscode --theme dracula --font-family "Iosevka"` 会使用 VS Code 的尺寸，但采用指定的主题和字体。

### 外观

| CLI 参数 | `codesnapLocal.*` 设置 | 默认值 |
| --- | --- | --- |
| `--theme <id>` | `theme` | 编辑器主题，否则 GitHub Dark |
| `--font-family <name>` | `fontFamily` | 编辑器字体，否则 JetBrains Mono |
| `--font-size <px>` | `fontSize` | 编辑器字号，否则 `15` |
| `--line-height <n>` | `lineHeight` | 编辑器行高，否则 `1.55` |
| `--tab-size <n>` | `tabSize` | 编辑器 Tab 宽度，否则 `4` |
| `--scale <n>` | `scale` | `2`（retina） |
| `--padding <px>` | `padding` | `48` |
| `--code-padding <px>` | `codePadding` | `26` |
| `--radius <px>` | `radius` | `12` |
| `--wrap <cols>` | `wrap` | 关闭（`0`） |
| `--bg <auto\|transparent\|#hex>` | `background`（`auto` / `transparent` / `custom`） | `auto` |
| `--bg-from <#hex>` | `backgroundColorFrom` | 主题强调色 |
| `--bg-to <#hex>` | `backgroundColorTo` | 加深后的主题背景 |
| `--bg-angle <deg>` | `backgroundAngle` | `135` |
| `--no-window` | `showWindow` | 开启 |
| `--no-title` | `showTitle` | 开启 |
| `--no-traffic-lights` | `showTrafficLights` | 开启 |
| `--no-line-numbers` | `showLineNumbers` | 开启 |
| `--no-shadow` | `showShadow` | 开启 |
| `--watermark <text>` | `watermark` | 无 |

### 其他

| 参数 | 说明 |
| --- | --- |
| `--list-themes` | 输出所有内置主题 id |
| `--list-languages` | 输出所有内置语言 id |
| `--help` | 完整参考 |
| `--version` | 输出版本号 |

## 文件保存位置

| 入口 | 默认位置 |
| --- | --- |
| VS Code | `<系统临时目录>/codesnap-local/`，除非设置了 `codesnapLocal.outputDirectory` |
| Zed | `~/.cache/codesnap-local/`（遵循 `XDG_CACHE_HOME`） |
| CLI | `~/.cache/codesnap-local/`，或 `--out` 指定的确切位置 |

文件名格式为 `codesnap-YYYYMMDD-HHMMSS.png`；重名时追加 `-2`、`-3` 等。

## 主题

构建时会打包三十三个精选主题和六十四种语言语法。使用 `codesnap-local --list-themes` 和 `--list-languages` 查看确切 id。

![四个主题：Catppuccin Mocha、GitHub Dark、Tokyo Night 和 Gruvbox Light](assets/themes.png)

<details>
<summary><strong>深色主题（21）</strong></summary>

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
<summary><strong>浅色主题（12）</strong></summary>

| | | |
| --- | --- | --- |
| `github-light` | `one-light` | `catppuccin-latte` |
| `vitesse-light` | `ayu-light` | `min-light` |
| `rose-pine-dawn` | `solarized-light` | `everforest-light` |
| `kanagawa-lotus` | `gruvbox-light-medium` | `light-plus` |

</details>

<details>
<summary><strong>语言（64）</strong></summary>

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

## 故障排查

**PNG 保存了，但剪贴板是空的。**
在 Wayland 上安装 `wl-clipboard`，在 X11 上安装 `xclip`。在 Wayland 下，`xclip` 对 Zed 和其他原生 Wayland 应用不够用；请使用 `wl-copy` 或运行 `npm run install:clipboard`。CLI 会报告使用了哪种剪贴板方式。

**Zed 任务没有反应。**
在 `npm run build` 之后运行 `npm run install:zed`，然后重启 Zed。确认 `~/.config/zed/tasks.json` 中存在该任务。如果快捷键已在你的 keymap 中占用，安装器不会改动它，并会输出被跳过的按键。

**主题或字体不对。**
编辑器的主题和字体必须能在磁盘上找到。自定义主题会从编辑器设置和已安装的主题扩展中读取；否则 CodeSnap Local 会回退到 GitHub Dark 和 JetBrains Mono。传入 `--theme` 或 `--font-family` 强制指定。字体也必须已安装，resvg 才能渲染它。

**我只想要文件路径。**
加上 `--print-path`。再配合 `--quiet`，就不会输出其他内容：

```sh
codesnap-local --file main.go --out shot.png --print-path --quiet
```

## 哪些内容留在本地

截图流程中的一切都发生在本地：

- **Shiki 语法和主题**打包进构建产物，不会从 CDN 获取任何内容。
- **渲染**是生成 SVG 加本地原生 resvg 光栅化器。没有浏览器引擎、headless Chrome 或 canvas 服务。
- **编辑器设置**从本地配置文件读取（`~/.config/zed`、VS Code 的 `settings.json` 和已安装的扩展）。
- **VS Code 预览**使用严格 CSP，不加载远程资源；有测试对此进行检查。
- **CLI 和扩展**在运行时不发起 HTTP 请求。唯一的可选网络访问是 `npm install` 和 `install:clipboard` 的源码下载。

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

## 开发

```sh
npm test           # 单元测试和端到端测试
npm run build      # 打包 CLI 和 VS Code 扩展
npm run package:vscode
npm run build:site # 生成 GitHub Pages 站点到 _site/
npm run preview:site
```

源码结构：

- `src/core/` — 渲染器、主题和语言目录、颜色工具、编辑器设置、剪贴板
- `src/cli.js` — 独立 CLI
- `src/vscode/` — 扩展宿主和预览 webview
- `zed/` — Zed 任务和快捷键模板
- `site/` — GitHub Pages 模板及英文、俄文、中文文案
- `scripts/` — 构建、安装、VSIX 打包和站点生成脚本
- `.github/workflows/` — CI、Pages 部署和打标签发布

GitHub Actions 会在 Node 20 和 22 上运行测试并构建 CLI，打包 VSIX，从 `main` 部署站点，并为每个 `v*` 标签附加 VSIX。

要添加主题，请在 `src/core/themes.js` 中导入它并加入深色或浅色模块列表。要添加语言，请在 `src/core/languages.js` 中导入其语法，注册到 `BY_ID`，并在 `src/cli.js` 的 `EXTENSIONS` 中添加文件扩展名。

## 许可证

MIT。见 [LICENSE](LICENSE)。

内置字体 JetBrains Mono 采用 SIL Open Font License；见 `src/core/fonts/OFL.txt`。
