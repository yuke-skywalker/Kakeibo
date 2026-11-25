import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { SnackbarProvider } from 'notistack'
import { createAppTheme, type ThemeMode } from '../theme'

type Mode = ThemeMode | 'system'

type ThemeContextValue = {
  mode: Mode
  resolvedMode: ThemeMode
  setMode: (next: Mode) => void
}

const STORAGE_KEY = 'kakeibo:themeMode'
const ThemeContext = createContext<ThemeContextValue | null>(null)

function readStoredMode(): Mode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
  } catch {
    // ignore
  }
  return 'system'
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined'
    && !!window.matchMedia
    && window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<Mode>(() => readStoredMode())
  const [systemDark, setSystemDark] = useState<boolean>(() => systemPrefersDark())

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const setMode = useCallback((next: Mode) => {
    setModeState(next)
    try { localStorage.setItem(STORAGE_KEY, next) } catch { /* ignore */ }
  }, [])

  const resolvedMode: ThemeMode = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode
  const theme = useMemo(() => createAppTheme(resolvedMode), [resolvedMode])

  useEffect(() => {
    document.documentElement.style.colorScheme = resolvedMode
    document.documentElement.setAttribute('data-theme', resolvedMode)
  }, [resolvedMode])

  const value = useMemo(() => ({ mode, resolvedMode, setMode }), [mode, resolvedMode, setMode])

  return (
    <ThemeContext.Provider value={value}>
      <MuiThemeProvider theme={theme}>
        <CssBaseline />
        <SnackbarProvider
          maxSnack={3}
          autoHideDuration={3500}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          preventDuplicate
        >
          {children}
        </SnackbarProvider>
      </MuiThemeProvider>
    </ThemeContext.Provider>
  )
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useAppTheme must be used within AppThemeProvider')
  return ctx
}
