# Design: Sistem Pencatatan & Penjadwalan Akademik Cabang

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen
- Theme: Dose
- Axes: light/grotesk-sans/chromatic-green · posture: committed

## Tokens
`tokens.css` is the source of truth. The roles:
```css
:root {
  --color-paper: oklch(97.6% 0.011 88); --color-paper-2: oklch(95.8% 0.016 155); --color-paper-3: oklch(92.4% 0.026 158);
  --color-surface: oklch(99.2% 0.005 88);
  --color-ink: oklch(21% 0.025 170); --color-ink-2: oklch(31% 0.02 170); --color-muted: oklch(43.5% 0.024 165); --color-rule: oklch(86.5% 0.02 145);
  --color-accent: oklch(43.5% 0.118 160); --color-accent-deep: oklch(36.5% 0.105 162); --color-accent-soft: oklch(90.5% 0.062 160); --color-accent-ink: oklch(99% 0.006 160); --color-focus: oklch(43% 0.13 160);
  --color-ok: oklch(43.5% 0.115 160); --color-warn: oklch(49% 0.112 72); --color-danger: oklch(47% 0.135 28);
  --font-display: "Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Instrument Sans", ui-sans-serif, system-ui, sans-serif;
  --font-outlier: "DM Mono", ui-monospace, monospace;
  --radius-card: 14px; --radius-input: 10px; --radius-pill: 999px; --rule-hair: 1px; --shadow-card: 0 1px 2px oklch(30% 0.03 165 / 0.06), 0 12px 28px -18px oklch(36% 0.06 165 / 0.22);
}
```
The spacing scale, fixed 1.2 app type scale, easings, and durations live in `frontend/src/tokens.css`.

## Controls
- Primary: pharmacy green gradient (`--color-accent` to `--color-accent-deep`) · 10px radius · 36px height · moulded 2px bottom rim
- Secondary: warm paper surface (`--color-surface`) with 1px rule · 10px radius · 36px height
- Inputs: 1px `--color-muted` border · 10px radius · 36px height · inset 2px focus outline

## Motion
- Character: calm · `--dur-micro` 120ms and `--dur-short` 220ms · `transform` and `opacity` only · under reduced motion everything ends at once.

## Variants
- Semantic status tokens (`--color-ok`, `--color-warn`, `--color-danger`) extend Dose's single-green rule for high-stakes academic conflict checks (`HARD_BLOCK` Kebumen, `BUFFER_WARNING`, and under-3x/week compliance alerts).

## Exports
`frontend/src/tokens.css` and `frontend/tailwind.config.js` in this project.
