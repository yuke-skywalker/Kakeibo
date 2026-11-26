import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Box, Button, Chip, IconButton, LinearProgress, Paper, Stack, Tab, Tabs, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { apiFetch, ApiError } from '../lib/api'
import { useToast } from '../lib/toast'
import { ReportsSkeleton } from '../components/Skeletons'
import { EmptyState } from '../components/EmptyState'
import InsightsIcon from '@mui/icons-material/InsightsOutlined'
import SavingsIcon from '@mui/icons-material/SavingsOutlined'
import { useNavigate } from 'react-router-dom'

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
  const navigate = useNavigate()
  type Group = { id: number; name: string; monthlyBudget: number | null; members: string[] }
  type CategoryStat = {
    name: string
    isExcludedFromReports: boolean
    monthlyBudget: number | null
    categoryGroupId: number | null
  }

  const [expenses, setExpenses] = useState<Expense[]>([])
  const [excludedCategories, setExcludedCategories] = useState<Set<string>>(new Set())
  const [budgets, setBudgets] = useState<Map<string, number>>(new Map())
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const toast = useToast()
  const [monthDate, setMonthDate] = useState(() => startOfMonth(new Date()))
  const [tab, setTab] = useState<'overview' | 'budgets'>('overview')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [data, cats, grps] = await Promise.all([
        apiFetch<Expense[]>('/api/expenses'),
        apiFetch<CategoryStat[]>('/api/categories/stats'),
        apiFetch<Group[]>('/api/category-groups'),
      ])
      setExpenses(data)
      setExcludedCategories(new Set(cats.filter(c => c.isExcludedFromReports).map(c => c.name.toLowerCase())))
      const budgetMap = new Map<string, number>()
      for (const c of cats) {
        if (c.monthlyBudget != null && c.monthlyBudget > 0 && !c.isExcludedFromReports) {
          budgetMap.set(c.name.toLowerCase(), c.monthlyBudget)
        }
      }
      setBudgets(budgetMap)
      setGroups(grps)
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

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Tab label="Overview" value="overview" sx={{ textTransform: 'none' }} />
        <Tab label="Budgets" value="budgets" sx={{ textTransform: 'none' }} />
      </Tabs>

      {tab === 'overview' && <>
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
          <EmptyState
            icon={<InsightsIcon />}
            title={`No spending in ${monthLabel(monthDate)}`}
            description="Pick a different month or upload a statement that covers this one."
          />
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
      </>}

      {tab === 'budgets' && (() => {
        // Build group rows: aggregate spend of all member categories; use group budget.
        const groupRows = groups
          .filter(g => (g.monthlyBudget ?? 0) > 0)
          .map(g => {
            const memberLower = new Set(g.members.map(m => m.toLowerCase()))
            const spent = spendingByCategory
              .filter(r => memberLower.has(r.category.toLowerCase()))
              .reduce((s, r) => s + r.total, 0)
            return { kind: 'group' as const, name: g.name, budget: g.monthlyBudget ?? 0, spent, members: g.members }
          })

        // Only hide member categories when their group actually has a budget;
        // otherwise the category's individual budget should still show.
        const groupedCategoryNames = new Set(
          groups
            .filter(g => (g.monthlyBudget ?? 0) > 0)
            .flatMap(g => g.members.map(m => m.toLowerCase())),
        )
        const categoryRows = [...budgets.entries()]
          .filter(([catLower]) => !groupedCategoryNames.has(catLower))
          .map(([catLower, budget]) => {
            const row = spendingByCategory.find(r => r.category.toLowerCase() === catLower)
            const name = row?.category
              ?? (expenses.find(e => (e.category ?? '').toLowerCase() === catLower)?.category ?? catLower)
            return { kind: 'category' as const, name, budget, spent: row?.total ?? 0, members: [] as string[] }
          })

        const allRows = [...groupRows, ...categoryRows].sort((a, b) => (b.spent / b.budget) - (a.spent / a.budget))

        if (allRows.length === 0) {
          return (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>Budgets — {monthLabel(monthDate)}</Typography>
              <EmptyState
                icon={<SavingsIcon />}
                title="No budgets yet"
                description="Set a monthly budget on a category or create a budget group to track your progress each month."
                action={<Button variant="outlined" onClick={() => navigate('/categories')} sx={{ textTransform: 'none' }}>Open Categories</Button>}
                sx={{ py: 3 }}
              />
            </Paper>
          )
        }

        return (
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>Budgets — {monthLabel(monthDate)}</Typography>
            <Stack spacing={2}>
              {allRows.map(({ kind, name, budget, spent, members }) => {
                const pct = budget > 0 ? (spent / budget) * 100 : 0
                const over = spent > budget
                const color = pct >= 100 ? '#dc2626' : pct >= 80 ? '#d97706' : '#059669'
                return (
                  <Box key={`${kind}-${name}`}>
                    <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography sx={{ fontWeight: 500 }}>{name}</Typography>
                        {kind === 'group' && (
                          <Chip
                            label={`${members.length} categor${members.length === 1 ? 'y' : 'ies'}`}
                            size="small"
                            variant="outlined"
                            color="primary"
                          />
                        )}
                      </Stack>
                      <Typography variant="body2" sx={{ color }}>
                        {nzd.format(spent)} / {nzd.format(budget)}
                        {' · '}
                        {over ? `${nzd.format(spent - budget)} over` : `${nzd.format(budget - spent)} left`}
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(pct, 100)}
                      sx={{
                        height: 8,
                        borderRadius: 4,
                        mt: 0.5,
                        backgroundColor: 'rgba(100,116,139,0.15)',
                        '& .MuiLinearProgress-bar': { backgroundColor: color },
                      }}
                    />
                  </Box>
                )
              })}
            </Stack>
          </Paper>
        )
      })()}
    </div>
  )
}
