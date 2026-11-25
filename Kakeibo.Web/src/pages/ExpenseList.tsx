import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { MaterialReactTable } from 'material-react-table'
import Edit from '@mui/icons-material/Edit'
import {
  Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, Stack, TextField, Typography,
} from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import { apiFetch, ApiError } from '../lib/api'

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
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const [recategorizing, setRecategorizing] = useState(false)
  const [categories, setCategories] = useState<string[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [editCategory, setEditCategory] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editExcluded, setEditExcluded] = useState(false)
  const [editSaving, setEditSaving] = useState(false)

  const loadExpenses = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [data, cats] = await Promise.all([
        apiFetch<Expense[]>('/api/expenses'),
        apiFetch<string[]>('/api/categories'),
      ])
      setExpenses(data)
      setCategories(cats)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load expenses')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadExpenses() }, [loadExpenses])

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase()
    const catSet = selectedCategories.length === 0 ? null : new Set(selectedCategories.map(c => c.toLowerCase()))
    return expenses.filter(e => {
      if (catSet && !catSet.has((e.category ?? '').toLowerCase())) return false
      if (q !== '') {
        const haystack = [
          e.category, e.description, e.details, e.particulars, e.code, e.reference, e.transactionType, e.note,
        ].filter(Boolean).join(' ').toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [expenses, selectedCategories, search])

  const handleRecategorize = async () => {
    setRecategorizing(true)
    setError(null)
    setImportMessage(null)
    try {
      const result = await apiFetch<{ updated: number; total: number }>(
        '/api/expenses/recategorize',
        { method: 'POST' },
      )
      setImportMessage(`Re-categorised ${result.updated} of ${result.total} transactions.`)
      await loadExpenses()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to re-categorise')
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
    setImportMessage(null)
    setError(null)
    try {
      const result = await apiFetch<{ imported: number; skipped: number }>(
        '/api/expenses/import',
        { method: 'POST', body: formData },
      )
      setImportMessage(`Imported ${result.imported} transaction${result.imported === 1 ? '' : 's'}${result.skipped ? `, skipped ${result.skipped} duplicate${result.skipped === 1 ? '' : 's'}` : ''}.`)
      await loadExpenses()
    } catch (err) {
      if (err instanceof ApiError) {
        const bodyErr = typeof err.body === 'object' && err.body && 'error' in err.body ? (err.body as { error: string }).error : null
        setError(bodyErr ?? err.message)
      } else {
        setError('Failed to upload file')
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
      { accessorKey: 'particulars', header: 'Particulars', Cell: ({ cell }: any) => cell.getValue() ?? '' },
      { accessorKey: 'amount', header: 'Amount', Cell: ({ cell }: any) => new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' }).format(Number(cell.getValue())) },
      { accessorKey: 'transactionType', header: 'Type', Cell: ({ cell }: any) => cell.getValue() ?? '' },
      {
        id: 'details',
        header: 'Details',
        accessorFn: (row: Expense) => row.details ?? row.description ?? '',
        Cell: ({ row }: any) => (
          <div>
            <div>{row.original.details ?? row.original.description ?? ''}</div>
            {row.original.note && (
              <div style={{ fontSize: 12, color: '#6b7280', fontStyle: 'italic' }}>{row.original.note}</div>
            )}
          </div>
        ),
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
      setError(err instanceof ApiError ? err.message : 'Failed to update expense')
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

      {importMessage && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setImportMessage(null)}>{importMessage}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>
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
            <Typography variant="body2" color="textSecondary">
              {filteredExpenses.length} of {expenses.length} transaction{expenses.length === 1 ? '' : 's'}
            </Typography>
          </Stack>
          <MaterialReactTable
            columns={columns}
            data={filteredExpenses}
            enableRowActions
            renderRowActions={({ row }: any) => (
              <IconButton size="small" onClick={() => openEdit(row.original)} aria-label="Edit">
                <Edit fontSize="small" sx={{ color: '#4b5563' }} />
              </IconButton>
            )}
            initialState={{ pagination: { pageIndex: 0, pageSize: 10 } }}
          />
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
