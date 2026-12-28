import { createTheme, type PaletteMode } from '@mui/material/styles';

export function buildAppTheme(mode: PaletteMode) {
  const isLight = mode === 'light';

  return createTheme({
    palette: {
      mode,
      primary: {
        main: '#4F46E5',
        light: isLight ? '#818CF8' : '#A5B4FC',
        dark: '#3730A3',
        contrastText: '#FFFFFF',
      },
      secondary: {
        main: isLight ? '#0F172A' : '#E2E8F0',
      },
      background: {
        default: isLight ? '#F5F7FB' : '#0F1117',
        paper: isLight ? '#FFFFFF' : '#171B26',
      },
      text: {
        primary: isLight ? '#0F172A' : '#F1F5F9',
        secondary: isLight ? '#475569' : '#94A3B8',
      },
      divider: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(241, 245, 249, 0.1)',
      success: {
        main: isLight ? '#059669' : '#34D399',
      },
      warning: {
        main: isLight ? '#D97706' : '#FBBF24',
      },
      error: {
        main: isLight ? '#DC2626' : '#F87171',
      },
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      h4: { fontWeight: 700, letterSpacing: '-0.02em' },
      h5: { fontWeight: 700, letterSpacing: '-0.015em' },
      h6: { fontWeight: 600, letterSpacing: '-0.01em' },
      subtitle1: { fontWeight: 600 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            WebkitFontSmoothing: 'antialiased',
          },
        },
      },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 18,
            border: `1px solid ${theme.palette.divider}`,
            backgroundImage: 'none',
            boxShadow:
              theme.palette.mode === 'light'
                ? '0 2px 10px rgba(15, 23, 42, 0.03)'
                : '0 2px 12px rgba(0, 0, 0, 0.25)',
          }),
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            borderRadius: 12,
            paddingLeft: 18,
            paddingRight: 18,
            minHeight: 42,
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          fullWidth: true,
          size: 'medium',
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: ({ theme }) => ({
            borderRight: `1px solid ${theme.palette.divider}`,
          }),
        },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
          root: ({ theme }) => ({
            backgroundColor:
              theme.palette.mode === 'light'
                ? 'rgba(255, 255, 255, 0.86)'
                : 'rgba(23, 27, 38, 0.86)',
            backdropFilter: 'blur(12px)',
            borderBottom: `1px solid ${theme.palette.divider}`,
            color: theme.palette.text.primary,
          }),
        },
      },
      MuiListItemButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 12,
            marginBottom: 4,
            '&.Mui-selected': {
              backgroundColor:
                theme.palette.mode === 'light'
                  ? 'rgba(79, 70, 229, 0.1)'
                  : 'rgba(129, 140, 248, 0.16)',
              color: theme.palette.mode === 'light' ? '#3730A3' : '#C7D2FE',
              '& .MuiListItemIcon-root': {
                color: theme.palette.mode === 'light' ? '#4F46E5' : '#A5B4FC',
              },
            },
          }),
        },
      },
    },
  });
}
