import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Box, Button, IconButton, Paper, Stack, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { apiFetch, ApiError } from '../lib/api'
import { useToast } from '../lib/toast'
import { ReportsSkeleton } from '../components/Skeletons'

type Expense = {
  id: number
  date: string
  category: string
  amount: number
  description: string | null
  transactionType: string | null
  isExcludedFromReports: boolean
}

function isRefund(e: Expense): boolean {
  return (e.transactionType ?? '').toLowerCase().includes('refund')
}

const nzd = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' })

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999)
}

function monthLabel(d: Date) {
  return d.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })
}

export default function Reports() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [excludedCategories, setExcludedCategories] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const toast = useToast()
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()))

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [data, cats] = await Promise.all([
        apiFetch<Expense[]>('/api/expenses'),
        apiFetch<{ name: string; isExcludedFromReports: boolean }[]>('/api/categories/stats'),
      ])
      setExpenses(data)
      setExcludedCategories(new Set(cats.filter(c => c.isExcludedFromReports).map(c => c.name.toLowerCase())))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load expenses')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const monthStart = startOfMonth(monthDate)
  const monthEnd = endOfMonth(monthDate)
  const isCurrentMonth = useMemo(() => {
    const now = new Date()
    return now.getFullYear() === monthDate.getFullYear() && now.getMonth() === monthDate.getMonth()
  }, [monthDate])

  const isExcluded = useCallback((e: Expense) => {
    if (e.isExcludedFromReports) return true
    if (excludedCategories.has((e.category ?? '').toLowerCase())) return true
    return false
  }, [excludedCategories])

  const monthExpenses = useMemo(() => {
    return expenses.filter(e => {
      if (isExcluded(e)) return false
      const d = new Date(e.date)
      return d >= monthStart && d <= monthEnd
    })
  }, [expenses, monthStart, monthEnd, isExcluded])

  const excludedThisMonth = useMemo(() => {
    return expenses.filter(e => {
      if (!isExcluded(e)) return false
      const d = new Date(e.date)
      return d >= monthStart && d <= monthEnd
    })
  }, [expenses, monthStart, monthEnd, isExcluded])

  const summary = useMemo(() => {
    let out = 0
    let incoming = 0
    for (const e of monthExpenses) {
      if (e.amount < 0) out += Math.abs(e.amount)
      else if (isRefund(e)) out -= e.amount // refund offsets spending in its category
      else incoming += e.amount
    }
    return { out, incoming, net: incoming - out, count: monthExpenses.length }
  }, [monthExpenses])

  type CategoryRow = { category: string; total: number; count: number }
  const spendingByCategory = useMemo<CategoryRow[]>(() => {
    const map = new Map<string, { total: number; count: number }>()
    for (const e of monthExpenses) {
      const refund = isRefund(e)
      if (e.amount >= 0 && !refund) continue // income/transfer in: not spending
      const cat = e.category || 'Uncategorized'
      const current = map.get(cat) ?? { total: 0, count: 0 }
      // Negative amount = spending, positive refund = offset.
      current.total += -e.amount
      current.count += 1
      map.set(cat, current)
    }
    return [...map.entries()]
      .filter(([, v]) => v.total !== 0)
      .map(([category, v]) => ({ category, total: v.total, count: v.count }))
      .sort((a, b) => b.total - a.total)
  }, [monthExpenses])

  const maxCategoryTotal = spendingByCategory[0]?.total ?? 0

  function prevMonth() { setMonthDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1)) }
  function nextMonth() { setMonthDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1)) }
  function thisMonth() { setMonthDate(startOfMonth(new Date())) }

  if (loading) return <ReportsSkeleton />

  return (
    <div>
      <h1>Reports</h1>


      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <IconButton onClick={prevMonth} aria-label="Previous month"><ChevronLeftIcon /></IconButton>
          <Typography variant="h6" sx={{ minWidth: 200, textAlign: 'center' }}>{monthLabel(monthDate)}</Typography>
          <IconButton onClick={nextMonth} aria-label="Next month"><ChevronRightIcon /></IconButton>
          {!isCurrentMonth && (
            <Button size="small" onClick={thisMonth} sx={{ textTransform: 'none' }}>Jump to current</Button>
          )}
          <Box sx={{ flex: 1 }} />
          <Typography variant="body2" color="textSecondary">{summary.count} transaction{summary.count === 1 ? '' : 's'}</Typography>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Typography variant="body2" color="textSecondary">Total spent this month</Typography>
        <Typography variant="h4" sx={{ color: '#b91c1c' }}>{nzd.format(summary.out)}</Typography>
        {excludedThisMonth.length > 0 && (
          <Typography variant="caption" color="textSecondary">
            {excludedThisMonth.length} transaction{excludedThisMonth.length === 1 ? '' : 's'} excluded from totals.
          </Typography>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Spending by category</Typography>
        {spendingByCategory.length === 0 ? (
          <Typography variant="body2" color="textSecondary" sx={{ py: 3, textAlign: 'center' }}>
            No spending in {monthLabel(monthDate)}.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Category</TableCell>
                  <TableCell align="right">Total</TableCell>
                  <TableCell align="right">Count</TableCell>
                  <TableCell align="right">% of spending</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {spendingByCategory.map(row => (
                  <TableRow key={row.category} hover>
                    <TableCell sx={{ fontWeight: 500 }}>{row.category}</TableCell>
                    <TableCell align="right">{nzd.format(row.total)}</TableCell>
                    <TableCell align="right">{row.count}</TableCell>
                    <TableCell align="right">{summary.out > 0 ? `${((row.total / summary.out) * 100).toFixed(1)}%` : '—'}</TableCell>
                    <TableCell sx={{ width: 240 }}>
                      <Box sx={{ background: '#eef2ff', borderRadius: 4, height: 8, position: 'relative' }}>
                        <Box
                          sx={{
                            position: 'absolute', top: 0, left: 0, bottom: 0,
                            background: row.category === 'Uncategorized' ? '#9ca3af' : '#2563eb',
                            borderRadius: 4,
                            width: `${maxCategoryTotal > 0 ? (row.total / maxCategoryTotal) * 100 : 0}%`,
                          }}
                        />
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </div>
  )
}
