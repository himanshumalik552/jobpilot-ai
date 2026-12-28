import { Box, Button, Card, CardContent, Container, Stack, Typography } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { useNavigate } from 'react-router-dom';
import { AppLogo } from '../components/AppLogo';

export function TermsPage() {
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
              Terms of Service
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Effective date: December 28, 2026
            </Typography>

            <Stack spacing={2.5}>
              <Box>
                <Typography variant="h6" gutterBottom>
                  1. Legal job platform usage
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  JobPilot AI aggregates openings exclusively from official APIs, public ATS job
                  board endpoints (Greenhouse, Lever, Workable, Ashby, SmartRecruiters), and
                  published schema.org JobPosting JSON-LD while respecting robots.txt. It does not
                  scrape LinkedIn or Naukri or automate logins.
                </Typography>
              </Box>
              <Box>
                <Typography variant="h6" gutterBottom>
                  2. Human review required
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  You remain responsible for reviewing every tailored resume, cover letter, and
                  application answer before submission. JobPilot AI never submits a job application
                  without your explicit confirmation.
                </Typography>
              </Box>
              <Box>
                <Typography variant="h6" gutterBottom>
                  3. Accuracy of credentials
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Only include truthful experience, degrees, dates, and skills in your resumes and
                  applications. Reject any AI suggestion that does not accurately reflect your
                  background.
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
