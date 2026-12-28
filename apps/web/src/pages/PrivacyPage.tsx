import { Box, Button, Card, CardContent, Container, Stack, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { useNavigate } from 'react-router-dom';
import { AppLogo } from '../components/AppLogo';

export function PrivacyPage() {
  const navigate = useNavigate();

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 4 }}>
      <Container maxWidth="md">
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
          <AppLogo />
          <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(-1)}>
            Back
          </Button>
        </Stack>
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h4" component="h1" gutterBottom>
              Privacy Policy
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Effective date: December 28, 2026
            </Typography>

            <Stack spacing={2.5}>
              <Box>
                <Typography variant="h6" gutterBottom>
                  1. Data we store
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  JobPilot AI stores your account details, profile and job preferences, uploaded
                  resumes (stored in object storage with only the key saved in PostgreSQL),
                  tailored resume versions, application tracker entries, followed companies, and
                  in-app notifications. All records are strictly scoped to your authenticated
                  account.
                </Typography>
              </Box>
              <Box>
                <Typography variant="h6" gutterBottom>
                  2. AI processing
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Resume parsing, tailoring suggestions, cover letters, and company career page
                  detection run strictly through the backend API—never directly from the browser.
                  Prompts instruct the AI provider never to invent employers, titles, dates,
                  degrees, or skills.
                </Typography>
              </Box>
              <Box>
                <Typography variant="h6" gutterBottom>
                  3. Export and deletion
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  You may download a complete JSON archive of your data or permanently delete your
                  account (including stored resume files and cascading database records) at any
                  time from the Profile page.
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
