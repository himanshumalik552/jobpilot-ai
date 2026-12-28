import type { ReactNode } from 'react';
import { Box, Card, CardContent, Container, IconButton, Tooltip } from '@mui/material';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import { AppLogo } from '../../components/AppLogo';
import { useColorMode } from '../../hooks/useColorMode';

export function AuthCardLayout({ children }: { children: ReactNode }) {
  const { mode, toggleColorMode } = useColorMode();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        px: 2,
        py: 3,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: 1080,
          width: '100%',
          mx: 'auto',
          mb: 4,
        }}
      >
        <AppLogo />
        <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
          <IconButton
            onClick={toggleColorMode}
            aria-label={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {mode === 'light' ? <DarkModeOutlinedIcon /> : <LightModeOutlinedIcon />}
          </IconButton>
        </Tooltip>
      </Box>

      <Container maxWidth="xs" sx={{ my: 'auto', pb: 6 }}>
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>{children}</CardContent>
        </Card>
      </Container>
    </Box>
  );
}
