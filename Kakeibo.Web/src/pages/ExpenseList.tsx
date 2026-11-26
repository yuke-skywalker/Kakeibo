import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { MaterialReactTable } from 'material-react-table'
import Edit from '@mui/icons-material/Edit'
import {
  Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControl, FormControlLabel, IconButton, InputLabel, MenuItem, Paper, Select, Stack, TextField, Typography,
} from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import { apiFetch, ApiError } from '../lib/api'
import { useToast } from "../lib/toast"
import { TablePageSkeleton } from '../components/Skeletons'

type Expense = {
  id: number
  date: string
  category: string
  amount: number
  description: string | null
  transactionType: string | null
  details: string | null
  particulars: string | null
  code: string | null
  reference: string | null
  note: string | null
  isManuallyCategorised: boolean
  isExcludedFromReports: boolean
}

export default function Expenses() {
  const toast = useToast()
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [recategorizing, setRecategorizing] = useState(false)
  const [categories, setCategories] = useState<string[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [search, setSearch] = useState('')
  const [showMoneyIn, setShowMoneyIn] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [editCategory, setEditCategory] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editExcluded, setEditExcluded] = useState(false)
  const [editSaving, setEditSaving] = useState(false)
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkCategory, setBulkCategory] = useState('')
  const [bulkSaving, setBulkSaving] = useState(false)

  const loadExpenses = useCallback(async () => {
    setLoading(true)
    try {
      const [data, cats] = await Promise.all([
        apiFetch<Expense[]>('/api/expenses'),
        apiFetch<string[]>('/api/categories'),
      ])
      setExpenses(data)
      setCategories(cats)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load expenses')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadExpenses() }, [loadExpenses])

  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    for (const e of expenses) {
      const d = new Date(e.date)
      set.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
    }
    return [...set].sort().reverse() // newest first
  }, [expenses])

  const refundedPairs = useMemo<Set<number>>(() => {
    // Identify refund rows and pair each with a prior expense in the same category
    // and matching absolute amount, within a 180-day window. Hides both.
    const ids = new Set<number>()
    const refunds = expenses.filter(e => (e.transactionType ?? '').toLowerCase().includes('refund'))
    const spent = expenses
      .filter(e => e.amount < 0)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    const used = new Set<number>()
    const WINDOW_MS = 180 * 24 * 60 * 60 * 1000

    for (const refund of refunds) {
      const rDate = new Date(refund.date).getTime()
      const rCat = (refund.category ?? '').toLowerCase()
      const match = spent.find(e =>
        !used.has(e.id) &&
        Math.abs(e.amount) === refund.amount &&
        (e.category ?? '').toLowerCase() === rCat &&
        Math.abs(rDate - new Date(e.date).getTime()) < WINDOW_MS,
      )
      if (match) {
        used.add(match.id)
        ids.add(match.id)
        ids.add(refund.id)
      }
    }
    return ids
  }, [expenses])

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase()
    const catSet = selectedCategories.length === 0 ? null : new Set(selectedCategories.map(c => c.toLowerCase()))
    return expenses.filter(e => {
      if (!showMoneyIn && refundedPairs.has(e.id)) return false
      if (!showMoneyIn && e.amount > 0) return false
      if (catSet && !catSet.has((e.category ?? '').toLowerCase())) return false
      if (selectedMonth) {
        const d = new Date(e.date)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        if (key !== selectedMonth) return false
      }
      if (q !== '') {
        const haystack = [
          e.category, e.description, e.details, e.particulars, e.code, e.reference, e.transactionType, e.note,
        ].filter(Boolean).join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [expenses, selectedCategories, selectedMonth, search, showMoneyIn, refundedPairs])

  function formatMonthKey(key: string) {
    const [y, m] = key.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })
  }

  function normaliseTruncated(value: string): string {
    // ANZ clips a handful of fields at exactly 12 chars in the xlsx export.
    // Expand back to the full name for known chains, only when length === 12.
    if (!value || value.length !== 12) return value
    const map: Record<string, string> = {
      'Woolworths N': 'Woolworths',
      'Tobys Seafoo': 'Tobys Seafood',
      'The Warehous': 'The Warehouse',
      'Chemist Ware': 'Chemist Warehouse',
      'State Insura': 'State Insurance',
      'Tower Insura': 'Tower Insurance',
      'AMI Insuranc': 'AMI Insurance',
      'Life Pharmac': 'Life Pharmacy',
      'Contact Ener': 'Contact Energy',
      'Electric Kiw': 'Electric Kiwi',
      'Event Cinema': 'Event Cinemas',
      'Harvey Norma': 'Harvey Norman',
      'Interislande': 'Interislander',
      'Air New Zeal': 'Air New Zealand',
      'Noel Leemin': 'Noel Leeming',
    }
    return map[value] ?? value
  }

  function pickLabel(e: Expense): string {
    const type = (e.transactionType ?? '').toUpperCase()
    const details = normaliseTruncated(e.details?.trim() ?? '')
    const particulars = normaliseTruncated(e.particulars?.trim() ?? '')
    const code = normaliseTruncated(e.code?.trim() ?? '')
    const reference = normaliseTruncated(e.reference?.trim() ?? '')
    const hasLetters = (s: string) => /[a-zA-Z]{2,}/.test(s)

    // Visa Purchase / Hold: masked card in Details → merchant is in Code / Reference.
    if (type.includes('VISA')) {
      return code || reference || details || e.description || ''
    }

    // User-managed payments: prefer Particulars (what the user wrote like "Rent")
    // unless it's empty or just numbers/codes.
    const userManaged =
      type.includes('AUTOMATIC') ||
      type.includes('DIRECT') ||
      type === 'PAYMENT' ||
      type === 'TRANSFER'
    if (userManaged && hasLetters(particulars)) {
      // If Details is also meaningful and different, show both for context.
      if (hasLetters(details) && details.toLowerCase() !== particulars.toLowerCase()) {
        return `${particulars} · ${details}`
      }
      return particulars
    }

    // Default (Eft-Pos / Payment without Particulars / etc.): Details.
    return details || particulars || code || reference || e.description || ''
  }

  const handleRecategorize = async () => {
    setRecategorizing(true)
        try {
      const result = await apiFetch<{ updated: number; total: number }>(
        '/api/expenses/recategorize',
        { method: 'POST' },
      )
      toast.success(`Re-categorised ${result.updated} of ${result.total} transactions.`)
      await loadExpenses()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to re-categorise')
    } finally {
      setRecategorizing(false)
    }
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''

    const formData = new FormData()
    formData.append('file', file)

    setUploading(true)
        try {
      const result = await apiFetch<{ imported: number; skipped: number }>(
        '/api/expenses/import',
        { method: 'POST', body: formData },
      )
      toast.success(`Imported ${result.imported} transaction${result.imported === 1 ? '' : 's'}${result.skipped ? `, skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}` : ''}.`)
      await loadExpenses()
    } catch (err) {
      if (err instanceof ApiError) {
        const bodyErr = typeof err.body === 'object' && err.body && 'error' in err.body ? (err.body as { error: string }).error : null
        toast.error(bodyErr ?? err.message)
      } else {
        toast.error('Failed to upload file')
      }
    } finally {
      setUploading(false)
    }
  }

  const columns = useMemo(
    () => [
      { accessorKey: 'date', header: 'Date', Cell: ({ cell }: any) => new Date(cell.getValue() as string).toLocaleDateString() },
      {
        accessorKey: 'category',
        header: 'Category',
        Cell: ({ row }: any) => (
          <span style={{ opacity: row.original.isExcludedFromReports ? 0.5 : 1 }}>
            {row.original.category}
            {row.original.isManuallyCategorised && (
              <span title="Manually set — won't be changed by Re-categorise" style={{ marginLeft: 6, color: '#2563eb', fontSize: 12 }}>✎</span>
            )}
            {row.original.isExcludedFromReports && (
              <span title="Excluded from report totals" style={{ marginLeft: 6, color: '#6b7280', fontSize: 12 }}>⊘</span>
            )}
          </span>
        ),
      },
      {
        id: 'label',
        header: 'Label',
        size: 260,
        accessorFn: (row: Expense) => pickLabel(row),
        Cell: ({ row }: any) => (
          <div>
            <div style={{ fontWeight: 500 }}>{pickLabel(row.original)}</div>
            {row.original.note && (
              <div style={{ fontSize: 12, color: 'text.secondary', fontStyle: 'italic' }}>{row.original.note}</div>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'amount',
        header: 'Amount',
        Cell: ({ cell }: any) => {
          const value = Number(cell.getValue())
          const formatted = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(value)
          const color = value > 0 ? '#059669' : 'inherit'
          return <span style={{ color, fontWeight: value > 0 ? 500 : 400 }}>{formatted}</span>
        },
      },
      { accessorKey: 'transactionType', header: 'Type', Cell: ({ cell }: any) => cell.getValue() ?? '' },
      { accessorKey: 'particulars', header: 'Particulars', Cell: ({ cell }: any) => cell.getValue() ?? '' },
      {
        id: 'details',
        header: 'Details',
        accessorFn: (row: Expense) => normaliseTruncated(row.details ?? '') || row.description || '',
        Cell: ({ cell }: any) => cell.getValue() ?? '',
      },
      { accessorKey: 'reference', header: 'Reference', Cell: ({ cell }: any) => cell.getValue() ?? '' },
    ],
    [],
  )

  function openEdit(expense: Expense) {
    setEditingExpense(expense)
    setEditCategory(expense.category)
    setEditNote(expense.note ?? '')
    setEditExcluded(expense.isExcludedFromReports)
  }

  const selectedIds = Object.keys(rowSelection).filter(k => rowSelection[k]).map(Number)

  async function bulkAssign() {
    if (!bulkCategory.trim()) { toast.error('Category required.'); return }
    setBulkSaving(true)
    try {
      const result = await apiFetch<{ updated: number }>('/api/expenses/bulk-categorize', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds, category: bulkCategory.trim() }),
      })
      toast.success(`Categorised ${result.updated} transaction${result.updated === 1 ? '' : 's'} as "${bulkCategory.trim()}".`)
      setBulkOpen(false)
      setBulkCategory('')
      setRowSelection({})
      await loadExpenses()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to bulk-categorise')
    } finally {
      setBulkSaving(false)
    }
  }

  async function saveEdit() {
    if (!editingExpense) return
    setEditSaving(true)
    try {
      await apiFetch(`/api/expenses/${editingExpense.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          category: editCategory.trim(),
          note: editNote,
          isExcludedFromReports: editExcluded,
        }),
      })
      setEditingExpense(null)
      await loadExpenses()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update expense')
    } finally {
      setEditSaving(false)
    }
  }

  return (
    <div>
      <h1>Expenses</h1>

      <Stack direction="row" spacing={2} alignItems="center" sx={{ marginBottom: '1rem' }}>
        <Button
          variant="contained"
          component="label"
          startIcon={uploading ? <CircularProgress size={16} color="inherit" /> : <UploadFileIcon />}
          disabled={uploading}
          sx={{ textTransform: 'none' }}
        >
          {uploading ? 'Uploading…' : 'Upload File'}
          <input type="file" accept=".xlsx" hidden onChange={handleFileUpload} />
        </Button>
        <Button
          variant="outlined"
          onClick={handleRecategorize}
          startIcon={recategorizing ? <CircularProgress size={16} /> : <AutoAwesomeIcon />}
          disabled={recategorizing}
          sx={{ textTransform: 'none' }}
        >
          {recategorizing ? 'Re-categorising…' : 'Re-categorise'}
        </Button>
        <Typography variant="body2" color="textSecondary">
          Upload an ANZ transaction export (.xlsx).
        </Typography>
      </Stack>

      {loading ? (
        <TablePageSkeleton />
      ) : (
        <>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} sx={{ mb: 2 }}>
            <TextField
              size="small"
              placeholder="Search merchant, type, note, reference…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              sx={{ flex: 1, minWidth: 260 }}
            />
            <Autocomplete
              multiple
              size="small"
              options={categories}
              value={selectedCategories}
              onChange={(_, v) => setSelectedCategories(v)}
              sx={{ flex: 1, minWidth: 260 }}
              renderInput={(params) => <TextField {...params} label="Filter by category" placeholder={selectedCategories.length === 0 ? 'All categories' : ''} />}
              renderTags={(value, getTagProps) =>
                value.map((option, index) => (
                  <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
                ))
              }
            />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel id="month-filter-label">Month</InputLabel>
              <Select
                labelId="month-filter-label"
                label="Month"
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
              >
                <MenuItem value="">All time</MenuItem>
                {availableMonths.map(m => (
                  <MenuItem key={m} value={m}>{formatMonthKey(m)}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControlLabel
              control={<Checkbox size="small" checked={showMoneyIn} onChange={e => setShowMoneyIn(e.target.checked)} />}
              label={<Typography variant="body2">Include money in</Typography>}
              sx={{ ml: 0 }}
            />
            <Typography variant="body2" color="textSecondary">
              {filteredExpenses.length} of {expenses.length} transaction{expenses.length === 1 ? '' : 's'}
            </Typography>
          </Stack>
          {selectedIds.length > 0 && (
            <Paper
              variant="outlined"
              sx={{
                position: 'sticky',
                top: 0,
                zIndex: 5,
                p: 1,
                mb: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                backgroundColor: 'primary.main',
                color: 'primary.contrastText',
                borderColor: 'primary.main',
              }}
            >
              <Typography sx={{ ml: 1, flex: 1, color: 'inherit' }}>
                {selectedIds.length} selected
              </Typography>
              <Button
                size="small"
                variant="contained"
                color="inherit"
                sx={{ color: 'primary.main', textTransform: 'none' }}
                onClick={() => setBulkOpen(true)}
              >
                Assign category
              </Button>
              <Button size="small" sx={{ color: 'inherit', textTransform: 'none' }} onClick={() => setRowSelection({})}>
                Clear
              </Button>
            </Paper>
          )}
          <MaterialReactTable
            columns={columns}
            data={filteredExpenses}
            enableRowSelection
            getRowId={(row: Expense) => String(row.id)}
            state={{ rowSelection }}
            onRowSelectionChange={setRowSelection}
            enableRowActions
            renderRowActions={({ row }: any) => (
              <IconButton size="small" onClick={() => openEdit(row.original)} aria-label="Edit">
                <Edit fontSize="small" sx={{ color: '#4b5563' }} />
              </IconButton>
            )}
            initialState={{ pagination: { pageIndex: 0, pageSize: 10 } }}
          />

          <Dialog open={bulkOpen} onClose={() => setBulkOpen(false)} fullWidth maxWidth="xs">
            <DialogTitle>Assign category</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ mt: 1 }}>
                <Typography variant="body2" color="textSecondary">
                  {selectedIds.length} transaction{selectedIds.length === 1 ? '' : 's'} will be categorised and marked as manually set.
                </Typography>
                <Autocomplete
                  freeSolo
                  options={categories}
                  value={bulkCategory}
                  onChange={(_, v) => setBulkCategory(v ?? '')}
                  onInputChange={(_, v) => setBulkCategory(v)}
                  renderInput={(params) => <TextField {...params} label="Category" autoFocus />}
                />
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setBulkOpen(false)} disabled={bulkSaving}>Cancel</Button>
              <Button onClick={bulkAssign} variant="contained" disabled={bulkSaving || !bulkCategory.trim()}>
                {bulkSaving ? 'Saving…' : 'Assign'}
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}

      <Dialog open={editingExpense !== null} onClose={() => setEditingExpense(null)} fullWidth maxWidth="sm">
        <DialogTitle>Edit transaction</DialogTitle>
        <DialogContent>
          {editingExpense && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Typography variant="body2" color="textSecondary">
                {new Date(editingExpense.date).toLocaleDateString()} · {new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(editingExpense.amount)}
              </Typography>
              <Autocomplete
                freeSolo
                options={categories}
                value={editCategory}
                onChange={(_, v) => setEditCategory(v ?? '')}
                onInputChange={(_, v) => setEditCategory(v)}
                renderInput={(params) => <TextField {...params} label="Category" />}
              />
              <Box sx={{ background: '#f9fafb', p: 1.5, borderRadius: 1, border: '1px solid #e5e7eb' }}>
                <Typography variant="caption" color="textSecondary">Bank-provided details (read-only)</Typography>
                {editingExpense.transactionType && <Typography variant="body2"><strong>Type:</strong> {editingExpense.transactionType}</Typography>}
                {editingExpense.details && <Typography variant="body2"><strong>Details:</strong> {editingExpense.details}</Typography>}
                {editingExpense.particulars && <Typography variant="body2"><strong>Particulars:</strong> {editingExpense.particulars}</Typography>}
                {editingExpense.code && <Typography variant="body2"><strong>Code:</strong> {editingExpense.code}</Typography>}
                {editingExpense.reference && <Typography variant="body2"><strong>Reference:</strong> {editingExpense.reference}</Typography>}
                {!editingExpense.transactionType && !editingExpense.details && !editingExpense.particulars && !editingExpense.code && !editingExpense.reference && (
                  <Typography variant="body2" sx={{ color: '#6b7280' }}>{editingExpense.description ?? '(no bank details)'}</Typography>
                )}
              </Box>
              <TextField
                label="Note"
                value={editNote}
                onChange={e => setEditNote(e.target.value)}
                multiline
                minRows={2}
                helperText="Your own note — e.g. 'birthday gift for mum', 'work expense'."
              />
              <FormControlLabel
                control={<Checkbox checked={editExcluded} onChange={e => setEditExcluded(e.target.checked)} />}
                label="Exclude from reports (one-off transfer, donation, etc.)"
              />
              {editCategory !== editingExpense.category && (
                <Alert severity="info" variant="outlined">
                  Changing the category marks this transaction as manually set. It won't be changed by future Re-categorise runs.
                </Alert>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingExpense(null)} disabled={editSaving}>Cancel</Button>
          <Button onClick={saveEdit} variant="contained" disabled={editSaving || !editCategory.trim()}>
            {editSaving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
