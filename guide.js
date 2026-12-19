/**
 * guide.js — Generated brand guide site
 *
 * Exports buildGuide(brand, opts) which writes a static site to <brand root>/guide/.
 * No frameworks, no CDN JS. Only dependency: js-yaml (via build.js).
 *
 * Usage (via build.js --all / --brand <name>):
 *   buildGuide(brand, { brandId, root, tokensCSS, tailwindCSS, tokensJSON, designMD, assetsDir })
 *
 * Or standalone:
 *   node build.js --all
 *   node build.js --brand tiles
 */

'use strict';

const fs = require('fs');
const path = require('path');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  if (h.length < 6) return null;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

/** Luminance-based contrast check — returns 'dark' or 'light' text recommendation */
function textOnBg(hex) {
  const h = hex.replace('#', '');
  if (h.length < 6) return 'dark';
  // WCAG-correct relative luminance (linearized sRGB)
  const lin = (v) => {
    const c = parseInt(v, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin(h.slice(0, 2)) + 0.7152 * lin(h.slice(2, 4)) + 0.0722 * lin(h.slice(4, 6));
  // Black text (#000, lum 0) contrast = (lum + 0.05) / 0.05 = lum*20 + 1
  // White text (#fff, lum 1) contrast = (1.05) / (lum + 0.05)
  const onBlack = (lum + 0.05) / 0.05;
  const onWhite = 1.05 / (lum + 0.05);
  return onBlack >= onWhite ? 'dark' : 'light';
}

/** List files in a directory, optionally filtered by extension */
function listFiles(dir, exts) {
  if (!dir || !fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => {
      if (fs.statSync(path.join(dir, f)).isDirectory()) return false;
      if (!exts) return true;
      return exts.some((e) => f.toLowerCase().endsWith(e));
    })
    .sort();
}

/** Copy a directory recursively, optionally filtering by extension */
function copyDir(src, dst, exts) {
  if (!fs.existsSync(src)) return;
  ensureDir(dst);
  for (const entry of fs.readdirSync(src)) {
    const sp = path.join(src, entry);
    const dp = path.join(dst, entry);
    if (fs.statSync(sp).isDirectory()) {
      copyDir(sp, dp, exts);
    } else {
      if (exts && !exts.some((e) => entry.toLowerCase().endsWith(e))) continue;
      fs.copyFileSync(sp, dp);
    }
  }
}

/** Pretty-print a key name from snake_case / kebab-case / camelCase */
const KEY_WORDS = { ios: 'iOS', ipados: 'iPadOS', macos: 'macOS', ui: 'UI', api: 'API', url: 'URL', rec: 'REC',
  lut: 'LUT', luts: 'LUTs', cta: 'CTA', fps: 'FPS', iso: 'ISO', wb: 'WB', nd: 'ND', id: 'ID', css: 'CSS', md: 'MD' };
function prettyKey(k) {
  return String(k)
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(' ')
    .map((w) => KEY_WORDS[w.toLowerCase()] || (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}


/** Convert straight quotes to typographic curly quotes in prose strings */
function typQuotes(str) {
  return String(str)
    .replace(/(\'|')/g, '’')      // contractions and closing single
    .replace(/(^|[-\u2014\s(\["])'/g, '$1‘')  // opening single
    .replace(/"/g, '“')            // opening double (heuristic: replace all — good enough for prose)
    .replace(/"/g, '”');
}

/** Replace em-dashes in prose body text with colons to avoid density tells */
function deEmDash(str) {
  return String(str).replace(/ \u2014 /g, ': ').replace(/\.\.\.(?!\.)/, '\u2026');
}

/** Render an arbitrary value as a readable string for a definition list */
function renderValue(v) {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v)) return v.map((x) => renderValue(x)).join(', ');
  if (typeof v === 'object') {
    return Object.entries(v).map(([k, val]) => `<strong>${esc(prettyKey(k))}:</strong> ${esc(renderValue(val))}`).join('<br>');
  }
  return esc(deEmDash(String(v)));
}

/** Render any yaml value, choosing the layout from its shape (generic fallback for unknown sections):
 *  - list of scalars            → bullet list
 *  - list of flat objects       → table (one row each)
 *  - object of scalar lists     → side-by-side cards (e.g. inherited / diverges)
 *  - object of objects/lists    → cards, one per key
 *  - flat object                → two-column key/value grid
 *  Never a stacked KEY/value column: that read as a raw yaml dump (Will, 2026-12-19). */
const isScalar = (v) => v === null || typeof v !== 'object' || (Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object'));
function kvGrid(obj) {
  return `<dl class="guide-kv">${Object.entries(obj).map(([k, v]) => `<dt>${esc(prettyKey(k))}</dt><dd>${renderValue(v)}</dd>`).join('')}</dl>`;
}
/** kv grid whose keys are already display labels */
function kvGridLabels(obj) {
  return `<dl class="guide-kv">${Object.entries(obj).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${renderValue(v)}</dd>`).join('')}</dl>`;
}
function rowsTable(rows) {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return `<div class="guide-table-wrap"><table class="guide-table">
      <thead><tr>${keys.map((k) => `<th>${esc(prettyKey(k))}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${keys.map((k, i) => `<td>${i === 0 ? `<strong>${renderValue(r[k])}</strong>` : (r[k] === undefined ? '' : renderValue(r[k]))}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
}
function renderDefList(obj, depth = 0) {
  if (!obj || typeof obj !== 'object') return `<p>${esc(deEmDash(String(obj)))}</p>`;
  if (Array.isArray(obj)) {
    if (obj.length && obj.every((x) => x && typeof x === 'object' && !Array.isArray(x) && Object.values(x).every(isScalar))) return rowsTable(obj);
    return `<ul class="guide-list">${obj.map((item) => `<li>${typeof item === 'object' ? renderDefList(item, depth + 1) : esc(deEmDash(String(item)))}</li>`).join('')}</ul>`;
  }
  const entries = Object.entries(obj);
  if (entries.every(([, v]) => isScalar(v) && !Array.isArray(v))) return kvGrid(obj);
  if (entries.every(([, v]) => v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isScalar))) {
    // object of flat objects → table, key as first column
    const keys = [...new Set(entries.flatMap(([, v]) => Object.keys(v)))];
    return `<div class="guide-table-wrap"><table class="guide-table">
      <thead><tr><th>Name</th>${keys.map((k) => `<th>${esc(prettyKey(k))}</th>`).join('')}</tr></thead>
      <tbody>${entries.map(([name, row]) => `<tr><td><strong>${esc(prettyKey(name))}</strong></td>${keys.map((k) => `<td>${row[k] === undefined ? '' : renderValue(row[k])}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
  }
  // mixed / nested → one card per key; scalars collect into a leading grid
  const flat = entries.filter(([, v]) => isScalar(v) && !Array.isArray(v));
  const rest = entries.filter(([, v]) => !(isScalar(v) && !Array.isArray(v)));
  const wide = rest.some(([, v]) => Array.isArray(v) && v.some((x) => x && typeof x === 'object'));
  return (flat.length ? kvGrid(Object.fromEntries(flat)) : '') +
    `<div class="guide-cards${wide ? ' guide-cards--wide' : ''}">${rest.map(([k, v]) => `<div class="guide-card"><div class="guide-card-title">${esc(prettyKey(k))}</div>${
      Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object')
        ? `<ul class="guide-card-list">${v.map((x) => `<li>${esc(deEmDash(String(x)))}</li>`).join('')}</ul>`
        : renderDefList(v, depth + 1)}</div>`).join('')}</div>`;
}

// ─── Photo rotation helpers ───────────────────────────────────────────────────
// Deterministic per-page assignment so builds are stable.

function pickPhotos(assetsDir, pageSlug, count) {
  const exts = ['.jpg', '.jpeg', '.png', '.webp'];
  const photos = listFiles(assetsDir ? path.join(assetsDir, 'photos') : null, exts);
  if (!photos.length) return [];
  // Seed from slug so each page always gets the same images
  let seed = 0;
  for (let i = 0; i < pageSlug.length; i++) seed += pageSlug.charCodeAt(i);
  const result = [];
  for (let i = 0; i < count; i++) {
    result.push(photos[(seed + i) % photos.length]);
  }
  return result;
}

/** Ordered hero pool: yaml guide.heroes (existing files only), then any remaining photos. */
function heroOrder(brand, photos) {
  const want = ((brand.guide || {}).heroes || []).filter((f) => photos.includes(f));
  return want.length ? want : photos;
}

/** Render a hero band: accent-bg with optional photo + hatch overlay + big title */
function heroHTML(brand, pageTitle, pageNum, heroPhoto, assetsSubdir) {
  const imgHTML = heroPhoto
    ? `<img class="page-hero-img" src="${assetsSubdir}photos/${esc(heroPhoto)}" alt="">`
    : '';
  const isTiles = brand.meta?.name === 'Tiles';
  // For Tiles use screens/ instead of photos/
  const finalImg = heroPhoto
    ? (isTiles && heroPhoto.match(/\.(png)$/i)
        ? `<img class="page-hero-img" src="${assetsSubdir}screens/${esc(heroPhoto)}" alt="">`
        : `<img class="page-hero-img" src="${assetsSubdir}photos/${esc(heroPhoto)}" alt="">`)
    : '';
  return `<div class="page-hero">
    ${finalImg}
    ${finalImg ? '<div class="page-hero-scrim"></div>' : ''}
    <div class="page-hero-hatch"></div>
    <div class="page-hero-inner">
      ${pageNum ? `<div class="page-hero-num">${esc(pageNum)}</div>` : ''}
      <h1 class="page-hero-title">${esc(pageTitle)}</h1>
    </div>
  </div>`;
}

/** Render a full-bleed photo band */
function photoBandHTML(photo, caption, assetsSubdir) {
  if (!photo) return '';
  return `<div class="photo-band reveal">
    <img src="${assetsSubdir}photos/${esc(photo)}" alt="${esc(caption || '')}">
    ${caption ? `<div class="photo-band-caption">${esc(caption)}</div>` : ''}
  </div>`;
}


// ─── Section opener ──────────────────────────────────────────────────────────
// Produces the centered kicker + display title + intro para.
// headline/intro can come from brand.guide.sections[slug] yaml hook.

function sectionOpenerHTML(brand, slug, pageNum, defaultTitle, defaultIntro) {
  const guideSections = brand.guide && brand.guide.sections && brand.guide.sections[slug];
  // Kicker ("04 // COLOR") and fallback title (the page label) are filled in
  // per page by buildGuide, which knows the page number. Headlines come only
  // from yaml (guide.sections.<slug>.headline) — no brand copy in this file.
  const title = guideSections && guideSections.headline ? esc(guideSections.headline) : '{{PAGE_TITLE}}';
  const introRaw = (guideSections && guideSections.intro) || defaultIntro || '';
  // Replace em-dashes with commas to reduce cadence density
  const intro = typQuotes(introRaw.replace(/\u2014/g, ',').replace(/ , /g, ', '));
  return `<div class="section-opener">
    <span class="section-kicker">{{PAGE_KICKER}}</span>
    <h1 class="section-display-title">${title}</h1>
    ${intro ? `<p class="section-intro">${esc(intro)}</p>` : ''}
  </div>`;
}

// ─── Hairline labeled rule ────────────────────────────────────────────────────

function hairlineHTML(label) {
  return `<div class="hairline-rule"><span class="hairline-label">${esc(label)}</span><div class="hairline-line"></div></div>`;
}

// ─── Big swatch block row (edge-to-edge, hex in mono) ─────────────────────────

function swatchBlockRowHTML(entries) {
  // entries: [{hex, name, role}]
  const cells = entries.map(({hex, name, role}) => {
    const on = textOnBg(hex);
    const textCol = on === 'dark' ? '#000' : '#F5F5F5';
    const needsBorder = parseInt((hex||'').replace('#','').slice(0,2)||'ff', 16) < 20;
    return `<div class="swatch-block" style="background:${esc(hex)};${needsBorder ? 'border:1px solid #1f1f1f;' : ''}"
        data-copy="${esc(hex)}" title="Click to copy ${esc(hex)}">
      <div>
        <div class="swatch-block-name" style="color:${textCol};">${esc(name)}</div>
        <div class="swatch-block-hex" style="color:${textCol};">${esc(hex)}</div>
      </div>
    </div>`;
  });
  return `<div class="swatch-block-row">${cells.join('')}</div>`;
}

// ─── Photo caption lookup ─────────────────────────────────────────────────────
// Builds Map<filename, caption> from brand.photos[]. Falls back to '' when absent.
/** Files in assets/photos marked `kind: device` in yaml are app captures in a device frame:
 *  shown whole in their own grid, never in heroes, bands or the cropped mosaic. */
function deviceShots(brand) {
  return new Set((Array.isArray(brand.photos) ? brand.photos : []).filter((p) => p.kind === 'device').map((p) => p.file));
}

function photoCaptionMap(brand) {
  const map = new Map();
  if (!Array.isArray(brand.photos)) return map;
  for (const p of brand.photos) {
    if (p.file && p.caption) map.set(p.file, p.caption);
  }
  return map;
}

// ─── Photo mosaic ─────────────────────────────────────────────────────────────
// layouts: array of {file, dir:'photos'|'screens', tall?:bool, wide?:bool, caption?:string}

function photoMosaicHTML(items) {
  if (!items.length) return '';
  const cells = items.map(({file, dir, tall, wide, caption}) => {
    const cls = ['photo-mosaic-item', tall?'tall':'', wide?'wide':''].filter(Boolean).join(' ');
    const captionHTML = caption
      ? `<div class="photo-mosaic-caption">${esc(caption)}</div>`
      : '';
    return `<div class="${esc(cls)}">
      <img src="assets/${esc(dir||'photos')}/${esc(file)}" alt="${esc(caption||'')}" loading="lazy" onerror="this.style.display='none'">
      ${captionHTML}
    </div>`;
  });
  return `<div class="photo-mosaic">${cells.join('')}</div>`;
}

// ─── Big quote block ──────────────────────────────────────────────────────────

function bigQuoteHTML(text, attr) {
  return `<div class="big-quote">
    <div class="big-quote-text">${esc(text)}</div>
    ${attr ? `<div class="big-quote-attr">${esc(attr)}</div>` : ''}
  </div>`;
}

// ─── Color groups helper (mirrors build.js colorGroups) ──────────────────────

function colorGroups(brand) {
  return Object.keys(brand.colors).filter((g) => {
    const body = brand.colors[g];
    return body && typeof body === 'object' && !Array.isArray(body)
      && Object.values(body).some((d) => d && typeof d === 'object' && d.hex);
  });
}

// ─── Theming: map brand tokens onto guide CSS variables ───────────────────────
//
// We read the brand's tokens.css (already written by build.js before guide runs)
// and reference its variables directly. We also emit a small override block that
// maps brand variables to guide-specific roles so the chrome reflects the brand.

function guideThemeCSS(brand) {
  const isTiles = brand.meta && brand.meta.name === 'Tiles' ||
    (brand.atmosphere && brand.atmosphere.mood && brand.atmosphere.mood.includes('instrument'));
  const dark = isTiles || (brand.surfaces && brand.surfaces.dashboard);

  if (dark) {
    // Tiles: accent from roles.tertiary (recording red)
    const accent = brand.colors?.semantic?.recording?.hex || '#FF4540';
    // Largest type scale step for display header
    const scale = brand.typography?.scale || [];
    const displayStep = scale[0] || { size: 48, weight: 800 };
    return `
  /* Guide chrome — Tiles dark instrument theme */
  --guide-bg: #000000;
  --guide-sidebar-bg: #0a0a0a;
  --guide-sidebar-border: #1f1f1f;
  --guide-content-bg: #000000;
  --guide-card-bg: #121212;
  --guide-card-border: #1f1f1f;
  --guide-text: #F5F5F5;
  --guide-text-secondary: #999999;
  --guide-text-muted: #888888;
  --guide-accent: ${accent};
  --guide-accent-text: #e87b77;
  --guide-accent-subtle: rgba(255,69,64,0.12);
  --guide-hero-bg: #0a0a0a;
  --guide-hero-text: #F5F5F5;
  --guide-hero-accent: ${accent};
  --guide-cursor-color: ${accent};
  --guide-link: #F5F5F5;
  --guide-link-hover: ${accent};
  --guide-nav-active-bg: #1a1a1a;
  --guide-nav-active-text: #F5F5F5;
  --guide-nav-hover-bg: #111111;
  --guide-border: #1f1f1f;
  --guide-code-bg: #1a1a1a;
  --guide-swatch-radius: 8px;
  --guide-radius: 8px;
  --guide-font-ui: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
  --guide-font-display: -apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif;
  --guide-font-mono: "SF Mono", ui-monospace, "Menlo", "Monaco", monospace;
  --guide-page-title-size: clamp(40px, 5vw, ${Math.min(displayStep.size, 80)}px);
  --guide-page-title-weight: ${displayStep.weight || 800};
  --guide-page-title-tracking: -0.03em;
  --guide-hatch-url: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' fill='none'%3E%3Cg fill='%23FF4540' clip-path='url(%23a)' opacity='.15'%3E%3Cpath d='m-105.939 120.061 226.274-226.274.622.622-226.274 226.274zm7.693 7.693L128.028-98.52l.622.622-226.274 226.274zm7.693 7.694L135.721-90.826l.623.622-226.275 226.275zm15.387 15.386L151.108-75.44l.622.622-226.274 226.274zm7.693 7.693L158.801-67.747l.623.622L-66.851 159.15zm15.387 15.387L174.188-52.36l.622.622-226.274 226.274zm7.693 7.693L181.881-44.667l.623.622L-43.771 182.23zm15.387 15.386L197.268-29.28l.622.622-226.274 226.274zm7.693 7.693L204.961-21.587l.623.622L-20.691 205.31zm15.387 15.387L220.348-6.2l.622.622L-5.304 220.696zm7.693 7.693L228.041 1.493l.622.622L2.39 228.39zm15.387 15.387L243.428 16.88l.622.622L17.776 243.776zm7.693 7.693L251.121 24.573l.622.622L25.47 251.47zm15.387 15.387L266.508 39.96l.622.622L40.856 266.856zm7.693 7.693L274.201 47.653l.622.622L48.55 274.55z'/%3E%3C/g%3E%3Cdefs%3E%3CclipPath id='a'%3E%3Cpath fill='%23fff' d='M0 0h200v200H0z'/%3E%3C/clipPath%3E%3C/defs%3E%3C/svg%3E");
`;
  }

  // Light theme for Toldwell (and future light brands)
  const gold = brand.colors?.brand?.['toldwell-gold']?.hex || '#F3CC92';
  const dark1 = brand.surfaces?.['dark-stage']?.value || brand.colors?.neutrals?.['toldwell-dark']?.hex || '#1B1B1C';
  const canvas = brand.surfaces?.canvas?.value || '#FFFFFF';
  const card = brand.surfaces?.card?.value || '#F2F2F2';
  // Largest display step — Belwe editorial scale
  const scale = brand.typography?.scale || [];
  const displayStep = scale.find((s) => s.name && s.name.startsWith('display')) || scale[0] || { size: 92 };

  return `
  /* Guide chrome — Toldwell light editorial theme */
  --guide-bg: ${canvas};
  --guide-sidebar-bg: #fafafa;
  --guide-sidebar-border: #e8e8e8;
  --guide-content-bg: ${canvas};
  --guide-card-bg: ${card};
  --guide-card-border: #e4e4e4;
  --guide-text: ${dark1};
  --guide-text-secondary: #6B6B6B;
  --guide-text-muted: #9a9a9a;
  --guide-accent: ${gold};
  --guide-accent-subtle: rgba(243,204,146,0.18);
  --guide-hero-bg: ${gold};
  --guide-hero-text: ${dark1};
  --guide-hero-accent: ${dark1};
  --guide-cursor-color: ${dark1};
  --guide-link: ${dark1};
  --guide-link-hover: #3A3230;
  --guide-nav-active-bg: ${dark1};
  --guide-nav-active-text: #FFFFFF;
  --guide-nav-hover-bg: #f0f0f0;
  --guide-border: #e4e4e4;
  --guide-code-bg: #f5f5f5;
  --guide-swatch-radius: 16px;
  --guide-radius: 12px;
  --guide-font-ui: 'Red Hat Display', 'Helvetica Neue', system-ui, sans-serif;
  --guide-font-display: 'Belwe', 'Georgia', serif;
  --guide-font-mono: 'SFMono-Regular', ui-monospace, 'Consolas', monospace;
  --guide-page-title-size: clamp(48px, 6vw, ${Math.min(displayStep.size, 92)}px);
  --guide-page-title-weight: ${displayStep.weight || 400};
  --guide-page-title-tracking: -0.02em;
  --guide-hatch-url: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200' fill='none'%3E%3Cg fill='%23F3CC92' clip-path='url(%23a)' opacity='.25'%3E%3Cpath d='m-105.939 120.061 226.274-226.274.622.622-226.274 226.274zm7.693 7.693L128.028-98.52l.622.622-226.274 226.274zm7.693 7.694L135.721-90.826l.623.622-226.275 226.275zm7.693 7.692L143.416-83.132l.622.622-226.274 226.274zm7.694 7.694L151.108-75.44l.622.622-226.274 226.274zm7.693 7.693L158.801-67.747l.623.622L-66.851 159.15zm7.693 7.693L166.496-60.052l.622.622-226.274 226.274zm7.694 7.694L174.188-52.36l.622.622-226.274 226.274zm7.693 7.693L181.881-44.667l.623.622L-43.771 182.23zm7.693 7.693L189.576-36.972l.622.622-226.274 226.274zm7.694 7.694L197.268-29.28l.622.622-226.274 226.274zm7.693 7.693L204.961-21.587l.623.622L-20.691 205.31zm7.693 7.693L212.656-13.892l.622.622-226.274 226.274zm7.694 7.694L220.348-6.2l.622.622L-5.304 220.696zm7.693 7.693L228.041 1.493l.622.622L2.39 228.39zm7.693 7.693L235.736 9.188l.622.622L10.083 236.083zm7.694 7.694L243.428 16.88l.622.622L17.776 243.776zm7.693 7.693L251.121 24.573l.622.622L25.47 251.47zm7.693 7.693L258.816 32.267l.622.623L33.163 259.163zm7.694 7.694L266.508 39.96l.622.622L40.856 266.856zm7.693 7.693L274.201 47.653l.622.622L48.55 274.55zm7.693 7.694L281.894 55.347l.623.622L56.242 282.244zm7.694 7.693L289.588 63.04l.622.622L63.936 289.936zm7.693 7.693L297.281 70.733l.622.622L71.63 297.63z'/%3E%3C/g%3E%3Cdefs%3E%3CclipPath id='a'%3E%3Cpath fill='%23fff' d='M0 0h200v200H0z'/%3E%3C/clipPath%3E%3C/defs%3E%3C/svg%3E");
`;
}

// ─── Font-face rules for self-hosted fonts ────────────────────────────────────
// Called after assets are copied so we know which files exist in guide/assets/fonts/.

function fontFaceCSS(brand, guideFontsDir) {
  const lines = [];
  for (const [role, f] of Object.entries(brand.typography?.fonts || {})) {
    if (!f.source || !f.source.includes('self-hosted')) continue;
    const family = f.family;
    // Enumerate woff2 files actually present in guide/assets/fonts/<family-slug>/
    const slug = family.toLowerCase().replace(/\s+/g, '-');
    const fontDir = path.join(guideFontsDir, slug);
    if (!fs.existsSync(fontDir)) continue;
    for (const file of fs.readdirSync(fontDir).filter((x) => x.endsWith('.woff2')).sort()) {
      // Parse weight/style from filename: belwe-regular, belwe-medium, belwe-bold, belwe-italic
      const base = file.replace('.woff2', '');
      const weight = base.includes('bold') ? 700 : base.includes('medium') ? 500 : 400;
      const style = base.includes('italic') ? 'italic' : 'normal';
      lines.push(`@font-face {`);
      lines.push(`  font-family: "${family}";`);
      // Use relative path from guide root — works from file:// and any subpath
      lines.push(`  src: url("assets/fonts/${slug}/${file}") format("woff2");`);
      lines.push(`  font-weight: ${weight};`);
      lines.push(`  font-style: ${style};`);
      lines.push(`  font-display: swap;`);
      lines.push(`}`);
    }
  }
  return lines.join('\n');
}

// ─── Global CSS ───────────────────────────────────────────────────────────────

function globalCSS(brand, guideFontsDir) {
  const isTiles = brand.meta && brand.meta.name === 'Tiles' ||
    (brand.atmosphere && brand.atmosphere.mood && brand.atmosphere.mood.includes('instrument'));

  const css = `/* Guide global styles — generated, do not edit */
:root {
${guideThemeCSS(brand)}
}

*, *::before, *::after { box-sizing: border-box; }
html { font-size: 16px; scroll-behavior: smooth; overflow-x: clip; }

body {
  margin: 0;
  font-family: var(--guide-font-ui);
  background: var(--guide-bg);
  color: var(--guide-text);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  overflow-x: clip;
}

a { color: var(--guide-link); text-decoration: none; }
a:hover { color: var(--guide-link-hover); text-decoration: underline; }

/* ─── Layout ─────────────────────────────────────────────────────── */

.guide-layout {
  display: grid;
  grid-template-columns: 220px 1fr;
  grid-template-rows: 48px 1fr;
  min-height: 100vh;
}

.guide-topbar {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 24px;
  background: var(--guide-sidebar-bg);
  border-bottom: 1px solid var(--guide-sidebar-border);
  position: sticky;
  top: 0;
  z-index: 200;
}

.guide-topbar .brand-name {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--guide-text);
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
.guide-topbar .brand-sep { color: var(--guide-text-muted); font-size: 11px; margin: 0 2px; }
.guide-topbar .guide-label {
  color: var(--guide-text-muted);
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.guide-topbar .topbar-logo { height: 20px; width: auto; display: block; }

/* Sidebar — full height column, nav sticks inside it */
.guide-sidebar {
  grid-column: 1;
  grid-row: 2;
  background: var(--guide-sidebar-bg);
  border-right: 1px solid var(--guide-sidebar-border);
  position: relative; /* bg stretches with page */
}

.guide-sidebar-inner {
  position: sticky;
  top: 48px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  padding: 24px 0 48px;
}

.guide-main {
  grid-column: 2;
  grid-row: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
}
.guide-main:has(> .guide-toc) { grid-template-columns: minmax(0, 1fr) 200px; }

/* Content: no max-width — hero/bands are full-bleed to right edge of column */
.guide-content {
  --cp: 48px;
  padding: 0;
  min-width: 0;
  /* Hairline right border on content body, not the outer column */
  border-right: none;
}

.guide-content-body {
  padding: 48px var(--cp) 64px;
  max-width: calc(800px + 2 * var(--cp));
  margin-inline: auto;
  border-inline: 1px solid var(--guide-border);
}

/* Hide in-content h1 when hero provides the title */
.has-hero .guide-content-body .page-title { display: none; }
/* Hide old page-intro when section-opener provides it */
.has-section-opener .page-intro { display: none; }

.guide-toc {
  padding: 48px 20px 48px 16px;
  position: sticky;
  top: 48px;
  height: calc(100vh - 48px);
  overflow-y: auto;
}

/* DELIBERATE: mono/tracked-caps label voice (NN // PAGE kickers, nav, hairlines)
   is the chosen brand-guide design language — Will, 2026-12-19, ref RKD hub.
   Echoes Tiles' instrument readouts. Do NOT convert to sentence-case or remove tracking.
   Hallmark rules 64/67 and impeccable hero-eyebrow-chip are waived for this reason.
   Hold the 11px floor and contrast requirements. */

/* ─── Sticky section nav (RKD-style horizontal mono tabs) ─────────── */

.section-nav {
  position: sticky;
  top: 48px;
  z-index: 150;
  background: var(--guide-sidebar-bg);
  color: var(--guide-text);
  border-bottom: 1px solid var(--guide-border);
  overflow-x: auto;
  scrollbar-width: none;
  /* span full content column width */
  margin: 0;
}
.section-nav::-webkit-scrollbar { display: none; }

.section-nav-inner {
  display: flex;
  gap: 0;
  padding: 4px var(--cp, 48px);
}

.section-nav-link {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--guide-text-muted);
  padding: 10px 16px 8px;
  text-decoration: none;
  border-bottom: 2px solid transparent;
  white-space: nowrap;
  transition: color 0.1s, border-color 0.1s;
  display: block;
}
.section-nav-link:hover { color: var(--guide-text); text-decoration: none; }
.section-nav-link.active { color: var(--guide-text); border-bottom-color: var(--guide-accent); }

/* ─── Section opener (centered kicker + display title + intro) ────── */

.section-opener {
  text-align: center;
  padding: 80px var(--cp, 48px) 56px;
  border-bottom: 1px solid var(--guide-border);
  margin-bottom: 0;
}

.section-kicker {
  font-family: var(--guide-font-mono);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--guide-text-muted);
  margin-bottom: 20px;
  display: block;
}

.section-display-title {
  font-family: var(--guide-font-display);
  font-size: clamp(44px, 6vw, 80px);
  font-weight: var(--guide-page-title-weight, 800);
  line-height: 1.08;
  letter-spacing: var(--guide-page-title-tracking, -0.03em);
  color: var(--guide-text);
  margin: 0 0 24px;
  text-wrap: balance;
}

.section-intro {
  font-size: 16px;
  line-height: 1.7;
  color: var(--guide-text-secondary);
  max-width: 540px;
  margin: 0 auto;
}

/* ─── Hairline labeled rules ─────────────────────────────────────── */

.hairline-rule {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 40px 0 20px;
}

.hairline-label {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--guide-text-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.hairline-line {
  flex: 1;
  height: 1px;
  background: var(--guide-border);
}

/* ─── Tile-grid texture (Tiles' signature device) ─────────────────── */
/* A faint 12×12 grid of dots at tile radius spacing — echoes the app grid */

.tile-texture {
  background-image:
    radial-gradient(circle, var(--guide-accent) 1px, transparent 1px);
  background-size: 18px 18px;
  opacity: 0.08;
  pointer-events: none;
  position: absolute;
  inset: 0;
}

/* ─── Page hero band ─────────────────────────────────────────────── */

.page-hero {
  margin: 0 0 0;
  position: relative;
  overflow: hidden;
  min-height: 300px;
  display: flex;
  align-items: flex-end;
  background: var(--guide-hero-bg);
  color: var(--guide-hero-text);
}

.page-hero-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
  opacity: 0.55;
  mix-blend-mode: normal;
}

.page-hero-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top,
    rgba(0,0,0,0.9) 0%,
    rgba(0,0,0,0.4) 45%,
    rgba(0,0,0,0.1) 100%);
  pointer-events: none;
}

.page-hero-hatch {
  position: absolute;
  inset: 0;
  background-image: var(--guide-hatch-url);
  background-size: 200px 200px;
  pointer-events: none;
  opacity: 0.6;
}

.page-hero-inner {
  position: relative;
  z-index: 1;
  padding: 48px var(--cp, 48px) 36px;
  width: 100%;
}

.page-hero-num {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--guide-accent-text, var(--guide-accent));
  opacity: 1;
  margin-bottom: 10px;
  display: block;
}

.page-hero-title {
  font-family: var(--guide-font-display);
  font-size: var(--guide-page-title-size);
  font-weight: var(--guide-page-title-weight);
  line-height: 1.08;
  letter-spacing: var(--guide-page-title-tracking);
  color: var(--guide-hero-text);
  margin: 0;
  text-wrap: balance;
}

/* ─── Full-bleed photo band ──────────────────────────────────────── */

.photo-band {
  position: relative;
  overflow: hidden;
  height: 280px;
  margin: 48px 0;
  /* full bleed — no side margins, extends to column edge */
}

.photo-band img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 40%;
  display: block;
}

/* ─── Big edge-to-edge swatch blocks ─────────────────────────────── */

.swatch-block-row {
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  margin: 0 0 2px;
}

.swatch-block {
  min-height: 120px;
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 14px 16px;
  cursor: pointer;
  transition: filter 0.15s;
}

.swatch-block:hover { filter: brightness(1.08); }

.swatch-block-hex {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1;
}

.swatch-block-name {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 3px;
}

/* ─── Camera slot color row ──────────────────────────────────────── */

.slot-block-row {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  margin: 0 0 2px;
}

.slot-block {
  height: 56px;
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 6px 8px;
  cursor: pointer;
}

.slot-block-label {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* ─── Big quote blocks ───────────────────────────────────────────── */

.big-quote {
  margin: 48px 0;
  padding: 40px var(--cp, 48px);
  border-top: 1px solid var(--guide-border);
  border-bottom: 1px solid var(--guide-border);
}

.big-quote-text {
  font-family: var(--guide-font-display);
  font-size: clamp(28px, 4vw, 48px);
  font-weight: var(--guide-page-title-weight, 700);
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--guide-text);
  margin: 0 0 12px;
  text-wrap: balance;
}

.big-quote-attr {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--guide-accent-text, var(--guide-accent));
}

/* ─── Mosaic photo grid ──────────────────────────────────────────── */

.photo-mosaic {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  grid-auto-rows: 200px;
  grid-auto-flow: dense;
  gap: 2px;
  margin: 32px 0;
}
.device-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px; margin: 16px 0 40px; align-items: start;
}
.device-shot { margin: 0; }
.device-shot img {
  width: 100%; height: 240px; object-fit: contain; display: block;
  background: var(--guide-card-bg); border: 1px solid var(--guide-card-border); border-radius: 8px; padding: 12px;
}
.device-shot figcaption { font-size: 13px; line-height: 1.45; color: var(--guide-text-secondary); margin-top: 8px; }

.photo-mosaic-item {
  overflow: hidden;
  background: var(--guide-card-bg);
}

.photo-mosaic-item.tall { grid-row: span 2; }
.photo-mosaic-item.wide { grid-column: span 2; }

.photo-mosaic-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.photo-mosaic-item {
  outline: 1px solid transparent;
}
.photo-mosaic-item:hover { outline-color: var(--guide-border); }

.photo-mosaic-caption {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--guide-text-muted);
  padding: 6px 10px 8px;
}

/* ─── Scroll reveal ──────────────────────────────────────────────── */

.reveal {
  opacity: 0;
  transform: translateY(16px);
  transition: opacity 0.5s ease, transform 0.5s ease;
}
.reveal.visible { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .reveal { opacity: 1; transform: none; transition: none; }
}
@media print {
  .reveal { opacity: 1 !important; transform: none !important; }
}


/* ─── Focus-visible ring (Hallmark 26a — 3:1 minimum, instant) ─── */

:focus-visible {
  outline: 2px solid var(--guide-accent-text, var(--guide-accent));
  outline-offset: 2px;
  border-radius: 2px;
}

/* Nav and section-nav links need a tighter offset */
.nav-link:focus-visible,
.section-nav-link:focus-visible,
.nav-goto a:focus-visible {
  outline-offset: 1px;
}

/* Swatch blocks, download cards, index cards */
.swatch-block:focus-visible,
.download-card:focus-visible,
.index-feature-card:focus-visible,
.index-rest-card:focus-visible {
  outline-offset: 3px;
}

/* Active states */
.nav-link:active,
.section-nav-link:active { opacity: 0.7; }
.swatch-block:active,
.download-card:active,
.index-feature-card:active,
.index-rest-card:active { opacity: 0.85; }
a:active { opacity: 0.75; }

.res-photo-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 16px; margin: 16px 0 40px;
}
.res-photo { display: flex; flex-direction: column; gap: 6px; text-decoration: none; color: inherit; }
.res-photo img {
  width: 100%; aspect-ratio: 3 / 2; object-fit: cover; display: block;
  border-radius: 6px; border: 1px solid var(--guide-border);
}
.res-photo:hover img { border-color: var(--guide-text-secondary); }
.res-photo-cap { font-size: 13px; line-height: 1.45; color: var(--guide-text); }
.res-photo-credit { font-size: 12px; line-height: 1.4; color: var(--guide-text-secondary); }

.guide-kv {
  display: grid; grid-template-columns: minmax(120px, max-content) 1fr;
  column-gap: 24px; margin: 0 0 20px; font-size: 14px;
}
.guide-kv dt, .guide-kv dd { padding: 8px 0; border-bottom: 1px solid var(--guide-border); margin: 0; }
.guide-kv dt { color: var(--guide-text-secondary); font-size: 13px; }
.guide-kv dd { color: var(--guide-text); line-height: 1.5; }
.guide-cards {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px; margin: 8px 0 28px;
}
.guide-cards--wide { grid-template-columns: 1fr; }
.guide-card {
  border: 1px solid var(--guide-card-border); border-radius: 8px; padding: 18px 20px;
  background: var(--guide-card-bg); color: var(--guide-text); min-width: 0;
}
.guide-card-title { font-size: 15px; font-weight: 700; margin-bottom: 10px; }
.guide-card .guide-kv:last-child, .guide-card .guide-table-wrap:last-child { margin-bottom: 0; }
.guide-card-list { margin: 0; padding-left: 18px; font-size: 14px; line-height: 1.55; color: var(--guide-text-secondary); }
.guide-card-list li + li { margin-top: 6px; }

/* ─── Custom dot cursor ──────────────────────────────────────────── */

#guide-cursor {
  /* Trailing accent dot that follows the native cursor (Will, 2026-12-19:
     keep the normal pointer visible — never set cursor: none). */
  position: fixed;
  top: 0; left: 0;
  width: 8px; height: 8px;
  border-radius: 50%;
  background: var(--guide-cursor-color, #F5F5F5);
  pointer-events: none;
  z-index: 9999;
  opacity: 0;
  transform: translate(var(--cx, -100px), var(--cy, -100px)) translate(-50%, -50%) scale(var(--cs, 1));
  transition: transform 0.18s cubic-bezier(0.2, 0, 0, 1), opacity 0.2s ease;
  mix-blend-mode: difference;
  will-change: transform;
}
#guide-cursor.on { opacity: 1; }
#guide-cursor.grow { --cs: 3.5; }
@media (hover: none), (pointer: coarse) { #guide-cursor { display: none; } }

/* ─── Page header (non-hero fallback) ───────────────────────────── */

.page-breadcrumb {
  font-family: var(--guide-font-mono);
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--guide-text-muted);
  padding: 20px var(--cp, 48px) 0;
}
.page-breadcrumb a { color: var(--guide-text-muted); }
.page-breadcrumb a:hover { color: var(--guide-text); }
.page-breadcrumb span { margin: 0 6px; }

.page-title {
  font-family: var(--guide-font-display);
  font-size: var(--guide-page-title-size);
  font-weight: var(--guide-page-title-weight);
  line-height: 1.08;
  letter-spacing: var(--guide-page-title-tracking);
  margin: 0 0 16px;
  color: var(--guide-text);
  padding: 0 var(--cp, 48px);
  text-wrap: balance;
}

.page-intro {
  font-size: 15px;
  line-height: 1.7;
  color: var(--guide-text-secondary);
  margin: 0 0 40px;
  max-width: 580px;
  padding: 0 var(--cp, 48px);
}

/* ─── Section headings ───────────────────────────────────────────── */

h2.section-heading {
  font-family: var(--guide-font-display);
  font-size: 22px;
  font-weight: var(--guide-page-title-weight, 700);
  letter-spacing: -0.01em;
  margin: 48px 0 16px;
  color: var(--guide-text);
  line-height: 1.2;
  text-wrap: balance;
}
h2.section-heading:first-of-type { margin-top: 0; }

h3.subsection-heading {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin: 28px 0 8px;
  color: var(--guide-text);
  font-family: var(--guide-font-mono);
  line-height: 1.4;
}

/* ─── Swatch cards (small inline) ───────────────────────────────── */

.swatch-section { margin-bottom: 40px; }
.swatch-section-title {
  font-size: 11px; font-weight: 700; letter-spacing: 0.1em;
  text-transform: uppercase; color: var(--guide-text-muted); margin: 0 0 12px;
  font-family: var(--guide-font-mono);
}

.swatch-hero {
  display: flex; align-items: flex-end; padding: 24px;
  border-radius: 4px; margin-bottom: 2px; min-height: 120px;
  cursor: pointer; position: relative;
}
.swatch-hero .swatch-info { flex: 1; }
.swatch-hero .swatch-name { font-size: 14px; font-weight: 700; margin-bottom: 4px; }
.swatch-hero .swatch-hex { font-family: var(--guide-font-mono); font-size: 12px; opacity: 0.75; }
.swatch-hero .swatch-role { font-size: 11px; opacity: 0.6; margin-top: 4px; max-width: 320px; line-height: 1.4; }

.swatch-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 2px; }

.swatch-card { overflow: hidden; cursor: pointer; border-radius: 0; }
.swatch-card .swatch-color { height: 72px; position: relative; }
.swatch-card .swatch-copy-hint {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700;
  letter-spacing: 0.1em; text-transform: uppercase; opacity: 0; transition: opacity 0.15s;
}
.swatch-card:hover .swatch-copy-hint { opacity: 0.7; }
.swatch-card .swatch-meta { padding: 8px 10px; background: var(--guide-card-bg); color: var(--guide-text); }
.swatch-card .swatch-meta .swatch-name { font-size: 11px; font-weight: 600; color: var(--guide-text); margin-bottom: 2px; }
.swatch-card .swatch-meta .swatch-hex { font-family: var(--guide-font-mono); font-size: 11px; color: var(--guide-text-secondary); }
.swatch-card .swatch-meta .swatch-rgb { font-size: 11px; color: var(--guide-text-muted); margin-top: 1px; }

/* ─── Camera slot colors ─────────────────────────────────────────── */

.slot-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; margin-bottom: 24px; }
.slot-card { overflow: hidden; }
.slot-swatch { height: 48px; }
.slot-meta { padding: 6px 8px; background: var(--guide-card-bg); }
.slot-name { font-size: 11px; font-weight: 700; color: var(--guide-text); text-transform: uppercase; letter-spacing: 0.08em; font-family: var(--guide-font-mono); }
.slot-hex { font-family: var(--guide-font-mono); font-size: 11px; color: var(--guide-text-secondary); }

/* ─── Type specimens ─────────────────────────────────────────────── */

.type-specimens { display: flex; flex-direction: column; gap: 0; }
.type-specimen { border-bottom: 1px solid var(--guide-border); padding: 24px 0; }
.type-specimen:last-child { border-bottom: none; }
.type-specimen-meta {
  display: flex; gap: 20px; align-items: baseline; margin-bottom: 10px; flex-wrap: wrap;
}
.type-specimen-name {
  font-family: var(--guide-font-mono); font-size: 11px; color: var(--guide-text-muted);
  background: var(--guide-code-bg); padding: 2px 6px; border-radius: 2px; letter-spacing: 0.08em;
}
.type-specimen-props { font-size: 11px; color: var(--guide-text-muted); font-family: var(--guide-font-mono); }
.type-specimen-use { font-size: 11px; color: var(--guide-text-secondary); margin-left: auto; }
.type-specimen-text { color: var(--guide-text); line-height: 1.4; }

/* ─── Tile states ────────────────────────────────────────────────── */

.tile-states-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px; margin-bottom: 24px;
}
.tile-demo {
  border-radius: 12px; padding: 10px 10px 8px; display: flex; flex-direction: column; gap: 4px;
  min-height: 76px; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
}
.tile-demo-caption { font-size: 9px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; line-height: 1; white-space: nowrap; overflow: hidden; }
.tile-demo-value { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; flex: 1; display: flex; align-items: center; }
.tile-demo-state { font-size: 9px; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; opacity: 0.55; }

/* ─── Components ─────────────────────────────────────────────────── */

.component-section { margin-bottom: 40px; }
.component-title {
  font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.12em;
  text-transform: uppercase; color: var(--guide-text-muted); margin: 0 0 14px;
}
.component-demos {
  display: flex; flex-wrap: wrap; gap: 16px; align-items: center; padding: 20px;
  background: var(--guide-card-bg); border-radius: 8px; margin-bottom: 12px;
  border: 1px solid var(--guide-card-border);
}

/* ─── Tables ─────────────────────────────────────────────────────── */

.guide-table-wrap { overflow-x: auto; margin-bottom: 24px; }
.guide-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.guide-table th {
  text-align: left; padding: 8px 10px; font-family: var(--guide-font-mono); font-size: 11px;
  font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
  color: var(--guide-text-muted); border-bottom: 1px solid var(--guide-border);
}
.guide-table td { padding: 9px 10px; border-bottom: 1px solid var(--guide-border); color: var(--guide-text); line-height: 1.4; vertical-align: top; }
.guide-table tr:last-child td { border-bottom: none; }

/* ─── Generic content ────────────────────────────────────────────── */

.guide-list { margin: 0 0 20px; padding: 0 0 0 18px; color: var(--guide-text); font-size: 14px; line-height: 1.65; }
.guide-list li { margin-bottom: 5px; }

.guide-dl { margin: 0 0 20px; font-size: 14px; }
.guide-dl dt { font-weight: 700; color: var(--guide-text); margin-top: 10px; margin-bottom: 2px; font-family: var(--guide-font-mono); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; }
.guide-dl dd { margin: 0; color: var(--guide-text-secondary); line-height: 1.6; font-size: 14px; }

.callout {
  padding: 14px 18px;
  border: 1px solid var(--guide-border);
  background: var(--guide-accent-subtle);
  border-radius: 4px;
  margin-bottom: 20px;
  font-size: 13px; color: var(--guide-text); line-height: 1.6;
}

/* ─── Shape viz ──────────────────────────────────────────────────── */

.shape-grid { display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-end; margin-bottom: 24px; }
.shape-item { text-align: center; }
.shape-box { background: var(--guide-card-bg); border: 1px solid var(--guide-card-border); margin: 0 auto 6px; }
.shape-label { font-family: var(--guide-font-mono); font-size: 11px; color: var(--guide-text-secondary); }
.shape-name { font-size: 11px; color: var(--guide-text); margin-bottom: 2px; font-weight: 500; }

/* ─── Spacing viz ────────────────────────────────────────────────── */

.spacing-list { display: flex; flex-direction: column; gap: 8px; }
.spacing-item { display: flex; align-items: center; gap: 12px; }
.spacing-bar-wrap { width: 280px; flex-shrink: 0; }
.spacing-bar { background: var(--guide-accent); height: 14px; border-radius: 2px; opacity: 0.5; }
.spacing-token { font-family: var(--guide-font-mono); font-size: 12px; color: var(--guide-text-secondary); width: 220px; flex-shrink: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.spacing-bar-wrap { width: auto; flex: 1 1 auto; max-width: 280px; }
.spacing-value { font-size: 12px; color: var(--guide-text-muted); }

/* ─── Do/Don't ───────────────────────────────────────────────────── */

.dos-donts { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; margin-bottom: 24px; }
.dos-donts-col { overflow: hidden; }
.dos-donts-header { padding: 10px 14px; font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
.dos-donts-header.do { background: rgba(61,204,87,0.1); color: #3DCC57; }
.dos-donts-header.dont { background: rgba(255,69,64,0.12); color: #FF4540; }
.dos-donts-list { list-style: none; margin: 0; padding: 0; }
.dos-donts-list li { padding: 10px 14px; font-size: 13px; line-height: 1.6; border-top: 1px solid var(--guide-border); display: flex; gap: 8px; }
.dos-donts-list li::before { flex-shrink: 0; margin-top: 1px; }
.dos-donts-col.do .dos-donts-list li::before { content: "✓"; color: #3DCC57; font-weight: 700; }
.dos-donts-col.dont .dos-donts-list li::before { content: "×"; color: #FF4540; font-weight: 700; }

/* ─── Image grid (imagery page) ──────────────────────────────────── */

.image-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 2px; margin-bottom: 24px;
}
.image-grid-item { overflow: hidden; background: var(--guide-card-bg); }
.image-grid-item img { width: 100%; height: 160px; object-fit: cover; display: block; }
.image-grid-item { outline: 1px solid transparent; }
.image-grid-item:hover { outline-color: var(--guide-border); }
.image-grid-item .image-caption { padding: 6px 10px; font-family: var(--guide-font-mono); font-size: 11px; color: var(--guide-text-secondary); letter-spacing: 0.06em; text-transform: uppercase; }

/* ─── Logo ───────────────────────────────────────────────────────── */

.logo-display { padding: 48px; display: flex; align-items: center; justify-content: center; margin-bottom: 2px; min-height: 160px; }
.logo-display.light { background: #F5F5F5; }
.logo-display.dark { background: #000000; color: #F5F5F5; }
.logo-display img { max-height: 56px; max-width: 280px; }

/* ─── Code ───────────────────────────────────────────────────────── */

pre, code { font-family: var(--guide-font-mono); font-size: 12px; }
pre { background: var(--guide-code-bg); border: 1px solid var(--guide-border); border-radius: 6px; padding: 16px 20px; overflow-x: auto; line-height: 1.6; color: var(--guide-text); margin: 0 0 20px; }
code { background: var(--guide-code-bg); border-radius: 3px; padding: 1px 5px; }

/* ─── Index grid ────────────────────────────────────────────────── */

.index-grid { display: flex; flex-direction: column; gap: 2px; }

.index-feature-row { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }

.index-feature-card {
  display: block; text-decoration: none; background: var(--guide-card-bg);
  color: var(--guide-text);
  overflow: hidden; position: relative;
  transition: background 0.15s;
}
.index-feature-card:hover { text-decoration: none; }

.index-card-img { height: 180px; overflow: hidden; background: #0a0a0a; color: #F5F5F5; }
.index-card-img img { width: 100%; height: 100%; object-fit: cover; object-position: center; display: block; }
.index-feature-card:hover { background: #1a1a1a; }

.index-card-body { padding: 20px; }
.index-card-num { font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: var(--guide-accent-text, var(--guide-accent)); margin-bottom: 6px; }
.index-card-title { font-family: var(--guide-font-display); font-size: 20px; font-weight: 700; color: var(--guide-text); margin-bottom: 6px; letter-spacing: -0.01em; }
.index-card-desc { font-size: 12px; color: var(--guide-text-secondary); line-height: 1.5; }

.index-rest-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; }

.index-rest-card {
  display: block; text-decoration: none; background: var(--guide-card-bg);
  color: var(--guide-text);
  overflow: hidden; transition: background 0.15s;
}
.index-rest-card:hover { background: #1a1a1a; text-decoration: none; }

.index-rest-thumb { height: 90px; overflow: hidden; background: #0a0a0a; }
.index-rest-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }

.index-rest-body { padding: 12px 14px; }
.index-rest-body .index-card-title { font-size: 13px; font-weight: 700; font-family: var(--guide-font-mono); letter-spacing: 0.04em; text-transform: uppercase; }
.index-rest-body .index-card-desc { font-size: 11px; margin-top: 2px; }

@media (max-width: 768px) {
  .index-feature-row { grid-template-columns: 1fr; }
  .index-rest-grid { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 390px) {
  .index-rest-grid { grid-template-columns: 1fr 1fr; }
}

/* ─── Download grid ──────────────────────────────────────────────── */

.download-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1px; margin-bottom: 24px; }
.download-card { border: 1px solid var(--guide-card-border); padding: 18px; background: var(--guide-card-bg); color: var(--guide-text); text-decoration: none; display: block; transition: border-color 0.15s; border-radius: 0; }
.download-card:hover { border-color: var(--guide-accent); text-decoration: none; }
.download-card .dl-icon {
  display: inline-block; margin-bottom: 10px; padding: 3px 7px;
  font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
  border: 1px solid var(--guide-border); border-radius: 4px; color: var(--guide-text);
}
.download-card .dl-name { font-size: 13px; font-weight: 700; color: var(--guide-text); margin-bottom: 4px; font-family: var(--guide-font-mono); letter-spacing: 0.04em; }
.download-card .dl-desc { font-size: 11px; color: var(--guide-text-muted); line-height: 1.4; }

/* ─── Copy toast ─────────────────────────────────────────────────── */

.copy-toast {
  position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%) translateY(10px);
  background: var(--guide-text); color: var(--guide-bg); padding: 6px 16px; border-radius: 100px;
  font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
  pointer-events: none; opacity: 0; transition: opacity 0.2s, transform 0.2s; z-index: 1000;
}
.copy-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

/* ─── Nav sidebar items ──────────────────────────────────────────── */

.nav-section { padding: 0 12px; }
.nav-link {
  display: flex; align-items: baseline; gap: 8px; padding: 5px 8px; border-radius: 3px;
  font-family: var(--guide-font-mono); font-size: 11px; font-weight: 600; letter-spacing: 0.06em;
  text-transform: uppercase; color: var(--guide-text-muted); text-decoration: none;
  transition: color 0.1s; line-height: 1.4;
}
.nav-link:hover { color: var(--guide-text); text-decoration: none; }
.nav-link.active { color: var(--guide-accent-text, var(--guide-accent)); }
.nav-num { font-size: 11px; color: var(--guide-text-muted); min-width: 18px; flex-shrink: 0; }
.nav-link.active .nav-num { color: var(--guide-accent-text, var(--guide-accent)); opacity: 1; }

.nav-goto { padding: 20px 20px 0; }
.nav-goto a {
  font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.12em;
  text-transform: uppercase; color: var(--guide-text-muted); text-decoration: none;
}
.nav-goto a:hover { color: var(--guide-text); text-decoration: none; }

/* ─── TOC ────────────────────────────────────────────────────────── */

.toc-title { font-family: var(--guide-font-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--guide-text-muted); margin: 0 0 10px; }
.toc-list { list-style: none; margin: 0; padding: 0; }
.toc-list a { font-family: var(--guide-font-mono); font-size: 11px; color: var(--guide-text-muted); display: block; padding: 3px 0; letter-spacing: 0.04em; }
.toc-list a:hover { color: var(--guide-text); text-decoration: none; }
.toc-list .toc-h3 { padding-left: 10px; }

/* ─── Responsive ─────────────────────────────────────────────────── */

@media (max-width: 1100px) {
  .guide-main { grid-template-columns: 1fr; }
  .guide-toc { display: none; }
  .guide-content { --cp: 32px; border-right: none; }
}

@media (max-width: 768px) {
  .guide-layout { grid-template-columns: 1fr; }
  .guide-sidebar { display: none; }
  .guide-main { grid-column: 1; grid-row: 2; }
  .guide-content { --cp: 20px; }
  .dos-donts { grid-template-columns: 1fr; }
  .slot-grid { grid-template-columns: repeat(4, 1fr); }
  .swatch-grid { grid-template-columns: repeat(2, 1fr); }
  .image-grid { grid-template-columns: 1fr 1fr; }
  .type-specimen-use { margin-left: 0; }
  .photo-mosaic { grid-template-columns: 1fr 1fr; }
  .slot-block-row { grid-template-columns: repeat(4, 1fr); }
  .swatch-block-row { grid-auto-flow: row; grid-auto-columns: unset; }
  .section-nav-inner { padding: 0 var(--cp, 20px); }
}

@media (max-width: 390px) {
  .guide-content { --cp: 16px; }
  .image-grid { grid-template-columns: 1fr; }
  .slot-grid { grid-template-columns: repeat(2, 1fr); }
  .slot-block-row { grid-template-columns: repeat(4, 1fr); }
  .photo-mosaic { grid-template-columns: 1fr; }
}
`;


  // Append Google Fonts import for web fonts (must be at top — prepend)
  const googleFamilies = Object.values(brand.typography?.fonts || {})
    .filter((f) => f.source && f.source.toLowerCase().includes('google'))
    .map((f) => f.family);
  const googleImport = googleFamilies.length
    ? `@import url('https://fonts.googleapis.com/css2?${
        googleFamilies.map((f) => `family=${f.replace(/ /g, '+')}:ital,wght@0,400;0,500;0,600;0,700;0,900;1,400`).join('&')
      }&display=swap');\n\n`
    : '';

  // Append self-hosted @font-face rules (paths relative to guide root)
  const selfHosted = guideFontsDir ? fontFaceCSS(brand, guideFontsDir) : '';

  return googleImport + css + (selfHosted ? '\n' + selfHosted + '\n' : '');
}

// ─── Page shell ────────────────────────────────────────────────────────────────

function pageShell(brand, opts) {
  const { title, slug, nav, content, toc, breadcrumb } = opts;
  const name = esc(brand.meta.name);
  const logoSrc = opts.logoSrc || null;
  // opts.heroPhoto: filename only (relative to guide/assets/photos/ or screens/)
  // opts.pageNum: '01', '02' etc.
  // opts.bandPhotos: [filename, ...] for mid-page photo bands (injected into content wrapper)
  const heroPhoto = opts.heroPhoto || null;
  const pageNum = opts.pageNum || '';

  const isTiles = brand.meta?.name === 'Tiles';

  // opts.heroDir: 'screens' or 'photos' — set by buildGuide based on pool
  const heroDir = opts.heroDir || 'photos';
  const heroAlt = opts.heroAlt || '';
  const heroImgHTML = heroPhoto
    ? `<img class="page-hero-img" src="assets/${heroDir}/${esc(heroPhoto)}" alt="${esc(heroAlt)}" onerror="this.style.display='none'">`
    : '';

  const heroBlock = `<div class="page-hero">
    ${heroImgHTML}
    <div class="page-hero-hatch"></div>
    <div class="page-hero-inner">
      ${pageNum ? `<div class="page-hero-num">${esc(pageNum)}</div>` : ''}
      <h1 class="page-hero-title">${esc(title)}</h1>
    </div>
  </div>`;

  const topbarLogoHTML = logoSrc
    ? `<img class="topbar-logo" src="${esc(logoSrc)}" alt="${name} logo">`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)} — ${name} Brand Guide</title>
  <meta name="robots" content="noindex">
  ${opts.metaDesc ? `<meta name="description" content="${esc(opts.metaDesc)}">` : ''}
  <link rel="stylesheet" href="tokens.css">
  <link rel="stylesheet" href="_guide.css">
</head>
<body>
<div class="guide-layout">

  <header class="guide-topbar">
    ${topbarLogoHTML}
    <span class="brand-name">${name}</span>
    <span class="brand-sep">/</span>
    <span class="guide-label">Brand Guide</span>
  </header>

  <nav class="guide-sidebar" aria-label="Brand guide navigation">
    <div class="guide-sidebar-inner">${nav}</div>
  </nav>

  <main class="guide-main">
    <article class="guide-content has-hero has-section-opener" id="main">
      ${heroBlock}
      <div class="section-nav" role="navigation" aria-label="Sections">
        <div class="section-nav-inner">${opts.sectionNav || ''}</div>
      </div>
      <div class="guide-content-body">
        ${content}
      </div>
    </article>
    <!-- toc removed: section nav handles in-page navigation -->
  </main>

</div>

<div class="copy-toast" id="copy-toast" aria-live="polite"></div>
<div id="guide-cursor" aria-hidden="true"></div>

<script>
(function() {
  // ── Active nav ──────────────────────────────────────────────────
  var slug = location.pathname.replace(/\\/$/, '').split('/').pop().replace('.html', '');
  document.querySelectorAll('.nav-link').forEach(function(a) {
    var href = a.getAttribute('href').replace(/\\/$/, '').split('/').pop().replace('.html', '');
    if (href === slug) a.classList.add('active');
  });

  // ── Click-to-copy hex ───────────────────────────────────────────
  document.querySelectorAll('[data-copy]').forEach(function(el) {
    el.addEventListener('click', function() {
      var text = el.getAttribute('data-copy');
      if (!text) return;
      navigator.clipboard && navigator.clipboard.writeText(text).then(function() {
        var toast = document.getElementById('copy-toast');
        toast.textContent = 'Copied ' + text;
        toast.classList.add('show');
        setTimeout(function() { toast.classList.remove('show'); }, 1800);
      });
    });
  });

  // ── Dot cursor (fine pointer only, respects prefers-reduced-motion) ─
  var mq = window.matchMedia;
  var noMotion = mq && mq('(prefers-reduced-motion: reduce)').matches;
  var coarse   = mq && mq('(pointer: coarse)').matches;
  var cursor   = document.getElementById('guide-cursor');
  if (cursor && !noMotion && !coarse) {
    var raf, cx = 0, cy = 0;
    document.addEventListener('mousemove', function(e) {
      cx = e.clientX; cy = e.clientY;
      if (!raf) raf = requestAnimationFrame(function() {
        cursor.style.setProperty('--cx', cx + 'px');
        cursor.style.setProperty('--cy', cy + 'px');
        cursor.classList.add('on');
        raf = null;
      });
    });
    document.addEventListener('mouseleave', function() { cursor.classList.remove('on'); });
    var growSels = 'a, button, [data-copy], .swatch-card, .swatch-hero, .download-card, .nav-link';
    document.querySelectorAll(growSels).forEach(function(el) {
      el.addEventListener('mouseenter', function() { cursor.classList.add('grow'); });
      el.addEventListener('mouseleave', function() { cursor.classList.remove('grow'); });
    });
  }

  // ── Scroll reveal ───────────────────────────────────────────────
  var noReveal = noMotion || navigator.webdriver;
  if ('IntersectionObserver' in window && !noReveal) {
    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(function(el) { io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function(el) { el.classList.add('visible'); });
  }
})();
</script>
</body>
</html>`;
}

// ─── Navigation builder ────────────────────────────────────────────────────────

function buildNav(brand, pages) {
  // Flat numbered list — mirrors the live site's sidebar
  const url = brand.meta?.url;
  let num = 1;
  const links = pages.map((p) => {
    const n = String(num++).padStart(2, '0');
    return `<a class="nav-link" href="${p.slug}.html"><span class="nav-num">${n}</span>${esc(p.title)}</a>`;
  }).join('\n    ');

  const goToSite = url
    ? `<div class="nav-goto"><a href="${esc(url)}" target="_blank" rel="noopener">GO TO WEBSITE ↗</a></div>`
    : '';

  return `<div class="nav-section" style="padding-top:8px;">${links}</div>${goToSite}`;
}

function buildTOC(headings) {
  if (!headings.length) return '';
  return `<p class="toc-title">On this page</p>
<ul class="toc-list">
${headings.map((h) => `  <li class="${h.level === 3 ? 'toc-h3' : ''}"><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`).join('\n')}
</ul>`;
}

// ─── Page builders ────────────────────────────────────────────────────────────

function buildOverviewPage(brand) {
  const a = brand.atmosphere || {};
  const m = brand.meta || {};
  const narrative = brand.narrative || {};
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  const overviewIntro = m.sub_tagline || m.description || '';
  let html = sectionOpenerHTML(brand, 'overview', '', '', overviewIntro);
  html += `<h1 class="page-title">${esc(m.name || 'Brand')}</h1>`;
  if (a.one_liner) {
    html += `<div class="callout">${esc(a.one_liner)}</div>`;
  }

  if (a.philosophy) {
    html += h(2, 'Philosophy');
    // Join short principle fragments into a list to avoid aphoristic-cadence density
    const philoItems = a.philosophy.split(/\.\s+/).filter(Boolean);
    const philoHtml = philoItems.length > 2
      ? `<ul class="guide-list" style="font-size:15px;line-height:1.65;max-width:600px;">${philoItems.map((s) => `<li>${esc(typQuotes(deEmDash(s.replace(/\.$/, ''))))}</li>`).join('')}</ul>`
      : `<p style="font-size:16px;line-height:1.75;color:var(--guide-text);max-width:600px;">${esc(deEmDash(a.philosophy))}</p>`;
    html += philoHtml;
  }

  if (narrative && Object.keys(narrative).length > 0) {
    html += h(2, 'Narrative');
    // Belief and promise as large display quotes
    // Split belief into headline + supporting sentences to avoid aphoristic density
    if (narrative.belief) {
      const beliefSentences = narrative.belief.split(/\.\s+/).filter(Boolean);
      const beliefHead = beliefSentences[0];
      const beliefRestSentences = beliefSentences.slice(1);
      html += bigQuoteHTML(typQuotes(beliefHead), 'BELIEF');
      if (beliefRestSentences.length) {
        html += `<ul class="guide-list" style="font-size:14px;color:var(--guide-text-secondary);max-width:580px;margin:0 0 24px;">${beliefRestSentences.map((s) => `<li>${esc(s.replace(/\.$/, ''))}</li>`).join('')}</ul>`;
      }
    }
    if (narrative.promise) html += bigQuoteHTML(typQuotes(narrative.promise), 'PROMISE');
    // Lead sentence
    const lead = narrative.what_it_is || narrative.what_we_are;
    if (lead) html += `<p style="font-size:16px;line-height:1.7;color:var(--guide-text);max-width:600px;margin:24px 0;">${esc(lead)}</p>`;

    const skipKeys = new Set(['belief', 'promise', 'what_it_is', 'what_we_are']);
    const nKeys = { what_we_do: 'What We Do', what_it_does: 'What It Does',
      what_we_reject: 'What We Reject', what_it_never_does: 'What It Never Does',
      audience: 'Audience', parent_brand_connection: 'Parent Brand' };
    // Short text fields → one key/value grid; structured ones (audience) → cards.
    const textRows = {};
    const structured = [];
    const allN = [...Object.entries(nKeys), ...Object.keys(narrative).filter((k) => !(k in nKeys) && !skipKeys.has(k)).map((k) => [k, prettyKey(k)])];
    for (const [k, label] of allN) {
      const val = narrative[k];
      if (val === undefined || val === null || val === '') continue;
      if (typeof val === 'object' && !Array.isArray(val)) structured.push([label, val]);
      else textRows[label] = Array.isArray(val) ? val.join(', ') : val;
    }
    if (Object.keys(textRows).length) html += kvGridLabels(textRows);
    for (const [label, val] of structured) { html += h(3, label); html += renderDefList(val); }
  }

  // Atmosphere details
  html += h(2, 'Atmosphere');
  const atmProps = [['Mood', a.mood], ['Density', a.density], ['Shape Language', a.shape_language], ['Depth', a.depth]].filter(([, v]) => v);
  html += kvGridLabels(Object.fromEntries(atmProps));

  // Parent note (Tiles)
  if (a.parent_note) {
    html += `<div class="callout" style="margin-top:24px;">${esc(a.parent_note)}</div>`;
  }

  // Meta info table
  html += h(2, 'Brand Info');
  const metaRows = [
    ['Name', m.name], ['Full Name', m.full_name], ['Tagline', m.tagline],
    ['URL', m.url ? `<a href="${esc(m.url)}">${esc(m.url)}</a>` : null],
    ['Location', m.location], ['Founded', m.founded],
    ['Contact', m.contact_email || m.support_email],
    ['Category', m.category],
    ['Platforms', Array.isArray(m.platforms) ? m.platforms.join(', ') : m.platforms],
    ['Parent Brand', m.parent_brand ? `<a href="${esc(m.parent_brand_url || '#')}">${esc(m.parent_brand)}</a>` : null],
  ].filter(([, v]) => v);

  html += `<div class="guide-table-wrap"><table class="guide-table">
    <tbody>${metaRows.map(([k, v]) => `<tr><td style="font-weight:600;width:160px;">${esc(k)}</td><td>${v}</td></tr>`).join('')}
    </tbody></table></div>`;

  // Founders
  if (m.founders && m.founders.length > 0) {
    html += h(3, 'Founders');
    html += `<ul class="guide-list">${m.founders.map((f) => `<li><strong>${esc(f.name)}</strong> — ${esc(f.role)}</li>`).join('')}</ul>`;
  }

  // Generic unknown sections
  const knownKeys = new Set(['meta', 'atmosphere', 'colors', 'surfaces', 'typography', 'components',
    'layout', 'depth', 'guidelines', 'responsive', 'agent', 'voice', 'narrative', 'principles',
    'logo', 'icon', 'tile_states', 'cameras', 'platforms', 'toldwell_inheritance', 'services',
    'process', 'clients', 'endorsements', 'guide', 'photos']);

  const extra = Object.entries(brand).filter(([k]) => !knownKeys.has(k));
  for (const [k, v] of extra) {
    html += h(2, prettyKey(k));
    html += renderDefList(v);
  }

  return { html, headings, title: 'Overview', slug: 'overview' , intro: 'The brand at a glance — philosophy, narrative, and essential info.' };
}

function buildVoicePage(brand) {
  if (!brand.voice) return null;
  const v = brand.voice;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'voice', '', '', '') + `<h1 class="page-title">Voice &amp; Tone</h1>`;
  html += `<p class="page-intro">How ${esc(brand.meta.name)} communicates — personality, tone, and the words we choose.</p>`;

  html += h(2, 'Personality');
  html += `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px;">
    ${(v.personality || []).map((p) => `<span style="display:inline-block;padding:6px 16px;border-radius:100px;border:1px solid var(--guide-border);font-size:13px;color:var(--guide-text);">${esc(p)}</span>`).join('')}
  </div>`;

  if (v.tone_spectrum) {
    html += h(2, 'Tone Spectrum');
    html += `<div class="guide-table-wrap"><table class="guide-table"><tbody>`;
    for (const [k, val] of Object.entries(v.tone_spectrum)) {
      const pct = (val / 10) * 100;
      html += `<tr>
        <td style="width:120px;font-weight:600;">${esc(prettyKey(k))}</td>
        <td style="width:200px;">
          <div style="background:var(--guide-border);border-radius:4px;height:6px;overflow:hidden;">
            <div style="background:var(--guide-accent);height:100%;width:${pct}%;border-radius:4px;"></div>
          </div>
        </td>
        <td style="font-family:var(--guide-font-mono);font-size:12px;color:var(--guide-text-secondary);">${val}/10</td>
      </tr>`;
    }
    html += `</tbody></table></div>`;
  }

  if (v.microcopy) {
    html += h(2, 'Microcopy Style');
    html += `<dl class="guide-dl">`;
    for (const [k, val] of Object.entries(v.microcopy)) {
      html += `<dt>${esc(prettyKey(k))}</dt><dd>${esc(val)}</dd>`;
    }
    html += `</dl>`;
  }

  if (v.signature_phrases) {
    html += h(2, 'Signature Phrases');
    html += `<ul class="guide-list">` +
      v.signature_phrases.map((p) => `<li>"${esc(p)}"</li>`).join('') +
      `</ul>`;
  }

  if (v.app_copy_examples) {
    html += h(2, 'Example Copy');
    html += `<ul class="guide-list">` +
      v.app_copy_examples.map((p) => `<li>${esc(p)}</li>`).join('') +
      `</ul>`;
  }

  if (v.avoid) {
    html += h(2, 'Avoid');
    html += `<ul class="guide-list">` +
      v.avoid.map((p) => `<li>${esc(deEmDash(typQuotes(p)))}</li>`).join('') +
      `</ul>`;
  }

  if (v.parent_note) {
    html += `<div class="callout">${esc(deEmDash(v.parent_note))}</div>`;
  }

  return { html, headings, title: 'Voice & Tone', slug: 'voice' , intro: 'How the brand communicates — personality, tone, and the words we choose.' };
}

function buildPrinciplesPage(brand) {
  if (!brand.principles || brand.principles.length === 0) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'principles', '', '', '') + `<h1 class="page-title">Principles</h1>`;
  html += `<p class="page-intro">The design and creative rules that guide every decision.</p>`;

  html += h(2, 'Design Principles');
  html += `<div style="display:flex;flex-direction:column;gap:0;">`;
  brand.principles.forEach((p, i) => {
    const src = p.source ? `<div style="font-size:12px;color:var(--guide-text-muted);margin-top:2px;font-family:var(--guide-font-mono);">${esc(deEmDash(p.source))}</div>` : '';
    html += `<div style="padding:24px 0;border-bottom:1px solid var(--guide-border);">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--guide-text-muted);margin-bottom:6px;">${String(i + 1).padStart(2, '0')}</div>
      <h3 style="margin:0 0 8px;font-size:18px;color:var(--guide-text);">${esc(p.name)}${src}</h3>
      <p style="margin:0;font-size:14px;color:var(--guide-text-secondary);line-height:1.65;max-width:560px;">${esc(p.description)}</p>
    </div>`;
  });
  html += `</div>`;

  // Also render toldwell_inheritance if present
  if (brand.toldwell_inheritance) {
    html += h(2, 'Parent Brand Relationship');
    html += renderDefList(brand.toldwell_inheritance);
  }

  return { html, headings, title: 'Principles', slug: 'principles' , intro: 'The design and creative rules that guide every decision.' };
}

function buildColorPage(brand) {
  const groups = colorGroups(brand);
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'color', '', '', '') + `<h1 class="page-title">Color</h1>`;
  html += `<p class="page-intro">The complete color system — palette groups, semantic surfaces, and role aliases.</p>`;

  for (const group of groups) {
    const groupColors = brand.colors[group];
    const entries = Object.entries(groupColors);
    const isCameraSlots = group.includes('camera') || group.includes('slot');

    html += h(2, prettyKey(group));

    if (isCameraSlots) {
      // Specialized slot color grid — no intro unless yaml provides one
      html += `<p style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:16px;">Eight camera identification colors — used as caption text in Ink look, border in Outline.</p>`;
      html += `<div class="slot-grid">`;
      entries.forEach(([name, def]) => {
        const on = textOnBg(def.hex);
        const rgb = hexToRgb(def.hex);
        html += `<div class="slot-card" data-copy="${esc(def.hex)}" style="cursor:pointer;" title="Click to copy ${esc(def.hex)}">
          <div class="slot-swatch" style="background:${esc(def.hex)};"></div>
          <div class="slot-meta">
            <div class="slot-name">${esc(name.replace('slot-', ''))}</div>
            <div class="slot-hex">${esc(def.hex)}</div>
          </div>
        </div>`;
      });
      html += `</div>`;
      if (entries[0]) {
        html += `<div class="guide-table-wrap"><table class="guide-table">
          <thead><tr><th>Name</th><th>Hex</th><th>RGB</th><th>Role</th></tr></thead>
          <tbody>${entries.map(([n, d]) => `<tr>
            <td><strong>${esc(n)}</strong></td>
            <td><code>${esc(d.hex)}</code></td>
            <td style="font-family:var(--guide-font-mono);font-size:11px;color:var(--guide-text-secondary);">${hexToRgb(d.hex) || ''}</td>
            <td style="color:var(--guide-text-secondary);">${esc(d.role || '')}</td>
          </tr>`).join('')}</tbody>
        </table></div>`;
      }
      continue;
    }

    // Hero swatch = first color in group
    // Edge-to-edge swatch block row for all entries, then a small hex table
    html += swatchBlockRowHTML(entries.map(([name, def]) => ({hex: def.hex, name, role: def.role || ''})));
    html += `<div class="guide-table-wrap" style="margin-top:8px;"><table class="guide-table">
      <thead><tr><th>Name</th><th>Hex</th><th>RGB</th><th>Role</th></tr></thead>
      <tbody>${entries.map(([name, def]) => `<tr>
        <td><strong>${esc(name)}</strong></td>
        <td><code>${esc(def.hex)}</code></td>
        <td style="font-family:var(--guide-font-mono);font-size:11px;color:var(--guide-text-secondary);">${hexToRgb(def.hex)||''}</td>
        <td style="font-size:12px;color:var(--guide-text-secondary);">${esc(def.role||'')}</td>
      </tr>`).join('')}</tbody></table></div>`;

  }

  // Surfaces
  if (brand.surfaces) {
    html += h(2, 'Surfaces');
    html += `<p style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:12px;">Semantic surface tokens — the name describes the role, not the appearance.</p>`;
    const surfaceEntries = Object.entries(brand.surfaces);
    html += swatchBlockRowHTML(surfaceEntries.map(([name, def]) => ({hex: def.value, name, role: def.role || ''})));
    html += `<div class="guide-table-wrap" style="margin-top:8px;"><table class="guide-table">
      <thead><tr><th>Name</th><th>Hex</th><th>Role</th></tr></thead>
      <tbody>${surfaceEntries.map(([name, def]) => `<tr>
        <td><strong>${esc(name)}</strong></td>
        <td><code>${esc(def.value)}</code></td>
        <td style="font-size:12px;color:var(--guide-text-secondary);">${esc(def.role||'')}</td>
      </tr>`).join('')}</tbody></table></div>`;
  }

  // Role aliases
  if (brand.colors.roles) {
    html += h(2, 'Role Aliases');
    html += `<p style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:16px;">Standard semantic roles mapped to palette entries.</p>`;
    html += `<div class="guide-table-wrap"><table class="guide-table">
      <thead><tr><th>Role</th><th>Maps To</th></tr></thead>
      <tbody>${Object.entries(brand.colors.roles).map(([role, target]) =>
        `<tr><td><code>${esc(role)}</code></td><td style="color:var(--guide-text-secondary);">${esc(target)}</td></tr>`
      ).join('')}</tbody>
    </table></div>`;
  }

  // Selection
  if (brand.colors.selection) {
    html += h(2, 'Text Selection');
    html += `<div style="display:flex;gap:12px;margin-bottom:24px;">
      <div style="padding:12px 20px;border-radius:8px;font-size:14px;user-select:all;background:${esc(brand.colors.selection.background)};color:${esc(brand.colors.selection.text)};">
        Select this text to preview
      </div>
    </div>`;
  }

  return { html, headings, title: 'Color', slug: 'color' , intro: 'The complete color system — palette groups, semantic surfaces, and role aliases.' };
}

function buildTypographyPage(brand) {
  const typo = brand.typography;
  if (!typo) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'typography', '', '', '') + `<h1 class="page-title">Typography</h1>`;
  html += `<p class="page-intro">Typefaces, scale, and the rules that make text feel like the brand.</p>`;

  // Font families
  html += h(2, 'Typefaces');
  for (const [role, f] of Object.entries(typo.fonts)) {
    const weights = f.weights ? f.weights.join(', ') : (f.variants ? f.variants.join(', ') : '');
    html += `<div style="margin-bottom:32px;padding:24px;background:var(--guide-card-bg);border:1px solid var(--guide-card-border);border-radius:var(--guide-radius);">
      <div style="font-size:12px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--guide-text-muted);margin-bottom:12px;">${esc(role)}</div>
      <div style="font-size:40px;font-weight:400;line-height:1.1;color:var(--guide-text);margin-bottom:8px;">${esc(f.family)}</div>
      <div style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:4px;">${esc(f.role)}</div>
      ${weights ? `<div style="font-size:12px;color:var(--guide-text-muted);">Weights: ${esc(weights)}</div>` : ''}
      ${f.source ? `<div style="font-size:12px;color:var(--guide-text-muted);margin-top:4px;">Source: ${esc(deEmDash(f.source))}</div>` : ''}
    </div>`;
  }

  // Type scale
  if (typo.scale && typo.scale.length > 0) {
    html += h(2, 'Type Scale');
    if (typo.ratio) {
      for (const [k, v] of Object.entries(typo.ratio)) {
        html += `<p style="font-size:12px;color:var(--guide-text-muted);margin-bottom:16px;"><strong>${esc(prettyKey(k))}:</strong> ${esc(v)}</p>`;
      }
    }

    // Build font loading hints based on fonts in scale
    const fontFamilies = [...new Set(typo.scale.map((s) => s.font))];
    const googleFonts = fontFamilies.filter((f) => f === 'Instrument Serif' || f === 'Red Hat Display');
    const fontImports = googleFonts.length
      ? `<style>@import url('https://fonts.googleapis.com/css2?${googleFonts.map((f) => `family=${f.replace(/ /g, '+')}:wght@400;500;600;700&`).join('')}display=swap');</style>`
      : '';

    html += fontImports;

    html += `<div class="type-specimens">`;
    for (const s of typo.scale) {
      const fontStack = s.font === 'Belwe' ? `'Belwe', Georgia, serif`
        : s.font === 'Red Hat Display' ? `'Red Hat Display', system-ui, sans-serif`
        : s.font === 'Instrument Serif' ? `'Instrument Serif', Georgia, serif`
        : s.font === 'SF Pro' ? `-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`
        : s.font === 'SF Mono' ? `"SF Mono", "Menlo", monospace`
        : `${s.font}, system-ui, sans-serif`;

      const ls = brand.typography.letter_spacing;
      let letterSpacing = '0';
      if (ls) {
        if (ls[s.name]) letterSpacing = ls[s.name];
        else if (s.name.startsWith('display')) letterSpacing = ls.display || ls['display-xxl'] || '0';
        else if (/^h[1-5]$/.test(s.name)) letterSpacing = ls.heading || '0';
        else if (s.name.startsWith('body')) letterSpacing = ls.body || '0';
        else letterSpacing = ls.default || ls.label || '0';
      }

      const sampleText = s.size >= 60 ? (brand.meta.tagline || brand.meta.name || 'Display Text')
        : s.size >= 30 ? (s.use || 'The quick brown fox')
        : (s.use || 'The quick brown fox jumps over the lazy dog');

      html += `<div class="type-specimen">
        <div class="type-specimen-meta">
          <span class="type-specimen-name">${esc(s.name)}</span>
          <span class="type-specimen-props">${s.size}px · ${s.weight} · ${s.line_height} lh</span>
          <span class="type-specimen-use">${esc(s.use || '')}</span>
        </div>
        <div class="type-specimen-text" style="font-family:${fontStack};font-size:${s.size > 80 ? 60 : s.size}px;font-weight:${s.weight};line-height:${s.line_height};letter-spacing:${esc(letterSpacing)};overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">
          ${esc(sampleText)}
        </div>
      </div>`;
    }
    html += `</div>`;
  }

  // Dynamic type (Tiles)
  if (typo.dynamic) {
    html += h(2, 'Dynamic Scale');
    html += `<p style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:16px;">These sizes are computed at runtime from tile dimensions — no fixed token.</p>`;
    html += renderDefList(typo.dynamic);
  }

  // Letter spacing
  if (typo.letter_spacing && Object.keys(typo.letter_spacing).length > 0) {
    html += h(2, 'Letter Spacing');
    html += `<div class="guide-table-wrap"><table class="guide-table">
      <thead><tr><th>Token</th><th>Value</th></tr></thead>
      <tbody>${Object.entries(typo.letter_spacing).map(([k, v]) => `<tr><td><code>${esc(k)}</code></td><td style="font-family:var(--guide-font-mono);font-size:12px;">${esc(v)}</td></tr>`).join('')}
      </tbody></table></div>`;
  }

  // ink_vs_toldwell note (Tiles)
  if (typo.ink_vs_toldwell) {
    html += `<div class="callout">${esc(typo.ink_vs_toldwell.note || JSON.stringify(typo.ink_vs_toldwell))}</div>`;
  }

  return { html, headings, title: 'Typography', slug: 'typography' , intro: 'Typefaces, scale, and the rules that make text feel like the brand.' };
}

function buildShapePage(brand) {
  const layout = brand.layout;
  if (!layout) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'shape', '', '', '') + `<h1 class="page-title">Shape &amp; Spacing</h1>`;
  html += `<p class="page-intro">Corner radii, spacing scale, and elevation.</p>`;

  html += `<div class="callout">${esc(deEmDash(brand.atmosphere?.shape_language || ''))}</div>`;

  // Radii
  if (layout.radii) {
    html += h(2, 'Corner Radii');
    html += `<div class="shape-grid">`;
    const size = 72;
    const namedRadii = { ...(layout.radii || {}), ...(layout.named_radii || {}) };
    for (const [name, val] of Object.entries(namedRadii)) {
      const r = typeof val === 'number' ? val : parseInt(String(val));
      const displayR = Math.min(r, size / 2);
      html += `<div class="shape-item">
        <div class="shape-name">${esc(name)}</div>
        <div class="shape-box" style="width:${size}px;height:${size}px;border-radius:${displayR}px;"></div>
        <div class="shape-label">${typeof val === 'number' ? val + 'px' : esc(String(val))}</div>
      </div>`;
    }
    html += `</div>`;
  }

  // Spacing
  if (layout.spacing) {
    html += h(2, 'Spacing Scale');
    html += `<div class="spacing-list">`;
    const baseUnit = layout['base-unit'] || layout.base_unit || 4;
    const entries = Object.entries(layout.spacing);
    const maxVal = Math.max(...entries.map(([, v]) => Number(v)));
    for (const [k, v] of entries) {
      const pct = Math.min((Number(v) / maxVal) * 280, 280);
      html += `<div class="spacing-item">
        <div class="spacing-token">--spacing-${esc(k)}</div>
        <div class="spacing-bar-wrap">
          <div class="spacing-bar${Number(v) >= 64 ? ' large' : ''}" style="width:${pct}px;"></div>
        </div>
        <div class="spacing-value">${v}px</div>
      </div>`;
    }
    html += `</div>`;
  }

  if (layout.semantic_spacing && Object.keys(layout.semantic_spacing).length > 0) {
    html += h(3, 'Semantic Spacing');
    html += renderDefList(layout.semantic_spacing);
  }

  // Shadows / depth
  const depth = brand.depth;
  if (depth) {
    html += h(2, 'Elevation & Depth');
    if (depth.notes) html += `<div class="callout">${esc(deEmDash(depth.notes))}</div>`;
    if (depth.shadows) {
      html += `<div class="guide-table-wrap"><table class="guide-table">
        <thead><tr><th>Token</th><th>Value</th></tr></thead>
        <tbody>${Object.entries(depth.shadows).map(([k, v]) => `<tr>
          <td><code>--shadow-${esc(k)}</code></td>
          <td style="font-family:var(--guide-font-mono);font-size:11px;color:var(--guide-text-secondary);max-width:400px;word-break:break-all;">${esc(v)}</td>
        </tr>`).join('')}</tbody>
      </table></div>`;
    }
  }

  // Grid templates (Tiles)
  if (layout['grid-templates']) {
    html += h(2, 'Grid Templates');
    html += renderDefList(layout['grid-templates']);
  }

  // Responsive breakpoints
  if (brand.responsive) {
    html += h(2, 'Responsive Breakpoints');
    if (brand.responsive.notes) html += `<p style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:16px;">${esc(brand.responsive.notes)}</p>`;
    html += `<div class="guide-table-wrap"><table class="guide-table">
      <thead><tr><th>Name</th><th>Value</th></tr></thead>
      <tbody>${Object.entries(brand.responsive.breakpoints).map(([k, v]) =>
        `<tr><td><strong>${esc(k)}</strong></td><td style="font-family:var(--guide-font-mono);font-size:12px;">${typeof v === 'number' ? v + 'px' : esc(String(v))}</td></tr>`
      ).join('')}</tbody>
    </table></div>`;
  }

  return { html, headings, title: 'Shape & Spacing', slug: 'shape' , intro: 'Corner radii, spacing scale, and elevation.' };
}

function buildComponentsPage(brand) {
  if (!brand.components) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'components', '', '', '') + `<h1 class="page-title">Components</h1>`;
  html += `<p class="page-intro">Token-driven component specifications with live examples.</p>`;

  for (const [group, body] of Object.entries(brand.components)) {
    html += h(2, prettyKey(group));

    if (group === 'buttons' && typeof body === 'object') {
      html += `<div class="component-demos">`;
      for (const [variant, def] of Object.entries(body)) {
        if (typeof def !== 'object') continue;
        const bg = def.background === 'transparent' ? 'transparent' : (def.background || '#ccc');
        const color = def.text_color || (textOnBg(bg === 'transparent' ? '#fff' : bg) === 'dark' ? '#000' : '#fff');
        const radius = def.radius || '4px';
        const padding = def.padding || '10px 20px';
        const fontSize = def.font_size || '14px';
        const weight = def.font_weight || 500;
        const ls = def.letter_spacing || '0';
        const tt = def.text_transform || 'none';
        const border = def.border || (bg === 'transparent' ? '1px solid currentColor' : 'none');
        html += `<div>
          <button style="background:${esc(bg)};color:${esc(color)};border-radius:${esc(radius)};padding:${esc(padding)};font-size:${esc(fontSize)};font-weight:${weight};letter-spacing:${esc(ls)};text-transform:${esc(tt)};border:${esc(border)};font-family:var(--guide-font-ui);cursor:pointer;">${esc(variant)}</button>
          <div style="font-size:11px;color:var(--guide-text-muted);margin-top:6px;text-align:center;">${esc(variant)}</div>
        </div>`;
      }
      html += `</div>`;
      html += renderComponentTokenTable(body);

    } else if (group === 'cards' && typeof body === 'object') {
      html += `<div class="component-demos" style="align-items:flex-start;gap:16px;flex-wrap:wrap;">`;
      for (const [variant, def] of Object.entries(body)) {
        if (typeof def !== 'object') continue;
        const bg = def.background || '#f2f2f2';
        const radius = def.radius || '8px';
        const padding = def.padding || '24px';
        const shadow = def.shadow ? `var(--shadow-${def.shadow})` : 'none';
        html += `<div style="background:${esc(bg)};border-radius:${esc(radius)};padding:${esc(padding)};box-shadow:${esc(shadow)};border:1px solid var(--guide-border);min-width:160px;max-width:200px;">
          <div style="font-size:11px;font-weight:600;color:var(--guide-text-muted);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:6px;">${esc(variant)}</div>
          <div style="font-size:13px;color:var(--guide-text);">${esc(brand.meta.name)} card surface</div>
        </div>`;
      }
      html += `</div>`;

    } else if (group === 'tags' && typeof body === 'object') {
      const bg = body.background || '#f2f2f2';
      const color = body.text_color || '#1B1B1C';
      const radius = body.radius || '100px';
      const padding = body.padding || '5px 15px';
      const size = body.font_size || '12px';
      html += `<div class="component-demos">
        ${['Design', 'Film', 'Production', 'Narrative'].map((t) => `<span style="background:${esc(bg)};color:${esc(color)};border-radius:${esc(radius)};padding:${esc(padding)};font-size:${esc(size)};font-family:var(--guide-font-ui);">${esc(t)}</span>`).join('')}
      </div>`;

    } else if (group === 'tiles' && typeof body === 'object') {
      // Tiles-specific tile component rendering
      html += buildTileDemos(body);
      html += renderComponentTokenTable(body);

    } else if (group === 'controls' && typeof body === 'object') {
      html += `<div class="component-demos">`;
      for (const [variant, def] of Object.entries(body)) {
        if (typeof def !== 'object') continue;
        const bg = def.background || '#262626';
        const color = def.text_color || '#F5F5F5';
        const height = def.height || '34px';
        const fontSize = def.font_size || '12px';
        const weight = def.font_weight || 600;
        html += `<div>
          <div style="background:${esc(bg)};color:${esc(color)};height:${esc(height)};display:flex;align-items:center;padding:0 12px;border-radius:8px;font-size:${esc(fontSize)};font-weight:${weight};font-family:var(--guide-font-ui);">${esc(variant)}</div>
          <div style="font-size:11px;color:var(--guide-text-muted);margin-top:4px;text-align:center;">${esc(variant)}</div>
        </div>`;
      }
      html += `</div>`;

    } else if (group === 'badges' && typeof body === 'object') {
      html += `<div class="component-demos">`;
      for (const [variant, def] of Object.entries(body)) {
        if (typeof def !== 'object') continue;
        const bg = def.background || '#FF9F0A';
        const color = def.text_color || '#000';
        const size = def.font_size || '10px';
        const weight = def.font_weight || 700;
        html += `<div>
          <span style="background:${esc(bg)};color:${esc(color)};padding:3px 8px;border-radius:4px;font-size:${esc(size)};font-weight:${weight};font-family:var(--guide-font-ui);">${esc(variant)}</span>
          <div style="font-size:11px;color:var(--guide-text-muted);margin-top:4px;text-align:center;">${esc(variant)}</div>
        </div>`;
      }
      html += `</div>`;

    } else {
      // Generic component group
      html += renderDefList(body);
    }

    // details sub-key (Tiles components.details)
    if (body.details && typeof body.details === 'object') {
      html += h(3, 'Detail Measurements');
      html += renderDefList(body.details);
    }
  }

  return { html, headings, title: 'Components', slug: 'components' , intro: 'Token-driven component specifications with live examples.' };
}

function buildTileDemos(tilesObj) {
  const stateSamples = {
    standby:    { caption: 'SHUTTER', value: '1/50',  captionColor: '#ED4842' },
    recording:  { caption: 'REC',     value: 'STOP',  captionColor: '#FFFFFF' },
    'rec-standby': { caption: 'REC',  value: 'REC',   captionColor: '#FF4540' },
    engaged:    { caption: 'FALSE CLR',value: 'ON',   captionColor: '#F5F5F5' },
    lock:       { caption: 'LOCK',    value: '🔒',    captionColor: '#000000' },
    disabled:   { caption: 'ND',      value: '—',     captionColor: '#8F8F8F' },
  };
  let html = `<div class="tile-states-grid">`;
  for (const [state, def] of Object.entries(tilesObj)) {
    if (state === 'details') continue;
    const bg = def.background || '#121212';
    const color = def.text_color || '#F5F5F5';
    const radius = def.radius || '12px';
    const opacity = def.opacity !== undefined ? def.opacity : 1;
    const sample = stateSamples[state] || { caption: 'CAM', value: '—', captionColor: color };
    html += `<div style="opacity:${opacity};">
      <div class="tile-demo" style="background:${esc(bg)};border-radius:${esc(radius)};padding:10px 10px 8px;">
        <div class="tile-demo-caption" style="color:${esc(sample.captionColor)};letter-spacing:1.4px;white-space:nowrap;overflow:hidden;font-size:9px;">${esc(sample.caption)}</div>
        <div class="tile-demo-value" style="color:${esc(color)};">${esc(sample.value)}</div>
        <div class="tile-demo-state" style="color:${esc(color)};">${esc(state)}</div>
      </div>
    </div>`;
  }
  html += `</div>`;
  return html;
}

function renderComponentTokenTable(body) {
  if (!body || typeof body !== 'object') return '';
  const entries = Object.entries(body).filter(([k, v]) => typeof v === 'object' && v !== null && k !== 'details');
  if (entries.length === 0) return '';
  const allKeys = [...new Set(entries.flatMap(([, v]) => Object.keys(v).filter((k) => k !== 'hover' && typeof v[k] !== 'object')))];
  if (allKeys.length === 0) return '';
  return `<div class="guide-table-wrap"><table class="guide-table">
    <thead><tr><th>Variant</th>${allKeys.map((k) => `<th>${esc(prettyKey(k))}</th>`).join('')}</tr></thead>
    <tbody>${entries.map(([name, def]) => `<tr>
      <td><strong>${esc(name)}</strong></td>
      ${allKeys.map((k) => {
        const v = def[k];
        if (v === undefined) return '<td>—</td>';
        if (typeof v === 'string' && /^#/.test(v)) {
          return `<td><span style="display:inline-flex;align-items:center;gap:6px;"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${esc(v)};border:1px solid rgba(128,128,128,0.3);flex-shrink:0;"></span><code>${esc(v)}</code></span></td>`;
        }
        return `<td style="font-size:12px;"><code>${esc(String(v))}</code></td>`;
      }).join('')}
    </tr>`).join('')}
    </tbody>
  </table></div>`;
}

function buildLogoPage(brand) {
  const logo = brand.logo;
  const icon = brand.icon;
  if (!logo && !icon) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'logo', '', '', '') + `<h1 class="page-title">Logo &amp; Icon</h1>`;
  html += `<p class="page-intro">The brand mark — usage, clearance, and what not to do.</p>`;

  if (logo) {
    const logoFile = logo.primary_svg || logo.primary;
    if (logoFile && !logoFile.startsWith('~')) {
      const fname = path.basename(logoFile);
      // Root SVGs live in assets/, not assets/logo/
      // Try assets/ first (wordmarks), then assets/logo/ (icons)
      const src = logo.primary?.includes('app-icon') ? `assets/logo/${esc(fname)}` : `assets/${esc(fname)}`;
      // Dark variant for light chrome backgrounds
      const darkFname = fname.replace('.svg', '-dark.svg');
      const lightSrc = src;
      const darkSrc = `assets/${esc(darkFname)}`;
      html += h(2, 'Primary Logo');
      html += `<div class="logo-display light">
        <img src="${lightSrc}" alt="${esc(brand.meta.name)} logo">
      </div>
      <div class="logo-display dark">
        <img src="${lightSrc}" alt="${esc(brand.meta.name)} logo on dark">
      </div>`;
    }

    if (logo.clear_space) {
      html += `<p style="font-size:13px;color:var(--guide-text-secondary);"><strong>Clear space:</strong> ${esc(logo.clear_space)}</p>`;
    }
    if (logo.min_size) {
      html += `<p style="font-size:13px;color:var(--guide-text-secondary);"><strong>Minimum size:</strong> ${esc(logo.min_size)}</p>`;
    }
    if (logo.donts && logo.donts.length > 0) {
      html += h(3, "Logo Don'ts");
      html += `<ul class="guide-list">` + logo.donts.map((d) => `<li>${esc(d)}</li>`).join('') + `</ul>`;
    }
    if (logo.wordmark === null) {
      html += `<div class="callout">No wordmark file found — the app icon is the brand mark.</div>`;
    }
  }

  if (icon) {
    html += h(2, 'App Icon');
    if (icon.description) {
      html += `<div class="callout">${esc(icon.description)}</div>`;
    }
    if (icon.preview_png || icon.source_svg) {
      const iconSrc = icon.preview_png ? `assets/logo/${esc(path.basename(icon.preview_png))}`
        : `assets/logo/${esc(path.basename(icon.source_svg))}`;
      html += `<div style="display:flex;gap:16px;margin-bottom:24px;flex-wrap:wrap;">
        ${['#000000', '#1C1C1E', '#F2F2F2'].map((bg) => `
          <div style="width:120px;height:120px;border-radius:27px;background:${bg};display:flex;align-items:center;justify-content:center;border:1px solid var(--guide-border);">
            <img src="${iconSrc}" style="width:72px;height:72px;border-radius:16px;" alt="icon" onerror="this.style.display='none'">
          </div>`).join('')}
      </div>`;
    }
    if (icon.shape) html += `<p style="font-size:13px;color:var(--guide-text-secondary);"><strong>Shape:</strong> ${esc(icon.shape)}</p>`;
    if (icon.donts && icon.donts.length > 0) {
      html += h(3, "Icon Don'ts");
      html += `<ul class="guide-list">` + icon.donts.map((d) => `<li>${esc(d)}</li>`).join('') + `</ul>`;
    }
  }

  return { html, headings, title: 'Logo & Icon', slug: 'logo' , intro: 'The brand mark — usage, clearance, and what not to do.' };
}

function buildTileStatesPage(brand) {
  const ts = brand.tile_states;
  if (!ts) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'components', '', '', 'Every visual state a tile can be in — and what it means.') + `<h1 class="page-title">Tile States</h1>`;
  html += `<p class="page-intro">Every visual state a tile can be in — and what it means.</p>`;

  // Sample caption labels and values per state — drawn from yaml where available,
  // otherwise a neutral generic that doesn't imply a real camera value.
  const stateSamples = {
    standby:   { caption: 'SHUTTER',  value: '1/50',  captionColor: '#ED4842' },
    recording: { caption: 'REC',      value: 'STOP',  captionColor: '#FFFFFF' },
    disabled:  { caption: 'ND',       value: '—',     captionColor: '#8F8F8F' },
    locked:    { caption: 'ND',       value: '—',     captionColor: '#000000' },
    engaged:   { caption: 'FALSE CLR',value: 'ON',    captionColor: '#F5F5F5' },
    demo:      { caption: 'ISO',      value: '800',   captionColor: '#ED4842' },
    'test-mode':{ caption: 'ISO',     value: '800',   captionColor: '#ED4842' },
  };

  html += `<div class="tile-states-grid">`;
  for (const [state, def] of Object.entries(ts)) {
    // Fill: use yaml fill; for opacity-only states use tile fill
    const bg = def.fill || def.locked_tile_fill || '#121212';
    const color = def.text || '#F5F5F5';
    // Opacity wraps the whole tile div — apply directly
    const opacity = def.opacity !== undefined ? def.opacity : 1;
    const sample = stateSamples[state] || { caption: 'CAM', value: '—', captionColor: color };
    // For locked state, override bg to locked_tile_fill if present (yellow)
    const tileBg = (state === 'locked' && def.locked_tile_fill) ? def.locked_tile_fill : bg;
    const tileColor = (state === 'locked' && def.locked_tile_text) ? def.locked_tile_text : color;
    html += `<div style="opacity:${opacity};">
      <div class="tile-demo" style="background:${esc(tileBg)};border-radius:12px;">
        <div class="tile-demo-caption" style="color:${esc(sample.captionColor)};white-space:nowrap;overflow:hidden;text-overflow:clip;font-size:9px;">${esc(sample.caption)}</div>
        <div class="tile-demo-value" style="color:${esc(tileColor)};">${esc(sample.value)}</div>
        <div class="tile-demo-state" style="color:${esc(tileColor)};">${esc(state)}</div>
      </div>
    </div>`;
  }
  html += `</div>`;

  // State table
  html += `<div class="guide-table-wrap"><table class="guide-table">
    <thead><tr><th>State</th><th>Fill</th><th>Opacity</th><th>Description</th></tr></thead>
    <tbody>`;
  for (const [state, def] of Object.entries(ts)) {
    const bg = def.fill || '#121212';
    html += `<tr>
      <td><strong>${esc(state)}</strong></td>
      <td>${def.fill ? `<span style="display:inline-flex;align-items:center;gap:6px;"><span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${esc(def.fill)};border:1px solid rgba(128,128,128,0.3);"></span><code>${esc(def.fill)}</code></span>` : '—'}</td>
      <td>${def.opacity !== undefined ? def.opacity : 'full'}</td>
      <td style="color:var(--guide-text-secondary);">${esc(def.description || '')}</td>
    </tr>`;
  }
  html += `</tbody></table></div>`;

  if (ts.locked && ts.locked.locked_tile_fill) {
    const lockFill = ts.locked.locked_tile_fill;
    html += `<div class="callout"><strong>Lock tile fill:</strong> ${esc(lockFill)} — yellow is the safety signal. User-overridable in Settings → Appearance.</div>`;
    // Locked-page example: Lock tile at full yellow, adjacent tiles dimmed to 0.55
    html += h(2, 'Locked Page Example');
    html += `<p style="font-size:13px;color:var(--guide-text-secondary);margin-bottom:16px;">When controls are locked, the Lock tile fills ${esc(lockFill)} at full opacity. All other tiles render at opacity 0.55 — legible, but unmistakably locked.</p>`;
    html += `<div style="background:#000;border-radius:12px;padding:16px;display:grid;grid-template-columns:repeat(4,88px);gap:6px;max-width:420px;">
      <!-- Dimmed tiles -->
      <div style="opacity:0.55;background:#121212;border-radius:12px;padding:10px;width:88px;min-height:72px;display:flex;flex-direction:column;gap:4px;font-family:-apple-system,system-ui,sans-serif;">
        <div style="font-size:9px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#ED4842;">SHUTTER</div>
        <div style="font-size:20px;font-weight:700;color:#F5F5F5;font-variant-numeric:tabular-nums;">1/50</div>
      </div>
      <!-- Lock tile — full yellow -->
      <div style="background:${esc(lockFill)};border-radius:12px;padding:10px;width:88px;min-height:72px;display:flex;flex-direction:column;gap:4px;font-family:-apple-system,system-ui,sans-serif;position:relative;">
        <div style="font-size:9px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#000;">LOCK</div>
        <div style="font-size:20px;font-weight:700;color:#000;">🔒</div>
      </div>
      <!-- Dimmed tile -->
      <div style="opacity:0.55;background:#121212;border-radius:12px;padding:10px;width:88px;min-height:72px;display:flex;flex-direction:column;gap:4px;font-family:-apple-system,system-ui,sans-serif;">
        <div style="font-size:9px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#2B80FA;">ISO</div>
        <div style="font-size:20px;font-weight:700;color:#F5F5F5;font-variant-numeric:tabular-nums;">800</div>
      </div>
      <div style="opacity:0.55;background:#121212;border-radius:12px;padding:10px;width:88px;min-height:72px;display:flex;flex-direction:column;gap:4px;font-family:-apple-system,system-ui,sans-serif;">
        <div style="font-size:9px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#2B80FA;">ND</div>
        <div style="font-size:20px;font-weight:700;color:#F5F5F5;font-variant-numeric:tabular-nums;">—</div>
      </div>
    </div>`;
  }

  return { html, headings, title: 'Tile States', slug: 'components' , intro: 'Every visual state a tile can be in — and what it means.' };
}

function buildImageryPage(brand, assetsDir) {
  const photosDir = assetsDir ? path.join(assetsDir, 'photos') : null;
  const photos = listFiles(photosDir, ['.jpg', '.jpeg', '.png', '.webp']);
  const screensDir = assetsDir ? path.join(assetsDir, 'screens') : null;
  const screens = listFiles(screensDir, ['.jpg', '.jpeg', '.png', '.webp']);
  if (photos.length === 0 && screens.length === 0) return null;

  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'imagery', '', '', '') + `<h1 class="page-title">Imagery</h1>`;
  html += `<p class="page-intro">Photography and screenshots that represent the brand in context.</p>`;

  const devices = deviceShots(brand);
  const capMap = photoCaptionMap(brand);
  const scenePhotos = photos.filter((f) => !devices.has(f));
  const devicePhotos = photos.filter((f) => devices.has(f));
  if (scenePhotos.length > 0) {
    html += h(2, 'Photography');
    // Mosaic: first item tall, every 4th wide, rest normal (dense flow fills the gaps)
    const mosaicItems = scenePhotos.map((f, i) => ({
      file: f, dir: 'photos',
      tall: i === 0,
      wide: i > 0 && (i % 4 === 1),
      caption: capMap.get(f) || '',
    }));
    html += photoMosaicHTML(mosaicItems);
  }

  if (devicePhotos.length > 0) {
    html += h(2, 'On Device');
    html += `<div class="device-grid">` + devicePhotos.map((f) => `<figure class="device-shot">
      <img src="assets/photos/${esc(f)}" alt="${esc(capMap.get(f) || '')}" loading="lazy">
      ${capMap.get(f) ? `<figcaption>${esc(capMap.get(f))}</figcaption>` : ''}
    </figure>`).join('') + `</div>`;
  }

  if (screens.length > 0) {
    html += h(2, 'App Screenshots');
    // Screenshots shown whole (they carry their own marketing text — never crop behind a hero)
    html += `<div class="image-grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));">`;
    for (const f of screens) {
      const caption = prettyKey(f.replace(/\.(jpg|jpeg|png|webp)$/i, '').replace(/^\d+[-_]/, ''));
      html += `<div class="image-grid-item">
        <img src="assets/screens/${esc(f)}" alt="${esc(caption)}" loading="lazy" style="height:220px;object-fit:contain;background:#111;padding:8px;">
        <div class="image-caption">${esc(caption)}</div>
      </div>`;
    }
    html += `</div>`;
  }

  return { html, headings, title: 'Imagery', slug: 'imagery' , intro: 'Photography and screenshots that represent the brand in context.' };
}

function buildGuidelinesPage(brand) {
  const g = brand.guidelines;
  if (!g) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'guidelines', '', '', '') + `<h1 class="page-title">Do's &amp; Don'ts</h1>`;
  html += `<p class="page-intro">The rules — what to do and what to avoid.</p>`;

  html += `<div class="dos-donts">
    <div class="dos-donts-col do">
      <div class="dos-donts-header do">Do</div>
      <ul class="dos-donts-list">${(g.do || []).map((item) => `<li>${esc(item.replace(/^Do[\s:]*/i, '').replace(/ \u2014 /g, ': '))}</li>`).join('')}</ul>
    </div>
    <div class="dos-donts-col dont">
      <div class="dos-donts-header dont">Don't</div>
      <ul class="dos-donts-list">${(g.dont || []).map((item) => `<li>${esc(item.replace(/^Don't[\s:]*/i, '').replace(/ \u2014 /g, ': '))}</li>`).join('')}</ul>
    </div>
  </div>`;

  return { html, headings, title: "Do's & Don'ts", slug: 'guidelines' , intro: 'The rules — what to do and what to avoid.' };
}

function buildAgentsPage(brand, opts) {
  const agent = brand.agent;
  if (!agent) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'agents', '', '', '') + `<h1 class="page-title">For Agents</h1>`;
  html += `<p class="page-intro">Machine-readable quick reference and ready-to-use prompts for AI design agents.</p>`;

  if (agent.quick_reference) {
    html += h(2, 'Quick Reference');
    html += `<pre>${esc(Object.entries(agent.quick_reference).map(([k, v]) => `${k}: ${v}`).join('\n'))}</pre>`;
  }

  if (agent.prompts && agent.prompts.length > 0) {
    html += h(2, 'Example Prompts');
    for (const p of agent.prompts) {
      html += `<div style="margin-bottom:16px;padding:16px 20px;background:var(--guide-code-bg);border:1px solid var(--guide-border);border-radius:8px;font-size:13px;line-height:1.65;color:var(--guide-text);">${esc(p)}</div>`;
    }
  }

  // Link to DESIGN.md
  html += h(2, 'DESIGN.md');
  html += `<p style="font-size:14px;color:var(--guide-text-secondary);margin-bottom:16px;">The machine-readable brand spec follows the <a href="https://github.com/google-labs-code/design.md">Google DESIGN.md</a> format and is intended for direct inclusion in AI agent context.</p>`;
  html += `<a class="download-card" href="downloads/DESIGN.md" download style="display:inline-block;margin-bottom:24px;">
    <div class="dl-icon">MD</div>
    <div class="dl-name">DESIGN.md</div>
    <div class="dl-desc">AI agent context — Google DESIGN.md format</div>
  </a>`;

  return { html, headings, title: 'For Agents', slug: 'agents' , intro: 'Machine-readable quick reference and ready-to-use prompts.' };
}

function buildResourcesPage(brand, opts) {
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };

  let html = sectionOpenerHTML(brand, 'resources', '', '', '') + `<h1 class="page-title">Resources</h1>`;
  html += `<p class="page-intro">Download brand assets, tokens, and design files.</p>`;

  html += h(2, 'Design Tokens');
  html += `<div class="download-grid">
    <a class="download-card" href="downloads/tokens.css" download>
      <div class="dl-icon">CSS</div>
      <div class="dl-name">tokens.css</div>
      <div class="dl-desc">CSS custom properties — drop into any project</div>
    </a>
    <a class="download-card" href="downloads/tokens.json" download>
      <div class="dl-icon">JSON</div>
      <div class="dl-name">tokens.json</div>
      <div class="dl-desc">W3C DTCG 2025.10 format — Style Dictionary</div>
    </a>
    <a class="download-card" href="downloads/tailwind.css" download>
      <div class="dl-icon">TW</div>
      <div class="dl-name">tailwind.css</div>
      <div class="dl-desc">Tailwind v4 @theme block</div>
    </a>
    <a class="download-card" href="downloads/DESIGN.md" download>
      <div class="dl-icon">MD</div>
      <div class="dl-name">DESIGN.md</div>
      <div class="dl-desc">AI agent context — Google DESIGN.md format</div>
    </a>
  </div>`;

  if (brand.meta.url) {
    html += h(2, 'Links');
    const links = [
      brand.meta.url && ['Brand Website', brand.meta.url],
      brand.meta.app_store_url && ['App Store', brand.meta.app_store_url],
      brand.meta.capabilities_deck && ['Capabilities Deck', brand.meta.capabilities_deck],
      brand.meta.inquiry_form && ['Inquiry Form', brand.meta.inquiry_form],
    ].filter(Boolean);
    html += `<ul class="guide-list">` + links.map(([label, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a></li>`).join('') + `</ul>`;
  }

  // Generic unknown sections that belong as reference
  const knownKeys = new Set(['meta', 'atmosphere', 'colors', 'surfaces', 'typography', 'components',
    'layout', 'depth', 'guidelines', 'responsive', 'agent', 'voice', 'narrative', 'principles',
    'logo', 'icon', 'tile_states', 'cameras', 'platforms', 'toldwell_inheritance', 'guide', 'photos']);

  // Photos: a download grid, not a yaml dump
  if (Array.isArray(brand.photos) && brand.photos.length) {
    html += h(2, 'Photos');
    html += `<div class="res-photo-grid">` + brand.photos.map((ph) => `<a class="res-photo" href="assets/photos/${esc(ph.file)}" download>
      <img src="assets/photos/${esc(ph.file)}" alt="${esc(ph.caption || '')}" loading="lazy">
      <span class="res-photo-cap">${esc(ph.caption || ph.file)}</span>
      ${ph.credit ? `<span class="res-photo-credit">${esc(ph.credit)}</span>` : ''}
    </a>`).join('') + `</div>`;
  }

  // services, process, clients, endorsements → render here
  const extra = Object.entries(brand).filter(([k]) => !knownKeys.has(k));
  for (const [k, v] of extra) {
    html += h(2, prettyKey(k));
    html += renderDefList(v);
  }

  return { html, headings, title: 'Resources', slug: 'resources' , intro: 'Download brand assets, tokens, and design files.' };
}

// Extra pages for brand-specific rich sections
function buildServicesPage(brand) {
  if (!brand.services) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };
  let html = sectionOpenerHTML(brand, 'services', '', '', `The types of work ${brand.meta.name} creates.`) + `<h1 class="page-title">Services</h1>`;
  html += `<p class="page-intro">The types of work ${esc(brand.meta.name)} creates.</p>`;
  html += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;margin-bottom:32px;">`;
  for (const [key, s] of Object.entries(brand.services)) {
    html += `<div style="padding:24px;background:var(--guide-card-bg);border:1px solid var(--guide-card-border);border-radius:var(--guide-radius);">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--guide-text-muted);margin-bottom:6px;">${esc(s.role || '')}</div>
      <div style="font-size:17px;font-weight:600;margin-bottom:12px;color:var(--guide-text);">${esc(s.name)}</div>
      <ul style="margin:0;padding:0 0 0 16px;font-size:12px;color:var(--guide-text-secondary);line-height:1.6;">
        ${(s.examples || []).map((e) => `<li>${esc(e)}</li>`).join('')}
      </ul>
    </div>`;
  }
  html += `</div>`;
  if (brand.clients) {
    html += h(2, 'Notable Clients');
    html += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:16px;">`;
    for (const [cat, list] of Object.entries(brand.clients)) {
      html += `<div><div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--guide-text-muted);margin-bottom:8px;">${esc(prettyKey(cat))}</div>
        <ul style="margin:0;padding:0;list-style:none;">
          ${list.map((c) => `<li style="font-size:13px;padding:4px 0;border-bottom:1px solid var(--guide-border);color:var(--guide-text);">${esc(c)}</li>`).join('')}
        </ul>
      </div>`;
    }
    html += `</div>`;
  }
  if (brand.endorsements) {
    html += h(2, 'Endorsements');
    html += `<div style="display:flex;flex-direction:column;gap:16px;">`;
    for (const e of brand.endorsements) {
      html += `<blockquote style="margin:0;padding:20px 24px;background:var(--guide-card-bg);border:1px solid var(--guide-border);border-radius:4px;">
        <p style="margin:0 0 10px;font-size:14px;line-height:1.65;color:var(--guide-text);font-style:italic;">"${esc(e.quote)}"</p>
        <footer style="font-size:12px;color:var(--guide-text-secondary);">— <strong>${esc(e.name)}</strong>${e.role ? `, ${esc(e.role)}` : ''}${e.org ? `, ${esc(e.org)}` : ''}</footer>
      </blockquote>`;
    }
    html += `</div>`;
  }
  return { html, headings, title: 'Work', slug: 'services' , intro: `The types of work ${brand.meta.name} creates.` };
}

function buildCamerasPage(brand) {
  if (!brand.cameras && !brand.platforms) return null;
  const headings = [];
  const h = (level, text) => {
    const id = slugify(text);
    headings.push({ level, id, text });
    return `<h${level} class="${level === 2 ? 'section-heading' : 'subsection-heading'}" id="${id}">${esc(text)}</h${level}>`;
  };
  let html = sectionOpenerHTML(brand, 'cameras', '', '', 'Supported cameras, protocols, and platform details.') + `<h1 class="page-title">Camera Support &amp; Platforms</h1>`;
  html += `<p class="page-intro">Supported cameras, protocols, and platform details.</p>`;

  if (brand.cameras) {
    html += h(2, 'Supported Cameras');
    if (brand.cameras.note) html += `<p style="font-size:13px;color:var(--guide-text-muted);margin-bottom:16px;">${esc(brand.cameras.note)}</p>`;
    for (const [mfr, models] of Object.entries(brand.cameras.supported || {})) {
      html += h(3, prettyKey(mfr));
      html += `<div class="guide-table-wrap"><table class="guide-table">
        <thead><tr><th>Model</th><th>Protocol</th><th>Confirmed</th></tr></thead>
        <tbody>${(Array.isArray(models) ? models : [models]).map((m) => `<tr>
          <td>${esc(m.model || m.name || '')}</td>
          <td style="font-size:12px;color:var(--guide-text-secondary);">${esc(m.protocol || '')}</td>
          <td style="font-size:12px;">${esc(String(m.confirmed || ''))}</td>
        </tr>`).join('')}</tbody>
      </table></div>`;
    }
  }

  if (brand.platforms) {
    html += h(2, 'Platforms');
    html += renderDefList(brand.platforms);
  }

  return { html, headings, title: 'Camera Support', slug: 'cameras' , intro: 'Supported cameras, protocols, and platform details.' };
}

// ─── Index grid with feature card + photo thumbnails ─────────────────────────

function buildIndexGrid(pages, guideAssets, isTiles) {
  const screens = guideAssets ? listFiles(path.join(guideAssets, 'screens'), ['.png', '.jpg']) : [];
  const photos  = guideAssets ? listFiles(path.join(guideAssets, 'photos'),  ['.jpg', '.jpeg', '.png', '.webp']) : [];

  // Feature pages get a tall card with photo; rest get smaller cards
  const featureSlugs = ['overview', 'components', 'color', 'imagery'];
  const feature = pages.filter(p => featureSlugs.includes(p.slug));
  const rest = pages.filter(p => !featureSlugs.includes(p.slug));

  // Pick an image for a card deterministically
  function cardImg(p, idx) {
    if (isTiles && screens.length) {
      const f = screens[idx % screens.length];
      return `<img src="assets/screens/${esc(f)}" alt="" loading="lazy" onerror="this.style.display='none'">`;
    }
    if (photos.length) {
      const f = photos[idx % photos.length];
      return `<img src="assets/photos/${esc(f)}" alt="" loading="lazy" onerror="this.style.display='none'">`;
    }
    return '';
  }

  let html = `<div class="index-grid">`;

  // Feature row: 2-col large cards
  html += `<div class="index-feature-row">`;
  feature.forEach((p, i) => {
    html += `<a class="index-feature-card" href="${esc(p.slug)}.html">
      <div class="index-card-img">${cardImg(p, i)}</div>
      <div class="index-card-body">
        <div class="index-card-num">${String(pages.indexOf(p) + 1).padStart(2, '0')}</div>
        <div class="index-card-title">${esc(p.title)}</div>
        ${p.intro ? `<div class="index-card-desc">${esc(p.intro)}</div>` : ''}
      </div>
    </a>`;
  });
  html += `</div>`;

  // Rest: compact 4-col grid with small thumbnail
  html += `<div class="index-rest-grid">`;
  rest.forEach((p, i) => {
    const thumb = (isTiles && screens.length)
      ? `<img src="assets/screens/${esc(screens[(i + feature.length) % screens.length])}" alt="" loading="lazy" onerror="this.style.display='none'">`
      : (photos.length ? `<img src="assets/photos/${esc(photos[(i + feature.length) % photos.length])}" alt="" loading="lazy" onerror="this.style.display='none'">` : '');
    html += `<a class="index-rest-card" href="${esc(p.slug)}.html">
      <div class="index-rest-thumb">${thumb}</div>
      <div class="index-rest-body">
        <div class="index-card-num">${String(pages.indexOf(p) + 1).padStart(2, '0')}</div>
        <div class="index-card-title">${esc(p.title)}</div>
        ${p.intro ? `<div class="index-card-desc">${esc(p.intro)}</div>` : ''}
      </div>
    </a>`;
  });
  html += `</div>`;

  html += `</div>`;
  return html;
}

// ─── Index page (redirects to overview) ──────────────────────────────────────

function buildIndex(brand, pages, opts) {
  const name = esc(brand.meta.name);
  const tagline = esc(brand.meta.tagline || '');
  const logoSrc = opts.logoSrc || null;
  const isTiles = brand.meta && brand.meta.name === 'Tiles';
  const topbarLogoHTML = logoSrc
    ? `<img class="topbar-logo" src="${esc(logoSrc)}" alt="${name} logo">`
    : '';

  // Index hero: prefer bts-* landscape photos (clear regions for text)
  const allPhotos = listFiles(opts.guideAssets ? path.join(opts.guideAssets, 'photos') : null, ['.jpg','.jpeg','.png','.webp']);
  const btsFirst = allPhotos.filter(f => f.startsWith('bts-'));
  const g = brand.guide || {};
  const heroPhoto = (g.index_hero && allPhotos.includes(g.index_hero)) ? g.index_hero
    : heroOrder(brand, btsFirst.length ? btsFirst : allPhotos)[0] || null;
  const heroImgSrc = heroPhoto ? `assets/photos/${esc(heroPhoto)}` : null;

  const brandNameUpper = (brand.meta.name || '').toUpperCase();
  const indexKicker = `${brandNameUpper} // BRAND GUIDE // V1.0`;
  const heroBlock = `<div class="page-hero" style="min-height:420px;">
    ${heroImgSrc ? `<img class="page-hero-img" src="${heroImgSrc}" alt="" onerror="this.style.display='none'"><div class="page-hero-scrim"></div>` : ''}
    <div class="page-hero-hatch"></div>
    <div class="tile-texture"></div>
    <div class="page-hero-inner" style="padding-bottom:56px;">
      <!-- impeccable-ignore hero-eyebrow-chip: Section kicker is a deliberate brand-guide device, ref RKD hub -->
      <span class="page-hero-num" style="letter-spacing:0.2em;">${esc(indexKicker)}</span>
      <h1 class="page-hero-title" style="font-size:clamp(64px,10vw,140px);margin-top:16px;">${name}</h1>
      <p style="margin:16px 0 0;font-family:var(--guide-font-mono);font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:var(--guide-hero-text);opacity:0.55;">${tagline}</p>
    </div>
  </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name} Brand Guide</title>
  <meta name="robots" content="noindex">
  <meta name="description" content="${esc(brand.meta.description || brand.meta.tagline || 'Brand guide')}">
  <link rel="stylesheet" href="tokens.css">
  <link rel="stylesheet" href="_guide.css">
</head>
<body>
<div class="guide-layout">
  <header class="guide-topbar">
    ${topbarLogoHTML}
    <span class="brand-name">${name}</span>
    <span class="brand-sep">/</span>
    <span class="guide-label">Brand Guide</span>
  </header>
  <nav class="guide-sidebar">
    <div class="guide-sidebar-inner">${buildNav(brand, pages).replace(/\.\.\/([^"]+)/g, '$1')}
  </nav>
  <main class="guide-main">
    <article class="guide-content has-hero" id="main">
      ${heroBlock}
      <div class="guide-content-body">
        ${brand.atmosphere?.one_liner ? `<div class="callout" style="margin-bottom:32px;">${esc(brand.atmosphere.one_liner)}</div>` : ''}
        ${buildIndexGrid(pages, opts.guideAssets, isTiles)}
      </div>
    </article>
  </main>
</div>
<div id="guide-cursor" aria-hidden="true"></div>
<script>
(function(){
  var mq=window.matchMedia,noMotion=mq&&mq('(prefers-reduced-motion: reduce)').matches,coarse=mq&&mq('(pointer: coarse)').matches;
  var cursor=document.getElementById('guide-cursor');
  if(cursor&&!noMotion&&!coarse){
    var cx=0,cy=0,raf;
    document.addEventListener('mousemove',function(e){cx=e.clientX;cy=e.clientY;if(!raf)raf=requestAnimationFrame(function(){cursor.style.setProperty('--cx',cx+'px');cursor.style.setProperty('--cy',cy+'px');cursor.classList.add('on');raf=null;});});
    document.addEventListener('mouseleave',function(){cursor.classList.remove('on');});
    document.querySelectorAll('a,.download-card').forEach(function(el){el.addEventListener('mouseenter',function(){cursor.classList.add('grow');});el.addEventListener('mouseleave',function(){cursor.classList.remove('grow');});});
  }
  var slug=location.pathname.replace(/\\/$/,'').split('/').pop().replace('.html','');
  document.querySelectorAll('.nav-link').forEach(function(a){var h=a.getAttribute('href').replace(/\\/$/,'').split('/').pop().replace('.html','');if(h===slug)a.classList.add('active');});
})();
</script>
</body>
</html>`;
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * buildGuide(brand, opts)
 *
 * opts: {
 *   brandId: string,
 *   root: string,          // brand root dir
 *   guideDir: string,      // output dir (root/guide/)
 *   tokensCSS: string,     // path to tokens.css
 *   tailwindCSS: string,
 *   tokensJSON: string,
 *   designMD: string,
 *   assetsDir: string,     // brand assets dir (root/assets/)
 *   logoSrc: string|null,  // relative path to logo for topbar
 * }
 */
function buildGuide(brand, opts) {
  const { guideDir, root, assetsDir } = opts;

  ensureDir(guideDir);

  // ─── Copy assets first (fonts needed before CSS is generated) ─────────────
  const guideAssets = path.join(guideDir, 'assets');
  if (assetsDir && fs.existsSync(assetsDir)) {
    for (const sub of ['photos', 'screens', 'logo']) {
      const src = path.join(assetsDir, sub);
      if (fs.existsSync(src)) copyDir(src, path.join(guideAssets, sub));
    }
    const fontsDir = path.join(assetsDir, 'fonts');
    if (fs.existsSync(fontsDir)) copyDir(fontsDir, path.join(guideAssets, 'fonts'));
  }
  // Also copy root assets (wordmarks etc.) — always, for every brand
  const rootAssets = path.join(root, 'assets');
  if (fs.existsSync(rootAssets)) {
    // Sub-brand: also copy parent brand photos/logo if different dir
    if (rootAssets !== assetsDir) {
      for (const sub of ['photos', 'logo']) {
        const src = path.join(rootAssets, sub);
        if (fs.existsSync(src)) copyDir(src, path.join(guideAssets, sub));
      }
    }
    // Root-level SVGs (wordmarks, chevrons) → guide/assets/
    ensureDir(guideAssets);
    for (const f of listFiles(rootAssets, ['.svg'])) {
      fs.copyFileSync(path.join(rootAssets, f), path.join(guideAssets, f));
    }
  }

  const guideFontsDir = path.join(guideAssets, 'fonts');

  // ─── Write global CSS (after fonts copied so @font-face paths resolve) ────
  fs.writeFileSync(path.join(guideDir, '_guide.css'), globalCSS(brand, guideFontsDir));

  // ─── Copy tokens.css into guide/ so pages can link to it at ./tokens.css ──
  if (opts.tokensCSS && fs.existsSync(opts.tokensCSS)) {
    fs.copyFileSync(opts.tokensCSS, path.join(guideDir, 'tokens.css'));
  }

  // ─── Downloads folder ───────────────────────────────────────────────────────
  const downloads = path.join(guideDir, 'downloads');
  ensureDir(downloads);
  for (const [src, name] of [
    [opts.tokensCSS, 'tokens.css'],
    [opts.tailwindCSS, 'tailwind.css'],
    [opts.tokensJSON, 'tokens.json'],
    [opts.designMD, 'DESIGN.md'],
  ]) {
    if (src && fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(downloads, name));
    }
  }

  // ─── Determine logo for topbar ─────────────────────────────────────────────
  // Priority: 1) brand.yaml logo.primary_svg (dark variant for light chrome)
  //           2) toldwell-wordmark-dark.svg in guide/assets/
  //           3) any SVG in guide/assets/logo/
  //           4) any PNG in guide/assets/logo/
  const logoSrc = opts.logoSrc || (() => {
    // 1. brand.yaml logo section — prefer a dark wordmark for light chrome
    const logoYaml = brand.logo;
    const candidates = [
      logoYaml?.['dark_svg'],
      logoYaml?.primary_svg,
      logoYaml?.primary,
    ].filter(Boolean);
    for (const ref of candidates) {
      if (ref.startsWith('~') || path.isAbsolute(ref)) continue;
      const fname = path.basename(ref);
      // Check guide/assets/ (root-level SVGs) and guide/assets/logo/
      for (const candidate of [
        path.join(guideAssets, fname),
        path.join(guideAssets, 'logo', fname),
      ]) {
        if (fs.existsSync(candidate)) {
          return `assets/${candidate === path.join(guideAssets, fname) ? fname : 'logo/' + fname}`;
        }
      }
    }
    // 2. Well-known dark wordmark name (Toldwell)
    const darkWordmark = path.join(guideAssets, 'toldwell-wordmark-dark.svg');
    if (fs.existsSync(darkWordmark)) return 'assets/toldwell-wordmark-dark.svg';
    // 3. Any SVG in guide/assets/ (wordmarks copied from root assets/)
    for (const f of listFiles(guideAssets, ['.svg'])) {
      if (f.includes('wordmark') || f.includes('logo')) return `assets/${f}`;
    }
    // 4. First SVG in guide/assets/logo/
    const logoDir = path.join(guideAssets, 'logo');
    if (fs.existsSync(logoDir)) {
      const svgs = listFiles(logoDir, ['.svg']);
      if (svgs.length > 0) return `assets/logo/${svgs[0]}`;
      const pngs = listFiles(logoDir, ['.png']);
      if (pngs.length > 0) return `assets/logo/${pngs[0]}`;
    }
    return null;
  })();

  // Fail loudly if brand.yaml references a logo that wasn't found
  if (brand.logo?.primary_svg && !brand.logo.primary_svg.startsWith('~')) {
    const fname = path.basename(brand.logo.primary_svg);
    const inAssets = path.join(guideAssets, fname);
    const inLogo = path.join(guideAssets, 'logo', fname);
    if (!fs.existsSync(inAssets) && !fs.existsSync(inLogo)) {
      process.stderr.write(`[guide] WARNING: brand.yaml logo.primary_svg references "${brand.logo.primary_svg}" but file not found in guide/assets/. Topbar logo will be missing.\n`);
    }
  }

  // ─── Build pages ────────────────────────────────────────────────────────────
  const isTiles = brand.meta?.name === 'Tiles';

  const rawPages = [
    buildOverviewPage(brand),
    buildVoicePage(brand),
    buildPrinciplesPage(brand),
    buildColorPage(brand),
    buildTypographyPage(brand),
    buildShapePage(brand),
    isTiles ? buildTileStatesPage(brand) : buildComponentsPage(brand),
    !isTiles ? buildComponentsPage(brand) : null,
    buildLogoPage(brand),
    buildImageryPage(brand, assetsDir),
    buildGuidelinesPage(brand),
    isTiles ? buildCamerasPage(brand) : buildServicesPage(brand),
    buildAgentsPage(brand, opts),
    buildResourcesPage(brand, opts),
  ].filter(Boolean);

  // Deduplicate by slug (tile states and components both use 'components')
  const seen = new Set();
  const pages = rawPages.filter((p) => {
    if (seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });

  const nav = buildNav(brand, pages);

  // ─── Assign photos deterministically to pages ───────────────────────────────
  // For Tiles use screens for hero, BTS photos for bands
  // Hero pool: BTS photos only. Screens are shown whole in imagery/showcase blocks, never cropped behind text.
  const screens = listFiles(path.join(guideAssets, 'screens'), ['.png', '.jpg']);
  const btsPhotos = listFiles(path.join(guideAssets, 'photos'), ['.jpg', '.jpeg', '.png', '.webp']);
  // Hero order comes from yaml guide.heroes when set (photo filenames), so a brand can
  // mix product shots with plain production/camera frames; per-section guide.sections.<slug>.hero
  // overrides. Falls back to every photo in assets/photos.
  const devices = deviceShots(brand);
  const scenePool = btsPhotos.filter((f) => !devices.has(f));
  const heroPool = heroOrder(brand, scenePool);
  const bandPool = scenePool;
  const capMap = photoCaptionMap(brand);

  // ─── Write pages ────────────────────────────────────────────────────────────
  for (const [idx, page] of pages.entries()) {
    const toc = buildTOC(page.headings);
    const breadcrumb = `<a href="index.html">${esc(brand.meta.name)}</a><span>/</span> ${esc(page.title)}`;
    const pageNum = String(idx + 1).padStart(2, '0');
    // Deterministic photo per page — wrap around pool
    const heroPoolIdx = idx % (heroPool.length || 1);
    const secHero = (((brand.guide || {}).sections || {})[page.slug] || {}).hero;
    const heroPhoto = (secHero && btsPhotos.includes(secHero)) ? secHero
      : (heroPool.length ? heroPool[heroPoolIdx] : null);
    // Determine which subdir the photo lives in
    const heroDir = 'photos'; // heroes always use BTS photos, never screens
    const bandPhoto = bandPool.length ? bandPool[(idx + 2) % bandPool.length] : null;
    // Inject photo band into page html after first major section break
    let contentHtml = page.html
      .replace(/\{\{PAGE_KICKER\}\}/g, esc(`${pageNum} // ${page.title.toUpperCase()}`))
      .replace(/\{\{PAGE_TITLE\}\}/g, esc(page.title));
    if (bandPhoto && !['resources', 'agents', 'guidelines'].includes(page.slug)) {
      const bandAlt = capMap.get(bandPhoto) || '';
      const bandTag = `<div class="photo-band"><img src="assets/photos/${esc(bandPhoto)}" alt="${esc(bandAlt)}" loading="lazy" onerror="this.style.display='none'"></div>`;
      const insertAfter = /<\/div>\s*(<h2 class="section-heading")/;
      if (insertAfter.test(contentHtml)) {
        contentHtml = contentHtml.replace(insertAfter, `</div>${bandTag}\n$1`);
      }
    }
    const sectionNav = page.headings
      .filter((hh) => hh.level === 2)
      .map((hh) => `<a class="section-nav-link" href="#${esc(hh.id)}">${esc(hh.text)}</a>`)
      .join('');
    const metaDesc = page.intro
      || (brand.guide && brand.guide.sections && brand.guide.sections[page.slug] && brand.guide.sections[page.slug].intro)
      || brand.meta.description
      || '';
    const html = pageShell(brand, {
      title: page.title,
      slug: page.slug,
      nav,
      content: contentHtml,
      toc,
      breadcrumb,
      logoSrc,
      heroPhoto,
      heroDir,
      heroAlt: heroPhoto ? (capMap.get(heroPhoto) || '') : '',
      pageNum,
      sectionNav,
      metaDesc,
    });
    fs.writeFileSync(path.join(guideDir, `${page.slug}.html`), html);
  }

  // ─── Write index ─────────────────────────────────────────────────────────
  // Index lives at guide/index.html; nav links from index to pages/xxx.html
  // Index hero: use last screen for Tiles (most graphic), last photo for others
  const indexHeroDir = 'photos';
  const indexHtml = buildIndex(brand, pages, { logoSrc, guideAssets, indexHeroDir });
  fs.writeFileSync(path.join(guideDir, 'index.html'), indexHtml);

  // ─── Write a redirect shim so guide/pages/X.html relative links work ────
  // We already output pages into guide/pages/ and navigation uses ../X.html
  // But the index nav generates X.html — fix it to pages/X.html from index
  // Update: index nav already resolves via buildNav replacement above.

  // ─── Verify all <img src> and internal href= resolve to real files ──────────
  verifyGuideLinks(guideDir);

  console.log(`  ✓ guide/ (${pages.length} pages → ${path.relative(process.cwd(), guideDir)})`);
}

/**
 * Walk every HTML file in guideDir, extract <img src> and <a href> that look
 * local (no protocol, not #anchors, not mailto:), resolve them relative to the
 * HTML file, and fail the build with a list if any don't exist.
 */
function verifyGuideLinks(guideDir) {
  const htmlFiles = fs.readdirSync(guideDir)
    .filter((f) => f.endsWith('.html'))
    .map((f) => path.join(guideDir, f));

  const errors = [];

  for (const htmlFile of htmlFiles) {
    const src = fs.readFileSync(htmlFile, 'utf8');
    const rel = path.relative(guideDir, htmlFile);

    // img src
    for (const m of src.matchAll(/\bsrc="([^"#]+)"/g)) {
      const ref = m[1];
      if (ref.startsWith('http') || ref.startsWith('data:') || ref.startsWith('//')) continue;
      const resolved = path.resolve(guideDir, ref);
      if (!fs.existsSync(resolved)) {
        errors.push(`  ${rel}: broken img src="${ref}"`);
      }
    }

    // a href — only local .html and local asset paths
    for (const m of src.matchAll(/\bhref="([^"#?]+)"/g)) {
      const ref = m[1];
      if (ref.startsWith('http') || ref.startsWith('//') || ref.startsWith('mailto:')) continue;
      if (!ref.endsWith('.html') && !ref.includes('/downloads/') &&
          !ref.endsWith('.css') && !ref.endsWith('.json') && !ref.endsWith('.md')) continue;
      const resolved = path.resolve(guideDir, ref);
      if (!fs.existsSync(resolved)) {
        errors.push(`  ${rel}: broken href="${ref}"`);
      }
    }
  }

  if (errors.length > 0) {
    const msg = `[guide] Build error — ${errors.length} broken link(s) in ${path.relative(process.cwd(), guideDir)}:\n${errors.join('\n')}`;
    throw new Error(msg);
  }
}

module.exports = { buildGuide };
