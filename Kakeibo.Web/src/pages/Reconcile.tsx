import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  Paper, Stack, TextField, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material'
import { Link } from 'react-router-dom'
import SaveIcon from '@mui/icons-material/Save'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import AddIcon from '@mui/icons-material/Add'
import { apiFetch, ApiError } from '../lib/api'

type Expense = {
  id: number
  date: string
  category: string
  amount: number
  description: string | null
}

type Rule = {
  id: number
  pattern: string
  category: string
  createdAt: string
}

const nzd = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' })

function suggestPattern(description: string | null): string {
  if (!description) return '(no merchant)'
  const skipPrefixes = [
    'EFT-POS', 'EFTPOS', 'EFT POS',
    'VISA', 'MASTERCARD', 'CREDIT CARD', 'VISA PURCHASE',
    'DIRECT DEBIT', 'DIRECT CREDIT', 'DD', 'DC',
    'AUTOMATIC PAYMENT', 'AP', 'STANDING ORDER',
    'TRANSFER', 'PAYMENT',
    'CASH WITHDRAWAL', 'ATM', 'WITHDRAWAL',
    'FEE', 'INTEREST',
    'DEBIT', 'CREDIT',
  ]
  const parts = description.split(' | ').map(p => p.trim()).filter(Boolean)
  const merchant = parts.find(p => {
    if (p.includes('****')) return false // masked card numbers
    if (/^[\d\s\-*]+$/.test(p)) return false // mostly digits/dashes
    const up = p.toUpperCase()
    return !skipPrefixes.some(s => up === s || up.startsWith(s + ' '))
  }) ?? ''
  if (!merchant) return '(no merchant)'
  return merchant.split(/\s+/).slice(0, 3).join(' ')
}

type Group = {
  pattern: string
  rows: Expense[]
  patternInput: string
  categoryInput: string
  saving: boolean
}

export default function Reconcile() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [rules, setRules] = useState<Rule[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [groups, setGroups] = useState<Group[]>([])
  const [search, setSearch] = useState('')
  const [recategorizing, setRecategorizing] = useState(false)
  const [categories, setCategories] = useState<string[]>([])
  const [addingRule, setAddingRule] = useState(false)
  const [newPattern, setNewPattern] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [addSaving, setAddSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [exp, ruleList, cats] = await Promise.all([
        apiFetch<Expense[]>('/api/expenses'),
        apiFetch<Rule[]>('/api/rules'),
        apiFetch<string[]>('/api/categories'),
      ])
      setExpenses(exp)
      setRules(ruleList)
      setCategories(cats)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const uncategorised = useMemo(() => expenses.filter(e => e.category === 'Uncategorized'), [expenses])

  useEffect(() => {
    const map = new Map<string, Expense[]>()
    for (const e of uncategorised) {
      const key = suggestPattern(e.description)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(e)
    }
    const sorted = [...map.entries()].sort((a, b) => b[1].length - a[1].length)
    setGroups(sorted.map(([pattern, rows]) => ({
      pattern,
      rows,
      patternInput: pattern,
      categoryInput: '',
      saving: false,
    })))
  }, [uncategorised])

  const existingCategories = categories

  async function saveGroup(index: number) {
    const g = groups[index]
    if (!g.patternInput.trim() || !g.categoryInput.trim()) {
      setError('Both pattern and category are required.')
      return
    }

    setGroups(prev => prev.map((x, i) => i === index ? { ...x, saving: true } : x))
    setError(null)

    try {
      const result = await apiFetch<{ id: number; pattern: string; category: string; appliedTo: number }>(
        '/api/rules',
        {
          method: 'POST',
          body: JSON.stringify({
            pattern: g.patternInput.trim(),
            category: g.categoryInput.trim(),
            applyToExisting: true,
          }),
        },
      )
      setMessage(`Rule "${result.pattern}" → ${result.category} saved. Applied to ${result.appliedTo} transaction${result.appliedTo === 1 ? '' : 's'}.`)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save rule')
    } finally {
      setGroups(prev => prev.map((x, i) => i === index ? { ...x, saving: false } : x))
    }
  }

  function startAdd() {
    setNewPattern('')
    setNewCategory('')
    setAddingRule(true)
  }

  async function saveAdd() {
    if (!newPattern.trim() || !newCategory.trim()) {
      setError('Pattern and category required.')
      return
    }
    setAddSaving(true)
    try {
      const result = await apiFetch<{ id: number; pattern: string; category: string; appliedTo: number }>(
        '/api/rules',
        {
          method: 'POST',
          body: JSON.stringify({
            pattern: newPattern.trim(),
            category: newCategory.trim(),
            applyToExisting: true,
          }),
        },
      )
      setMessage(`Rule "${result.pattern}" → ${result.category} saved. Applied to ${result.appliedTo} uncategorised transaction${result.appliedTo === 1 ? '' : 's'}.`)
      setAddingRule(false)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save rule')
    } finally {
      setAddSaving(false)
    }
  }

  async function recategorize() {
    setRecategorizing(true)
    setError(null)
    setMessage(null)
    try {
      const result = await apiFetch<{ updated: number; total: number }>(
        '/api/expenses/recategorize',
        { method: 'POST' },
      )
      setMessage(`Re-categorised ${result.updated} of ${result.total} transactions.`)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to re-categorise')
    } finally {
      setRecategorizing(false)
    }
  }

  function updateGroup(index: number, patch: Partial<Group>) {
    setGroups(prev => prev.map((g, i) => i === index ? { ...g, ...patch } : g))
  }

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>

  return (
    <div>
      <h1>Reconcile</h1>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Teach Kakeibo how to categorise your merchants. Patterns are case-insensitive substrings of the transaction description. Each rule is applied to all matching uncategorised transactions and used for future imports.
      </Typography>

      {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Typography variant="body1" sx={{ flex: 1 }}>
            You have <strong>{rules.length}</strong> rule{rules.length === 1 ? '' : 's'}.{' '}
            <Link to="/rules" style={{ color: '#2563eb' }}>Manage rules →</Link>
          </Typography>
          <Button
            size="small"
            variant="contained"
            startIcon={<AddIcon />}
            onClick={startAdd}
            sx={{ textTransform: 'none' }}
          >
            Add rule
          </Button>
        </Stack>
      </Paper>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mb: 1 }}>
        <Typography variant="h6" sx={{ flex: 1 }}>
          Uncategorised ({uncategorised.length}) · {groups.length} merchant group{groups.length === 1 ? '' : 's'}
        </Typography>
        <Button
          size="small"
          variant="outlined"
          onClick={recategorize}
          disabled={recategorizing}
          startIcon={recategorizing ? <CircularProgress size={14} /> : <AutoAwesomeIcon />}
          sx={{ textTransform: 'none' }}
        >
          {recategorizing ? 'Re-categorising…' : 'Re-categorise'}
        </Button>
        <TextField
          size="small"
          placeholder="Search pattern or description…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          sx={{ width: { sm: 320 } }}
        />
      </Stack>

      {groups.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6">Nothing to reconcile 🎉</Typography>
          <Typography variant="body2" color="textSecondary">Every transaction has a category.</Typography>
        </Paper>
      ) : (() => {
        const q = search.trim().toLowerCase()
        const visible = q === '' ? groups.map((g, i) => [g, i] as const) : groups
          .map((g, i) => [g, i] as const)
          .filter(([g]) =>
            g.pattern.toLowerCase().includes(q)
            || g.patternInput.toLowerCase().includes(q)
            || g.categoryInput.toLowerCase().includes(q)
            || g.rows.some(r => (r.description ?? '').toLowerCase().includes(q)))

        if (visible.length === 0) {
          return (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="textSecondary">No groups match "{search}".</Typography>
            </Paper>
          )
        }
        return (
        <Stack spacing={2}>
          {visible.map(([g, index]) => {
            const total = g.rows.reduce((sum, r) => sum + r.amount, 0)
            return (
              <Paper key={g.pattern || index} variant="outlined" sx={{ p: 2 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} sx={{ mb: 1 }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      {g.pattern || '(no suggestion)'} <Typography component="span" variant="body2" color="textSecondary">· {g.rows.length} transaction{g.rows.length === 1 ? '' : 's'} · {nzd.format(total)} total</Typography>
                    </Typography>
                  </Box>
                  <TextField
                    label="Pattern"
                    size="small"
                    value={g.patternInput}
                    onChange={e => updateGroup(index, { patternInput: e.target.value })}
                    sx={{ width: 220 }}
                  />
                  <Autocomplete
                    freeSolo
                    size="small"
                    options={existingCategories}
                    value={g.categoryInput}
                    onChange={(_, newValue) => updateGroup(index, { categoryInput: newValue ?? '' })}
                    onInputChange={(_, newValue) => updateGroup(index, { categoryInput: newValue })}
                    sx={{ width: 220 }}
                    renderInput={(params) => <TextField {...params} label="Category" />}
                  />
                  <Button
                    variant="contained"
                    onClick={() => saveGroup(index)}
                    disabled={g.saving || !g.patternInput.trim() || !g.categoryInput.trim()}
                    startIcon={g.saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                    sx={{ textTransform: 'none' }}
                  >
                    Save
                  </Button>
                </Stack>

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Date</TableCell>
                        <TableCell>Description</TableCell>
                        <TableCell align="right">Amount</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {g.rows.slice(0, 5).map(r => (
                        <TableRow key={r.id}>
                          <TableCell>{new Date(r.date).toLocaleDateString()}</TableCell>
                          <TableCell sx={{ fontSize: 13, color: 'text.secondary' }}>{r.description}</TableCell>
                          <TableCell align="right">{nzd.format(r.amount)}</TableCell>
                        </TableRow>
                      ))}
                      {g.rows.length > 5 && (
                        <TableRow>
                          <TableCell colSpan={3} sx={{ color: 'text.secondary', fontSize: 13 }}>
                            + {g.rows.length - 5} more
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            )
          })}
        </Stack>
        )
      })()}

      <Dialog open={addingRule} onClose={() => setAddingRule(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add rule</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Pattern"
              value={newPattern}
              onChange={e => setNewPattern(e.target.value)}
              autoFocus
              helperText="Case-insensitive substring to match in the transaction description."
            />
            <Autocomplete
              freeSolo
              options={existingCategories}
              value={newCategory}
              onChange={(_, v) => setNewCategory(v ?? '')}
              onInputChange={(_, v) => setNewCategory(v)}
              renderInput={(params) => <TextField {...params} label="Category" />}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddingRule(false)} disabled={addSaving}>Cancel</Button>
          <Button onClick={saveAdd} variant="contained" disabled={addSaving || !newPattern.trim() || !newCategory.trim()}>
            {addSaving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

    </div>
  )
}
