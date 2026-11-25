import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert, Box, Chip, CircularProgress, Paper, Stack, Switch, TextField, Tooltip, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel,
} from '@mui/material'
import { apiFetch, ApiError } from '../lib/api'

type CategoryInfo = {
  name: string
  expenseCount: number
  totalSpent: number
  spentThisMonth: number
  isExcludedFromReports: boolean
  monthlyBudget: number | null
  hasRule: boolean
  isHardcoded: boolean
}

type SortKey = 'name' | 'count' | 'total'

const nzd = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' })

export default function Categories() {
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('total')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiFetch<CategoryInfo[]>('/api/categories/stats')
      setCategories(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load categories')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function toggleExcluded(cat: CategoryInfo) {
    setCategories(prev => prev.map(c => c.name === cat.name ? { ...c, isExcludedFromReports: !c.isExcludedFromReports } : c))
    try {
      await apiFetch(`/api/categories/${encodeURIComponent(cat.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ isExcludedFromReports: !cat.isExcludedFromReports }),
      })
      setMessage(`"${cat.name}" ${!cat.isExcludedFromReports ? 'hidden from' : 'shown in'} reports.`)
    } catch (err) {
      // Revert on failure
      setCategories(prev => prev.map(c => c.name === cat.name ? { ...c, isExcludedFromReports: cat.isExcludedFromReports } : c))
      setError(err instanceof ApiError ? err.message : 'Failed to update category')
    }
  }

  async function updateBudget(cat: CategoryInfo, value: string) {
    const parsed = value.trim() === '' ? -1 : Number(value)
    if (value.trim() !== '' && (Number.isNaN(parsed) || parsed < 0)) return
    const newBudget = parsed < 0 ? null : parsed
    setCategories(prev => prev.map(c => c.name === cat.name ? { ...c, monthlyBudget: newBudget } : c))
    try {
      await apiFetch(`/api/categories/${encodeURIComponent(cat.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ monthlyBudget: parsed }),
      })
    } catch (err) {
      setCategories(prev => prev.map(c => c.name === cat.name ? { ...c, monthlyBudget: cat.monthlyBudget } : c))
      setError(err instanceof ApiError ? err.message : 'Failed to update budget')
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q === '' ? categories : categories.filter(c => c.name.toLowerCase().includes(q))
    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'name') cmp = a.name.localeCompare(b.name)
      else if (sortKey === 'count') cmp = a.expenseCount - b.expenseCount
      else cmp = a.totalSpent - b.totalSpent
      return sortDir === 'asc' ? cmp : -cmp
    })
    return sorted
  }, [categories, search, sortKey, sortDir])

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir(key === 'name' ? 'asc' : 'desc') }
  }

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>

  return (
    <div>
      <h1>Categories</h1>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Every category you've used across your expenses, rules, and built-in defaults. Toggle <em>Hide from reports</em> to exclude a whole category (useful for transfers, big one-offs, loan repayments).
      </Typography>

      {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ flex: 1 }}>{categories.length} categor{categories.length === 1 ? 'y' : 'ies'}</Typography>
          <TextField
            size="small"
            placeholder="Search category…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            sx={{ width: { md: 280 } }}
          />
        </Stack>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>
                  <TableSortLabel active={sortKey === 'name'} direction={sortDir} onClick={() => toggleSort('name')}>
                    Category
                  </TableSortLabel>
                </TableCell>
                <TableCell align="right">
                  <TableSortLabel active={sortKey === 'count'} direction={sortDir} onClick={() => toggleSort('count')}>
                    Transactions
                  </TableSortLabel>
                </TableCell>
                <TableCell align="right">
                  <TableSortLabel active={sortKey === 'total'} direction={sortDir} onClick={() => toggleSort('total')}>
                    Total spent
                  </TableSortLabel>
                </TableCell>
                <TableCell align="right">Monthly budget</TableCell>
                <TableCell align="center">Hide from reports</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map(c => (
                <TableRow key={c.name} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography sx={{ fontWeight: 500 }}>{c.name}</Typography>
                      {c.isHardcoded && (
                        <Tooltip title="Part of the built-in NZ ruleset"><Chip label="built-in" size="small" variant="outlined" /></Tooltip>
                      )}
                      {c.hasRule && (
                        <Tooltip title="You have a rule for this category"><Chip label="rule" size="small" color="primary" variant="outlined" /></Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell align="right">{c.expenseCount}</TableCell>
                  <TableCell align="right">{nzd.format(c.totalSpent)}</TableCell>
                  <TableCell align="right">
                    <TextField
                      size="small"
                      type="number"
                      defaultValue={c.monthlyBudget ?? ''}
                      onBlur={e => updateBudget(c, e.target.value)}
                      slotProps={{ htmlInput: { min: 0, step: 10, style: { textAlign: 'right', width: 90 } } }}
                      placeholder="—"
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Switch checked={c.isExcludedFromReports} onChange={() => toggleExcluded(c)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </div>
  )
}
