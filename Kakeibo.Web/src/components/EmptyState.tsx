import { Box, Stack, Typography, type SxProps } from '@mui/material'
import type { ReactNode } from 'react'

export function EmptyState({
  icon,
  title,
  description,
  action,
  sx,
}: {
  icon?: ReactNode
  title: string
  description?: ReactNode
  action?: ReactNode
  sx?: SxProps
}) {
  return (
    <Stack alignItems="center" spacing={1.5} sx={{ py: 6, px: 2, textAlign: 'center', ...sx }}>
      {icon && (
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 56,
            height: 56,
            borderRadius: '50%',
            backgroundColor: 'action.hover',
            color: 'text.secondary',
            '& > svg': { fontSize: 28 },
          }}
        >
          {icon}
        </Box>
      )}
      <Typography variant="h6" sx={{ mt: icon ? 1 : 0 }}>{title}</Typography>
      {description && (
        <Typography variant="body2" color="textSecondary" sx={{ maxWidth: 360 }}>
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 1 }}>{action}</Box>}
    </Stack>
  )
}
