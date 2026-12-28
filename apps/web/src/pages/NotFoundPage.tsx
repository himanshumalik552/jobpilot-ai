import { Box, Button, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 1.5,
      }}
    >
      <Typography variant="h4">Page not found</Typography>
      <Typography variant="body1" color="text.secondary">
        The page you are looking for does not exist or has moved.
      </Typography>
      <Button variant="contained" onClick={() => navigate('/jobs')}>
        Go to Jobs
      </Button>
    </Box>
  );
}
