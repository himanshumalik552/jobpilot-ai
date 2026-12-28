import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Popover,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded';
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded';
import { useNavigate } from 'react-router-dom';
import {
  useNotificationsControllerList,
  useNotificationsControllerMarkAllRead,
  useNotificationsControllerMarkRead,
  useNotificationsControllerSendDigest,
} from '../../api/generated/notifications/notifications';

export function NotificationsPopover() {
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [digestStatus, setDigestStatus] = useState<string | null>(null);

  const listQuery = useNotificationsControllerList();
  const markRead = useNotificationsControllerMarkRead();
  const markAllRead = useNotificationsControllerMarkAllRead();
  const sendDigest = useNotificationsControllerSendDigest();

  const items = listQuery.data ?? [];
  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleOpen = (e: React.MouseEvent<HTMLElement>) => {
    setAnchor(e.currentTarget);
    setDigestStatus(null);
    void listQuery.refetch();
  };

  const handleSendDigest = async () => {
    const res = await sendDigest.mutateAsync();
    setDigestStatus(res.message);
    await listQuery.refetch();
  };

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton aria-label="Open notifications" onClick={handleOpen}>
          <Badge badgeContent={unreadCount} color="primary">
            <NotificationsNoneRoundedIcon />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 360, maxWidth: '92vw', borderRadius: 3 } } }}
      >
        <Box sx={{ p: 2 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle1">Notifications</Typography>
            <Stack direction="row" spacing={0.5}>
              <Tooltip title="Send daily digest now">
                <IconButton
                  size="small"
                  aria-label="Send daily digest"
                  disabled={sendDigest.isPending}
                  onClick={() => void handleSendDigest()}
                >
                  <MailOutlineRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Mark all as read">
                <IconButton
                  size="small"
                  aria-label="Mark all notifications read"
                  disabled={unreadCount === 0 || markAllRead.isPending}
                  onClick={async () => {
                    await markAllRead.mutateAsync();
                    await listQuery.refetch();
                  }}
                >
                  <DoneAllRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>
          {digestStatus ? (
            <Typography variant="caption" color="primary.main" sx={{ display: 'block', mt: 0.75 }}>
              {digestStatus}
            </Typography>
          ) : null}
        </Box>

        <Divider />

        {items.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No notifications yet. Follow companies or send a daily digest.
            </Typography>
            <Button
              size="small"
              sx={{ mt: 1 }}
              disabled={sendDigest.isPending}
              onClick={() => void handleSendDigest()}
            >
              Generate digest now
            </Button>
          </Box>
        ) : (
          <List sx={{ maxHeight: 340, overflowY: 'auto', py: 0 }}>
            {items.map((item) => (
              <ListItemButton
                key={item.id}
                onClick={async () => {
                  if (!item.isRead) {
                    await markRead.mutateAsync({ id: item.id });
                    await listQuery.refetch();
                  }
                  setAnchor(null);
                  if (item.link) navigate(item.link);
                }}
                sx={{
                  alignItems: 'flex-start',
                  bgcolor: item.isRead ? 'transparent' : 'action.hover',
                  borderBottom: 1,
                  borderColor: 'divider',
                  borderRadius: 0,
                  mb: 0,
                }}
              >
                <ListItemText
                  primary={item.title}
                  secondary={item.body.slice(0, 140)}
                  primaryTypographyProps={{
                    variant: 'body2',
                    fontWeight: item.isRead ? 500 : 700,
                  }}
                  secondaryTypographyProps={{
                    variant: 'caption',
                    sx: { whiteSpace: 'pre-line' },
                  }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </Popover>
    </>
  );
}
