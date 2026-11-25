import { useCallback, useEffect, useMemo, useState } from 'react'
import { Autocomplete, Box, Checkbox, Chip, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import { PieChart } from '@mui/x-charts/PieChart'
import { BarChart } from '@mui/x-charts/BarChart'
import { apiFetch, ApiError } from '../lib/api'
import { useToast } from "../lib/toast"
import { useAuth } from '../auth/AuthContext'
import { loadPieCategoryFilter } from './Settings'
import { DashboardSkeleton } from '../components/Skeletons'

type Expense = {
  id: number
  date: string
  category: string
  amount: number
  transactionType: string | null
  isExcludedFromReports: boolean
}

function isRefund(e: Expense): boolean {
  return (e.transactionType ?? '').toLowerCase().includes('refund')
}

type CategoryInfo = {
  name: string
  spentThisMonth: number
  isExcludedFromReports: boolean
  monthlyBudget: number | null
}

const nzd = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' })

// Pleasant qualitative palette — avoids red/green confusion with amounts.
const palette = [
  '#2563eb', '#059669', '#d97706', '#9333ea', '#dc2626',
  '#0891b2', '#ca8a04', '#e11d48', '#4f46e5', '#15803d',
  '#b45309', '#7c3aed', '#be123c', '#047857', '#db2777',
]

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999)
}

export default function Dashboard() {
  const { user } = useAuth()
  const pieFilter = loadPieCategoryFilter(user?.email ?? null)
  const toast = useToast()
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [excludedCategories, setExcludedCategories] = useState<Set<string>>(new Set())
  const [budgets, setBudgets] = useState<CategoryInfo[]>([])
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [categoriesInitialised, setCategoriesInitialised] = useState(false)
  const [loading, setLoading] = useState(true)

  const now = new Date()
  const monthStart = startOfMonth(now)
  const monthEnd = endOfMonth(now)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [exp, cats] = await Promise.all([
        apiFetch<Expense[]>('/api/expenses'),
        apiFetch<CategoryInfo[]>('/api/categories/stats'),
      ])
      setExpenses(exp)
      setExcludedCategories(new Set(cats.filter(c => c.isExcludedFromReports).map(c => c.name.toLowerCase())))
      setBudgets(cats.filter(c => c.monthlyBudget != null && c.monthlyBudget > 0 && !c.isExcludedFromReports))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const allChartCategories = useMemo(() => {
    const set = new Set<string>()
    for (const e of expenses) {
      if (e.isExcludedFromReports) continue
      if (excludedCategories.has((e.category ?? '').toLowerCase())) continue
      if (e.amount >= 0 && !isRefund(e)) continue
      set.add(e.category || 'Uncategorized')
    }
    return [...set].sort()
  }, [expenses, excludedCategories])

  useEffect(() => {
    if (!categoriesInitialised && allChartCategories.length > 0) {
      setSelectedCategories(allChartCategories)
      setCategoriesInitialised(true)
    }
  }, [allChartCategories, categoriesInitialised])

  const monthlyByCategory = useMemo(() => {
    const catFilter = new Set(selectedCategories.map(c => c.toLowerCase()))
    const allSelected = selectedCategories.length === allChartCategories.length

    const map = new Map<string, Map<string, number>>()
    const monthsSet = new Set<string>()

    for (const e of expenses) {
      if (e.isExcludedFromReports) continue
      if (excludedCategories.has((e.category ?? '').toLowerCase())) continue
      const refund = isRefund(e)
      if (e.amount >= 0 && !refund) continue
      if (!catFilter.has((e.category ?? '').toLowerCase())) continue
      const d = new Date(e.date)
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      monthsSet.add(monthKey)
      const cat = e.category || 'Uncategorized'
      if (!map.has(cat)) map.set(cat, new Map())
      const inner = map.get(cat)!
      inner.set(monthKey, (inner.get(monthKey) ?? 0) + (-e.amount))
    }

    const months = [...monthsSet].sort()
    const categoryTotals = [...map.entries()]
      .map(([cat, byMonth]) => ({ category: cat, total: [...byMonth.values()].reduce((a, b) => a + b, 0), byMonth }))
      .sort((a, b) => b.total - a.total)

    // Only bucket into "Other" when all categories are selected and there are too many to fit nicely.
    const TOP_N = 8
    if (!allSelected || categoryTotals.length <= TOP_N) return { months, series: categoryTotals }

    const top = categoryTotals.slice(0, TOP_N)
    const rest = categoryTotals.slice(TOP_N)
    const otherByMonth = new Map<string, number>()
    for (const c of rest) for (const [m, v] of c.byMonth) otherByMonth.set(m, (otherByMonth.get(m) ?? 0) + v)
    return { months, series: [...top, { category: 'Other', total: rest.reduce((s, c) => s + c.total, 0), byMonth: otherByMonth }] }
  }, [expenses, excludedCategories, selectedCategories, allChartCategories])

  const monthlyLabels = monthlyByCategory.months.map(m => {
    const [y, mo] = m.split('-').map(Number)
    return new Date(y, mo - 1, 1).toLocaleDateString('en-NZ', { month: 'short', year: '2-digit' })
  })

  const monthlySeries = monthlyByCategory.series.map((s, i) => ({
    data: monthlyByCategory.months.map(m => s.byMonth.get(m) ?? 0),
    label: s.category,
    stack: 'total',
    color: palette[i % palette.length],
  }))

  const monthlyTotals = monthlyByCategory.months.map(m =>
    monthlyByCategory.series.reduce((sum, s) => sum + (s.byMonth.get(m) ?? 0), 0))
  const biggestMonthIndex = monthlyTotals.length === 0 ? -1 : monthlyTotals.indexOf(Math.max(...monthlyTotals))

  const breakdown = useMemo(() => {
    const allowList = pieFilter ? new Set(pieFilter.map(c => c.toLowerCase())) : null
    const map = new Map<string, number>()
    for (const e of expenses) {
      if (e.isExcludedFromReports) continue
      if (excludedCategories.has((e.category ?? '').toLowerCase())) continue
      const d = new Date(e.date)
      if (d < monthStart || d > monthEnd) continue
      const refund = isRefund(e)
      if (e.amount >= 0 && !refund) continue
      const cat = e.category || 'Uncategorized'
      if (allowList && !allowList.has(cat.toLowerCase())) continue
      map.set(cat, (map.get(cat) ?? 0) + (-e.amount))
    }
    return [...map.entries()]
      .filter(([, total]) => total > 0)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total)
  }, [expenses, excludedCategories, monthStart, monthEnd, pieFilter])

  const total = breakdown.reduce((sum, b) => sum + b.total, 0)

  const pieData = breakdown.map((row, i) => ({
    id: i,
    value: row.total,
    label: row.category,
    color: palette[i % palette.length],
  }))

  const monthLabel = now.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })

  if (loading) return <DashboardSkeleton />

  return (
    <div>
      <h1>Dashboard</h1>


      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems="center">
          <Box sx={{ flex: 1, minWidth: 280 }}>
            <Typography variant="body2" color="textSecondary">{monthLabel}</Typography>
            <Typography variant="h4" sx={{ color: '#b91c1c' }}>{nzd.format(total)}</Typography>
            <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
              {breakdown.length} categor{breakdown.length === 1 ? 'y' : 'ies'} this month
            </Typography>
          </Box>
          <Box sx={{ width: { xs: '100%', md: 460 }, height: 340 }}>
            {pieData.length === 0 ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                <Typography variant="body2" color="textSecondary">No spending yet in {monthLabel}.</Typography>
              </Box>
            ) : (
              <PieChart
                series={[{
                  data: pieData,
                  innerRadius: 60,
                  outerRadius: 130,
                  paddingAngle: 1,
                  cornerRadius: 3,
                  highlightScope: { fade: 'global', highlight: 'item' },
                  arcLabel: item => `${((item.value / total) * 100).toFixed(0)}%`,
                  arcLabelMinAngle: 20,
                }]}
                height={340}
                sx={{
                  '& .MuiPieChart-arcLabel, & .MuiPieArcLabel-root, & text': {
                    fill: '#ffffff !important',
                    fontWeight: 600,
                    fontSize: 12,
                  },
                }}
              />
            )}
          </Box>
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={2} sx={{ mb: 2 }}>
          <Typography variant="h6">Monthly spending by category</Typography>
          <Autocomplete
            multiple
            disableCloseOnSelect
            size="small"
            options={allChartCategories}
            value={selectedCategories}
            onChange={(_, v) => setSelectedCategories(v.length === 0 ? allChartCategories : v)}
            sx={{ minWidth: 280, maxWidth: 520 }}
            renderInput={(params) => <TextField {...params} label={`Categories (${selectedCategories.length}/${allChartCategories.length})`} />}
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
              if (value.length === allChartCategories.length && value.length > 0) {
                return [<Chip key="all" variant="outlined" label="All" size="small" />]
              }
              if (value.length > 5) {
                return [<Chip key="many" variant="outlined" label={`${value.length} selected`} size="small" />]
              }
              return value.map((option, index) => (
                <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
              ))
            }}
          />
          {biggestMonthIndex >= 0 && (
            <Typography variant="body2" color="textSecondary">
              Highest: <strong>{monthlyLabels[biggestMonthIndex]}</strong> — {nzd.format(monthlyTotals[biggestMonthIndex])}
            </Typography>
          )}
        </Stack>
        {monthlyByCategory.months.length === 0 ? (
          <Typography variant="body2" color="textSecondary" sx={{ py: 3, textAlign: 'center' }}>
            No spending data yet.
          </Typography>
        ) : (
          <>
            <Box sx={{ width: '100%', height: 340 }}>
              <BarChart
                xAxis={[{ scaleType: 'band', data: monthlyLabels }]}
                yAxis={[{ valueFormatter: (v: number | null) => v === null ? '' : nzd.format(v) }]}
                series={monthlySeries.map(s => ({ ...s, label: undefined }))}
                height={340}
                margin={{ left: 70 }}
                hideLegend
              />
            </Box>
            <Stack
              direction="row"
              flexWrap="wrap"
              useFlexGap
              spacing={1}
              sx={{ mt: 2, justifyContent: 'center' }}
            >
              {monthlySeries.map(s => (
                <Stack key={s.label as string} direction="row" alignItems="center" spacing={0.5}>
                  <Box sx={{ width: 12, height: 12, borderRadius: 0.5, backgroundColor: s.color }} />
                  <Typography variant="caption">{s.label as string}</Typography>
                </Stack>
              ))}
            </Stack>
          </>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Budgets — {monthLabel}</Typography>
        {budgets.length === 0 ? (
          <Typography variant="body2" color="textSecondary">
            No budgets set. Go to <strong>Categories</strong> to set a monthly budget for any category.
          </Typography>
        ) : (
          <Stack spacing={2}>
            {budgets.map(b => {
              const budget = b.monthlyBudget ?? 0
              const spent = b.spentThisMonth
              const pct = budget > 0 ? (spent / budget) * 100 : 0
              const over = spent > budget
              const color = pct >= 100 ? '#dc2626' : pct >= 80 ? '#d97706' : '#059669'
              return (
                <Box key={b.name}>
                  <Stack direction="row" justifyContent="space-between" alignItems="baseline">
                    <Typography sx={{ fontWeight: 500 }}>{b.name}</Typography>
                    <Typography variant="body2" sx={{ color }}>
                      {nzd.format(spent)} / {nzd.format(budget)}
                      {' · '}
                      {over
                        ? `${nzd.format(spent - budget)} over`
                        : `${nzd.format(budget - spent)} left`}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(pct, 100)}
                    sx={{
                      height: 8,
                      borderRadius: 4,
                      mt: 0.5,
                      backgroundColor: '#e5e7eb',
                      '& .MuiLinearProgress-bar': { backgroundColor: color },
                    }}
                  />
                </Box>
              )
            })}
          </Stack>
        )}
      </Paper>
    </div>
  )
}
