# Redesign proposal: "quiet instrument" (2026-12-01)

Status: **proposal only**. No app code has changed. The full visual design is the Design canvas
"mathflash redesign" (claude.ai artifact 5YSuo3omjjEvJyRemSWGgk, private to the owner until shared).

## Brief

- The practice area keeps the owner's arrangement: two operand cards on top, the result card below,
  one ring joining them, the operator between the operands and the inverse operator on both sides of the ring.
- No childish or "math app" look. Calm, low-glare, intellectual, minimal. Web and phone.

## Principles

1. The problem is the hero: while a card is up, everything else stays quiet.
2. Time belongs to the learner: show the learner's onset time only; engine delays
   (`captureLagMs`, `recognizerReadyLagMs`, `emptyTryMs`, `lostMs`) are shown apart, in the owner view.
3. Calm ground, sharp figures: fog-gray ground, graphite numerals, night mode for evening practice.
4. Compared only with yourself: bands, personal bests and trend lines; no mascots, stars or leaderboards.

## Tokens (proposed; `figmaPalette.ts` ramps are untouched)

A new palette would sit beside the current one (e.g. `src/theme/quietPalette.ts`) and be mapped to
roles in `colors.ts` behind a switch, so the current look keeps working until the owner decides.

| Role | Day | Night |
|---|---|---|
| ground | `#ECEEEC` fog | `#101315` |
| surface | `#F7F8F7` paper | `#171B1E` |
| card / key | `#FFFFFF` | `#1E2327` |
| ink | `#15191C` graphite | `#E5E8E7` |
| ink 2 | `#474F55` | `#A7AFB3` |
| ink 3 (labels) | `#5C656B` | `#8C959A` |
| `addsub` accent | `#2D5B8A` cobalt | `#8DB2DA` |
| `multdiv` accent | `#94571C` ochre | `#DDA66C` |
| right | `#2F6A4E` moss | `#7FC1A0` |
| missed | `#A33A2C` brick | `#E58C7E` |

Speed-band ramps (fastest to slowest, then "not yet" as an outline):

- `addsub`: `#183A5C #2D5B8A #5E86B1 #97B2CF #C6D4E4 #E4EAF1`
- `multdiv`: `#5A330F #94571C #BE8146 #D9AE7E #ECD3B4 #F6EBDD`
- Missed recently: a small brick dot on the cell, never a color swap.

Type: Space Grotesk (numerals, wordmark, headings), Inter (interface), IBM Plex Mono (times, counts, labels).
Separation stays shadow-only (no borders or gradients on cards and keys). Brand voice stays lowercase; actions stay Title Case.

## Screens on the canvas

| Artboard | Covers (existing or proposed) |
|---|---|
| Design system | principles, color, type, band ramps, constellation anatomy, components |
| Practice, phone, keypad (playable) | `PracticeArea`, `ProblemConstellation`, `NumberPad`, `OperationSelector`, `ControlDashboard`; ring doubles as session progress |
| Practice, phone, voice (night) | voice input, held-interim confirm, onset clock, recent answers |
| Practice, web | keyboard-first entry, number rail for touch, session log side panel |
| Voice states | start sequence, listening, holding, accepted, empty tries, digit-by-digit, lost service, noisy room (proposed) |
| Session timing (owner view) | `SessionPerformanceSheet` redesign: per-card timeline, engine lags, onset spread, export |
| Home, phone / web | `HomeScreen`, `FactMap` (triangular, 45 families), coach nudge, notices, keypad/voice results |
| Session summary | `SummaryScreen` + proposed speed-vs-accuracy chart with target zone |
| Progress report | `ReportScreen` (printable) + proposed skill-check trend chart |
| Learners | `LearnerScreen`: welcome, consent, color, who's practicing |
| Custom practice setup | `SettingsPanel` options + proposed pace, card layouts, voice warm-up |
| Why this works | `WhyScreen` as a five-step walkthrough (proposed tutorial) |
| Free and premium | proposed freemium model from `docs/alpha-testing-prep.md` |

## Not affected

Timing, voice and session logic are design-neutral. Nothing here changes what is recorded or how it is scored.
Animations and layout are not covered by tests; any implementation needs device checks (Safari on iPhone first).
