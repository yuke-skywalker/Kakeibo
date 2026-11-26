import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined'
import ReceiptIcon from '@mui/icons-material/ReceiptLongOutlined'
import TuneIcon from '@mui/icons-material/TuneOutlined'
import RuleIcon from '@mui/icons-material/RuleOutlined'
import CategoryIcon from '@mui/icons-material/CategoryOutlined'
import BarChartIcon from '@mui/icons-material/BarChartOutlined'
import SettingsIcon from '@mui/icons-material/SettingsOutlined'
import LightModeIcon from '@mui/icons-material/LightModeOutlined'
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined'
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightnessOutlined'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import LogoutIcon from '@mui/icons-material/Logout'
import { useAuth } from '../auth/AuthContext'
import { useAppTheme } from '../theme/ThemeContext'
import { apiFetch, ApiError } from '../lib/api'
import './CommandPalette.css'

export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { signout, isAuthenticated } = useAuth()
  const { setMode } = useAppTheme()

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(v => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const run = useCallback((fn: () => void | Promise<void>) => {
    setOpen(false)
    Promise.resolve(fn()).catch(() => { /* swallow; action-level UI handles errors */ })
  }, [])

  if (!isAuthenticated) return null

  async function recategorise() {
    try {
      await apiFetch('/api/expenses/recategorize', { method: 'POST' })
    } catch (err) {
      if (!(err instanceof ApiError)) throw err
    }
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Command palette"
      className="kakeibo-cmdk"
    >
      <Command.Input placeholder="Type a command or page…" />
      <Command.List>
        <Command.Empty>No results.</Command.Empty>

        <Command.Group heading="Navigate">
          <Command.Item onSelect={() => run(() => navigate('/'))}>
            <DashboardIcon fontSize="small" /> Dashboard
          </Command.Item>
          <Command.Item onSelect={() => run(() => navigate('/expenses'))}>
            <ReceiptIcon fontSize="small" /> Expenses
          </Command.Item>
          <Command.Item onSelect={() => run(() => navigate('/reconcile'))}>
            <TuneIcon fontSize="small" /> Reconcile
          </Command.Item>
          <Command.Item onSelect={() => run(() => navigate('/rules'))}>
            <RuleIcon fontSize="small" /> Category rules
          </Command.Item>
          <Command.Item onSelect={() => run(() => navigate('/categories'))}>
            <CategoryIcon fontSize="small" /> Categories
          </Command.Item>
          <Command.Item onSelect={() => run(() => navigate('/reports'))}>
            <BarChartIcon fontSize="small" /> Reports
          </Command.Item>
          <Command.Item onSelect={() => run(() => navigate('/settings'))}>
            <SettingsIcon fontSize="small" /> Settings
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Actions">
          <Command.Item onSelect={() => run(recategorise)}>
            <AutoAwesomeIcon fontSize="small" /> Re-categorise all transactions
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Theme">
          <Command.Item onSelect={() => run(() => setMode('light'))}>
            <LightModeIcon fontSize="small" /> Light mode
          </Command.Item>
          <Command.Item onSelect={() => run(() => setMode('dark'))}>
            <DarkModeIcon fontSize="small" /> Dark mode
          </Command.Item>
          <Command.Item onSelect={() => run(() => setMode('system'))}>
            <SettingsBrightnessIcon fontSize="small" /> Match system
          </Command.Item>
        </Command.Group>

        <Command.Group heading="Account">
          <Command.Item onSelect={() => run(() => { signout(); navigate('/login', { replace: true }) })}>
            <LogoutIcon fontSize="small" /> Sign out
          </Command.Item>
        </Command.Group>
      </Command.List>

      <div className="kakeibo-cmdk-footer">
        <kbd>↑↓</kbd> navigate <kbd>↵</kbd> select <kbd>esc</kbd> close
      </div>
    </Command.Dialog>
  )
}
