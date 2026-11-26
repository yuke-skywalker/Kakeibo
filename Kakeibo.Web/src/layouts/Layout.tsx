import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Avatar, Box, Divider, IconButton, Menu, MenuItem, ListItemIcon, ListItemText,
} from '@mui/material'
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined'
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined'
import TuneIcon from '@mui/icons-material/TuneOutlined'
import RuleIcon from '@mui/icons-material/RuleOutlined'
import CategoryIcon from '@mui/icons-material/CategoryOutlined'
import BarChartIcon from '@mui/icons-material/BarChartOutlined'
import SettingsIcon from '@mui/icons-material/SettingsOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import { useAuth } from '../auth/AuthContext'
import CommandPalette from '../components/CommandPalette'

function initialsFor(user: { firstName?: string | null; lastName?: string | null; displayName?: string; email?: string } | null): string {
  if (!user) return '?'
  const first = (user.firstName ?? '').trim()
  const last = (user.lastName ?? '').trim()
  if (first || last) return ((first[0] ?? '') + (last[0] ?? '')).toUpperCase() || '?'
  const name = (user.displayName ?? '').trim()
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean)
    return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase()
  }
  const email = (user.email ?? '').trim()
  return email[0]?.toUpperCase() ?? '?'
}

const navItems: { to: string; label: string; icon: React.ReactNode; end?: boolean }[] = [
  { to: '/', label: 'Dashboard', icon: <DashboardIcon fontSize="small" />, end: true },
  { to: '/expenses', label: 'Expenses', icon: <ReceiptIcon fontSize="small" /> },
  { to: '/reconcile', label: 'Reconcile', icon: <TuneIcon fontSize="small" /> },
  { to: '/rules', label: 'Category rules', icon: <RuleIcon fontSize="small" /> },
  { to: '/categories', label: 'Categories', icon: <CategoryIcon fontSize="small" /> },
  { to: '/reports', label: 'Reports', icon: <BarChartIcon fontSize="small" /> },
  { to: '/settings', label: 'Settings', icon: <SettingsIcon fontSize="small" /> },
]

const linkBase: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '8px 12px',
  borderRadius: 8,
  textDecoration: 'none',
  fontSize: 14,
  color: 'var(--sidebar-text)',
  transition: 'background-color 120ms, color 120ms',
}

export default function Layout({ children }: { children: ReactNode }) {
  const { isAuthenticated, signout, user } = useAuth()
  const navigate = useNavigate()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)

  function handleSignout() {
    signout()
    navigate('/login', { replace: true })
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <style>{`
        .kakeibo-nav a { outline: none; }
        .kakeibo-nav a:focus-visible { box-shadow: 0 0 0 2px #93c5fd; }
        .kakeibo-nav a:hover { background-color: var(--sidebar-hover); color: var(--sidebar-hover-text); }
        .kakeibo-nav a.active { background-color: var(--sidebar-active); color: var(--sidebar-active-text); font-weight: 500; }
      `}</style>
      <aside style={{ width: 240, padding: '1rem', display: 'flex', flexDirection: 'column', minHeight: 0, flexShrink: 0, backgroundColor: 'var(--sidebar-bg)' }}>
        <div className="logo" style={{ fontWeight: 700, fontSize: 18, marginBottom: '1.25rem', padding: '0 12px' }}>Kakeibo</div>
        <nav className="kakeibo-nav" style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, overflowY: 'auto', minHeight: 0 }}>
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              style={linkBase}
              className={({ isActive }) => isActive ? 'active' : ''}
            >
              <span style={{ display: 'flex', alignItems: 'center' }}>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        {isAuthenticated && (
          <>
            <Divider sx={{ my: 1 }} />
            <IconButton
              onClick={e => setAnchorEl(e.currentTarget)}
              aria-label="Account menu"
              sx={{
                alignSelf: 'stretch',
                p: 1,
                borderRadius: 2,
                gap: 1,
                justifyContent: 'flex-start',
                color: 'text.primary',
                '&:hover': { backgroundColor: 'var(--sidebar-hover)' },
              }}
            >
              <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 14 }}>
                {initialsFor(user)}
              </Avatar>
              <Box component="span" sx={{ fontSize: 14, color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.displayName || user?.email || 'Account'}
              </Box>
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
              transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
            >
              <MenuItem onClick={() => { setAnchorEl(null); navigate('/settings') }}>
                <ListItemIcon><SettingsIcon fontSize="small" /></ListItemIcon>
                <ListItemText primary="Settings" />
              </MenuItem>
              <MenuItem onClick={() => { setAnchorEl(null); handleSignout() }}>
                <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
                <ListItemText primary="Sign out" />
              </MenuItem>
            </Menu>
          </>
        )}
      </aside>

      <main style={{ flex: 1, padding: '1rem', overflowY: 'auto' }}>
        <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
          {children}
        </div>
      </main>

      <CommandPalette />
    </div>
  )
}
