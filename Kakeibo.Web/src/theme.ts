import { createTheme, alpha, type Theme } from '@mui/material/styles'

export type ThemeMode = 'light' | 'dark'

// Slate (light mode): subtle cool neutral.
const slate = {
  50: '#f8fafc',
  100: '#f1f5f9',
  200: '#e2e8f0',
  300: '#cbd5e1',
  400: '#94a3b8',
  500: '#64748b',
  600: '#475569',
  700: '#334155',
  800: '#1e293b',
  900: '#0f172a',
  950: '#020617',
}

// Zinc (dark mode): pure neutral gray, no color cast — Apple/macOS style.
const zinc = {
  50: '#fafafa',
  100: '#f4f4f5',
  200: '#e4e4e7',
  300: '#d4d4d8',
  400: '#a1a1aa',
  500: '#71717a',
  600: '#52525b',
  700: '#3f3f46',
  800: '#27272a',
  900: '#18181b',
  950: '#09090b',
}


const brand = {
  50: '#eff6ff',
  100: '#dbeafe',
  400: '#60a5fa',
  500: '#3b82f6',
  600: '#2563eb',
  700: '#1d4ed8',
  900: '#1e3a8a',
}

export function createAppTheme(mode: ThemeMode): Theme {
  const isDark = mode === 'dark'
  const scale = isDark ? zinc : slate

  const palette = isDark
    ? {
        mode: 'dark' as const,
        primary: { main: brand[400], light: brand[400], dark: brand[500], contrastText: zinc[950] },
        success: { main: '#10b981', light: '#34d399', dark: '#059669' },
        warning: { main: '#f59e0b', light: '#fbbf24', dark: '#d97706' },
        error: { main: '#f87171', light: '#fca5a5', dark: '#ef4444' },
        info: { main: '#22d3ee' },
        // Apple/macOS-style: neutral near-black background with slightly lighter cards.
        background: { default: zinc[900], paper: zinc[800] },
        text: { primary: zinc[50], secondary: zinc[400], disabled: zinc[500] },
        divider: zinc[700],
        grey: zinc,
      }
    : {
        mode: 'light' as const,
        primary: { main: brand[600], light: brand[500], dark: brand[700], contrastText: '#ffffff' },
        success: { main: '#059669', light: '#10b981', dark: '#047857' },
        warning: { main: '#d97706', light: '#f59e0b', dark: '#b45309' },
        error: { main: '#dc2626', light: '#ef4444', dark: '#b91c1c' },
        info: { main: '#0891b2' },
        background: { default: '#ffffff', paper: '#ffffff' },
        text: { primary: slate[900], secondary: slate[500], disabled: slate[400] },
        divider: slate[200],
        grey: slate,
      }

  const headColor = isDark ? scale[300] : scale[600]
  const headBg = isDark ? scale[800] : scale[50]
  const paperBorder = isDark ? scale[800] : scale[200]
  const inputBg = isDark ? scale[900] : '#ffffff'

  return createTheme({
    palette,
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: `'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`,
      fontSize: 14,
      h1: { fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.25 },
      h2: { fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.015em' },
      h3: { fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.01em' },
      h4: { fontSize: '1.125rem', fontWeight: 600 },
      h5: { fontSize: '1rem', fontWeight: 600 },
      h6: { fontSize: '0.9375rem', fontWeight: 600 },
      subtitle1: { fontWeight: 500 },
      subtitle2: { fontWeight: 500 },
      body1: { fontSize: '0.9375rem' },
      body2: { fontSize: '0.875rem' },
      button: { textTransform: 'none', fontWeight: 500, letterSpacing: 0 },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 8, padding: '6px 14px' },
          containedPrimary: {
            boxShadow: `0 1px 2px ${alpha(brand[900], 0.08)}, 0 0 0 1px ${alpha(brand[900], 0.1)} inset`,
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          outlined: {
            borderColor: paperBorder,
            borderRadius: 10,
            boxShadow: isDark
              ? '0 1px 2px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.02)'
              : '0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 3px rgba(15, 23, 42, 0.03)',
          },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined' },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: 8, backgroundColor: inputBg },
          notchedOutline: { borderColor: paperBorder },
        },
      },
      MuiChip: {
        styleOverrides: { root: { borderRadius: 6 } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: { borderColor: isDark ? scale[800] : scale[100] },
          head: { fontWeight: 600, color: headColor, backgroundColor: headBg },
        },
      },
      MuiAlert: {
        styleOverrides: { root: { borderRadius: 8 } },
      },
      MuiDivider: {
        styleOverrides: { root: { borderColor: paperBorder } },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 12,
            boxShadow: isDark
              ? '0 10px 30px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.04)'
              : '0 10px 30px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.06)',
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 10,
            boxShadow: isDark
              ? '0 8px 24px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.04)'
              : '0 8px 24px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.04)',
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            borderRadius: 10,
            boxShadow: isDark
              ? '0 8px 24px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.04)'
              : '0 8px 24px rgba(15, 23, 42, 0.12), 0 0 0 1px rgba(15, 23, 42, 0.04)',
          },
        },
      },
      MuiLinearProgress: {
        styleOverrides: {
          root: { borderRadius: 999, height: 6 },
          bar: { borderRadius: 999 },
        },
      },
    },
  })
}
