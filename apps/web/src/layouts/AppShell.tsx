import { useState, type ReactNode } from 'react';
import {
  AppBar,
  Avatar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Container,
  Drawer,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AppLogo } from '../components/AppLogo';
import { useAuth } from '../features/auth/AuthContext';
import { NotificationsPopover } from '../features/notifications/NotificationsPopover';
import { useColorMode } from '../hooks/useColorMode';

const DRAWER_WIDTH = 248;

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Jobs', path: '/jobs', icon: <WorkOutlineRoundedIcon /> },
  { label: 'Resume', path: '/resume', icon: <DescriptionOutlinedIcon /> },
  { label: 'Tracker', path: '/tracker', icon: <ViewKanbanOutlinedIcon /> },
  { label: 'Profile', path: '/profile', icon: <PersonOutlineRoundedIcon /> },
];

export function AppShell() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, toggleColorMode } = useColorMode();
  const { user, logout } = useAuth();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const activePath =
    NAV_ITEMS.find((item) => location.pathname.startsWith(item.path))?.path ?? '/jobs';

  const initials =
    user?.fullName
      ?.split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U';

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {isDesktop ? (
        <Drawer
          variant="permanent"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              px: 2,
              py: 2.5,
              display: 'flex',
              flexDirection: 'column',
            },
          }}
        >
          <Box sx={{ px: 1, mb: 4 }}>
            <AppLogo />
          </Box>
          <List component="nav" aria-label="Primary navigation" sx={{ flex: 1 }}>
            {NAV_ITEMS.map((item) => (
              <ListItem key={item.path} disablePadding>
                <ListItemButton
                  selected={activePath === item.path}
                  onClick={() => navigate(item.path)}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{ fontWeight: activePath === item.path ? 600 : 500 }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
          <Stack direction="row" spacing={1.5} sx={{ px: 1, pt: 2 }}>
            <Link component={RouterLink} to="/privacy" variant="caption" color="text.secondary" underline="hover">
              Privacy
            </Link>
            <Link component={RouterLink} to="/terms" variant="caption" color="text.secondary" underline="hover">
              Terms
            </Link>
          </Stack>
        </Drawer>
      ) : null}

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar position="sticky">
          <Toolbar sx={{ gap: 1 }}>
            {!isDesktop ? <AppLogo compact /> : null}
            <Box sx={{ flex: 1 }} />
            <Tooltip title={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
              <IconButton
                onClick={toggleColorMode}
                aria-label={mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              >
                {mode === 'light' ? <DarkModeOutlinedIcon /> : <LightModeOutlinedIcon />}
              </IconButton>
            </Tooltip>
            <NotificationsPopover />
            <Tooltip title="Account menu">
              <IconButton
                onClick={(event) => setMenuAnchor(event.currentTarget)}
                aria-label="Open account menu"
                sx={{ p: 0.5 }}
              >
                <Avatar
                  src={user?.avatarUrl ?? undefined}
                  alt={user?.fullName ?? 'User'}
                  sx={{ width: 34, height: 34, bgcolor: 'primary.main', fontSize: '0.85rem' }}
                >
                  {initials}
                </Avatar>
              </IconButton>
            </Tooltip>
            <Menu
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <Box sx={{ px: 2, py: 1 }}>
                <Typography variant="subtitle2">{user?.fullName}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {user?.email}
                </Typography>
              </Box>
              <MenuItem
                onClick={() => {
                  setMenuAnchor(null);
                  navigate('/profile');
                }}
              >
                Profile
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setMenuAnchor(null);
                  void logout();
                }}
              >
                <LogoutRoundedIcon fontSize="small" sx={{ mr: 1 }} />
                Sign out
              </MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>

        <Box
          component="main"
          sx={{
            flex: 1,
            py: { xs: 3, md: 4 },
            pb: { xs: 11, md: 5 },
          }}
        >
          <Container maxWidth="lg">
            <Outlet />
          </Container>
        </Box>

        {!isDesktop ? (
          <Paper
            elevation={3}
            sx={{
              position: 'fixed',
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: theme.zIndex.appBar,
              borderTop: `1px solid ${theme.palette.divider}`,
              borderRadius: 0,
            }}
          >
            <BottomNavigation
              showLabels
              value={activePath}
              onChange={(_, newValue: string) => navigate(newValue)}
              aria-label="Primary navigation"
            >
              {NAV_ITEMS.map((item) => (
                <BottomNavigationAction
                  key={item.path}
                  label={item.label}
                  value={item.path}
                  icon={item.icon}
                />
              ))}
            </BottomNavigation>
          </Paper>
        ) : null}
      </Box>
    </Box>
  );
}
