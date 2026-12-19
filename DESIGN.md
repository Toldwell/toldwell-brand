---
version: alpha
name: Toldwell
description: Good stories, told well.
omitted:
  - section: motion
    reason: No motion tokens defined for this brand yet.
---

# Toldwell

> A video studio crafting work that holds meaning, creates impact, and stands the test of time.
>
> Generated from `brand.yaml` — do not edit directly.

## Overview

**Nearly achromatic. Gold held in reserve. Story before style.**

Toldwell makes work that lasts. The design should feel the same — calm where others are loud, considered where others are fast, durable where others are disposable.

- **Mood:** Reverent, deliberate, story-driven
- **Density:** comfortable
- **Shape language:** Pill-rounded for actions (100px), softly rounded surfaces (40px), generous whitespace. Sharp edges only when intentional.
- **Depth:** Subtle inset shadows on cards. Pressed/etched feel rather than elevated. Floating drop shadows feel synthetic — Toldwell prefers the weight of substance.

## Colors

### Brand

- **toldwell-gold** `#F3CC92` — Primary accent. Reserved for moments that deserve warmth — hero punctuation, key CTAs, accent surfaces. Used sparingly; that's what gives it meaning.

### Accent

- **toldwell-gold-soft** `#F8E0BB` — Tinted gold backgrounds, subtle accent fills, hover states on light surfaces
- **toldwell-gold-deep** `#D9A85F` — Hover/pressed state for gold CTAs

### Neutrals

- **toldwell-dark** `#1B1B1C` — Primary text, dark surfaces, footer, navigation. Toldwell's near-black — neutral charcoal with the faintest warm undertone. Pure black is reserved for overlays and special cases.
- **pure-black** `#000000` — Hard black for overlay scrims, max-contrast situations, video letterboxing
- **pure-black-75** `#000000BF` — 75% black overlay for video poster gradients and scrim effects
- **mid-gray** `#6B6B6B` — Secondary text, muted captions, dividers on dark surfaces
- **surface-light** `#F2F2F2` — Section surfaces, content containers on light pages
- **bone** `#FFFFFF` — Page canvas, light text on dark backgrounds, card surfaces

### Semantic

- **success** `#3D8A5F` — Form success state, positive confirmation
- **warning** `#D9A85F` — Warning state — intentionally aligns with toldwell-gold-deep
- **error** `#B5453A` — Form error state, destructive action
- **info** `#4A6B8A` — Informational notice, neutral system status

### Surfaces

Semantic surface tokens — the name describes the role, not the appearance.

- **canvas** `#FFFFFF` — Default page background
- **card** `#F2F2F2` — Card / section surface, slightly recessed against canvas
- **dark-stage** `#1B1B1C` — Dark hero sections, footers, full-bleed cinematic blocks. The most common alternative canvas to white.
- **black-stage** `#000000` — Pure black — reserved for video letterboxing, overlay scrims, max-contrast moments
- **accent-stage** `#F3CC92` — Gold full-bleed sections. Used rarely, for moments that should feel warm and chosen.

```yaml
colors:
  brand:
    toldwell-gold: "#F3CC92"
  accent:
    toldwell-gold-soft: "#F8E0BB"
    toldwell-gold-deep: "#D9A85F"
  neutrals:
    toldwell-dark: "#1B1B1C"
    pure-black: "#000000"
    pure-black-75: "#000000BF"
    mid-gray: "#6B6B6B"
    surface-light: "#F2F2F2"
    bone: "#FFFFFF"
  semantic:
    success: "#3D8A5F"
    warning: "#D9A85F"
    error: "#B5453A"
    info: "#4A6B8A"
  surface: "{colors.surface.canvas}"
  selection:
    text: "#FFFFFF"
    background: "#1B1B1C"
  primary: "{colors.neutrals.toldwell-dark}"
  secondary: "{colors.neutrals.mid-gray}"
  tertiary: "{colors.brand.toldwell-gold}"
  neutral: "{colors.neutrals.surface-light}"
  on-surface: "{colors.neutrals.toldwell-dark}"
  error: "{colors.semantic.error}"
```

## Typography

- **Belwe** (display; Regular (400), Medium (500), Bold (700), Italic) — Hero headlines, display text, named brand moments. Belwe gives Toldwell its distinctive warm serif character — the editorial weight of a film title card.
- **Instrument Serif** (editorial; Regular (400), Italic (400)) — Editorial accent. Used sparingly for emphasis, pull quotes, and italic display moments where the curl of the italic does the work — e.g. 'Stories worth telling, told well.' Belwe carries the brand weight; Instrument Serif carries the brand grace.
- **Red Hat Display** (body; 400, 500, 600, 700, 900) — Headings, subheadings, body text, UI elements. The clean sans-serif partner — modern, readable, gets out of the way.

- **Scale (body):** Major Third (1.25) from 12px base
- **Scale (display):** Editorial — Belwe sizes are chosen for cinematic impact, not a ratio

| Token | Use |
|-------|-----|
| `display-xxl` | Hero splash text |
| `display-xl` | Large hero headlines |
| `display-lg` | Section hero text |
| `display-md` | Feature headlines |
| `display-sm` | Secondary headlines |
| `h1` | Page titles |
| `h2` | Section titles |
| `h3` | Subsection titles |
| `h4` | Card titles, feature headers |
| `h5` | Small section headers |
| `body-lg` | Lead paragraphs |
| `body-md` | Standard body text |
| `body-sm` | Compact body text |
| `caption` | Captions, labels, tags, buttons |
| `micro` | Fine print, metadata |

```yaml
typography:
  display-xxl:
    fontFamily: Belwe
    fontSize: 215px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-1.5px"
  display-xl:
    fontFamily: Belwe
    fontSize: 120px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-1px"
  display-lg:
    fontFamily: Belwe
    fontSize: 100px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-1px"
  display-md:
    fontFamily: Belwe
    fontSize: 92px
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-1px"
  display-sm:
    fontFamily: Belwe
    fontSize: 70px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-1px"
  h1:
    fontFamily: Red Hat Display
    fontSize: 48px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.8px"
  h2:
    fontFamily: Red Hat Display
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.8px"
  h3:
    fontFamily: Red Hat Display
    fontSize: 30px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.8px"
  h4:
    fontFamily: Red Hat Display
    fontSize: 26px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "-0.8px"
  h5:
    fontFamily: Red Hat Display
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "-0.8px"
  body-lg:
    fontFamily: Red Hat Display
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.4px"
  body-md:
    fontFamily: Red Hat Display
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "-0.4px"
  body-sm:
    fontFamily: Red Hat Display
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "-0.4px"
  caption:
    fontFamily: Red Hat Display
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.4px
  micro:
    fontFamily: Red Hat Display
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "-0.5px"
```

## Layout

Base unit 4px, max content width 1200px, comfortable density.

**Breakpoints:** mobile 390px · tablet 768px · desktop 1200px · wide 1440px

Display text scales dramatically between breakpoints. Mobile gets simplified hero treatment, desktop gets full editorial weight.

```yaml
spacing:
  s4: 4px
  s8: 8px
  s12: 12px
  s16: 16px
  s20: 20px
  s24: 24px
  s32: 32px
  s40: 40px
  s48: 48px
  s64: 64px
  s80: 80px
  s96: 96px
  s128: 128px
  semantic:
    section-gap: 80px
    card-padding: 32px
    element-gap: 8px
```

## Elevation & Depth

Toldwell uses inset shadows for surfaces — pressed, not floating. Drop shadows reserved for focus rings only. The aesthetic is substance, not lift.

- **none:** `none`
- **inset-card:** `rgba(0, 0, 0, 0.18) 0.3px 0.6px 0.67px -1.25px inset, rgba(0, 0, 0, 0.16) 1.14px 2.29px 2.56px -2.5px inset, rgba(0, 0, 0, 0.063) 5px 10px 11.18px -3.75px inset`
- **inset-card-deep:** `rgba(0, 0, 0, 0.22) 0.5px 1px 1.5px -1.5px inset, rgba(0, 0, 0, 0.18) 2px 4px 5px -2.5px inset, rgba(0, 0, 0, 0.08) 7px 14px 16px -4px inset`
- **focus-ring:** `0 0 0 3px rgba(243, 204, 146, 0.4)`

## Shapes

Pill-rounded for actions (100px), softly rounded surfaces (40px), generous whitespace. Sharp edges only when intentional.

```yaml
rounded:
  none: 0px
  md: 40px
  pill: 100px
  full: 9999px
  component:
    buttons: 100px
    tags: 100px
    pill: 100px
    cards: 40px
    feature: 40px
    inputs: 40px
```

## Voice & Content Strategy

**Personality:** Reverent, Considered, Story-driven, Earnest, Crafted.

**Tone spectrum (0-10):** formal 5 · playful 3 · technical 4 · emotional 8

- **cta style:** Direct, declarative, low-noise. 'Let's get to work.' / 'Watch our showreel.' / 'View our deck.' / 'Work with us.' Short, action-oriented, never salesy.
- **headline style:** Two-beat declarative phrases. 'Good stories, told well.' 'Stories that inspire. Stories that matter.' 'Video that lasts.' Em-dashes for emphasis.
- **error style:** Friendly, direct — never blame the user. Plain language.

**Signature phrases:**

- "Good stories, told well."
- "Stories worth telling, told well."
- "Stories that inspire. Stories that matter."
- "Video that lasts."
- "Together, we can make something meaningful."
- "Good stories deserve to be told."
- "Let's get to work."

**Avoid:**

- Corporate buzzwords ('synergy', 'leverage', 'best-in-class')
- Hype language ('mind-blowing', 'next-level', 'game-changing')
- Filmmaking jargon in client-facing copy
- Passive voice
- Anything that prizes speed over substance

## Components

Component tokens reference the palette, type scale and radii above. `-hover` keys are the hover state of the same component.

```yaml
components:
  button-primary:
    backgroundColor: "{colors.neutrals.toldwell-dark}"
    textColor: "{colors.neutrals.bone}"
    rounded: "{rounded.pill}"
    padding: 12px 24px
    typography: "{typography.caption}"
  button-primary-hover:
    backgroundColor: "#3A3230"
  button-accent:
    backgroundColor: "{colors.brand.toldwell-gold}"
    textColor: "{colors.neutrals.toldwell-dark}"
    rounded: "{rounded.pill}"
    padding: 12px 24px
    typography: "{typography.caption}"
  button-accent-hover:
    backgroundColor: "{colors.accent.toldwell-gold-deep}"
  button-ghost:
    textColor: "{colors.neutrals.toldwell-dark}"
    rounded: "{rounded.pill}"
    padding: 12px 24px
  card-default:
    backgroundColor: "{colors.neutrals.surface-light}"
    rounded: "{rounded.md}"
    padding: 32px
  card-feature:
    backgroundColor: "{colors.neutrals.bone}"
    rounded: "{rounded.md}"
    padding: 32px
  tag:
    rounded: "{rounded.pill}"
    padding: 5px 15px
    backgroundColor: "{colors.neutrals.surface-light}"
    textColor: "{colors.neutrals.toldwell-dark}"
    typography: "{typography.caption}"
```

## Do's and Don'ts

- Do: Use Belwe for hero / display text — it carries the brand voice
- Do: Use Red Hat Display for everything else
- Do: Use Toldwell Dark (#1B1B1C) instead of pure black — pure black is reserved for video overlays
- Do: Hold the gold (#F3CC92) in reserve — for CTAs, key punctuation, deliberate warmth
- Do: Maintain generous whitespace — let the work breathe
- Do: Pill-shaped buttons (100px) and softly-rounded cards (40px)
- Do: Use inset shadows on cards, not drop shadows
- Don't use pure black (#000000) for text or surfaces — that's for video letterboxing only
- Don't use drop shadows — Toldwell surfaces are pressed, not floating
- Don't introduce colors outside the palette
- Don't use Belwe for body text — display only
- Don't field gold across full sections without a reason — it loses meaning when overused
- Don't use sharp corners except when intentional
- Don't make interactive elements rectangular — always pill-shaped

## Brand Narrative

- **what we are:** A video studio partnering with agencies, brands, and leaders to create films and narratives that stick.
- **what we do:** We are storytellers and filmmakers crafting videos that go beyond the noise — work that holds meaning, creates impact, and stands the test of time.
- **what we reject:** Fleeting content. Fast churn. Style without substance. Work designed only for the demands of social media and fast marketing.
- **belief:** Every brand and leader has a story worth telling well. We long to create meaningful work that outlasts all those involved in its creation.
- **audience:** Agencies, brands, and leaders pursuing a greater mission.
- **promise:** Stories that inspire. Stories that matter.

## Principles

- **Story First:** Every design and creative decision serves the narrative. If it doesn't help tell the story, remove it.
- **Make It Last:** We craft work meant to outlive the moment that prompted it. Durability over disposability, always.
- **Hold the Gold:** The accent is reserved. A single warm note across an otherwise neutral score is what makes it sing. Same goes for any element of style — restraint creates meaning.
- **Talent Density:** Small, expert crews of 5-25 over large impersonal ones. Closer collaboration, faster decisions, no wasted craft.
- **Substance Before Style:** Beautiful work that isn't true to the brief is a failure. Truth first, then polish.
- **Breathe:** Generous whitespace. Let work and visuals command attention without clutter.

## Agent Quick Reference

- primary: `#1B1B1C`
- accent: `#F3CC92`
- canvas: `#FFFFFF`
- surface-card: `#F2F2F2`
- display_font: `Belwe`
- body_font: `Red Hat Display`
- button_radius: `100px`
- card_radius: `40px`
- base_spacing: `4px`
- type_ratio: `Major Third (1.25) from 12px`

### Ready-to-use prompts

- Build a Toldwell hero section: dark canvas (#1B1B1C), Belwe display headline 'Good stories, told well.', Red Hat Display sub-tagline, single warm-gold (#F3CC92) CTA pill button. Generous whitespace. No drop shadows.
- Create a portfolio grid of video case studies: light canvas, F2F2F2 card surfaces with 40px radius and inset shadows, Belwe project titles, Red Hat Display body. Pill-shaped tags for category.
- Design a dark footer (#1B1B1C) with Red Hat Display, sub-100% opacity socials list (Instagram + LinkedIn + YouTube), gold pill CTA 'Let's make something meaningful', email hello@toldwell.com.
- Editorial film case study layout: white canvas, Belwe display title, em-dash heavy body copy, hold gold for the closing 'Watch the film' CTA only.

---

*Generated from `brand.yaml` by `build.js`. Edit the yaml, not this file.*
