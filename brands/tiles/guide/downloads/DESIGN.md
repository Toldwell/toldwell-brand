---
version: alpha
name: Tiles
description: Camera control for the set, on iPad, iPhone and Mac.
omitted:
  - section: motion
    reason: No motion tokens defined for this brand yet.
---

# Tiles

> Tiles puts a cinema camera's controls on a page of tiles you lay out yourself, on iPad, iPhone and Mac. Run one camera or several from the same page: on the focus puller's cart, in video village, on a car rig or across a field.
>
> Generated from `brand.yaml` — do not edit directly.

## Overview

**True black. Camera-colored captions. Monospaced numbers. Controls only.**

Every tile represents something the connected camera actually reports. No decorative tiles. No invented values. Confirmation before destructive actions. Controls lock as a safety mode — gray but legible, never invisible.

- **Mood:** Precision-first, instrument-grade, quietly cinematic
- **Density:** compact
- **Shape language:** Continuous corner radius (12 pt, SwiftUI .continuous). Tiles read as keys — each distinct, all cohesive. Tiles are never pills. Borderless by default (Ink look); camera-colored borders optional.
- **Depth:** Tiles sit flat on true black; no drop shadows, no elevation. The grid IS the surface. Engaged states use a fill change, not lift.

## Colors

### Brand

- **tiles-black** `#000000` — App background and chrome. True black, where Toldwell uses near-black #1B1B1C. Ink look.
- **tiles-tile** `#121212` — Tile fill. The faintest lift off black so tiles read on a dark wallpaper.
- **tiles-text** `#F5F5F5` — Primary value text. Slightly off-white for comfort against true black.

### Semantic

- **recording** `#FF453B` — REC ring, STOP fill, status dot recording, battery/media warning. Never used for anything else.
- **timecode** `#F5F5F5` — Timecode value, status dot connected, PillToggle 'on' tint, link-on button. In Ink: same as text.
- **engaged** `#4D4D4D` — Whole-tile fill when a ToggleTile is on (False Color, Zebra, Clean Feed, etc.). Distinct from recording red and from camera slot colors.
- **locked** `#FACC1A` — Controls-locked state: Lock tile fill, top-bar padlock. Yellow in every look. User-overridable via Settings → Appearance.
- **needle** `#F5F5F5` — Shutter dial needle. Blue in Outline.
- **secondary-text** `#8F8F8F` — Disabled values, chevrons, inactive pill text, captions in Outline. Muted but still legible.
- **accent** `#F5F5F5` — Selected page tab and its text background. In Ink: white tab, black text.

### Controls

- **control** `#262626` — Segmented control track, pill background, camera-switcher chip
- **control-selected** `#4D4D4D` — Active segment inside MiniSegmented
- **dial-ring** `#333333` — Shutter dial ring
- **dial-tick** `#808080` — Shutter dial ticks
- **track** `#2B2B2B` — Slider track background (Kelvin, tint, iris)
- **rec-fill** `#000000` — Unlit REC button's fill (inside its red ring)

### Camera-slot-colors

- **slot-red** `#ED4742` — Camera A (default first camera)
- **slot-blue** `#2B80FA` — Camera B
- **slot-yellow** `#FACC1A` — Camera C
- **slot-green** `#3DCC57` — Camera D
- **slot-orange** `#FA8F29` — Camera E
- **slot-purple** `#A86BF2` — Camera F
- **slot-teal** `#38C7CC` — Camera G
- **slot-pink** `#FA619E` — Camera H

### Appearance-custom

- **daylight-tile** `#FFFFFF` — Custom tile (daylight preset)
- **daylight-background** `#000000` — Custom background (daylight preset)
- **daylight-text** `#000000` — Custom text (daylight preset)

### Surfaces

Semantic surface tokens — the name describes the role, not the appearance.

- **dashboard** `#000000` — App background and safe-area fill. True black.
- **chrome** `#000000` — Top bar, edit bar. Same black as the background in Ink.
- **tile** `#121212` — Every tile's fill. Near-black, distinct from background.
- **sheet** `#1C1C1E` — Settings, Add Camera, Control API, LUT import — always .dark regardless of Appearance picks.

```yaml
colors:
  brand:
    tiles-black: "#000000"
    tiles-tile: "#121212"
    tiles-text: "#F5F5F5"
  semantic:
    recording: "#FF453B"
    timecode: "#F5F5F5"
    engaged: "#4D4D4D"
    locked: "#FACC1A"
    needle: "#F5F5F5"
    secondary-text: "#8F8F8F"
    accent: "#F5F5F5"
  controls:
    control: "#262626"
    control-selected: "#4D4D4D"
    dial-ring: "#333333"
    dial-tick: "#808080"
    track: "#2B2B2B"
    rec-fill: "#000000"
  camera-slot-colors:
    slot-red: "#ED4742"
    slot-blue: "#2B80FA"
    slot-yellow: "#FACC1A"
    slot-green: "#3DCC57"
    slot-orange: "#FA8F29"
    slot-purple: "#A86BF2"
    slot-teal: "#38C7CC"
    slot-pink: "#FA619E"
  appearance-custom:
    daylight-tile: "#FFFFFF"
    daylight-background: "#000000"
    daylight-text: "#000000"
  surface: "{colors.surface.dashboard}"
  selection:
    text: "#000000"
    background: "#F5F5F5"
  primary: "{colors.brand.tiles-text}"
  secondary: "{colors.semantic.secondary-text}"
  tertiary: "{colors.semantic.recording}"
  neutral: "{colors.brand.tiles-tile}"
  on-surface: "{colors.brand.tiles-text}"
  error: "{colors.semantic.recording}"
```

## Typography

- **SF Pro** (ui; 600, 700, 800) — Everything in the app: values, captions, readouts, buttons. Tabular digits keep columns steady on set. No brand or custom fonts.
- **SF Mono** (mono; 600, 700) — Values in the legacy Outline look only. Not the shipped default since 2026-10-15.

- **Scale (body):** No modular scale — fixed sizes for chrome, tile values sized from tile height

| Token | Use |
|-------|-----|
| `value-text-max` | Text values (codec, bitrate, LUT name, clip) — fixed cap |
| `button-label` | Single-button tile labels (False Color, Lock) |
| `readout` | Values beside captions, clip count |
| `segment` | Segmented control options |
| `button-label-short` | Short button labels |
| `caption` | Tile captions, badges, chips — uppercase |
| `chevron` | ⌄ (menu) and › (window) glyphs |

```yaml
typography:
  value-text-max:
    fontFamily: SF Pro
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
  button-label:
    fontFamily: SF Pro
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0px
  readout:
    fontFamily: SF Pro
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0px
  segment:
    fontFamily: SF Pro
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0px
  button-label-short:
    fontFamily: SF Pro
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0px
  caption:
    fontFamily: SF Pro
    fontSize: 10px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 1.4px
  chevron:
    fontFamily: SF Pro
    fontSize: 10px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0px
```

## Layout

Base unit undefinedpx, max content width undefinedpx, compact density.

**Breakpoints:** compact-width 500px · wide-min-width 480px · iphone-portrait 393px · ipad-mini-portrait 744px · ipad-pro-11 1194px · mac 980px

Tiles has two distinct layout modes: phone pager (one camera at a time, horizontal swipe) and multi-camera grid. Portrait and landscape keep separate tile arrangements. The app carries breakpoint logic in GridMetrics and LayoutTemplates — not CSS media queries.

```yaml
spacing:
  tile-gap: 6px
  tile-gap-outline: 8px
  tile-inset: 10px
  tile-inset-v: 7px
  column-gap: 20px
  dashboard-padding: 16px
  caption-height: 14px
  caption-gap: 3px
```

## Elevation & Depth

Tiles has no drop shadows anywhere. No elevation. No blur-backdrop cards. Engaged states communicate via fill change (tile-toggle-engaged). Ink is intentionally flat on black — the grid IS the surface. This is the opposite of Toldwell's web inset-card shadow treatment.

- **none:** `none`

## Shapes

Continuous corner radius (12 pt, SwiftUI .continuous). Tiles read as keys — each distinct, all cohesive. Tiles are never pills. Borderless by default (Ink look); camera-colored borders optional.

```yaml
rounded:
  tile: 12px
  tile-outline: 9px
  none: 0px
```

## Voice & Content Strategy

**Personality:** Precise, Tool-first, On-set fluent, Reliable, Unobtrusive.

**Tone spectrum (0-10):** formal 5 · playful 1 · technical 9 · emotional 3

- **cta style:** Imperative, specific, camera-vocabulary. 'Add Camera', 'Record All', 'Copy Activity Log'. Never salesy.
- **value style:** Show exactly what the camera reports. '—' when unknown. Units are the camera's own (°, mm, dB, EI).
- **error style:** Direct, never alarming. 'No cameras found' not 'Error connecting'. Paste the activity log.
- **confirmation style:** Ask before a change that restarts the camera, switches its shooting mode or overwrites a saved look. Exposure and monitoring changes: immediate.

**Avoid:**

- Consumer camera vocabulary (not 'your camera', but specific model names)
- Optimistic UI language ('Connecting...' — Tiles dims and waits)
- Jargon that obscures what a tile does
- Any language that sounds like a consumer photo app

## Components

Component tokens reference the palette, type scale and radii above. `-hover` keys are the hover state of the same component.

```yaml
components:
  tile-standby:
    backgroundColor: "{colors.brand.tiles-tile}"
    textColor: "{colors.brand.tiles-text}"
    rounded: "{rounded.tile}"
    padding: 7px 10px
  tile-rec-button-rolling:
    backgroundColor: "{colors.semantic.recording}"
    textColor: "{colors.appearance-custom.daylight-tile}"
    rounded: 9999px
  tile-rec-button-standby:
    backgroundColor: "{colors.brand.tiles-black}"
    textColor: "{colors.semantic.recording}"
    rounded: 9999px
  tile-engaged:
    backgroundColor: "{colors.semantic.engaged}"
    textColor: "{colors.brand.tiles-text}"
    rounded: "{rounded.tile}"
  tile-lock:
    backgroundColor: "{colors.semantic.locked}"
    textColor: "{colors.brand.tiles-black}"
    rounded: "{rounded.tile}"
  control-segmented:
    backgroundColor: "{colors.controls.control}"
    textColor: "{colors.brand.tiles-text}"
    height: 34px
    typography: "{typography.readout}"
  control-segmented-selected:
    backgroundColor: "{colors.semantic.engaged}"
    textColor: "{colors.brand.tiles-text}"
  control-slider-track:
    backgroundColor: "{colors.controls.track}"
    height: 4px
  badge-rec-failed:
    backgroundColor: "#FF9F0A"
    textColor: "{colors.appearance-custom.daylight-tile}"
    typography: "{typography.caption}"
  detail-disabled_opacity: {}
  detail-locked_opacity: {}
  detail-caption_row_height: {}
  detail-caption_gap: {}
  detail-shutter_needle_width: {}
  detail-pill_toggle_heights: {}
  detail-round_icon_button: {}
  detail-bar_button: {}
  detail-sf_symbols: {}
```

## Do's and Don'ts

- Do: Use true black (#000000) as the app background — unlike Toldwell.com, which reserves pure black for video overlays
- Do: Use the tile fill (#121212, white 0.07) for all tiles — not pure black, not white
- Do: Use camera slot colors only for captions and badge text — never as tile fills or large backgrounds
- Do: Use recording red (#FF453B) only for REC states — it means exactly one thing
- Do: Use the continuous corner radius (.continuous SwiftUI modifier) — not simple rounded corners
- Do: Show a value as '—' when the camera hasn't reported it — never invent a value
- Do: Show tiles at opacity 0.28 when disabled (camera doesn't report that property)
- Do: Show controls at opacity 0.55 when the page is locked. Readouts (timecode, battery, latency), a rolling STOP and the Lock tile stay at full brightness
- Do: Every tile caption: uppercase, 10pt bold, tracking 1.4
- Do: Use SF Pro with monospacedDigit for all values — steady columns are essential on set
- Do: Use the engaged fill (#4D4D4D) for whole-tile toggles that are ON — not blue, not green
- Do: Yellow (#FACC1A) for the locked/Lock tile — it's the one safety signal
- Don't use Belwe, Instrument Serif or Red Hat Display — these are Toldwell web fonts, not applicable in a native app
- Don't use Toldwell gold (#F3CC92) in the app UI — it appears nowhere in Tiles
- Don't add decorative tiles or placeholder tiles — controls only, what the camera reports
- Don't use drop shadows or elevation — Tiles is flat
- Don't use the system ColorPicker (UIColorPickerViewController) — it has come up empty on iPad; use ColourPickerPanel
- Don't clip or overlap tile content — go to one-line mode or drop least-essential parts instead
- Don't use the recording red (#FF453B) for anything except REC/STOP states and battery/media warnings
- Don't use the Outline look as a reference for new design — Ink is the shipped default since 2026-10-15
- Don't use sheets with the page's custom colors — sheets always use the standard look (.dark)
- Don't use 44pt HIG minimum for small in-tile controls — information density is intentional, documented tradeoff

## Brand Narrative

- **what it is:** A native camera-control dashboard for cinema cameras. iPad, iPhone and Mac. The tool you hold while the camera rolls.
- **who uses it:** Focus pullers, DITs, DPs, and video village operators. Anyone who needs to reach a camera without walking to it.
- **what it does:** Puts every camera's controls (exposure, REC, LUTs, monitoring, playback) on a page of tiles laid out for the job. One camera or several. Over the network, USB-C, Bluetooth, or a Wi-Fi HaLow mesh.
- **what it never does:** Formats, erases, or initializes a camera's media. No code for it, anywhere.
- **belief:** A connected camera should behave exactly as a camera at arm's reach does. No invented values. No lag-induced mistakes.
- **audience:** [object Object]
- **promise:** The camera's own confirmation. Its own controls. As if you were standing at it.
- **parent brand connection:** Tiles is made by Toldwell. Its App Store page and support site carry the Toldwell name. The Toldwell brand's production credibility (Chick-fil-A, Coca-Cola, Whiteboard clients) is the credential behind it.

## Principles

- **Controls Only:** Every tile represents something the connected camera actually reports. No decorative tiles, no status-only tiles that look like controls, no placeholders.
- **Never Optimistic:** A control dims (opacity 0.28) and stops accepting touches the moment the camera stops reporting that property. Gray = read-only or unavailable.
- **No Invented Values:** If the camera hasn't reported, the value shows '—'. Never fill in what the camera didn't say.
- **Confirmation Before Destructive:** The app asks first when a change restarts the camera, switches its shooting mode or overwrites a saved look. Exposure and monitoring changes apply immediately.
- **Lock is Legible:** Locked controls gray to 0.55 opacity, and readouts keep full brightness. Every value stays legible, so a locked page reads as locked, not broken.
- **One System for Variation:** Everything a tile can look like comes from size, style and options, and nothing else. No numbers inside a single tile file.
- **Built for Long Links:** Small requests, latency readout on every page, cameras that reconnect by themselves. The app is designed for a mesh hop across a set, not ideal Wi-Fi.

## Agent Quick Reference

- background: `#000000`
- tile_fill: `#121212`
- primary_text: `#F5F5F5`
- secondary_text: `#8F8F8F`
- recording_red: `#FF453B`
- engaged_fill: `#4D4D4D`
- locked_yellow: `#FACC1A`
- tile_radius: `12pt continuous`
- tile_gap: `6pt`
- caption_font: `SF Pro 10pt bold, uppercase, tracking 1.4`
- value_font: `SF Pro bold monospacedDigit, size from tile height`
- display_font: `none — no brand display font in the app`

### Ready-to-use prompts

- Design a Tiles-style dashboard tile: true black background, #121212 tile fill, 12pt continuous radius, uppercase 10pt bold SF Pro caption in camera's slot color (e.g. red #ED4742), bold monospacedDigit value in #F5F5F5. No border, no shadow.
- Show a REC tile while recording: the tile stays #121212 with a filled #FF453B circle centered in it, 'STOP' inside in white heavy SF Pro. Standby: the same circle with black fill, a red ring and 'REC' in red.
- Design a ToggleTile (e.g. False Color) engaged: #4D4D4D fill, semibold SF Pro 15pt white label centered. Same shape as a standard tile.
- Tiles on set UI: portrait iPhone, 2-column narrow grid, 6pt gaps, true black background. Identity strip (timecode + latency) across top, then ND, Shutter Dial, ISO, WB, REC.

---

*Generated from `brand.yaml` by `build.js`. Edit the yaml, not this file.*
