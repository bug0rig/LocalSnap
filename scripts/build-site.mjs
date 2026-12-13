import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteDir = path.join(root, "site");
const outDir = path.join(root, "_site");
const siteUrl = (process.env.SITE_URL || "https://bug0rig.github.io/LocalSnap").replace(/\/+$/, "");
const repoUrl = "https://github.com/bug0rig/LocalSnap";

const languages = [
  { code: "en", htmlLang: "en", dir: "", ogLocale: "en_US", readme: "README.md" },
  { code: "ru", htmlLang: "ru", dir: "ru/", ogLocale: "ru_RU", readme: "README.ru.md" },
  { code: "zh", htmlLang: "zh-CN", dir: "zh/", ogLocale: "zh_CN", readme: "README.zh-CN.md" },
];

const icons = [
  // type / editor look
  '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/></svg>',
  // layers / bundled
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>',
  // sliders / adjustable
  '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/></svg>',
  // panel / preview
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/><path d="M7 7h4"/><path d="M7 11h4"/></svg>',
  // clipboard / copy
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>',
  // terminal / one renderer
  '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>',
];

const copyIcons =
  '<svg class="icon-copy" viewBox="0 0 24 24" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>' +
  '<svg class="icon-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

function flatten(value, prefix = "", out = {}) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else if (!Array.isArray(value)) {
    out[prefix] = String(value);
  }
  return out;
}

function copyButton(label, copied, failed) {
  return `<button class="copy" type="button" data-copy aria-label="${escapeAttr(label)}" data-copied-message="${escapeAttr(copied)}" data-copy-failed-message="${escapeAttr(failed)}">${copyIcons}</button>`;
}

function featureCards(content) {
  return content.features.items
    .map(
      (item, index) => `<article class="feature">
      <div class="feature-icon">${icons[index] || ""}</div>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.body)}</p>
    </article>`,
    )
    .join("\n");
}

function installCards(content) {
  return content.install.cards
    .map(
      (card) => `<article class="install-card">
      <h3>${escapeHtml(card.name)}</h3>
      <p>${escapeHtml(card.body)}</p>
      <div class="code-block">
        <div class="code-head">
          <span class="mono" aria-hidden="true">$</span>
          ${copyButton(content.install.copy_label, content.install.copied, content.install.copy_failed)}
        </div>
        <pre><code>${escapeHtml(card.code)}</code></pre>
      </div>
    </article>`,
    )
    .join("\n");
}

function localPoints(content) {
  return content.local.points
    .map(
      (point, index) => `<div class="local-point">
      <span class="num mono">0${index + 1}</span>
      <div><h3>${escapeHtml(point.title)}</h3><p>${escapeHtml(point.body)}</p></div>
    </div>`,
    )
    .join("\n");
}

const template = fs.readFileSync(path.join(siteDir, "template.html"), "utf8");

function render(content, language) {
  const data = flatten(content);
  for (const [key, value] of Object.entries(data)) data[key] = escapeHtml(value);

  const prefix = language.dir ? "../" : "";
  const urls = Object.fromEntries(
    languages.map((entry) => [entry.code, `${siteUrl}/${entry.dir}`]),
  );

  Object.assign(data, {
    lang: language.htmlLang,
    asset: prefix,
    home: prefix || "./",
    canonical: `${siteUrl}/${language.dir}`,
    url_en: urls.en,
    url_ru: urls.ru,
    url_zh: urls.zh,
    href_en: language.code === "en" ? "./" : prefix,
    href_ru: language.code === "ru" ? "./" : `${prefix}ru/`,
    href_zh: language.code === "zh" ? "./" : `${prefix}zh/`,
    og_image: `${siteUrl}/assets/og.png`,
    og_locale: language.ogLocale,
    github: repoUrl,
    issues: `${repoUrl}/issues`,
    releases: `${repoUrl}/releases`,
    readme: `${repoUrl}/blob/main/${language.readme}`,
    current_en: language.code === "en" ? 'aria-current="page"' : "",
    current_ru: language.code === "ru" ? 'aria-current="page"' : "",
    current_zh: language.code === "zh" ? 'aria-current="page"' : "",
    quick_code: content.install.quick_code.join("\n"),
    feature_cards: featureCards(content),
    install_cards: installCards(content),
    local_points: localPoints(content),
  });

  const html = template.replace(/\{\{([a-zA-Z0-9_.]+)\}\}/g, (_, key) => {
    if (!(key in data)) throw new Error(`Missing placeholder: ${key}`);
    return data[key];
  });

  const leftover = html.match(/\{\{[^}]+\}\}/g);
  if (leftover) throw new Error(`Unreplaced placeholders: ${leftover.join(", ")}`);
  return html;
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const language of languages) {
  const content = JSON.parse(
    fs.readFileSync(path.join(siteDir, "content", `${language.code}.json`), "utf8"),
  );
  const pageDir = path.join(outDir, language.dir);
  fs.mkdirSync(pageDir, { recursive: true });
  fs.writeFileSync(path.join(pageDir, "index.html"), render(content, language));
}

fs.mkdirSync(path.join(outDir, "assets", "fonts"), { recursive: true });
for (const file of ["hero.png", "themes.png", "og.png"]) {
  const source = path.join(root, "assets", file);
  if (fs.existsSync(source)) fs.copyFileSync(source, path.join(outDir, "assets", file));
}
for (const file of ["JetBrainsMono-Regular.ttf", "JetBrainsMono-Bold.ttf"]) {
  fs.copyFileSync(
    path.join(root, "src", "core", "fonts", file),
    path.join(outDir, "assets", "fonts", file),
  );
}
for (const file of ["styles.css", "app.js", "favicon.svg"]) {
  fs.copyFileSync(path.join(siteDir, file), path.join(outDir, file));
}

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${languages
  .map(
    (language) =>
      `  <url><loc>${siteUrl}/${language.dir}</loc><lastmod>${today}</lastmod></url>`,
  )
  .join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap);
fs.writeFileSync(
  path.join(outDir, "robots.txt"),
  `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`,
);

console.log(`Site written to ${path.relative(root, outDir)}/ (${languages.length} languages)`);
