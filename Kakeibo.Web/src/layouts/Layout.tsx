import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Layout({ children }: { children: ReactNode }) {
  const { isAuthenticated, signout } = useAuth()
  const navigate = useNavigate()

  function handleSignout() {
    signout()
    navigate('/login', { replace: true })
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <aside style={{ width: 240, padding: '1rem', borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column' }}>
        <div className="logo" style={{ fontWeight: 700, marginBottom: '1rem' }}>Kakeibo</div>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/expenses">Expenses</NavLink>
          <NavLink to="/reconcile">Reconcile</NavLink>
          <NavLink to="/rules">Rules</NavLink>
          <NavLink to="/categories">Categories</NavLink>
          <NavLink to="/reports">Reports</NavLink>
        </nav>
        {isAuthenticated && (
          <button
            onClick={handleSignout}
            style={{ background: 'transparent', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', marginTop: 12, color: '#374151' }}
          >
            Sign out
          </button>
        )}
      </aside>

      <main style={{ flex: 1, padding: '1rem', maxWidth: '1080px', margin: '0 auto' }}>
        {children}
      </main>
    </div>
  )
}
