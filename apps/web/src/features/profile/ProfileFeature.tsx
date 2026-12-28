import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid2,
  Link,
  MenuItem,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import DeleteForeverRoundedIcon from '@mui/icons-material/DeleteForeverRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import { Link as RouterLink } from 'react-router-dom';
import { useHealthControllerCheck } from '../../api/generated/health/health';
import {
  useProfilesControllerGetMe,
  useProfilesControllerUpdateMe,
} from '../../api/generated/profiles/profiles';
import {
  useUsersControllerDeleteAccount,
  usersControllerExportMyData,
} from '../../api/generated/users/users';
import { ErrorAlert } from '../../components/ErrorAlert';
import { LoadingCards } from '../../components/LoadingCards';
import { PageHeader } from '../../components/PageHeader';
import { downloadJsonObject } from '../../utils/download';
import { getApiErrorMessage } from '../../utils/error';
import { useAuth } from '../auth/AuthContext';

export function ProfileFeature() {
  const { user, logout } = useAuth();
  const healthQuery = useHealthControllerCheck();
  const profileQuery = useProfilesControllerGetMe();
  const updateProfile = useProfilesControllerUpdateMe();
  const deleteAccount = useUsersControllerDeleteAccount();

  const [headline, setHeadline] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [summary, setSummary] = useState('');
  const [writingTone, setWritingTone] = useState<'professional' | 'concise' | 'warm' | 'confident'>(
    'professional',
  );
  const [digestEnabled, setDigestEnabled] = useState(true);
  const [targetRolesText, setTargetRolesText] = useState('');
  const [locationsText, setLocationsText] = useState('');
  const [workModes, setWorkModes] = useState<Array<'remote' | 'hybrid' | 'onsite'>>([]);
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [noticePeriodDays, setNoticePeriodDays] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('');

  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setHeadline(p.headline ?? '');
    setPhone(p.phone ?? '');
    setLocation(p.location ?? '');
    setSummary(p.summary ?? '');
    setWritingTone((p.writingTone as typeof writingTone) || 'professional');
    setDigestEnabled(p.digestEnabled ?? true);
    setTargetRolesText((p.preferences?.targetRoles ?? []).join(', '));
    setLocationsText((p.preferences?.locations ?? []).join(', '));
    setWorkModes((p.preferences?.workModes as Array<'remote' | 'hybrid' | 'onsite'>) ?? []);
    setMinSalary(p.preferences?.minSalary != null ? String(p.preferences.minSalary) : '');
    setMaxSalary(p.preferences?.maxSalary != null ? String(p.preferences.maxSalary) : '');
    setCurrency(p.preferences?.currency ?? 'INR');
    setNoticePeriodDays(
      p.preferences?.noticePeriodDays != null ? String(p.preferences.noticePeriodDays) : '',
    );
    setExperienceLevel(p.preferences?.experienceLevel ?? '');
  }, [profileQuery.data]);

  const splitCsv = (val: string) =>
    val
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

  const handleSave = async () => {
    setSaveError(null);
    setSaveMessage(null);
    try {
      await updateProfile.mutateAsync({
        data: {
          headline: headline.trim() || null,
          phone: phone.trim() || null,
          location: location.trim() || null,
          summary: summary.trim() || null,
          writingTone,
          digestEnabled,
          preferences: {
            targetRoles: splitCsv(targetRolesText),
            locations: splitCsv(locationsText),
            workModes,
            minSalary: minSalary.trim() ? Number(minSalary) : null,
            maxSalary: maxSalary.trim() ? Number(maxSalary) : null,
            currency: currency.trim() || 'INR',
            noticePeriodDays: noticePeriodDays.trim() ? Number(noticePeriodDays) : null,
            experienceLevel: experienceLevel.trim() || null,
          },
        },
      });
      await profileQuery.refetch();
      setSaveMessage('Profile and job preferences saved.');
    } catch (error) {
      setSaveError(getApiErrorMessage(error, 'Could not save profile changes.'));
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setSaveError(null);
    try {
      const archive = await usersControllerExportMyData();
      downloadJsonObject(archive, `jobpilot-data-export-${new Date().toISOString().slice(0, 10)}.json`);
    } catch (error) {
      setSaveError(getApiErrorMessage(error, 'Could not export your data.'));
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    try {
      await deleteAccount.mutateAsync({ data: { confirmEmail } });
      setDeleteOpen(false);
      await logout();
    } catch (error) {
      setDeleteError(getApiErrorMessage(error, 'Could not delete account.'));
    }
  };

  const initials = user?.fullName
    ?.split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <Box>
      <PageHeader
        title="Profile"
        subtitle="Manage your details, job preferences, writing tone, and privacy controls."
        action={
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<LogoutRoundedIcon />}
            onClick={() => void logout()}
          >
            Sign out
          </Button>
        }
      />

      <Stack spacing={2.5}>
        <Card>
          <CardContent sx={{ p: 3 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} alignItems={{ sm: 'center' }}>
              <Avatar
                src={user?.avatarUrl ?? undefined}
                alt={user?.fullName ?? 'User avatar'}
                sx={{ width: 64, height: 64, bgcolor: 'primary.main', fontSize: '1.25rem' }}
              >
                {initials}
              </Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography variant="h6">{user?.fullName}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {user?.email}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                  <Chip size="small" label={`Provider: ${user?.authProvider ?? 'local'}`} variant="outlined" />
                  <Chip
                    size="small"
                    label={user?.emailVerified ? 'Email verified' : 'Email unverified'}
                    color={user?.emailVerified ? 'success' : 'default'}
                    variant="outlined"
                  />
                  {healthQuery.isLoading ? (
                    <Chip size="small" label="Checking API..." variant="outlined" />
                  ) : healthQuery.isError ? (
                    <Chip size="small" color="error" icon={<ErrorOutlineRoundedIcon />} label="API unreachable" />
                  ) : (
                    <Chip
                      size="small"
                      color="success"
                      icon={<CheckCircleOutlineRoundedIcon />}
                      label={`DB ${healthQuery.data?.database ?? 'ok'}`}
                    />
                  )}
                </Stack>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        {profileQuery.isLoading ? (
          <LoadingCards count={2} />
        ) : profileQuery.isError ? (
          <ErrorAlert
            title="Could not load profile"
            message={getApiErrorMessage(profileQuery.error)}
            onRetry={() => void profileQuery.refetch()}
          />
        ) : (
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Contact & Job Preferences
              </Typography>
              {saveMessage ? (
                <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }}>
                  {saveMessage}
                </Alert>
              ) : null}
              {saveError ? (
                <Box sx={{ mb: 2 }}>
                  <ErrorAlert message={saveError} />
                </Box>
              ) : null}

              <Grid2 container spacing={2}>
                <Grid2 size={{ xs: 12, md: 6 }}>
                  <TextField
                    label="Headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Senior Full-Stack Engineer"
                  />
                </Grid2>
                <Grid2 size={{ xs: 12, md: 3 }}>
                  <TextField
                    label="Phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Grid2>
                <Grid2 size={{ xs: 12, md: 3 }}>
                  <TextField
                    label="Current location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </Grid2>
                <Grid2 size={12}>
                  <TextField
                    label="Profile summary"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    multiline
                    minRows={3}
                  />
                </Grid2>

                <Grid2 size={{ xs: 12, md: 6 }}>
                  <TextField
                    label="Target roles (comma separated)"
                    value={targetRolesText}
                    onChange={(e) => setTargetRolesText(e.target.value)}
                    placeholder="Full Stack Engineer, Backend Engineer"
                  />
                </Grid2>
                <Grid2 size={{ xs: 12, md: 6 }}>
                  <TextField
                    label="Preferred locations (comma separated)"
                    value={locationsText}
                    onChange={(e) => setLocationsText(e.target.value)}
                    placeholder="Bengaluru, Hyderabad, Remote"
                  />
                </Grid2>

                <Grid2 size={{ xs: 12, md: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75 }}>
                    Work mode preference
                  </Typography>
                  <ToggleButtonGroup
                    value={workModes}
                    onChange={(_, val: Array<'remote' | 'hybrid' | 'onsite'>) => setWorkModes(val)}
                    size="small"
                    color="primary"
                  >
                    <ToggleButton value="remote">Remote</ToggleButton>
                    <ToggleButton value="hybrid">Hybrid</ToggleButton>
                    <ToggleButton value="onsite">Onsite</ToggleButton>
                  </ToggleButtonGroup>
                </Grid2>

                <Grid2 size={{ xs: 6, md: 3 }}>
                  <TextField
                    label="Experience level"
                    select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                  >
                    <MenuItem value="">Any</MenuItem>
                    <MenuItem value="intern">Intern</MenuItem>
                    <MenuItem value="junior">Junior (0–2 yrs)</MenuItem>
                    <MenuItem value="mid">Mid (2–5 yrs)</MenuItem>
                    <MenuItem value="senior">Senior (5–9 yrs)</MenuItem>
                    <MenuItem value="staff">Staff / Lead (9+ yrs)</MenuItem>
                  </TextField>
                </Grid2>

                <Grid2 size={{ xs: 6, md: 3 }}>
                  <TextField
                    label="Notice period (days)"
                    type="number"
                    value={noticePeriodDays}
                    onChange={(e) => setNoticePeriodDays(e.target.value)}
                  />
                </Grid2>

                <Grid2 size={{ xs: 4, md: 2 }}>
                  <TextField
                    label="Currency"
                    select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                  >
                    <MenuItem value="INR">INR</MenuItem>
                    <MenuItem value="USD">USD</MenuItem>
                    <MenuItem value="EUR">EUR</MenuItem>
                    <MenuItem value="GBP">GBP</MenuItem>
                  </TextField>
                </Grid2>
                <Grid2 size={{ xs: 4, md: 3 }}>
                  <TextField
                    label="Min salary"
                    type="number"
                    value={minSalary}
                    onChange={(e) => setMinSalary(e.target.value)}
                  />
                </Grid2>
                <Grid2 size={{ xs: 4, md: 3 }}>
                  <TextField
                    label="Max salary"
                    type="number"
                    value={maxSalary}
                    onChange={(e) => setMaxSalary(e.target.value)}
                  />
                </Grid2>
                <Grid2 size={{ xs: 12, md: 4 }}>
                  <TextField
                    label="Cover letter tone"
                    select
                    value={writingTone}
                    onChange={(e) => setWritingTone(e.target.value as typeof writingTone)}
                  >
                    <MenuItem value="professional">Professional</MenuItem>
                    <MenuItem value="concise">Concise & direct</MenuItem>
                    <MenuItem value="warm">Warm & collaborative</MenuItem>
                    <MenuItem value="confident">Confident & impact-led</MenuItem>
                  </TextField>
                </Grid2>
                <Grid2 size={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={digestEnabled}
                        onChange={(e) => setDigestEnabled(e.target.checked)}
                      />
                    }
                    label="Receive daily digest of best fresh job matches"
                  />
                </Grid2>
              </Grid2>

              <Divider sx={{ my: 2.5 }} />
              <Button
                variant="contained"
                startIcon={<SaveRoundedIcon />}
                disabled={updateProfile.isPending}
                onClick={() => void handleSave()}
              >
                {updateProfile.isPending ? 'Saving...' : 'Save preferences'}
              </Button>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Privacy & Data
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Export a JSON archive of your account data or permanently delete your account and all
              uploaded resume files. Read our{' '}
              <Link component={RouterLink} to="/privacy" underline="hover">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link component={RouterLink} to="/terms" underline="hover">
                Terms of Service
              </Link>
              .
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Button
                variant="outlined"
                startIcon={<DownloadRoundedIcon />}
                disabled={exporting}
                onClick={() => void handleExport()}
              >
                {exporting ? 'Preparing archive...' : 'Export my data (JSON)'}
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<DeleteForeverRoundedIcon />}
                onClick={() => {
                  setConfirmEmail('');
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
              >
                Delete account
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Delete your account?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            This permanently deletes your profile, uploaded resumes, tailored versions,
            applications, followed companies, and notifications. Type{' '}
            <strong>{user?.email}</strong> to confirm.
          </DialogContentText>
          {deleteError ? (
            <Box sx={{ mb: 2 }}>
              <ErrorAlert message={deleteError} />
            </Box>
          ) : null}
          <TextField
            label="Confirm your email"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            autoComplete="off"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleteAccount.isPending || confirmEmail.trim().toLowerCase() !== user?.email?.toLowerCase()}
            onClick={() => void handleDeleteAccount()}
          >
            {deleteAccount.isPending ? 'Deleting...' : 'Permanently delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
