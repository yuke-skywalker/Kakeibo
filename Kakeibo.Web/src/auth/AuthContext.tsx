import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiFetch } from '../lib/api'

type AuthResponse = { accessToken: string; expiresAt: string }

type UserInfo = { email: string; displayName: string; firstName?: string | null; lastName?: string | null }

type AuthContextValue = {
  token: string | null
  user: UserInfo | null
  isAuthenticated: boolean
  login: (email: string, password: string, remember: boolean) => Promise<void>
  register: (email: string, password: string, firstName: string, lastName: string) => Promise<void>
  signout: () => void
  refreshUser: () => Promise<void>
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
  const [user, setUser] = useState<UserInfo | null>(null)

  useEffect(() => {
    const onStorage = () => setToken(readStoredToken())
    const onSignout = () => { setToken(null); setUser(null) }
    window.addEventListener('storage', onStorage)
    window.addEventListener('kakeibo:signout', onSignout)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('kakeibo:signout', onSignout)
    }
  }, [])

  useEffect(() => {
    if (!token) { setUser(null); return }
    apiFetch<UserInfo>('/api/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
  }, [token])

  const value = useMemo<AuthContextValue>(() => ({
    token,
    user,
    isAuthenticated: !!token,
    login: async (email, password, remember) => {
      const res = await apiFetch<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      storeToken(res.accessToken, remember)
      setToken(res.accessToken)
    },
    register: async (email, password, firstName, lastName) => {
      const res = await apiFetch<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, firstName, lastName }),
      })
      storeToken(res.accessToken, true)
      setToken(res.accessToken)
    },
    signout: () => {
      clearToken()
      setToken(null)
      setUser(null)
    },
    refreshUser: async () => {
      try {
        const u = await apiFetch<UserInfo>('/api/auth/me')
        setUser(u)
      } catch {
        setUser(null)
      }
    },
  }), [token, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
