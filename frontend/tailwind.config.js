/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'var(--color-paper)',
        'paper-2': 'var(--color-paper-2)',
        'paper-3': 'var(--color-paper-3)',
        surface: 'var(--color-surface)',
        ink: 'var(--color-ink)',
        'ink-2': 'var(--color-ink-2)',
        muted: 'var(--color-muted)',
        rule: 'var(--color-rule)',
        'rule-strong': 'var(--color-rule-strong)',
        line: 'var(--color-rule)',
        accent: 'var(--color-accent)',
        'accent-deep': 'var(--color-accent-deep)',
        'accent-soft': 'var(--color-accent-soft)',
        'accent-soft-ink': 'var(--color-accent-soft-ink)',
        'accent-soft-rule': 'var(--color-accent-soft-rule)',
        'accent-ink': 'var(--color-accent-ink)',
        focus: 'var(--color-focus)',
        brand: {
          DEFAULT: 'var(--color-accent)',
          hover: 'var(--color-accent-deep)',
          soft: 'var(--color-accent-soft)'
        },
        ok: {
          DEFAULT: 'var(--color-ok)',
          soft: 'var(--color-ok-soft)',
          rule: 'var(--color-ok-rule)',
          ink: 'var(--color-ok-ink)'
        },
        warn: {
          DEFAULT: 'var(--color-warn)',
          soft: 'var(--color-warn-soft)',
          rule: 'var(--color-warn-rule)',
          ink: 'var(--color-warn-ink)'
        },
        danger: {
          DEFAULT: 'var(--color-danger)',
          soft: 'var(--color-danger-soft)',
          rule: 'var(--color-danger-rule)',
          ink: 'var(--color-danger-ink)'
        },
        scrim: 'var(--color-scrim)'
      },
      fontFamily: {
        display: 'var(--font-display)',
        sans: 'var(--font-body)',
        body: 'var(--font-body)',
        mono: 'var(--font-outlier)'
      },
      borderRadius: {
        card: 'var(--radius-card)',
        input: 'var(--radius-input)',
        pill: 'var(--radius-pill)'
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        lift: 'var(--shadow-lift)'
      }
    }
  },
  plugins: []
}
