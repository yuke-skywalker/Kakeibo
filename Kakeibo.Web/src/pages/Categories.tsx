import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Autocomplete, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, IconButton, MenuItem,
  Paper, Select, Stack, Switch, TextField, Tooltip, Typography,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel,
} from '@mui/material'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import EditIcon from '@mui/icons-material/EditOutlined'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/DeleteOutline'
import { apiFetch, ApiError } from '../lib/api'
import { useToast } from "../lib/toast"
import { TablePageSkeleton } from '../components/Skeletons'

type CategoryInfo = {
  name: string
  expenseCount: number
  totalSpent: number
  spentThisMonth: number
  isExcludedFromReports: boolean
  monthlyBudget: number | null
  categoryGroupId: number | null
  categoryGroupName: string | null
  hasRule: boolean
  isHardcoded: boolean
}

type CategoryGroup = {
  id: number
  name: string
  monthlyBudget: number | null
  members: string[]
}

type SortKey = 'name' | 'count' | 'total'

const nzd = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' })

export default function Categories() {
  const toast = useToast()
  const [categories, setCategories] = useState<CategoryInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('total')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [addSaving, setAddSaving] = useState(false)

  const [groups, setGroups] = useState<CategoryGroup[]>([])
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [groupBudget, setGroupBudget] = useState('')
  const [groupInitialMembers, setGroupInitialMembers] = useState<string[]>([])
  const [groupSaving, setGroupSaving] = useState(false)
  const [memberDialogGroup, setMemberDialogGroup] = useState<CategoryGroup | null>(null)
  const [memberSelection, setMemberSelection] = useState<string[]>([])
  const [memberSaving, setMemberSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [data, grps] = await Promise.all([
        apiFetch<CategoryInfo[]>('/api/categories/stats'),
        apiFetch<CategoryGroup[]>('/api/category-groups'),
      ])
      setCategories(data)
      setGroups(grps)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load categories')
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
      toast.success(`"${cat.name}" ${!cat.isExcludedFromReports ? 'hidden from' : 'shown in'} reports.`)
    } catch (err) {
      // Revert on failure
      setCategories(prev => prev.map(c => c.name === cat.name ? { ...c, isExcludedFromReports: cat.isExcludedFromReports } : c))
      toast.error(err instanceof ApiError ? err.message : 'Failed to update category')
    }
  }

  async function createGroup() {
    const trimmed = groupName.trim()
    if (!trimmed) { toast.error('Group name required.'); return }
    const budget = groupBudget.trim() === '' ? null : Number(groupBudget)
    if (budget != null && (Number.isNaN(budget) || budget < 0)) { toast.error('Invalid budget.'); return }
    setGroupSaving(true)
    try {
      const created = await apiFetch<{ id: number; name: string }>('/api/category-groups', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed, monthlyBudget: budget }),
      })
      if (groupInitialMembers.length > 0) {
        await apiFetch(`/api/category-groups/${created.id}/members`, {
          method: 'PUT',
          body: JSON.stringify({ memberNames: groupInitialMembers }),
        })
      }
      toast.success(
        groupInitialMembers.length > 0
          ? `Group "${trimmed}" created with ${groupInitialMembers.length} categor${groupInitialMembers.length === 1 ? 'y' : 'ies'}.`
          : `Group "${trimmed}" created.`,
      )
      setGroupDialogOpen(false)
      setGroupName('')
      setGroupBudget('')
      setGroupInitialMembers([])
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create group')
    } finally {
      setGroupSaving(false)
    }
  }

  function openEditMembers(g: CategoryGroup) {
    setMemberDialogGroup(g)
    setMemberSelection(g.members)
  }

  async function saveMembers() {
    if (!memberDialogGroup) return
    setMemberSaving(true)
    try {
      await apiFetch(`/api/category-groups/${memberDialogGroup.id}/members`, {
        method: 'PUT',
        body: JSON.stringify({ memberNames: memberSelection }),
      })
      toast.success(`Updated members of "${memberDialogGroup.name}".`)
      setMemberDialogGroup(null)
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update members')
    } finally {
      setMemberSaving(false)
    }
  }

  async function deleteGroup(id: number) {
    try {
      await apiFetch(`/api/category-groups/${id}`, { method: 'DELETE' })
      toast.success('Group deleted.')
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to delete group')
    }
  }

  async function updateGroupBudget(g: CategoryGroup, value: string) {
    const budget = value.trim() === '' ? null : Number(value)
    if (budget != null && (Number.isNaN(budget) || budget < 0)) return
    setGroups(prev => prev.map(x => x.id === g.id ? { ...x, monthlyBudget: budget } : x))
    try {
      await apiFetch(`/api/category-groups/${g.id}`, {
        method: 'PUT',
        body: JSON.stringify({ monthlyBudget: budget == null ? -1 : budget }),
      })
    } catch (err) {
      setGroups(prev => prev.map(x => x.id === g.id ? { ...x, monthlyBudget: g.monthlyBudget } : x))
      toast.error(err instanceof ApiError ? err.message : 'Failed to update budget')
    }
  }

  async function assignCategoryToGroup(cat: CategoryInfo, groupId: number | null) {
    setCategories(prev => prev.map(c => c.name === cat.name ? {
      ...c,
      categoryGroupId: groupId,
      categoryGroupName: groupId == null ? null : (groups.find(g => g.id === groupId)?.name ?? null),
    } : c))
    try {
      await apiFetch(`/api/categories/${encodeURIComponent(cat.name)}`, {
        method: 'PUT',
        body: JSON.stringify({ categoryGroupId: groupId ?? -1 }),
      })
      await load()
    } catch (err) {
      setCategories(prev => prev.map(c => c.name === cat.name ? cat : c))
      toast.error(err instanceof ApiError ? err.message : 'Failed to assign group')
    }
  }

  async function createCategory() {
    const trimmed = newName.trim()
    if (!trimmed) { toast.error('Category name required.'); return }
    if (categories.some(c => c.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`"${trimmed}" already exists.`)
      return
    }
    setAddSaving(true)
    try {
      await apiFetch(`/api/categories/${encodeURIComponent(trimmed)}`, {
        method: 'PUT',
        body: JSON.stringify({ isExcludedFromReports: false }),
      })
      toast.success(`Created "${trimmed}".`)
      setAddOpen(false)
      setNewName('')
      await load()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to create category')
    } finally {
      setAddSaving(false)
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
      toast.error(err instanceof ApiError ? err.message : 'Failed to update budget')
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

  if (loading) return <TablePageSkeleton />


  return (
    <div>
      <h1>Categories</h1>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Every category you've used across your expenses, rules, and built-in defaults. Toggle <em>Hide from reports</em> to exclude a whole category (useful for transfers, big one-offs, loan repayments).
      </Typography>


      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ flex: 1 }}>Budget groups ({groups.length})</Typography>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setGroupDialogOpen(true)} sx={{ textTransform: 'none' }}>
            Add group
          </Button>
        </Stack>
        {groups.length === 0 ? (
          <Typography variant="body2" color="textSecondary">
            Group related categories (e.g. <em>Groceries</em> + <em>Eating Out</em> → <em>Food</em>) to track a combined budget.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {groups.map(g => (
              <Stack key={g.id} direction="row" alignItems="center" spacing={2} sx={{ p: 1, borderRadius: 1, '&:hover': { backgroundColor: 'action.hover' } }}>
                <Typography sx={{ fontWeight: 500, minWidth: 140 }}>{g.name}</Typography>
                <Stack direction="row" spacing={0.5} flexWrap="wrap" sx={{ flex: 1, gap: 0.5 }}>
                  {g.members.length === 0
                    ? <Typography variant="body2" color="textSecondary">No categories assigned yet.</Typography>
                    : g.members.map(m => <Chip key={m} size="small" variant="outlined" label={m} />)}
                </Stack>
                <TextField
                  size="small"
                  type="number"
                  defaultValue={g.monthlyBudget ?? ''}
                  onBlur={e => updateGroupBudget(g, e.target.value)}
                  slotProps={{ htmlInput: { min: 0, step: 10, style: { textAlign: 'right', width: 90 } } }}
                  placeholder="Budget"
                />
                <IconButton size="small" onClick={() => openEditMembers(g)} aria-label="Edit members">
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton size="small" onClick={() => deleteGroup(g.id)} aria-label="Delete group">
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Stack>
            ))}
          </Stack>
        )}
      </Paper>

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
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)} sx={{ textTransform: 'none' }}>
            Add category
          </Button>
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
                <TableCell>Group</TableCell>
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
                  <TableCell>
                    <FormControl size="small" sx={{ minWidth: 140 }}>
                      <Select
                        value={c.categoryGroupId ?? ''}
                        displayEmpty
                        onChange={e => {
                          const v = e.target.value as number | ''
                          assignCategoryToGroup(c, v === '' ? null : Number(v))
                        }}
                      >
                        <MenuItem value=""><em>— None —</em></MenuItem>
                        {groups.map(g => (
                          <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </TableCell>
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

      <Dialog open={memberDialogGroup !== null} onClose={() => setMemberDialogGroup(null)} fullWidth maxWidth="sm">
        <DialogTitle>Edit members — {memberDialogGroup?.name}</DialogTitle>
        <DialogContent>
          <Autocomplete
            multiple
            disableCloseOnSelect
            options={categories.map(c => c.name).sort()}
            value={memberSelection}
            onChange={(_, v) => setMemberSelection(v)}
            sx={{ mt: 1 }}
            renderInput={(params) => <TextField {...params} label={`Categories (${memberSelection.length} selected)`} placeholder="Add categories" />}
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
            renderTags={(value, getTagProps) => value.map((option, index) => (
              <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
            ))}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMemberDialogGroup(null)} disabled={memberSaving}>Cancel</Button>
          <Button onClick={saveMembers} variant="contained" disabled={memberSaving}>
            {memberSaving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={groupDialogOpen} onClose={() => setGroupDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add budget group</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Group name" value={groupName} onChange={e => setGroupName(e.target.value)} autoFocus />
            <TextField
              label="Monthly budget (optional)"
              type="number"
              value={groupBudget}
              onChange={e => setGroupBudget(e.target.value)}
              slotProps={{ htmlInput: { min: 0, step: 10 } }}
            />
            <Autocomplete
              multiple
              disableCloseOnSelect
              options={categories.map(c => c.name).sort()}
              value={groupInitialMembers}
              onChange={(_, v) => setGroupInitialMembers(v)}
              renderInput={(params) => <TextField {...params} label={`Members (${groupInitialMembers.length} selected)`} placeholder="Add categories" />}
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
              renderTags={(value, getTagProps) => value.map((option, index) => (
                <Chip variant="outlined" label={option} size="small" {...getTagProps({ index })} key={option} />
              ))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGroupDialogOpen(false)} disabled={groupSaving}>Cancel</Button>
          <Button onClick={createGroup} variant="contained" disabled={groupSaving || !groupName.trim()}>
            {groupSaving ? 'Saving…' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Add category</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Category name"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') createCategory() }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)} disabled={addSaving}>Cancel</Button>
          <Button onClick={createCategory} variant="contained" disabled={addSaving || !newName.trim()}>
            {addSaving ? 'Saving…' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
