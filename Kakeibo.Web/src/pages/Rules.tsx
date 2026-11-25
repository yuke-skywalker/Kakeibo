import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Paper, Stack, TextField, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import DownloadIcon from '@mui/icons-material/Download'
import UploadIcon from '@mui/icons-material/Upload'
import { apiFetch, ApiError } from '../lib/api'

type Rule = {
  id: number
  pattern: string
  category: string
  createdAt: string
}

type SortKey = 'pattern' | 'category' | 'createdAt'
type SortDir = 'asc' | 'desc'

export default function Rules() {
  const [rules, setRules] = useState<Rule[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('pattern')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<Rule | null>(null)
  const [pattern, setPattern] = useState('')
  const [category, setCategory] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [ruleList, cats] = await Promise.all([
        apiFetch<Rule[]>('/api/rules'),
        apiFetch<string[]>('/api/categories'),
      ])
      setRules(ruleList)
      setCategories(cats)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load rules')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const filteredSortedRules = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q === '' ? rules : rules.filter(r =>
      r.pattern.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      const cmp = av < bv ? -1 : av > bv ? 1 : 0
      return sortDir === 'asc' ? cmp : -cmp
    })
    return sorted
  }, [rules, search, sortKey, sortDir])

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
  }

  function openAdd() {
    setEditingRule(null)
    setPattern('')
    setCategory('')
    setDialogOpen(true)
  }

  function openEdit(rule: Rule) {
    setEditingRule(rule)
    setPattern(rule.pattern)
    setCategory(rule.category)
    setDialogOpen(true)
  }

  async function save() {
    if (!pattern.trim() || !category.trim()) {
      setError('Pattern and category required.')
      return
    }
    setSaving(true)
    try {
      if (editingRule) {
        await apiFetch<Rule>(`/api/rules/${editingRule.id}`, {
          method: 'PUT',
          body: JSON.stringify({ pattern: pattern.trim(), category: category.trim() }),
        })
        setMessage('Rule updated.')
      } else {
        const result = await apiFetch<{ pattern: string; category: string; appliedTo: number }>(
          '/api/rules',
          {
            method: 'POST',
            body: JSON.stringify({ pattern: pattern.trim(), category: category.trim(), applyToExisting: true }),
          },
        )
        setMessage(`Rule saved. Applied to ${result.appliedTo} uncategorised transaction${result.appliedTo === 1 ? '' : 's'}.`)
      }
      setDialogOpen(false)
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save rule')
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: number) {
    try {
      await apiFetch(`/api/rules/${id}`, { method: 'DELETE' })
      setMessage('Rule deleted.')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete rule')
    }
  }

  async function exportRules() {
    try {
      const bundle = await apiFetch<{ version: string; exportedAt: string; rules: { pattern: string; category: string }[] }>(
        '/api/rules/export',
      )
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `kakeibo-rules-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setMessage(`Exported ${bundle.rules.length} rule${bundle.rules.length === 1 ? '' : 's'}.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to export rules')
    }
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const importedRules = Array.isArray(parsed?.rules) ? parsed.rules : null
      if (!importedRules) {
        setError('Invalid rules bundle: expected an object with a "rules" array.')
        return
      }
      const result = await apiFetch<{ imported: number; skipped: number; applied: number }>(
        '/api/rules/import',
        { method: 'POST', body: JSON.stringify({ rules: importedRules, applyToExisting: true }) },
      )
      setMessage(`Imported ${result.imported} rule${result.imported === 1 ? '' : 's'}, skipped ${result.skipped}, applied to ${result.applied} transaction${result.applied === 1 ? '' : 's'}.`)
      await load()
    } catch (err) {
      if (err instanceof SyntaxError) setError('That file is not valid JSON.')
      else setError(err instanceof ApiError ? err.message : 'Failed to import rules')
    }
  }

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>

  return (
    <div>
      <h1>Rules</h1>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Your categorisation rules. Patterns are case-insensitive substrings matched against each transaction's description. These override the built-in fallback rules.
      </Typography>

      {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ flex: 1 }}>{rules.length} rule{rules.length === 1 ? '' : 's'}</Typography>
          <TextField
            size="small"
            placeholder="Search pattern or category…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            sx={{ width: { md: 280 } }}
          />
          <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd} sx={{ textTransform: 'none' }}>
            Add rule
          </Button>
          <Button startIcon={<DownloadIcon />} onClick={exportRules} disabled={rules.length === 0} sx={{ textTransform: 'none' }}>
            Export
          </Button>
          <Button component="label" startIcon={<UploadIcon />} sx={{ textTransform: 'none' }}>
            Import
            <input type="file" accept=".json,application/json" hidden onChange={handleImportFile} />
          </Button>
        </Stack>

        {filteredSortedRules.length === 0 ? (
          <Typography variant="body2" color="textSecondary" sx={{ py: 4, textAlign: 'center' }}>
            {rules.length === 0 ? 'No rules yet.' : `No rules match "${search}".`}
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>
                    <TableSortLabel active={sortKey === 'pattern'} direction={sortDir} onClick={() => toggleSort('pattern')}>
                      Pattern
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={sortKey === 'category'} direction={sortDir} onClick={() => toggleSort('category')}>
                      Category
                    </TableSortLabel>
                  </TableCell>
                  <TableCell>
                    <TableSortLabel active={sortKey === 'createdAt'} direction={sortDir} onClick={() => toggleSort('createdAt')}>
                      Created
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredSortedRules.map(r => (
                  <TableRow key={r.id} hover>
                    <TableCell sx={{ fontWeight: 500 }}>{r.pattern}</TableCell>
                    <TableCell>{r.category}</TableCell>
                    <TableCell sx={{ color: '#6b7280', fontSize: 13 }}>
                      {new Date(r.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => openEdit(r)} aria-label="Edit"><EditIcon fontSize="small" /></IconButton>
                      <IconButton size="small" onClick={() => remove(r.id)} aria-label="Delete"><DeleteIcon fontSize="small" /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{editingRule ? 'Edit rule' : 'Add rule'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Pattern"
              value={pattern}
              onChange={e => setPattern(e.target.value)}
              autoFocus
              helperText="Case-insensitive substring to match in descriptions."
            />
            <Autocomplete
              freeSolo
              options={categories}
              value={category}
              onChange={(_, v) => setCategory(v ?? '')}
              onInputChange={(_, v) => setCategory(v)}
              renderInput={(params) => <TextField {...params} label="Category" />}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
          <Button onClick={save} variant="contained" disabled={saving || !pattern.trim() || !category.trim()}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
