---
name: "Cadência"
description: "Editorial sheet-music studio design system combining warm parchment surfaces, forest teal focus states, and crisp typographic hierarchy for chord charts and piano voicings."
---

## Overview

**Cadência** is a web studio for musicians, arrangers, and keyboardists who write, study, and transpose lead sheets in Real Book bar-grid notation while inspecting voicings and inversions on an interactive piano. The aesthetic is **Warm Editorial Sheet-Music**: tactile paper-like surfaces, crisp 1px structural barlines, high-legibility chord symbols, and restrained forest-teal accents that highlight the active measure without visual noise.

## Colors

The palette pairs a **Warm Parchment** paper ground with **Forest Teal** (`#005147` / `#0F6B5E`) for active measures, primary actions, and pressed piano keys, plus **Terracotta** (`#A23E18`) for section markers, altered tensions, and custom chord indicators.

- **Primary & Primary Container:** Marks the active chord cell, playhead, and selected piano voicing.
- **Secondary:** Highlights custom chords, repeat markers, and editorial tags.
- **Surfaces:** Layered warm parchment tones distinguish the app shell, chart paper, and piano/dictionary inspector without heavy drop shadows.

```yaml
colors:
  light:
    primary: "#005147"
    on-primary: "#FFFFFF"
    primary-container: "#0F6B5E"
    on-primary-container: "#FFFFFF"
    secondary: "#A23E18"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDBCF"
    on-secondary-container: "#5C1900"
    tertiary: "#723625"
    on-tertiary: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8F3"
    on-background: "#181C1B"
    surface: "#FAF8F3"
    on-surface: "#181C1B"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3EFE6"
    surface-container: "#EBE6DA"
    surface-container-high: "#E2DDD0"
    surface-container-highest: "#D8D2C4"
    on-surface-variant: "#3F4946"
    outline: "#6B7472"
    outline-variant: "#C8C2B4"
  dark:
    primary: "#86D5C5"
    on-primary: "#003730"
    primary-container: "#0F6B5E"
    on-primary-container: "#99E8D8"
    secondary: "#FFB59C"
    on-secondary: "#5C1900"
    secondary-container: "#852A03"
    on-secondary-container: "#FFA080"
    tertiary: "#FFB5A0"
    on-tertiary: "#552010"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#101413"
    on-background: "#E0E3E1"
    surface: "#101413"
    on-surface: "#E0E3E1"
    surface-container-lowest: "#0B0F0E"
    surface-container-low: "#181C1B"
    surface-container: "#1C201F"
    surface-container-high: "#272B2A"
    surface-container-highest: "#313634"
    on-surface-variant: "#BEC9C5"
    outline: "#889390"
    outline-variant: "#3F4946"
```

## Typography

**Bitter** brings editorial Real Book warmth to song titles and section headers. **Instrument Sans** powers all chord symbols, navigation, and inspector controls with clean geometric clarity so `Δ7`, `ø7`, `♭9`, and `#11` remain unmistakable at a glance. **Spline Sans Mono** renders BPM, time signatures, interval formulas, and MIDI/note badges in `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Bitter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Bitter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Bitter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop uses a **Two-Column Split Studio** inside a `1280px`+ workspace: a 60% left column for the editable 4-column bar-grid lead sheet and measure builder toolbar, and a 40% right column for the sticky interactive piano keyboard (voicings & inversions) paired with the tabbed Chord Dictionary & Custom Chord Builder. On smaller viewports, the two columns stack vertically. Every spacing step is a multiple of `4px`.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on **tonal parchment layers** and **1px hairline borders** (`outline-variant`), rather than heavy drop shadows. The chord sheet sits on `surface-container-lowest` (`#FFFFFF`) over the `background` (`#FAF8F3`) studio canvas, while the piano keybed uses subtle tactile key-edge borders to separate white and black keys cleanly.

## Shapes

**Soft Sheet** geometry: `10px` radius on studio panels and sheet cards, `6px` on buttons, inputs, and chord cells, and `9999px` pills for voicing selectors and section tags.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 10px
  lg: 14px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate like pressing a piano key. Chord selection, voicing switching, and barline toggles respond in `100ms`, while panels and modal drawers enter smoothly in `220ms` with deceleration easing.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Language:** Português brasileiro (pt-BR), using authentic musical terminology (*cifra*, *compasso*, *tonalidade*, *andamento*, *abertura / voicing*, *inversão*, *acorde personalizado*, *dicionário*).
- **Tone:** Direto, claro e musical — sem jargões de marketing.
- **Action Labels:** Verbos claros indicando o resultado (*Adicionar acorde*, *Salvar cifra*, *Transpor*, *Criar acorde personalizado*).
- **Numbers:** Andamento (`BPM`), fórmula de compasso (`3/4`, `4/4`) e intervalos (`1 - 3 - 5 - 7`) usam `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
