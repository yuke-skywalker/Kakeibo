import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Alert, Box, Button, Divider, Paper, Stack, TextField, Typography,
} from '@mui/material'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../lib/api'

export default function Register() {
  const { register } = useAuth()
  const firstNameRef = useRef<HTMLInputElement | null>(null)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { firstNameRef.current?.focus() }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!firstName.trim() || !email || !password) {
      setError('Please fill in first name, email, and password.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setLoading(true)
    try {
      await register(email.trim(), password, firstName.trim(), lastName.trim())
    } catch (err) {
      if (err instanceof ApiError) {
        const errors = Array.isArray(err.body)
          ? (err.body as Array<{ description?: string }>).map(e => e.description).filter(Boolean).join(' ')
          : null
        setError(errors || err.message)
      } else {
        setError(err instanceof Error ? err.message : 'Registration failed')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', pt: '15vh', px: 2, pb: 2 }}>
      <Paper variant="outlined" sx={{ p: 4, width: '100%', maxWidth: 420 }}>
        <Typography variant="h5" sx={{ mb: 0.5 }}>Create your Kakeibo account</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>Takes 10 seconds.</Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                inputRef={firstNameRef}
                label="First name"
                value={firstName}
                onChange={e => setFirstName(e.target.value)}
                required
                autoComplete="given-name"
                fullWidth
              />
              <TextField
                label="Last name"
                value={lastName}
                onChange={e => setLastName(e.target.value)}
                autoComplete="family-name"
                fullWidth
              />
            </Stack>
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
              fullWidth
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              helperText="At least 8 characters."
              autoComplete="new-password"
              fullWidth
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={loading}
              sx={{ textTransform: 'none', mt: 1 }}
            >
              {loading ? 'Creating account…' : 'Create account'}
            </Button>
          </Stack>
        </Box>

        <Divider sx={{ mt: 3, mb: 2 }} />
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: '#2563eb', textDecoration: 'none' }}>Sign in</Link>
        </Typography>
      </Paper>
    </Box>
  )
}
