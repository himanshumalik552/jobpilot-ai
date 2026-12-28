import { Box, Typography } from '@mui/material';

export function AppLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
      <Box
        component="img"
        src="/icon.svg"
        alt="JobPilot AI logo"
        sx={{ width: compact ? 32 : 36, height: compact ? 32 : 36, borderRadius: 2 }}
      />
      <Typography variant={compact ? 'subtitle1' : 'h6'} component="span" sx={{ fontWeight: 700 }}>
        JobPilot{' '}
        <Box component="span" sx={{ color: 'primary.main' }}>
          AI
        </Box>
      </Typography>
    </Box>
  );
}
