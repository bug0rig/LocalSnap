# CodeSnap Local

![Результат CodeSnap Local: фрагмент кода на Rust на фоне Catppuccin Mocha](assets/hero.png)

[English](README.md) · **Русский** · [简体中文](README.zh-CN.md) · [Сайт](https://bug0rig.github.io/LocalSnap/)

**Красивые скриншоты кода, полностью отрендеренные на вашей машине.** Без загрузок, аккаунтов, телеметрии и сетевых вызовов во время работы. Для VS Code и Zed, плюс отдельный CLI для всего остального.

[![Платформы](https://img.shields.io/badge/platforms-Linux%20%7C%20macOS%20%7C%20Windows-2f81f7?style=flat-square)](#требования)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-3fb950?style=flat-square)](#требования)
[![Лицензия](https://img.shields.io/badge/license-MIT-a371f7?style=flat-square)](#лицензия)
[![CI](https://github.com/bug0rig/LocalSnap/actions/workflows/ci.yml/badge.svg)](https://github.com/bug0rig/LocalSnap/actions/workflows/ci.yml)
[![Сайт](https://github.com/bug0rig/LocalSnap/actions/workflows/pages.yml/badge.svg)](https://bug0rig.github.io/LocalSnap/)

Ваш исходный код превращается в SVG, а затем растеризуется в PNG с помощью [resvg](https://github.com/linebender/resvg). Подсветка синтаксиса работает на локально встроенных грамматиках и темах [Shiki](https://shiki.style). Ни браузера, ни сервиса скриншотов, ни входа в аккаунт.

---

## Почему CodeSnap Local

| | Облачные инструменты | CodeSnap Local |
| --- | --- | --- |
| Куда попадает код | Загружается на чужой сервер | Не покидает ваш диск |
| Нужен аккаунт | Обычно да | Никогда |
| Работает офлайн | Нет | Да |
| Тема | Выбирается вручную | Наследуется из редактора |
| Автоматизация | Веб-интерфейс | CLI, скрипты, задачи редактора |
| Рендеринг | Браузер или удалённый воркер | Локальный SVG → PNG через resvg |

Он ещё и выглядит как редактор, в котором вы уже работаете. Снимки наследуют текущую тему, шрифт, размер шрифта, высоту строки и ширину таба. Встроенные GitHub Dark и JetBrains Mono — только запасные варианты.

## Возможности

- Захват выделения или всего файла с правильными номерами строк
- По умолчанию наследует тему, шрифт, размеры и ширину таба из редактора
- 33 встроенные темы и 64 грамматики языков, всё офлайн
- Градиентный, прозрачный, сплошной и пользовательский фон
- Рамка окна, заголовок, точки в стиле macOS, номера строк, тень и водяной знак
- Настраиваемый масштаб, отступы, радиус, перенос строк и ширина таба
- Живой предпросмотр в VS Code с управлением темой, масштабом и фоном
- Копирование в буфер обмена, сохранение в PNG или и то и другое — плюс удобный для скриптов CLI
- Без загрузок, телеметрии и сетевого доступа во время работы

## Быстрый старт

```sh
git clone https://github.com/bug0rig/LocalSnap.git
cd LocalSnap
npm install
npm run build
```

Затем выберите интерфейс:

```sh
npm run install:vscode   # расширение для VS Code / Cursor / Windsurf
npm run install:zed      # задачи и клавиши Zed + обёртка CLI
```

Или сразу попробуйте CLI, ничего не устанавливая:

```sh
./bin/codesnap-local --file src/core/render.js --lines 1-12 --out shot.png
```

```
Saved /home/you/LocalSnap/shot.png (1768x910)
Copied to clipboard (wl-copy)
```

## Требования

- **Node.js 20 или новее.** Нужен для сборки CLI и расширения.
- **Помощник буфера обмена в Linux.** В Wayland используется `wl-copy` (из `wl-clipboard`), в X11 — `xclip`. Без него PNG всё равно сохраняется на диск; пропускается только копирование в буфер.
- В Wayland `xclip` умеет заполнять только буфер X11/XWayland. Нативные Wayland-приложения вроде Zed могут не увидеть изображение, поэтому `wl-copy` настоятельно рекомендуется.

Если `wl-copy` нет, репозиторий может собрать wl-clipboard из исходников в `~/.local/bin`, ничего не устанавливая в систему:

```sh
npm run install:clipboard
```

Это единственный скрипт, который что-то скачивает (архив исходников wl-clipboard). Сам конвейер создания скриншотов никогда не обращается к сети.

## VS Code

```sh
npm run install:vscode
```

Установщик копирует расширение в первый найденный каталог расширений:

`~/.vscode/extensions`, `~/.vscode-oss/extensions`, `~/.vscode-server/extensions`, `~/.cursor/extensions` или `~/.windsurf/extensions`.

После этого перезагрузите окно (**Developer: Reload Window** в палитре команд).

Нужен распространяемый пакет? После `npm run build` соберите VSIX и установите его вручную:

```sh
npm run package:vscode
code --install-extension codesnap-local-0.1.0.vsix
```

### Команды

| Команда | Что делает | Клавиши |
| --- | --- | --- |
| `CodeSnap Local: Capture Selection` | Захватывает выделение или весь файл, если ничего не выбрано | `Ctrl+Alt+C` / `Cmd+Alt+C` |
| `CodeSnap Local: Capture Whole File` | Захватывает весь документ | — |
| `CodeSnap Local: Open Last Preview` | Снова открывает предпросмотр последнего снимка | — |

Обе команды захвата также доступны в контекстном меню редактора.

### Панель предпросмотра

Каждый снимок открывается во вкладке предпросмотра. Там можно сменить тему, масштаб и фон, переключить украшения, а затем нажать **Copy PNG**, **Save As…** или **Show File**. Предпросмотр использует строгую политику безопасности и не загружает удалённые ресурсы.

### Настройки, не относящиеся к внешнему виду

| Настройка | По умолчанию | Описание |
| --- | --- | --- |
| `codesnapLocal.outputDirectory` | `""` | Куда сохранять PNG. Относительные пути считаются от рабочей папки; пустое значение — `<системный temp>/codesnap-local` |
| `codesnapLocal.copyToClipboard` | `true` | Копировать каждый снимок в буфер обмена |
| `codesnapLocal.openPreview` | `true` | Открывать предпросмотр после захвата |

Небольшой пример `settings.json`:

```json
{
  "codesnapLocal.theme": "catppuccin-mocha",
  "codesnapLocal.background": "custom",
  "codesnapLocal.backgroundColorFrom": "#1e1e2e",
  "codesnapLocal.backgroundColorTo": "#11111b",
  "codesnapLocal.watermark": "@yourhandle"
}
```

### Наследование настроек редактора

По умолчанию CodeSnap Local читает `workbench.colorTheme`, `editor.fontFamily`, `editor.fontSize`, `editor.lineHeight` и `editor.tabSize` из VS Code и использует их для снимков. Только явно заданные настройки `codesnapLocal.*` переопределяют редактор. Остальные продолжают следовать за редактором, в том числе при смене темы.

Если выбранная тема не найдена среди установленных расширений, используется встроенная GitHub Dark. Вы всегда можете указать `codesnapLocal.theme` из [списка ниже](#темы).

## Zed

```sh
npm run install:zed
```

Скрипт кладёт обёртку `codesnap-local` в `~/.local/bin`, добавляет две задачи в `~/.config/zed/tasks.json` и привязки клавиш в `~/.config/zed/keymap.json`. Существующие файлы сначала сохраняются в резервную копию. Уже занятые привязки не трогаются, а повторная установка заменяет только задачи CodeSnap.

| Клавиши | Задача |
| --- | --- |
| `Alt+C` | `CodeSnap: capture selection or file` |
| `Alt+Shift+C` | `CodeSnap: capture whole file` |

Если задачи не появились сразу, перезапустите Zed.

Задачи передают CLI флаг `--zed`, и он читает `ZED_FILE`, `ZED_SELECTED_TEXT`, `ZED_ROW` и `ZED_LANGUAGE`. Выделение находится в файле, поэтому номера строк остаются точными. Настройки Zed берутся из `~/.config/zed/settings.json`: `buffer_font_family`, `buffer_font_size`, `buffer_line_height`, `tab_size` и выбранное расширение темы. Задача использует `--require-clipboard`, поэтому отсутствие утилиты буфера обмена даёт видимую ошибку, а не тихий успех.

## CLI

Обёртка лежит в `./bin/codesnap-local`. После `npm run install:zed` она также доступна как `codesnap-local` в `~/.local/bin`:

```sh
codesnap-local --file src/main.rs --lines 10-40
codesnap-local --stdin --lang python < script.py
codesnap-local --text 'const x = 1' --lang js --theme dracula --out ./shot.png
codesnap-local --zed --whole-file --no-clipboard --print-path
```

### Ввод

| Флаг | Описание |
| --- | --- |
| `--file <path>` | Читать код из файла. `~` раскрывается |
| `--lines <a-b>` | Диапазон строк в `--file` (с 1, включительно). `10` — одна строка |
| `--line <n>` | Одна строка в `--file` |
| `--stdin` | Читать код из стандартного ввода |
| `--text <code>` | Код из аргумента |
| `--zed` | Читать текущий файл/выделение из переменных окружения Zed |
| `--whole-file` | С `--zed` игнорировать выделение |
| `--lang <id>` | Идентификатор языка. Иначе определяется по расширению файла или Zed |
| `--title <text>` | Заголовок окна. По умолчанию — имя файла |

### Вывод

| Флаг | Описание |
| --- | --- |
| `--out <path\|dir>` | Путь PNG или каталог для файла с автоматическим именем. По умолчанию: `~/.cache/codesnap-local` |
| `--no-clipboard` | Не копировать PNG в буфер обмена |
| `--require-clipboard` | Завершиться с кодом `2`, если копирование не удалось |
| `--open` | Открыть PNG в программе просмотра по умолчанию |
| `--print-path` | Печатать только путь к файлу — для скриптов |
| `--quiet` | Не печатать сообщения о статусе |

### Настройки редактора

| Флаг | Описание |
| --- | --- |
| `--editor <zed\|vscode>` | Наследовать тему, шрифт и размеры из локальных настроек редактора |
| `--zed` | Подразумевает `--editor zed` |

Явные флаги всегда побеждают. Например, `--editor vscode --theme dracula --font-family "Iosevka"` берёт размеры из VS Code, а тему и шрифт — из аргументов.

### Внешний вид

| Флаг CLI | Настройка `codesnapLocal.*` | По умолчанию |
| --- | --- | --- |
| `--theme <id>` | `theme` | Тема редактора, иначе GitHub Dark |
| `--font-family <name>` | `fontFamily` | Шрифт редактора, иначе JetBrains Mono |
| `--font-size <px>` | `fontSize` | Размер шрифта редактора, иначе `15` |
| `--line-height <n>` | `lineHeight` | Высота строки редактора, иначе `1.55` |
| `--tab-size <n>` | `tabSize` | Ширина таба редактора, иначе `4` |
| `--scale <n>` | `scale` | `2` (retina) |
| `--padding <px>` | `padding` | `48` |
| `--code-padding <px>` | `codePadding` | `26` |
| `--radius <px>` | `radius` | `12` |
| `--wrap <cols>` | `wrap` | Выключен (`0`) |
| `--bg <auto\|transparent\|#hex>` | `background` (`auto` / `transparent` / `custom`) | `auto` |
| `--bg-from <#hex>` | `backgroundColorFrom` | Акцент темы |
| `--bg-to <#hex>` | `backgroundColorTo` | Затемнённый фон темы |
| `--bg-angle <deg>` | `backgroundAngle` | `135` |
| `--no-window` | `showWindow` | Включено |
| `--no-title` | `showTitle` | Включено |
| `--no-traffic-lights` | `showTrafficLights` | Включено |
| `--no-line-numbers` | `showLineNumbers` | Включено |
| `--no-shadow` | `showShadow` | Включено |
| `--watermark <text>` | `watermark` | Нет |

### Прочее

| Флаг | Описание |
| --- | --- |
| `--list-themes` | Напечатать идентификаторы всех встроенных тем |
| `--list-languages` | Напечатать идентификаторы всех встроенных языков |
| `--help` | Полная справка |
| `--version` | Напечатать версию |

## Куда сохраняются файлы

| Интерфейс | Расположение по умолчанию |
| --- | --- |
| VS Code | `<системный temp>/codesnap-local/`, если не задан `codesnapLocal.outputDirectory` |
| Zed | `~/.cache/codesnap-local/` (учитывает `XDG_CACHE_HOME`) |
| CLI | `~/.cache/codesnap-local/` или ровно то, что указано в `--out` |

Файлы называются `codesnap-YYYYMMDD-HHMMSS.png`; при совпадении добавляется `-2`, `-3` и так далее.

## Темы

Тридцать три отобранные темы и шестьдесят четыре грамматики входят в сборку. Точные идентификаторы — в `codesnap-local --list-themes` и `--list-languages`.

![Четыре темы: Catppuccin Mocha, GitHub Dark, Tokyo Night и Gruvbox Light](assets/themes.png)

<details>
<summary><strong>Тёмные темы (21)</strong></summary>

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
<summary><strong>Светлые темы (12)</strong></summary>

| | | |
| --- | --- | --- |
| `github-light` | `one-light` | `catppuccin-latte` |
| `vitesse-light` | `ayu-light` | `min-light` |
| `rose-pine-dawn` | `solarized-light` | `everforest-light` |
| `kanagawa-lotus` | `gruvbox-light-medium` | `light-plus` |

</details>

<details>
<summary><strong>Языки (64)</strong></summary>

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

## Решение проблем

**PNG сохраняется, но буфер обмена пуст.**
Установите `wl-clipboard` для Wayland или `xclip` для X11. В Wayland `xclip` недостаточно для Zed и других нативных Wayland-приложений: используйте `wl-copy` или запустите `npm run install:clipboard`. CLI сообщает, какой способ копирования использован.

**Задача Zed ничего не делает.**
Запустите `npm run install:zed` после `npm run build`, затем перезапустите Zed. Проверьте, что задача есть в `~/.config/zed/tasks.json`. Если привязка уже занята в вашем keymap, установщик её не трогает и печатает пропущенные клавиши.

**Используется не та тема или шрифт.**
Тема и шрифт редактора должны находиться на диске. Пользовательские темы читаются из настроек редактора и установленных расширений тем; иначе CodeSnap Local откатывается к GitHub Dark и JetBrains Mono. Передайте `--theme` или `--font-family`, чтобы задать выбор явно. Шрифт также должен быть установлен, чтобы resvg смог его отрендерить.

**Нужен только путь к файлу.**
Добавьте `--print-path`. Вместе с `--quiet` не будет печататься ничего лишнего:

```sh
codesnap-local --file main.go --out shot.png --print-path --quiet
```

## Что остаётся локальным

Всё в конвейере скриншота происходит локально:

- **Грамматики и темы Shiki** входят в сборку. Ничего не загружается с CDN.
- **Рендеринг** — это генерация SVG и локальный нативный растеризатор resvg. Ни браузерного движка, ни headless Chrome, ни сервиса canvas.
- **Настройки редактора** читаются из локальных файлов (`~/.config/zed`, `settings.json` VS Code и установленных расширений).
- **Предпросмотр VS Code** использует строгий CSP и не содержит удалённых ресурсов; это проверяется тестом.
- **CLI и расширение** не делают HTTP-запросов во время работы. Единственный необязательный доступ к сети — `npm install` и загрузка исходников в `install:clipboard`.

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

## Разработка

```sh
npm test           # модульные и сквозные тесты
npm run build      # собрать CLI и расширение VS Code
npm run package:vscode
npm run build:site # собрать сайт GitHub Pages в _site/
npm run preview:site
```

Структура исходников:

- `src/core/` — рендерер, каталоги тем и языков, работа с цветом, настройки редактора, буфер обмена
- `src/cli.js` — отдельный CLI
- `src/vscode/` — хост расширения и webview предпросмотра
- `zed/` — шаблоны задач и клавиш Zed
- `site/` — шаблон сайта GitHub Pages и тексты на английском, русском и китайском
- `scripts/` — сборка, установка, упаковка VSIX и генерация сайта
- `.github/workflows/` — CI, публикация сайта и релизы по тегам

GitHub Actions запускает тесты и сборку CLI на Node 20 и 22, упаковывает VSIX, публикует сайт из `main` и прикладывает VSIX к каждому тегу `v*`.

Чтобы добавить тему, импортируйте её в `src/core/themes.js` и добавьте в список тёмных или светлых модулей. Чтобы добавить язык, импортируйте его грамматику в `src/core/languages.js`, зарегистрируйте в `BY_ID` и добавьте расширения файлов в `EXTENSIONS` в `src/cli.js`.

## Лицензия

MIT. См. [LICENSE](LICENSE).

Встроенные шрифты — JetBrains Mono под SIL Open Font License; см. `src/core/fonts/OFL.txt`.
