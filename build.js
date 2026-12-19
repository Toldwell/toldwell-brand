#!/usr/bin/env node
/**
 * Toldwell Brand Build Pipeline
 *
 *   brand.yaml ──┬──>  DESIGN.md           (root — for LLMs / GitHub viewing)
 *                ├──>  tokens.css           (CSS custom properties)
 *                ├──>  tailwind.css         (Tailwind v4 @theme block)
 *                ├──>  tokens.json          (W3C Design Tokens spec)
 *                └──>  site/template/* → site/docs/*   (Cipherly rip with token injection)
 *
 * Edit brand.yaml. Run `npm run build`. Both design files and site update.
 *
 * Usage:
 *   node build.js                 # Toldwell (repo root — the live brand.toldwell.com build)
 *   node build.js --brand tiles   # a sub-brand in brands/<name>/ (same pipeline, same template)
 *   node build.js --all           # every brand
 *
 * Sub-brand layout (brands/<name>/):
 *   brand.yaml, content.yaml, site-overrides.css   inputs, same shape as the root files
 *   site/                                          overlaid onto site/template/ (images, logos, zips)
 *   assets/fonts/                                  self-hosted fonts → docs/fonts/
 *   DESIGN.md, tokens.*, tokens/, docs/            generated
 */

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { buildGuide } = require('./guide.js');

const REPO_ROOT = __dirname;
const SITE_DIR = path.join(REPO_ROOT, 'site');
const TEMPLATE_DIR = path.join(SITE_DIR, 'template');
const SWAP_RUNTIME_JS = path.join(REPO_ROOT, 'swap-runtime.js');

// Per-brand paths. Toldwell lives at the repo root (unchanged layout, so CI,
// GitHub Pages and the Tokens Studio sync path keep working); sub-brands live
// in brands/<name>/. Set by configure() before anything runs.
let BRAND_ID, ROOT, BRAND_FILE, CONTENT_FILE, DESIGN_MD, TOKENS_CSS, TAILWIND_CSS,
  TOKENS_JSON, OVERRIDES_CSS, OVERLAY_DIR, DOCS_DIR, FONTS_DIR, DOCS_FONTS_DIR, FIGMA_TOKENS_DIR,
  GUIDE_DIR, ASSETS_DIR;

function configure(brandId) {
  BRAND_ID = brandId;
  ROOT = brandId === 'toldwell' ? REPO_ROOT : path.join(REPO_ROOT, 'brands', brandId);
  if (!fs.existsSync(path.join(ROOT, 'brand.yaml'))) {
    throw new Error(`No brand.yaml for brand "${brandId}" at ${ROOT}`);
  }
  BRAND_FILE = path.join(ROOT, 'brand.yaml');
  CONTENT_FILE = path.join(ROOT, 'content.yaml');
  DESIGN_MD = path.join(ROOT, 'DESIGN.md');
  TOKENS_CSS = path.join(ROOT, 'tokens.css');
  TAILWIND_CSS = path.join(ROOT, 'tailwind.css');
  TOKENS_JSON = path.join(ROOT, 'tokens.json');
  OVERRIDES_CSS = path.join(ROOT, 'site-overrides.css');
  OVERLAY_DIR = brandId === 'toldwell' ? null : path.join(ROOT, 'site');
  DOCS_DIR = path.join(ROOT, 'docs');
  FONTS_DIR = path.join(ROOT, 'assets', 'fonts');
  DOCS_FONTS_DIR = path.join(DOCS_DIR, 'fonts');
  FIGMA_TOKENS_DIR = path.join(ROOT, 'tokens');
  GUIDE_DIR = path.join(ROOT, 'guide');
  ASSETS_DIR = path.join(ROOT, 'assets');
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function loadBrand() {
  return yaml.load(fs.readFileSync(BRAND_FILE, 'utf8'));
}

function loadContent() {
  if (!fs.existsSync(CONTENT_FILE)) return { global: [], pages: {}, images: { swaps: [] } };
  return yaml.load(fs.readFileSync(CONTENT_FILE, 'utf8'));
}

// Apply find/replace swaps to an HTML string.
// `swaps` is an array of { from, to } objects. Each `from` is a literal string
// (NOT a regex); we escape any regex chars to be safe.
function applySwaps(html, swaps) {
  if (!swaps || !swaps.length) return html;
  for (const swap of swaps) {
    if (!swap || !swap.from) continue;
    // Literal string replacement, all occurrences
    const escaped = String(swap.from).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'g');
    html = html.replace(re, swap.to ?? '');
  }
  return html;
}

function slugify(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function rmDirContents(dir, except = []) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir)) {
    if (except.includes(entry)) continue;
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      fs.rmSync(full, { recursive: true, force: true });
    } else {
      fs.unlinkSync(full);
    }
  }
}

function copyDir(src, dst, transform = null) {
  ensureDir(dst);
  for (const entry of fs.readdirSync(src)) {
    const sp = path.join(src, entry);
    const dp = path.join(dst, entry);
    const stat = fs.statSync(sp);
    if (stat.isDirectory()) {
      copyDir(sp, dp, transform);
    } else if (transform) {
      const out = transform(sp, fs.readFileSync(sp));
      fs.writeFileSync(dp, out);
    } else {
      fs.copyFileSync(sp, dp);
    }
  }
}

// Palette groups = every key under `colors:` whose entries carry a `hex`
// (brand, accent, neutrals, semantic for Toldwell; any names for sub-brands).
// `selection` and `roles` have their own shapes and are handled separately.
function colorGroups(brand) {
  return Object.keys(brand.colors).filter((g) => {
    const body = brand.colors[g];
    return body && typeof body === 'object' && !Array.isArray(body)
      && Object.values(body).some((d) => d && typeof d === 'object' && d.hex);
  });
}

// ─── Token flattening ─────────────────────────────────────────────────────────
// Walks the brand.yaml structure and produces flat key→value pairs for emit.

function flattenTokens(brand) {
  const tokens = {
    colors: {},
    surfaces: {},
    typography: { fonts: {}, scale: [], weights: {}, letter_spacing: {} },
    spacing: {},
    radii: {},
    named_radii: {},
    shadows: {},
    breakpoints: {},
  };

  // Colors: brand / accent / neutrals / semantic
  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    for (const [name, def] of Object.entries(brand.colors[group])) {
      tokens.colors[`${group}-${name}`] = { hex: def.hex, role: def.role, group, name };
    }
  }
  if (brand.colors.selection) {
    tokens.colors['selection-text'] = { hex: brand.colors.selection.text, role: 'Text selection foreground', group: 'selection', name: 'text' };
    tokens.colors['selection-background'] = { hex: brand.colors.selection.background, role: 'Text selection background', group: 'selection', name: 'background' };
  }

  // Surfaces
  for (const [name, def] of Object.entries(brand.surfaces || {})) {
    tokens.surfaces[name] = { value: def.value, role: def.role };
  }

  // Typography
  tokens.typography.fonts = brand.typography.fonts;
  tokens.typography.scale = brand.typography.scale;
  tokens.typography.weights = brand.typography.weights || {};
  tokens.typography.letter_spacing = brand.typography.letter_spacing || {};
  tokens.typography.ratio = brand.typography.ratio || {};

  // Spacing
  tokens.spacing = brand.layout.spacing || {};
  tokens.semantic_spacing = brand.layout.semantic_spacing || {};

  // Radii
  tokens.radii = brand.layout.radii || {};
  tokens.named_radii = brand.layout.named_radii || {};

  // Shadows
  tokens.shadows = brand.depth.shadows || {};

  // Breakpoints
  tokens.breakpoints = brand.responsive.breakpoints || {};

  return tokens;
}

// ─── Emit: DESIGN.md ──────────────────────────────────────────────────────────
//
// Google DESIGN.md format (github.com/google-labs-code/design.md, version
// "alpha"): YAML front matter for metadata, then the ten canonical `##`
// sections in spec order, each carrying its tokens as an interleaved ```yaml
// block. Brand-only sections (narrative, principles, agent prompts) follow
// as unknown sections, which the spec says consumers must preserve.
// Lint: `npm run lint` (@google/design.md).

function designTokens(brand) {
  // Hex → token path, so component tokens can reference colors instead of
  // repeating literals.
  const colorPath = {};
  const colors = {};
  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    colors[group] = {};
    for (const [name, def] of Object.entries(brand.colors[group])) {
      colors[group][name] = def.hex;
      const key = def.hex.toUpperCase();
      if (!colorPath[key]) colorPath[key] = `colors.${group}.${name}`;
    }
  }
  if (brand.surfaces) {
    colors.surface = {};
    for (const [name, def] of Object.entries(brand.surfaces)) colors.surface[name] = def.value;
  }
  if (brand.colors.selection) {
    colors.selection = { text: brand.colors.selection.text, background: brand.colors.selection.background };
  }
  // Role aliases (Google's recommended names) → references into the palette.
  for (const [role, target] of Object.entries(brand.colors.roles || {})) {
    colors[role] = `{colors.${target}}`;
  }
  const ref = (v) => {
    const key = String(v).toUpperCase();
    return colorPath[key] ? `{${colorPath[key]}}` : v;
  };

  const typography = {};
  for (const s of brand.typography.scale) {
    const ls = letterSpacingFor(s.name, brand.typography.letter_spacing || {});
    typography[s.name] = {
      fontFamily: s.font,
      fontSize: `${s.size}px`,
      fontWeight: s.weight,
      lineHeight: s.line_height,
      ...(ls !== undefined ? { letterSpacing: ls } : {}),
    };
  }

  const px = (v) => (typeof v === 'number' ? `${v}px` : v);
  const rounded = {};
  for (const [k, v] of Object.entries(brand.layout.radii || {})) rounded[k] = px(v);
  if (brand.layout.named_radii) {
    rounded.component = {};
    for (const [k, v] of Object.entries(brand.layout.named_radii)) rounded.component[k] = px(v);
  }
  const radiusRef = (v) => {
    const hit = Object.entries(brand.layout.radii || {}).find(([, r]) => px(r) === px(v));
    return hit ? `{rounded.${hit[0]}}` : v;
  };

  const spacing = {};
  for (const [k, v] of Object.entries(brand.layout.spacing || {})) spacing[/^\d/.test(k) ? `s${k}` : k.replace(/_/g, '-')] = px(v);
  if (brand.layout.semantic_spacing) {
    spacing.semantic = {};
    for (const [k, v] of Object.entries(brand.layout.semantic_spacing)) spacing.semantic[k.replace(/_/g, '-')] = px(v);
  }

  const motion = brand.motion && brand.motion.tokens ? brand.motion.tokens : null;

  // Components: flatten buttons / cards / tags (+ any extra groups) into
  // spec component keys, mapping our property names to Google's.
  const components = {};
  const propMap = {
    background: 'backgroundColor', text_color: 'textColor', radius: 'rounded',
    padding: 'padding', size: 'size', height: 'height', width: 'width',
  };
  const typeRef = (def) => {
    if (!def.font_size) return null;
    const size = parseFloat(def.font_size);
    const step = brand.typography.scale.find((s) => s.size === size && (!def.font_weight || s.weight === def.font_weight))
      || brand.typography.scale.find((s) => s.size === size);
    return step ? `{typography.${step.name}}` : null;
  };
  const addComponent = (key, def) => {
    const out = {};
    for (const [k, v] of Object.entries(def)) {
      if (k === 'hover' || typeof v === 'object') continue;
      const mapped = propMap[k];
      if (!mapped) continue;
      if (v === 'transparent') continue; // no fill — omit rather than emit a 0-alpha color
      if (mapped === 'backgroundColor' || mapped === 'textColor') out[mapped] = ref(v);
      else if (mapped === 'rounded') out[mapped] = radiusRef(v);
      else out[mapped] = v;
    }
    const t = typeRef(def);
    if (t) out.typography = t;
    components[key] = out;
    if (def.hover) {
      const h = {};
      if (def.hover.background) h.backgroundColor = ref(def.hover.background);
      if (def.hover.text_color) h.textColor = ref(def.hover.text_color);
      components[`${key}-hover`] = h;
    }
  };
  const groupName = { buttons: 'button', cards: 'card', tags: 'tag' };
  for (const [group, body] of Object.entries(brand.components || {})) {
    const prefix = groupName[group] || group.replace(/s$/, '');
    const isLeaf = Object.values(body).every((v) => typeof v !== 'object' || v === null);
    if (isLeaf) addComponent(prefix, body);
    else for (const [variant, def] of Object.entries(body)) addComponent(`${prefix}-${variant}`, def);
  }

  return { colors, typography, rounded, spacing, motion, components };
}

function emitDesignMd(brand) {
  const tk = designTokens(brand);
  const lines = [];
  const p = (s = '') => lines.push(s);
  const block = (obj) => {
    p('```yaml');
    p(yaml.dump(obj, { lineWidth: -1, quotingType: '"', noRefs: true }).trimEnd());
    p('```');
    p('');
  };

  // Front matter — metadata only; token groups live in their sections.
  const fm = { version: 'alpha', name: brand.meta.name, description: brand.meta.tagline };
  if (!tk.motion) {
    fm.omitted = [{ section: 'motion', reason: (brand.motion && brand.motion.omitted_reason) || 'No motion tokens defined for this brand yet.' }];
  }
  p('---');
  p(yaml.dump(fm, { lineWidth: -1, quotingType: '"' }).trimEnd());
  p('---');
  p('');
  p(`# ${brand.meta.name}`);
  p('');
  p(`> ${brand.meta.description}`);
  p('>');
  p('> Generated from `brand.yaml` — do not edit directly.');
  p('');

  // 1. Overview
  const a = brand.atmosphere;
  p('## Overview');
  p('');
  if (a.one_liner) { p(`**${a.one_liner}**`); p(''); }
  p(a.philosophy);
  p('');
  p(`- **Mood:** ${a.mood}`);
  p(`- **Density:** ${a.density}`);
  p(`- **Shape language:** ${a.shape_language}`);
  p(`- **Depth:** ${a.depth}`);
  p('');

  // 2. Colors
  p('## Colors');
  p('');
  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    p(`### ${group[0].toUpperCase() + group.slice(1)}`);
    p('');
    for (const [name, def] of Object.entries(brand.colors[group])) p(`- **${name}** \`${def.hex}\` — ${def.role}`);
    p('');
  }
  if (brand.surfaces) {
    p('### Surfaces');
    p('');
    p('Semantic surface tokens — the name describes the role, not the appearance.');
    p('');
    for (const [name, def] of Object.entries(brand.surfaces)) p(`- **${name}** \`${def.value}\` — ${def.role}`);
    p('');
  }
  block({ colors: tk.colors });

  // 3. Typography
  p('## Typography');
  p('');
  for (const [role, f] of Object.entries(brand.typography.fonts)) {
    const w = f.weights ? f.weights.join(', ') : (f.variants ? f.variants.join(', ') : '');
    p(`- **${f.family}** (${role}${w ? `; ${w}` : ''}) — ${f.role}`);
  }
  p('');
  if (brand.typography.ratio) {
    for (const [k, v] of Object.entries(brand.typography.ratio)) p(`- **Scale (${k}):** ${v}`);
    p('');
  }
  p('| Token | Use |');
  p('|-------|-----|');
  for (const s of brand.typography.scale) p(`| \`${s.name}\` | ${s.use} |`);
  p('');
  block({ typography: tk.typography });

  // 4. Layout (incl. responsive)
  const l = brand.layout;
  p('## Layout');
  p('');
  p(`Base unit ${l.base_unit}px, max content width ${l.max_width}px, ${l.density} density.`);
  if (brand.responsive) {
    p('');
    p(`**Breakpoints:** ${Object.entries(brand.responsive.breakpoints).map(([k, v]) => `${k} ${v}px`).join(' · ')}`);
    if (brand.responsive.notes) { p(''); p(brand.responsive.notes); }
  }
  p('');
  block({ spacing: tk.spacing });

  // 5. Elevation & Depth (no token schema in the spec — prose + CSS values)
  p('## Elevation & Depth');
  p('');
  if (brand.depth.notes) { p(brand.depth.notes); p(''); }
  for (const [k, v] of Object.entries(brand.depth.shadows)) p(`- **${k}:** \`${v}\``);
  p('');

  // 6. Shapes
  p('## Shapes');
  p('');
  p(a.shape_language);
  p('');
  block({ rounded: tk.rounded });

  // 7. Motion
  if (tk.motion) {
    p('## Motion & Micro-interaction');
    p('');
    if (brand.motion.description) { p(brand.motion.description); p(''); }
    block({ motion: tk.motion });
  }

  // 8. Voice & Content Strategy
  const v = brand.voice;
  p('## Voice & Content Strategy');
  p('');
  p(`**Personality:** ${v.personality.join(', ')}.`);
  p('');
  const ts = v.tone_spectrum;
  if (ts) {
    p(`**Tone spectrum (0-10):** formal ${ts.formal} · playful ${ts.playful} · technical ${ts.technical} · emotional ${ts.emotional}`);
    p('');
  }
  for (const [k, val] of Object.entries(v.microcopy || {})) p(`- **${k.replace(/_/g, ' ')}:** ${val}`);
  p('');
  if (v.signature_phrases) {
    p('**Signature phrases:**');
    p('');
    for (const s of v.signature_phrases) p(`- "${s}"`);
    p('');
  }
  p('**Avoid:**');
  p('');
  for (const s of v.avoid) p(`- ${s}`);
  p('');

  // 9. Components
  p('## Components');
  p('');
  p('Component tokens reference the palette, type scale and radii above. `-hover` keys are the hover state of the same component.');
  p('');
  block({ components: tk.components });

  // 10. Do's and Don'ts
  p("## Do's and Don'ts");
  p('');
  for (const item of brand.guidelines.do) p(`- Do: ${item.replace(/^Do\s+/i, '')}`);
  for (const item of brand.guidelines.dont) p(`- ${item}`);
  p('');

  // Brand extensions (unknown sections — preserved by consumers)
  if (brand.narrative) {
    p('## Brand Narrative');
    p('');
    for (const [k, val] of Object.entries(brand.narrative)) p(`- **${k.replace(/_/g, ' ')}:** ${val}`);
    p('');
  }
  if (brand.principles) {
    p('## Principles');
    p('');
    for (const pr of brand.principles) p(`- **${pr.name}:** ${pr.description}`);
    p('');
  }
  if (brand.agent) {
    p('## Agent Quick Reference');
    p('');
    for (const [k, val] of Object.entries(brand.agent.quick_reference || {})) p(`- ${k}: \`${val}\``);
    p('');
    if (brand.agent.prompts) {
      p('### Ready-to-use prompts');
      p('');
      for (const pr of brand.agent.prompts) p(`- ${pr}`);
      p('');
    }
  }

  p('---');
  p('');
  p('*Generated from `brand.yaml` by `build.js`. Edit the yaml, not this file.*');
  p('');
  return lines.join('\n');
}

// ─── Emit: tokens.css ─────────────────────────────────────────────────────────

function emitTokensCss(brand) {
  const lines = [];
  const p = (s = '') => lines.push(s);

  p('/**');
  p(` * tokens.css — ${brand.meta.name} design tokens`);
  p(' * CSS custom properties. Drop-in for any framework.');
  p(' * Generated from brand.yaml — do not edit directly.');
  p(' */');
  p('');
  p(':root {');

  // Colors
  p('  /* ─── Colors ───────────────────────────────────────────────────────── */');
  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    p(`  /* ${group} */`);
    for (const [name, def] of Object.entries(brand.colors[group])) {
      p(`  --color-${group}-${name}: ${def.hex};`);
    }
  }
  p('');

  // Surfaces
  if (brand.surfaces) {
    p('  /* ─── Surfaces ─────────────────────────────────────────────────────── */');
    for (const [name, def] of Object.entries(brand.surfaces)) {
      p(`  --surface-${name}: ${def.value};`);
    }
    p('');
  }

  // Typography — fonts
  p('  /* ─── Typography ───────────────────────────────────────────────────── */');
  for (const [role, f] of Object.entries(brand.typography.fonts)) {
    // body is the only sans role; everything else (display, editorial, etc.) is a serif
    const fallback = role === 'body' ? "'Helvetica Neue', system-ui, sans-serif" : "'Georgia', serif";
    p(`  --font-${role}: '${f.family}', ${fallback};`);
  }
  p('');

  // Type scale
  for (const s of brand.typography.scale) {
    p(`  --text-${s.name}: ${s.size}px;`);
    p(`  --leading-${s.name}: ${s.line_height};`);
    p(`  --weight-${s.name}: ${s.weight};`);
  }
  p('');

  // Weights
  if (brand.typography.weights) {
    for (const [k, v] of Object.entries(brand.typography.weights)) {
      p(`  --weight-${k}: ${v};`);
    }
    p('');
  }

  // Letter spacing
  if (brand.typography.letter_spacing) {
    for (const [k, v] of Object.entries(brand.typography.letter_spacing)) {
      p(`  --tracking-${k}: ${v};`);
    }
    p('');
  }

  // Spacing
  p('  /* ─── Spacing ──────────────────────────────────────────────────────── */');
  for (const [k, v] of Object.entries(brand.layout.spacing)) {
    p(`  --spacing-${k}: ${v}px;`);
  }
  p('');
  if (brand.layout.semantic_spacing) {
    for (const [k, v] of Object.entries(brand.layout.semantic_spacing)) {
      p(`  --${k.replace(/_/g, '-')}: ${v}px;`);
    }
    p('');
  }

  // Radii
  p('  /* ─── Radii ────────────────────────────────────────────────────────── */');
  for (const [k, v] of Object.entries(brand.layout.radii)) {
    p(`  --radius-${k}: ${v === 0 ? '0' : v + 'px'};`);
  }
  if (brand.layout.named_radii) {
    p('');
    for (const [k, v] of Object.entries(brand.layout.named_radii)) {
      p(`  --radius-${k}: ${v}px;`);
    }
  }
  p('');

  // Shadows
  p('  /* ─── Shadows ──────────────────────────────────────────────────────── */');
  for (const [k, v] of Object.entries(brand.depth.shadows)) {
    p(`  --shadow-${k}: ${v};`);
  }
  p('');

  // Breakpoints (for use in container queries / JS)
  p('  /* ─── Breakpoints ──────────────────────────────────────────────────── */');
  for (const [k, v] of Object.entries(brand.responsive.breakpoints)) {
    p(`  --breakpoint-${k}: ${v}px;`);
  }
  p('');

  // Layout
  p('  /* ─── Layout ───────────────────────────────────────────────────────── */');
  p(`  --max-width: ${brand.layout.max_width}px;`);
  p(`  --base-unit: ${brand.layout.base_unit}px;`);

  p('}');
  p('');

  // Selection
  if (brand.colors.selection) {
    p(`::selection { color: ${brand.colors.selection.text}; background: ${brand.colors.selection.background}; }`);
    p('');
  }

  return lines.join('\n');
}

// ─── Emit: tailwind.css (Tailwind v4 @theme) ──────────────────────────────────

function emitTailwindCss(brand) {
  const lines = [];
  const p = (s = '') => lines.push(s);

  p('/**');
  p(` * tailwind.css — ${brand.meta.name} Tailwind v4 theme`);
  p(' * Drop into your Tailwind v4 project as the theme block.');
  p(' * Generated from brand.yaml — do not edit directly.');
  p(' */');
  p('');
  p('@theme {');

  // Colors
  p('  /* Colors */');
  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    for (const [name, def] of Object.entries(brand.colors[group])) {
      p(`  --color-${group}-${name}: ${def.hex};`);
    }
  }
  p('');

  // Surfaces (also as colors so utilities like bg-surface-card work)
  if (brand.surfaces) {
    p('  /* Surfaces */');
    for (const [name, def] of Object.entries(brand.surfaces)) {
      p(`  --color-surface-${name}: ${def.value};`);
    }
    p('');
  }

  // Fonts
  p('  /* Typography — Fonts */');
  for (const [role, f] of Object.entries(brand.typography.fonts)) {
    // body is the only sans role; everything else (display, editorial, etc.) is a serif
    const fallback = role === 'body' ? "'Helvetica Neue', system-ui, sans-serif" : "'Georgia', serif";
    p(`  --font-${role}: '${f.family}', ${fallback};`);
  }
  p('');

  // Type scale
  p('  /* Typography — Scale */');
  for (const s of brand.typography.scale) {
    p(`  --text-${s.name}: ${s.size}px;`);
    p(`  --leading-${s.name}: ${s.line_height};`);
  }
  p('');

  // Weights
  if (brand.typography.weights) {
    p('  /* Typography — Weights */');
    for (const [k, v] of Object.entries(brand.typography.weights)) {
      p(`  --font-weight-${k}: ${v};`);
    }
    p('');
  }

  // Tracking
  if (brand.typography.letter_spacing) {
    p('  /* Typography — Tracking */');
    for (const [k, v] of Object.entries(brand.typography.letter_spacing)) {
      p(`  --tracking-${k}: ${v};`);
    }
    p('');
  }

  // Spacing
  p('  /* Spacing */');
  for (const [k, v] of Object.entries(brand.layout.spacing)) {
    p(`  --spacing-${k}: ${v}px;`);
  }
  p('');

  // Radii
  p('  /* Border Radius */');
  for (const [k, v] of Object.entries(brand.layout.radii)) {
    p(`  --radius-${k}: ${v === 0 ? '0' : v + 'px'};`);
  }
  if (brand.layout.named_radii) {
    for (const [k, v] of Object.entries(brand.layout.named_radii)) {
      p(`  --radius-${k}: ${v}px;`);
    }
  }
  p('');

  // Shadows
  p('  /* Shadows */');
  for (const [k, v] of Object.entries(brand.depth.shadows)) {
    p(`  --shadow-${k}: ${v};`);
  }
  p('');

  // Breakpoints
  p('  /* Breakpoints */');
  for (const [k, v] of Object.entries(brand.responsive.breakpoints)) {
    p(`  --breakpoint-${k}: ${v}px;`);
  }

  p('}');
  p('');

  return lines.join('\n');
}

// ─── DTCG 2025.10 value helpers ──────────────────────────────────────────────
// Stable spec: https://www.designtokens.org/TR/2025.10/format/
// color  → { colorSpace, components[0..1], alpha, hex }
// dimension → { value, unit }

function dtcgColor(css) {
  const s = String(css).trim();
  let r, g, b, a = 1;
  let m;
  if ((m = s.match(/^#([0-9a-f]{3,8})$/i))) {
    let h = m[1];
    if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
    r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
    if (h.length === 8) a = +(parseInt(h.slice(6, 8), 16) / 255).toFixed(3);
  } else if ((m = s.match(/^rgba?\(([^)]+)\)$/i))) {
    const parts = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
    [r, g, b] = parts; if (parts.length > 3) a = parts[3];
  } else {
    throw new Error(`dtcgColor: unsupported color "${css}"`);
  }
  const hex2 = (n) => n.toString(16).padStart(2, '0').toUpperCase();
  return {
    colorSpace: 'srgb',
    components: [r, g, b].map((n) => +(n / 255).toFixed(4)),
    alpha: a,
    hex: `#${hex2(r)}${hex2(g)}${hex2(b)}`,
  };
}

function dtcgDim(v) {
  if (typeof v === 'number') return { value: v, unit: 'px' };
  const m = String(v).trim().match(/^(-?[\d.]+)(px|rem)?$/);
  if (!m) throw new Error(`dtcgDim: unsupported dimension "${v}"`);
  return { value: Number(m[1]), unit: m[2] || 'px' };
}

// ─── Emit: tokens.json (W3C Design Tokens spec) ───────────────────────────────

function emitTokensJson(brand) {
  const out = {
    $description: `${brand.meta.name} design tokens — W3C DTCG 2025.10 format, generated from brand.yaml`,
    color: {},
    surface: {},
    font: {},
    text: {},
    leading: {},
    weight: {},
    tracking: {},
    spacing: {},
    radius: {},
    shadow: {},
    breakpoint: {},
  };

  // Colors
  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    out.color[group] = {};
    for (const [name, def] of Object.entries(brand.colors[group])) {
      out.color[group][name] = {
        $value: dtcgColor(def.hex),
        $type: 'color',
        $description: def.role,
      };
    }
  }
  if (brand.colors.selection) {
    out.color.selection = {
      text: { $value: dtcgColor(brand.colors.selection.text), $type: 'color', $description: 'Text selection foreground' },
      background: { $value: dtcgColor(brand.colors.selection.background), $type: 'color', $description: 'Text selection background' },
    };
  }

  // Surfaces
  for (const [name, def] of Object.entries(brand.surfaces || {})) {
    out.surface[name] = {
      $value: dtcgColor(def.value),
      $type: 'color',
      $description: def.role,
    };
  }

  // Fonts
  for (const [role, f] of Object.entries(brand.typography.fonts)) {
    out.font[role] = {
      $value: f.family,
      $type: 'fontFamily',
      $description: f.role,
    };
  }

  // Text scale
  for (const s of brand.typography.scale) {
    out.text[s.name] = {
      $value: dtcgDim(s.size),
      $type: 'dimension',
      $description: s.use,
    };
    out.leading[s.name] = {
      $value: s.line_height,
      $type: 'number',
    };
  }

  // Weights
  for (const [k, v] of Object.entries(brand.typography.weights || {})) {
    out.weight[k] = { $value: v, $type: 'fontWeight' };
  }

  // Tracking
  for (const [k, v] of Object.entries(brand.typography.letter_spacing || {})) {
    out.tracking[k] = { $value: dtcgDim(v), $type: 'dimension' };
  }

  // Spacing
  for (const [k, v] of Object.entries(brand.layout.spacing || {})) {
    out.spacing[k] = { $value: dtcgDim(v), $type: 'dimension' };
  }
  for (const [k, v] of Object.entries(brand.layout.semantic_spacing || {})) {
    out.spacing[k.replace(/_/g, '-')] = { $value: dtcgDim(v), $type: 'dimension' };
  }

  // Radii
  for (const [k, v] of Object.entries(brand.layout.radii || {})) {
    out.radius[k] = { $value: dtcgDim(v), $type: 'dimension' };
  }
  for (const [k, v] of Object.entries(brand.layout.named_radii || {})) {
    out.radius[k] = { $value: dtcgDim(v), $type: 'dimension' };
  }

  // Shadows — structured per the W3C DTCG shadow type (CSS strings don't
  // import into token tooling). Multi-layer shadows emit an array value.
  // The 'none' shadow is a CSS-ism with no DTCG representation — omitted
  // here, still present in tokens.css / DESIGN.md.
  for (const [k, v] of Object.entries(brand.depth.shadows || {})) {
    const layers = parseShadow(v, k);
    if (!layers) continue;
    const dtcg = layers.map((l) => ({
      color: dtcgColor(l.color),
      offsetX: dtcgDim(l.offsetX),
      offsetY: dtcgDim(l.offsetY),
      blur: dtcgDim(l.blur),
      spread: dtcgDim(l.spread),
      inset: l.inset,
    }));
    out.shadow[k] = {
      $value: dtcg.length === 1 ? dtcg[0] : dtcg,
      $type: 'shadow',
    };
  }

  // Breakpoints
  for (const [k, v] of Object.entries(brand.responsive.breakpoints || {})) {
    out.breakpoint[k] = { $value: dtcgDim(v), $type: 'dimension' };
  }

  // Composite typography tokens (DTCG §9 typography type), one per scale step
  out.typography = {};
  const fontByFamily = Object.fromEntries(
    Object.entries(brand.typography.fonts).map(([role, f]) => [f.family, role]));
  for (const s of brand.typography.scale) {
    const ls = letterSpacingFor(s.name, brand.typography.letter_spacing || {});
    out.typography[s.name] = {
      $type: 'typography',
      $value: {
        fontFamily: fontByFamily[s.font] ? `{font.${fontByFamily[s.font]}}` : s.font,
        fontSize: `{text.${s.name}}`,
        fontWeight: s.weight,
        lineHeight: s.line_height,
        ...(ls !== undefined ? { letterSpacing: dtcgDim(ls) } : {}),
      },
      $description: s.use,
    };
  }

  return JSON.stringify(out, null, 2) + '\n';
}

// ─── Figma token system (Tokens Studio) ──────────────────────────────────────
//
// Emits tokens/ as a Tokens Studio GitHub-sync folder:
//   tokens/core.json        — primitives (colors, fonts, sizes, spacing, …)
//   tokens/semantic.json    — surfaces + selection, aliased to core colors
//   tokens/typography.json  — composite text styles (→ Figma text styles)
//   tokens/$metadata.json   — token set order
//   tokens/$themes.json     — one "Toldwell" theme enabling all sets
//
// Dialect notes (deliberate divergences from root tokens.json):
//   - shadows use Tokens Studio's boxShadow shape {x,y,blur,spread,color,type}
//     (the plugin predates the DTCG `shadow` type and still expects its own)
//   - composite line-height uses "115%"-style strings (plugin canonical form)
//   - aliases use {token.path} references

// Parse a CSS box-shadow string into layer objects. Throws on anything it
// can't parse — a silent bad emit would corrupt the Figma import.
function parseShadow(css, name) {
  if (!css || css === 'none') return null;
  const layers = String(css).split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean);
  return layers.map((layer) => {
    const inset = /\binset\b/.test(layer);
    let rest = layer.replace(/\binset\b/g, ' ');
    const colorMatch = rest.match(/rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}/);
    if (!colorMatch) throw new Error(`shadow "${name}": no color in layer "${layer}"`);
    const color = colorMatch[0];
    rest = rest.replace(color, ' ').trim();
    const lengths = rest.split(/\s+/).filter(Boolean);
    if (lengths.length < 2 || lengths.length > 4) {
      throw new Error(`shadow "${name}": expected 2-4 lengths in layer "${layer}", got ${lengths.length}`);
    }
    const px = (n) => (n === undefined || n === '0' ? '0px' : /px$/.test(n) ? n : `${n}px`);
    const [x, y, blur, spread] = lengths;
    return { color, offsetX: px(x), offsetY: px(y), blur: px(blur), spread: px(spread), inset };
  });
}


// Map a type-scale step name to its tracking token (documented mapping —
// mirror any change here in the README's Figma section).
function trackingForStep(name, tracking) {
  const pick = (k) => (tracking[k] !== undefined ? `{tracking.${k}}` : undefined);
  if (tracking[name] !== undefined) return pick(name);          // exact (display-xxl)
  if (name.startsWith('display')) return pick('display');
  if (/^h[1-5]$/.test(name)) return pick('heading');
  if (name.startsWith('body')) return pick('body');
  if (name === 'caption') return pick('label');
  return pick('default');
}

// Literal letter-spacing for a scale step (same mapping as trackingForStep).
function letterSpacingFor(name, tracking) {
  const ref = trackingForStep(name, tracking);
  return ref ? tracking[ref.slice('{tracking.'.length, -1)] : undefined;
}

function emitFigmaTokens(brand) {
  // — core.json: primitives (mirrors root tokens.json minus surfaces) —
  const core = {
    color: {}, font: {}, text: {}, leading: {}, weight: {},
    tracking: {}, spacing: {}, radius: {}, shadow: {}, breakpoint: {},
  };
  const hexToCorePath = {};

  for (const group of colorGroups(brand)) {
    if (!brand.colors[group]) continue;
    core.color[group] = {};
    for (const [name, def] of Object.entries(brand.colors[group])) {
      core.color[group][name] = { $value: def.hex, $type: 'color', $description: def.role };
      if (!(def.hex.toLowerCase() in hexToCorePath)) {
        hexToCorePath[def.hex.toLowerCase()] = `color.${group}.${name}`;
      }
    }
  }
  for (const [role, f] of Object.entries(brand.typography.fonts)) {
    core.font[role] = { $value: f.family, $type: 'fontFamilies', $description: f.role };
  }
  const weightToName = {};
  for (const [k, v] of Object.entries(brand.typography.weights || {})) {
    core.weight[k] = { $value: String(v), $type: 'fontWeights' };
    if (!(v in weightToName)) weightToName[v] = k;
  }
  for (const s of brand.typography.scale) {
    core.text[s.name] = { $value: `${s.size}px`, $type: 'fontSizes', $description: s.use };
    core.leading[s.name] = { $value: `${Math.round(s.line_height * 100)}%`, $type: 'lineHeights' };
  }
  for (const [k, v] of Object.entries(brand.typography.letter_spacing || {})) {
    core.tracking[k] = { $value: v, $type: 'letterSpacing' };
  }
  for (const [k, v] of Object.entries({ ...(brand.layout.spacing || {}), ...(brand.layout.semantic_spacing || {}) })) {
    core.spacing[k] = { $value: `${v}px`, $type: 'spacing' };
  }
  for (const [k, v] of Object.entries({ ...(brand.layout.radii || {}), ...(brand.layout.named_radii || {}) })) {
    core.radius[k] = { $value: `${v}px`, $type: 'borderRadius' };
  }
  for (const [k, v] of Object.entries(brand.depth.shadows || {})) {
    const layers = parseShadow(v, k);
    if (!layers) continue;
    const ts = layers.map((l) => ({
      x: l.offsetX, y: l.offsetY, blur: l.blur, spread: l.spread,
      color: l.color, type: l.inset ? 'innerShadow' : 'dropShadow',
    }));
    core.shadow[k] = { $value: ts.length === 1 ? ts[0] : ts, $type: 'boxShadow' };
  }
  for (const [k, v] of Object.entries(brand.responsive.breakpoints || {})) {
    core.breakpoint[k] = { $value: `${v}px`, $type: 'dimension' };
  }

  // — semantic.json: surfaces + selection, aliased into core where possible —
  const semantic = { surface: {}, selection: {} };
  const aliasOrRaw = (hex) => {
    const p = hexToCorePath[String(hex).toLowerCase()];
    return p ? `{${p}}` : hex;
  };
  for (const [name, def] of Object.entries(brand.surfaces || {})) {
    semantic.surface[name] = { $value: aliasOrRaw(def.value), $type: 'color', $description: def.role };
  }
  if (brand.colors.selection) {
    semantic.selection.text = { $value: aliasOrRaw(brand.colors.selection.text), $type: 'color' };
    semantic.selection.background = { $value: aliasOrRaw(brand.colors.selection.background), $type: 'color' };
  }

  // — typography.json: composite text styles → Figma text styles —
  const typography = { 'text-style': {} };
  for (const s of brand.typography.scale) {
    // First font role whose family matches the step's font.
    const fontRole = Object.keys(brand.typography.fonts)
      .find((r) => brand.typography.fonts[r].family === s.font);
    if (!fontRole) throw new Error(`type step "${s.name}": font "${s.font}" is not in typography.fonts`);
    const weightName = weightToName[s.weight];
    const value = {
      fontFamily: `{font.${fontRole}}`,
      fontWeight: weightName ? `{weight.${weightName}}` : String(s.weight),
      fontSize: `{text.${s.name}}`,
      lineHeight: `{leading.${s.name}}`,
    };
    const trackingRef = trackingForStep(s.name, brand.typography.letter_spacing || {});
    if (trackingRef) value.letterSpacing = trackingRef;
    typography['text-style'][s.name] = { $value: value, $type: 'typography', $description: s.use };
  }

  // — self-check: every {ref} must resolve across the merged sets —
  const merged = { ...core, ...semantic, ...typography };
  const resolve = (ref) => ref.slice(1, -1).split('.').reduce((o, k) => (o ? o[k] : undefined), merged);
  const scan = (node, where) => {
    if (typeof node === 'string') {
      for (const m of node.match(/\{[^}]+\}/g) || []) {
        if (resolve(m) === undefined) throw new Error(`unresolved token reference ${m} at ${where}`);
      }
    } else if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) scan(v, `${where}.${k}`);
    }
  };
  scan(merged, '$');

  // — write the folder —
  ensureDir(FIGMA_TOKENS_DIR);
  const write = (file, obj) =>
    fs.writeFileSync(path.join(FIGMA_TOKENS_DIR, file), JSON.stringify(obj, null, 2) + '\n');
  write('core.json', core);
  write('semantic.json', semantic);
  write('typography.json', typography);
  write('$metadata.json', { tokenSetOrder: ['core', 'semantic', 'typography'] });
  write('$themes.json', [
    {
      id: BRAND_ID,
      name: brand.meta.name,
      selectedTokenSets: { core: 'enabled', semantic: 'enabled', typography: 'enabled' },
    },
  ]);
}

// ─── Site build: copy site/template/* → docs/* with content swaps ────────────
//
// We don't blow away the docs folder entirely (must preserve CNAME + generated
// design files dropped there). We copy the template tree, and inject a tokens
// CSS link into every HTML file's <head> so site styles can reference the
// brand tokens via CSS custom properties.

const TOKENS_LINK = '<link rel="stylesheet" href="/tokens.css">';
const OVERRIDES_LINK = '<link rel="stylesheet" href="/site-overrides.css">';
const SWAP_RUNTIME_TAG = '<script defer src="/swap-runtime.js"></script>';

function transformHtml(filePath, buf, brand, content) {
  let html = buf.toString();

  // Drop ONLY the analytics beacon (phones home, not needed for menu).
  // We KEEP the main hydration bundle, modulepreloads, and hydrate attribute
  // because they drive the original Cipherly mobile menu drawer + other
  // interactive bits. If hydration re-fetches Cipherly content and clobbers
  // our swaps, we narrow this further. For now: minimum strip.
  html = html.replace(/<script[^>]*src="https:\/\/events\.framer\.com\/script"[^>]*><\/script>/g, '');
  // Drop the framer search index meta tag (points to Cipherly's content)
  html = html.replace(/<meta[^>]*name="framer-search-index"[^>]*\/?>/g, '');

  // Insert tokens.css link if not present
  if (!html.includes('href="/tokens.css"')) {
    if (html.includes('</head>')) {
      html = html.replace('</head>', `  ${TOKENS_LINK}\n</head>`);
    }
  }
  // Insert site-overrides.css link if not present (after tokens.css)
  if (!html.includes('href="/site-overrides.css"')) {
    if (html.includes('</head>')) {
      html = html.replace('</head>', `  ${OVERRIDES_LINK}\n</head>`);
    }
  }
  // Insert swap-runtime.js if not present. Re-applies content swaps to the
  // live DOM after Framer's hydration bundle re-renders the page with
  // upstream Cipherly content.
  if (!html.includes('src="/swap-runtime.js"')) {
    if (html.includes('</head>')) {
      html = html.replace('</head>', `  ${SWAP_RUNTIME_TAG}\n</head>`);
    }
  }

  // ─── Content swaps from content.yaml ─────────────────────────────────────
  // Apply global swaps to every page, then page-specific swaps based on which
  // directory the file is in.
  if (content) {
    // Global swaps
    if (Array.isArray(content.global)) {
      html = applySwaps(html, content.global);
    }

    // Determine which page section applies based on parent directory
    const normalized = filePath.replace(/\\/g, '/');
    const tplPrefix = TEMPLATE_DIR.replace(/\\/g, '/');
    const rel = normalized.startsWith(tplPrefix)
      ? normalized.slice(tplPrefix.length).replace(/^\/+/, '')
      : normalized;
    const parts = rel.split('/');
    const pageKey = parts.length > 1 ? parts[0] : 'index';

    if (content.pages && content.pages[pageKey]) {
      const pageContent = content.pages[pageKey];
      if (Array.isArray(pageContent.text)) {
        html = applySwaps(html, pageContent.text);
      }
    }

    // Image swaps (URL-level, applied globally)
    if (content.images && Array.isArray(content.images.swaps)) {
      html = applySwaps(html, content.images.swaps);
    }
  }

  return html;
}

function buildSite(brand, content) {
  if (!fs.existsSync(TEMPLATE_DIR)) {
    console.log('  (no site/template/ — skipping site build)');
    return;
  }

  // Preserve CNAME if present
  const cnamePath = path.join(DOCS_DIR, 'CNAME');
  let cname = null;
  if (fs.existsSync(cnamePath)) {
    cname = fs.readFileSync(cnamePath);
  }

  // Wipe docs/ (will be regenerated). Keep the dir itself.
  ensureDir(DOCS_DIR);
  rmDirContents(DOCS_DIR);

  // Copy template → docs with HTML transform
  copyDir(TEMPLATE_DIR, DOCS_DIR, (filePath, buf) => {
    if (filePath.endsWith('.html')) return transformHtml(filePath, buf, brand, content);
    return buf;
  });

  // Sub-brand overlay: brands/<name>/site/* replaces/adds files on top of the
  // shared template (its own photos, logos, zips, favicon). HTML is never
  // overlaid — content.yaml swaps are the only way page text changes.
  if (OVERLAY_DIR && fs.existsSync(OVERLAY_DIR)) copyDir(OVERLAY_DIR, DOCS_DIR);

  // Restore CNAME (only the live Toldwell site has a domain)
  if (cname) fs.writeFileSync(cnamePath, cname);
  else if (BRAND_ID === 'toldwell') fs.writeFileSync(cnamePath, 'brand.toldwell.com\n');
}

// Drop the design files (and the hand-edited overrides) into docs/ so they're
// served by Pages alongside the site.
function copyDesignFilesToSite() {
  ensureDir(DOCS_DIR);
  for (const f of [DESIGN_MD, TOKENS_CSS, TAILWIND_CSS, TOKENS_JSON, OVERRIDES_CSS]) {
    if (fs.existsSync(f)) {
      fs.copyFileSync(f, path.join(DOCS_DIR, path.basename(f)));
    }
  }
}

// Copy self-hosted font files (assets/fonts/) into docs/fonts/ so the site can
// load Belwe (and any other custom faces) at /fonts/<family>/<file>.woff2.
// Google Fonts (Red Hat Display, Instrument Serif) are pulled from the CDN
// via @font-face rules in site-overrides.css and don't need copying.
function copyFontsToSite() {
  if (!fs.existsSync(FONTS_DIR)) return;
  ensureDir(DOCS_FONTS_DIR);
  copyDir(FONTS_DIR, DOCS_FONTS_DIR);
}

// Emit swaps.json (machine-readable copy of content.yaml swap rules) and
// copy swap-runtime.js into docs/. The runtime fetches swaps.json on every
// page load and re-applies content swaps to the live DOM after Framer's
// hydration bundle has rendered.
function emitSwapRuntime(content) {
  if (!content) return;
  ensureDir(DOCS_DIR);
  fs.writeFileSync(
    path.join(DOCS_DIR, 'swaps.json'),
    JSON.stringify(content, null, 2)
  );
  if (fs.existsSync(SWAP_RUNTIME_JS)) {
    fs.copyFileSync(SWAP_RUNTIME_JS, path.join(DOCS_DIR, 'swap-runtime.js'));
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  let brands = ['toldwell'];
  if (args.includes('--all')) {
    const dir = path.join(REPO_ROOT, 'brands');
    const subs = fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'brand.yaml')))
      : [];
    brands = ['toldwell', ...subs];
  } else if (args.includes('--brand')) {
    brands = [args[args.indexOf('--brand') + 1]];
  }
  for (const b of brands) {
    configure(b);
    buildBrand();
  }
}

function buildBrand() {
  console.log(`Brand build: ${BRAND_ID}`);
  console.log('────────────────────');
  console.log('Loading brand.yaml...');
  const brand = loadBrand();

  console.log('Loading content.yaml...');
  const content = loadContent();
  const swapCount = (content.global || []).length
    + Object.values(content.pages || {}).reduce((sum, p) => sum + (p.text || []).length, 0)
    + (content.images?.swaps || []).length;
  console.log(`  (${swapCount} swap rules)`);

  console.log('Emitting design files at repo root:');

  fs.writeFileSync(DESIGN_MD, emitDesignMd(brand));
  console.log('  ✓ DESIGN.md');

  fs.writeFileSync(TOKENS_CSS, emitTokensCss(brand));
  console.log('  ✓ tokens.css');

  fs.writeFileSync(TAILWIND_CSS, emitTailwindCss(brand));
  console.log('  ✓ tailwind.css');

  fs.writeFileSync(TOKENS_JSON, emitTokensJson(brand));
  console.log('  ✓ tokens.json');

  emitFigmaTokens(brand);
  console.log('  ✓ tokens/ (Tokens Studio sets: core, semantic, typography)');

  console.log('Building brand guide (guide.js)...');
  buildGuide(brand, {
    brandId: BRAND_ID,
    root: ROOT,
    guideDir: GUIDE_DIR,
    assetsDir: fs.existsSync(ASSETS_DIR) ? ASSETS_DIR : null,
    tokensCSS: TOKENS_CSS,
    tailwindCSS: TAILWIND_CSS,
    tokensJSON: TOKENS_JSON,
    designMD: DESIGN_MD,
  });

  if (BRAND_ID !== 'toldwell' && !fs.existsSync(CONTENT_FILE)) {
    console.log('  (no content.yaml — skipping the Cipherly site; see guide/ for the generated guide)');
    console.log('');
    console.log('Done.');
    return;
  }
  console.log('Building site (site/template → docs/)...');
  buildSite(brand, content);
  copyDesignFilesToSite();
  copyFontsToSite();
  emitSwapRuntime(content);
  console.log('  ✓ docs/');

  console.log('');
  console.log('Done.');
}

main();
