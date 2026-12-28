export type ThemeId = 'dose' | 'coral' | 'cobalt' | 'console' | 'dusk'

export const DEFAULT_THEME: ThemeId = 'dose'
export const THEME_STORAGE_KEY = 'spa-theme'

export interface ThemeOption {
  id: ThemeId
  name: string
  mode: 'Terang' | 'Gelap'
  summary: string
  fontsLabel: string
  displayFont: string
  bodyFont: string
  monoFont: string
  preview: {
    paper: string
    surface: string
    ink: string
    muted: string
    rule: string
    accent: string
    accentInk: string
    ok: string
    warn: string
    danger: string
  }
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'dose',
    name: 'Dose',
    mode: 'Terang',
    summary: 'Kertas hangat dengan aksen hijau tenang untuk ritme harian.',
    fontsLabel: 'Schibsted Grotesk · Instrument Sans · DM Mono',
    displayFont: '"Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif',
    bodyFont: '"Instrument Sans", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"DM Mono", ui-monospace, monospace',
    preview: {
      paper: 'oklch(97.6% 0.011 88)',
      surface: 'oklch(99.2% 0.005 88)',
      ink: 'oklch(21% 0.025 170)',
      muted: 'oklch(43.5% 0.024 165)',
      rule: 'oklch(86.5% 0.02 145)',
      accent: 'oklch(43.5% 0.118 160)',
      accentInk: 'oklch(99% 0.006 160)',
      ok: 'oklch(43.5% 0.115 160)',
      warn: 'oklch(49% 0.112 72)',
      danger: 'oklch(47% 0.135 28)'
    }
  },
  {
    id: 'coral',
    name: 'Coral',
    mode: 'Terang',
    summary: 'Nuansa abu hangat seperti dokumen rapi dengan aksen koral.',
    fontsLabel: 'General Sans · Geist Mono',
    displayFont: '"General Sans", ui-sans-serif, system-ui, sans-serif',
    bodyFont: '"General Sans", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"Geist Mono", ui-monospace, monospace',
    preview: {
      paper: 'oklch(96.5% 0.007 60)',
      surface: 'oklch(98.8% 0.0045 80)',
      ink: 'oklch(21% 0.012 38)',
      muted: 'oklch(43% 0.013 45)',
      rule: 'oklch(86.5% 0.009 55)',
      accent: 'oklch(50% 0.165 29)',
      accentInk: 'oklch(99% 0.005 70)',
      ok: 'oklch(42% 0.105 156)',
      warn: 'oklch(48% 0.115 68)',
      danger: 'oklch(47% 0.145 25)'
    }
  },
  {
    id: 'cobalt',
    name: 'Cobalt',
    mode: 'Terang',
    summary: 'Latar putih sejuk presisi dengan tombol tegas biru kobalt.',
    fontsLabel: 'Familjen Grotesk · IBM Plex Sans · JetBrains Mono',
    displayFont: '"Familjen Grotesk", ui-sans-serif, system-ui, sans-serif',
    bodyFont: '"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    preview: {
      paper: 'oklch(97.2% 0.006 250)',
      surface: 'oklch(99.3% 0.003 250)',
      ink: 'oklch(21% 0.028 262)',
      muted: 'oklch(44% 0.018 258)',
      rule: 'oklch(88.5% 0.009 252)',
      accent: 'oklch(48% 0.19 258)',
      accentInk: 'oklch(99% 0.004 250)',
      ok: 'oklch(41% 0.115 158)',
      warn: 'oklch(48% 0.118 70)',
      danger: 'oklch(46% 0.155 24)'
    }
  },
  {
    id: 'console',
    name: 'Console',
    mode: 'Gelap',
    summary: 'Mode gelap grafit datar dengan sorotan amber untuk kerja malam.',
    fontsLabel: 'Host Grotesk · Atkinson Hyperlegible Mono',
    displayFont: '"Host Grotesk", ui-sans-serif, system-ui, sans-serif',
    bodyFont: '"Host Grotesk", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"Atkinson Hyperlegible Mono", ui-monospace, monospace',
    preview: {
      paper: 'oklch(15.5% 0.008 250)',
      surface: 'oklch(18.5% 0.009 250)',
      ink: 'oklch(95% 0.005 250)',
      muted: 'oklch(72% 0.01 250)',
      rule: 'oklch(31% 0.01 250)',
      accent: 'oklch(82% 0.15 80)',
      accentInk: 'oklch(17% 0.035 75)',
      ok: 'oklch(76% 0.14 150)',
      warn: 'oklch(82% 0.14 80)',
      danger: 'oklch(72% 0.16 25)'
    }
  },
  {
    id: 'dusk',
    name: 'Dusk',
    mode: 'Gelap',
    summary: 'Mode gelap slate lembut dengan aksen periwinkle dan aprikot.',
    fontsLabel: 'Wix Madefor Display · Wix Madefor Text',
    displayFont: '"Wix Madefor Display", ui-sans-serif, system-ui, sans-serif',
    bodyFont: '"Wix Madefor Text", ui-sans-serif, system-ui, sans-serif',
    monoFont: '"Wix Madefor Text", ui-sans-serif, system-ui, sans-serif',
    preview: {
      paper: 'oklch(16.5% 0.014 268)',
      surface: 'oklch(19.5% 0.016 268)',
      ink: 'oklch(96% 0.006 75)',
      muted: 'oklch(73% 0.016 262)',
      rule: 'oklch(31% 0.016 266)',
      accent: 'oklch(77% 0.10 274)',
      accentInk: 'oklch(18% 0.035 274)',
      ok: 'oklch(78% 0.095 162)',
      warn: 'oklch(83% 0.095 62)',
      danger: 'oklch(74% 0.135 22)'
    }
  }
]

const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((t) => t.id))

export function normalizeThemeId(raw: unknown): ThemeId {
  if (typeof raw !== 'string') return DEFAULT_THEME
  const cleaned = raw.trim().toLowerCase() as ThemeId
  return VALID_THEME_IDS.has(cleaned) ? cleaned : DEFAULT_THEME
}

export function readStoredTheme(): ThemeId {
  try {
    return normalizeThemeId(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

export function applyTheme(theme: ThemeId): void {
  const safe = normalizeThemeId(theme)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = safe
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, safe)
  } catch {
    // Ignore storage errors in restricted environments.
  }
}
