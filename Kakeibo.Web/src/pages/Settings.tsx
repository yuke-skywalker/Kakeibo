import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert, Autocomplete, Box, Button, Checkbox, Chip, Divider, Paper, Skeleton, Stack, TextField,
  ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import { apiFetch, ApiError } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { useAppTheme } from '../theme/ThemeContext'
import LightModeIcon from '@mui/icons-material/LightModeOutlined'
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined'
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightnessOutlined'

type CategoryInfo = {
  name: string
  isExcludedFromReports: boolean
}

const STORAGE_KEY = 'kakeibo:dashboardPieCategories'

export function loadPieCategoryFilter(userKey: string | null): string[] | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:${userKey ?? 'anon'}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

function savePieCategoryFilter(userKey: string | null, values: string[] | null) {
  const key = `${STORAGE_KEY}:${userKey ?? 'anon'}`
  if (values === null) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(values))
}

export default function Settings() {
  const { user, refreshUser } = useAuth()
  const { mode, setMode } = useAppTheme()
  const userKey = user?.email ?? null

  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const [pieSelection, setPieSelection] = useState<string[]>([])
  const [pieEnabled, setPieEnabled] = useState<boolean>(false)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [savingName, setSavingName] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const cats = await apiFetch<CategoryInfo[]>('/api/categories/stats')
      const available = cats.filter(c => !c.isExcludedFromReports).map(c => c.name).sort()
      setCategories(available)
      const saved = loadPieCategoryFilter(userKey)
      if (saved === null) {
        setPieEnabled(false)
        setPieSelection(available)
      } else {
        setPieEnabled(true)
        setPieSelection(saved.filter(c => available.includes(c)))
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load settings')
    } finally {
      setLoading(false)
    }
  }, [userKey])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    setFirstName(user?.firstName ?? '')
    setLastName(user?.lastName ?? '')
  }, [user?.firstName, user?.lastName])

  const nameDirty =
    firstName.trim() !== (user?.firstName ?? '').trim()
    || lastName.trim() !== (user?.lastName ?? '').trim()

  async function saveName() {
    if (!firstName.trim() && !lastName.trim()) { setError('At least one name required.'); return }
    setSavingName(true); setError(null)
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim() }),
      })
      await refreshUser()
      setMessage('Name updated.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update name')
    } finally {
      setSavingName(false)
    }
  }

  async function savePassword() {
    if (!currentPassword || !newPassword) { setError('Current and new password required.'); return }
    if (newPassword.length < 8) { setError('New password must be at least 8 characters.'); return }
    if (newPassword !== confirmPassword) { setError('New password confirmation does not match.'); return }
    setSavingPassword(true); setError(null)
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setMessage('Password changed.')
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('')
    } catch (err) {
      if (err instanceof ApiError) {
        const body = err.body
        const detail = Array.isArray(body)
          ? (body as Array<{ description?: string }>).map(b => b.description).filter(Boolean).join(' ')
          : null
        setError(detail || err.message)
      } else {
        setError('Failed to change password')
      }
    } finally {
      setSavingPassword(false)
    }
  }

  const allSelected = useMemo(
    () => pieEnabled && pieSelection.length === categories.length && categories.length > 0,
    [pieEnabled, pieSelection, categories],
  )

  function savePieSetting() {
    if (!pieEnabled) {
      savePieCategoryFilter(userKey, null)
    } else {
      savePieCategoryFilter(userKey, pieSelection)
    }
    setMessage('Settings saved.')
  }

  if (loading) return (
    <Box sx={{ maxWidth: 640, mx: 'auto' }}>
      <Skeleton variant="text" width={160} height={36} sx={{ mb: 2 }} />
      {Array.from({ length: 3 }).map((_, i) => (
        <Paper key={i} variant="outlined" sx={{ p: 3, mb: 3 }}>
          <Skeleton variant="text" width={180} height={28} />
          <Skeleton variant="rounded" height={44} sx={{ mt: 2, mb: 1 }} />
          <Skeleton variant="rounded" height={44} />
        </Paper>
      ))}
    </Box>
  )

  return (
    <div>
      <Box sx={{ maxWidth: 640, mx: 'auto' }}>
        <h1>Settings</h1>
        {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message}</Alert>}
        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      </Box>

      <Paper variant="outlined" sx={{ p: 3, mb: 3, maxWidth: 640, mx: 'auto' }}>
        <Typography variant="h6">Account</Typography>
        <Divider sx={{ my: 1 }} />
        <Stack spacing={2} sx={{ mt: 2 }}>
          <Box>
            <Typography variant="caption" color="textSecondary">Email</Typography>
            <Typography>{user?.email ?? '—'}</Typography>
          </Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              label="First name"
              value={firstName}
              onChange={e => setFirstName(e.target.value)}
              size="small"
              sx={{ flex: 1, maxWidth: 240 }}
            />
            <TextField
              label="Last name"
              value={lastName}
              onChange={e => setLastName(e.target.value)}
              size="small"
              sx={{ flex: 1, maxWidth: 240 }}
            />
          </Stack>
          <Box>
            <Button
              variant="outlined"
              onClick={saveName}
              disabled={savingName || !nameDirty}
              sx={{ textTransform: 'none' }}
            >
              {savingName ? 'Saving…' : 'Save'}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3, mb: 3, maxWidth: 640, mx: 'auto' }}>
        <Typography variant="h6">Appearance</Typography>
        <Divider sx={{ my: 1 }} />
        <Stack sx={{ mt: 2 }} spacing={1}>
          <Typography variant="body2" color="textSecondary">Theme</Typography>
          <ToggleButtonGroup
            value={mode}
            exclusive
            onChange={(_, v) => { if (v) setMode(v) }}
            size="small"
          >
            <ToggleButton value="light" sx={{ textTransform: 'none', gap: 1 }}>
              <LightModeIcon fontSize="small" /> Light
            </ToggleButton>
            <ToggleButton value="dark" sx={{ textTransform: 'none', gap: 1 }}>
              <DarkModeIcon fontSize="small" /> Dark
            </ToggleButton>
            <ToggleButton value="system" sx={{ textTransform: 'none', gap: 1 }}>
              <SettingsBrightnessIcon fontSize="small" /> System
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3, mb: 3, maxWidth: 640, mx: 'auto' }}>
        <Typography variant="h6">Change password</Typography>
        <Divider sx={{ my: 1 }} />
        <Stack spacing={2} sx={{ mt: 2, maxWidth: 400 }}>
          <TextField
            label="Current password"
            type="password"
            value={currentPassword}
            onChange={e => setCurrentPassword(e.target.value)}
            size="small"
            autoComplete="current-password"
          />
          <TextField
            label="New password"
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            size="small"
            autoComplete="new-password"
            helperText="At least 8 characters."
          />
          <TextField
            label="Confirm new password"
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            size="small"
            autoComplete="new-password"
          />
          <Box>
            <Button
              variant="outlined"
              onClick={savePassword}
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              sx={{ textTransform: 'none' }}
            >
              {savingPassword ? 'Saving…' : 'Change password'}
            </Button>
          </Box>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3, maxWidth: 640, mx: 'auto' }}>
        <Typography variant="h6">Dashboard pie chart</Typography>
        <Divider sx={{ my: 1 }} />
        <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
          By default the dashboard pie shows every non-hidden category. Enable a custom list below to focus on just the ones you care about.
        </Typography>

        <Stack spacing={2} sx={{ mt: 2 }}>
          <Stack direction="row" spacing={1}>
            <Button
              variant={pieEnabled ? 'outlined' : 'contained'}
              onClick={() => setPieEnabled(false)}
              sx={{ textTransform: 'none' }}
            >
              All categories
            </Button>
            <Button
              variant={pieEnabled ? 'contained' : 'outlined'}
              onClick={() => { setPieEnabled(true); if (pieSelection.length === 0) setPieSelection(categories) }}
              sx={{ textTransform: 'none' }}
            >
              Custom list
            </Button>
          </Stack>

          {pieEnabled && (
            <Autocomplete
              multiple
              disableCloseOnSelect
              size="small"
              options={categories}
              value={pieSelection}
              onChange={(_, v) => setPieSelection(v)}
              sx={{ maxWidth: 560 }}
              renderInput={(params) => <TextField {...params} label={`Pie chart categories (${pieSelection.length}/${categories.length})`} />}
              renderOption={(props, option, { selected }) => {
                const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key?: React.Key }
                return (
                  <li key={key} {...rest}>
                    <Checkbox
                      icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
                      checkedIcon={<CheckBoxIcon fontSize="small" />}
                      size="small"
                      style={{ marginRight: 8 }}
                      checked={selected}
                    />
                    {option}
                  </li>
                )
              }}
              renderTags={(value, getTagProps) => {
                if (allSelected) return [<Chip key="all" variant="outlined" label="All" size="small" />]
                if (value.length > 5) return [<Chip key="many" variant="outlined" label={`${value.length} selected`} size="small" />]
                return value.map((option, index) => (
                  <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
                ))
              }}
            />
          )}

          <Box>
            <Button variant="contained" onClick={savePieSetting} sx={{ textTransform: 'none' }}>
              Save
            </Button>
          </Box>
        </Stack>
      </Paper>
    </div>
  )
}
