# Cloudborne Companion Character System

Five selectable themes share one Cloudborne balance state machine. They are
visual appearances, not five separate model-vendor integrations.

| Theme | Locked visual | Runtime asset | Primary colors |
|---|---|---|---|
| GPT | white-haired purple-eyed dragon girl | `src/assets/characters/gpt/idle.png` | `#C9B8EE`, `#5A477D` |
| Claude | coral-orange jellyfish girl | `src/assets/characters/claude/idle.png` | `#F39A82`, `#A84F3F` |
| Gemini | deep blue-purple cat girl | `src/assets/characters/gemini/idle.png` | `#5266DA`, `#252B61` |
| DeepSeek | blue-white whale girl | `src/assets/characters/deepseek/idle.png` | `#7FA2D9`, `#2D4779` |
| Grok | black-feather raven girl | `src/assets/characters/grok/idle.png` | `#74728B`, `#24222D` |

## Asset contract

- Each supplied three-view sheet contributes its left/front figure only.
- Runtime assets are one `1024x1024` RGBA `idle.png` per theme.
- The transparent canvas uses the same bottom baseline and safe margins so
  character switching does not cause visible jumping.
- The processing is offline and deterministic: no AI regeneration, upscaling,
  logo correction, or brand-detail cleanup.
- All five current assets are Cloudborne-generated and recorded as
  `usage: public-distribution` with `release_eligible: true`.
- The app has no CSS-drawn character fallback; every card, preview, and pet
  window renders the real supplied image.

## Shared states

- `idle`: breathing loop and current balance
- `refreshing`: account snapshot is loading
- `happy`: healthy balance or successful refresh
- `low_balance`: balance crossed the local threshold
- `offline`: latest request failed and cached data remains visible
- `sleeping`: reduced activity after idle time

The six states reuse the same idle art. CSS animation, filter, status dots,
speech bubbles, and balance UI express state so the project does not generate
separate images or alter the supplied character artwork.

## Brand and release boundary

The themes are clearly labeled model references, not official model clients or
endorsements. The asset status only records Cloudborne's own right to display
these files publicly and, after separate confirmation, use them in an official
Cloudborne package. This repository currently has no release or DMG/EXE
publishing workflow and grants no third-party copying, redistribution, or brand
rights.
