import { Box, Paper, Skeleton, Stack } from '@mui/material'

export function TablePageSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <Box>
      <Skeleton variant="text" width={160} height={36} sx={{ mb: 2 }} />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <Skeleton variant="rounded" height={40} sx={{ flex: 1 }} />
        <Skeleton variant="rounded" height={40} sx={{ width: { md: 280 } }} />
      </Stack>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={1}>
          {Array.from({ length: rows }).map((_, i) => (
            <Stack key={i} direction="row" spacing={2} alignItems="center">
              <Skeleton variant="text" width={90} />
              <Skeleton variant="text" width={140} />
              <Skeleton variant="text" sx={{ flex: 1 }} />
              <Skeleton variant="text" width={80} />
              <Skeleton variant="rounded" width={30} height={30} />
            </Stack>
          ))}
        </Stack>
      </Paper>
    </Box>
  )
}

export function DashboardSkeleton() {
  return (
    <Box>
      <Skeleton variant="text" width={160} height={36} sx={{ mb: 2 }} />
      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems="center">
          <Box sx={{ flex: 1, minWidth: 280 }}>
            <Skeleton variant="text" width={120} />
            <Skeleton variant="text" width={200} height={48} />
            <Skeleton variant="text" width={160} />
          </Box>
          <Skeleton variant="circular" width={260} height={260} />
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Skeleton variant="text" width={220} height={28} sx={{ mb: 2 }} />
        <Skeleton variant="rounded" width="100%" height={340} />
      </Paper>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Skeleton variant="text" width={180} height={28} sx={{ mb: 2 }} />
        <Stack spacing={2}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Box key={i}>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Skeleton variant="text" width={120} />
                <Skeleton variant="text" width={160} />
              </Stack>
              <Skeleton variant="rounded" height={8} />
            </Box>
          ))}
        </Stack>
      </Paper>
    </Box>
  )
}

export function ReportsSkeleton() {
  return (
    <Box>
      <Skeleton variant="text" width={160} height={36} sx={{ mb: 2 }} />
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Skeleton variant="circular" width={32} height={32} />
          <Skeleton variant="text" width={180} />
          <Skeleton variant="circular" width={32} height={32} />
          <Box sx={{ flex: 1 }} />
          <Skeleton variant="text" width={120} />
        </Stack>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Skeleton variant="text" width={200} />
        <Skeleton variant="text" width={180} height={44} />
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Skeleton variant="text" width={180} height={28} sx={{ mb: 2 }} />
        <Stack spacing={1}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Stack key={i} direction="row" spacing={2} alignItems="center">
              <Skeleton variant="text" width={140} />
              <Skeleton variant="text" width={90} />
              <Skeleton variant="text" width={60} />
              <Skeleton variant="rounded" sx={{ flex: 1 }} height={8} />
            </Stack>
          ))}
        </Stack>
      </Paper>
    </Box>
  )
}

export function ReconcileSkeleton() {
  return (
    <Box>
      <Skeleton variant="text" width={160} height={36} sx={{ mb: 2 }} />
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Skeleton variant="text" width={200} sx={{ flex: 1 }} />
          <Skeleton variant="rounded" width={120} height={32} />
        </Stack>
      </Paper>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
        <Skeleton variant="text" width={260} />
        <Skeleton variant="rounded" width={140} height={32} />
        <Skeleton variant="rounded" sx={{ flex: 1 }} height={40} />
      </Stack>
      <Stack spacing={2}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Paper key={i} variant="outlined" sx={{ p: 2 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="center" sx={{ mb: 1 }}>
              <Skeleton variant="text" sx={{ flex: 1 }} width="60%" />
              <Skeleton variant="rounded" width={220} height={40} />
              <Skeleton variant="rounded" width={220} height={40} />
              <Skeleton variant="rounded" width={100} height={40} />
            </Stack>
            <Stack spacing={1}>
              {Array.from({ length: 3 }).map((__, j) => (
                <Stack key={j} direction="row" spacing={2}>
                  <Skeleton variant="text" width={90} />
                  <Skeleton variant="text" sx={{ flex: 1 }} />
                  <Skeleton variant="text" width={80} />
                </Stack>
              ))}
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Box>
  )
}
