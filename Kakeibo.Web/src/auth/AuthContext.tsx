import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiFetch } from '../lib/api'

type AuthResponse = { accessToken: string; expiresAt: string }

type AuthContextValue = {
  token: string | null
  isAuthenticated: boolean
  login: (email: string, password: string, remember: boolean) => Promise<void>
  register: (email: string, password: string, displayName: string) => Promise<void>
  signout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readStoredToken(): string | null {
  return localStorage.getItem('authToken') ?? sessionStorage.getItem('authToken')
}

function storeToken(token: string, remember: boolean) {
  const target = remember ? localStorage : sessionStorage
  const other = remember ? sessionStorage : localStorage
  target.setItem('authToken', token)
  other.removeItem('authToken')
}

function clearToken() {
  localStorage.removeItem('authToken')
  sessionStorage.removeItem('authToken')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken())

  useEffect(() => {
    const onStorage = () => setToken(readStoredToken())
    const onSignout = () => setToken(null)
    window.addEventListener('storage', onStorage)
    window.addEventListener('kakeibo:signout', onSignout)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('kakeibo:signout', onSignout)
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    token,
    isAuthenticated: !!token,
    login: async (email, password, remember) => {
      const res = await apiFetch<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      storeToken(res.accessToken, remember)
      setToken(res.accessToken)
    },
    register: async (email, password, displayName) => {
      const res = await apiFetch<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName }),
      })
      storeToken(res.accessToken, true)
      setToken(res.accessToken)
    },
    signout: () => {
      clearToken()
      setToken(null)
    },
  }), [token])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
