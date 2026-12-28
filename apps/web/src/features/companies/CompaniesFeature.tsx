import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import BusinessOutlinedIcon from '@mui/icons-material/BusinessOutlined';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import {
  useCompaniesControllerDiscover,
  useCompaniesControllerFollow,
  useCompaniesControllerList,
  useCompaniesControllerSync,
  useCompaniesControllerUnfollow,
} from '../../api/generated/companies/companies';
import { EmptyState } from '../../components/EmptyState';
import { ErrorAlert } from '../../components/ErrorAlert';
import { LoadingCards } from '../../components/LoadingCards';
import { getApiErrorMessage } from '../../utils/error';

export function CompaniesFeature({ onRolesPulled }: { onRolesPulled?: () => void }) {
  const [companyName, setCompanyName] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const companiesQuery = useCompaniesControllerList();
  const discover = useCompaniesControllerDiscover();
  const follow = useCompaniesControllerFollow();
  const unfollow = useCompaniesControllerUnfollow();
  const sync = useCompaniesControllerSync();

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const res = await discover.mutateAsync({ data: { companyName: companyName.trim() } });
      setStatusMessage(
        `${res.company.name}: detected ${res.company.atsType.toUpperCase()} (${res.discoveryMethod}), fetched ${res.fetchedRoles} roles (${res.insertedRoles} new).`,
      );
      setCompanyName('');
      await companiesQuery.refetch();
      onRolesPulled?.();
    } catch (error) {
      setErrorMsg(getApiErrorMessage(error, 'Company discovery failed.'));
    }
  };

  const companies = companiesQuery.data ?? [];

  return (
    <Stack spacing={2.5}>
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="subtitle1" gutterBottom>
            Discover official company careers page
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Enter a company name to detect its ATS (Greenhouse, Lever, Workable, Ashby,
            SmartRecruiters, or robots-compliant JSON-LD) and pull open roles.
          </Typography>
          <Stack
            component="form"
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            onSubmit={(e) => void handleDiscover(e)}
          >
            <TextField
              label="Company name"
              placeholder="e.g. Stripe, Figma, Linear, Datadog"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
            <Button
              type="submit"
              variant="contained"
              startIcon={<SearchRoundedIcon />}
              disabled={discover.isPending || !companyName.trim()}
              sx={{ flexShrink: 0 }}
            >
              {discover.isPending ? 'Searching...' : 'Discover'}
            </Button>
          </Stack>
          {statusMessage ? (
            <Alert severity="success" sx={{ mt: 2, borderRadius: 2 }}>
              {statusMessage}
            </Alert>
          ) : null}
          {errorMsg ? (
            <Box sx={{ mt: 2 }}>
              <ErrorAlert message={errorMsg} />
            </Box>
          ) : null}
        </CardContent>
      </Card>

      {companiesQuery.isLoading ? (
        <LoadingCards count={2} />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={<BusinessOutlinedIcon fontSize="large" />}
          title="No companies discovered yet"
          description="Search any company above to find its official career board, pull open roles, and follow it for new role alerts."
        />
      ) : (
        <Grid2 container spacing={2}>
          {companies.map((company) => (
            <Grid2 key={company.id} size={{ xs: 12, md: 6 }}>
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Box>
                      <Typography variant="h6">{company.name}</Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                        <Chip size="small" label={`ATS: ${company.atsType}`} variant="outlined" />
                        <Chip size="small" label={`${company.openRolesCount} roles`} color="primary" variant="outlined" />
                      </Stack>
                    </Box>
                    <Button
                      size="small"
                      variant={company.isFollowed ? 'contained' : 'outlined'}
                      startIcon={company.isFollowed ? <StarRoundedIcon /> : <StarBorderRoundedIcon />}
                      onClick={async () => {
                        if (company.isFollowed) {
                          await unfollow.mutateAsync({ id: company.id });
                        } else {
                          await follow.mutateAsync({ id: company.id });
                        }
                        await companiesQuery.refetch();
                      }}
                    >
                      {company.isFollowed ? 'Following' : 'Follow'}
                    </Button>
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
                    <Button
                      size="small"
                      startIcon={<RefreshRoundedIcon />}
                      disabled={sync.isPending}
                      onClick={async () => {
                        const res = await sync.mutateAsync({ id: company.id });
                        setStatusMessage(
                          `Synced ${company.name}: ${res.fetchedRoles} fetched, ${res.insertedRoles} new.`,
                        );
                        await companiesQuery.refetch();
                        onRolesPulled?.();
                      }}
                    >
                      Sync roles
                    </Button>
                    {company.careersUrl ? (
                      <Button
                        size="small"
                        endIcon={<OpenInNewRoundedIcon />}
                        href={company.careersUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Careers page
                      </Button>
                    ) : null}
                  </Stack>
                </CardContent>
              </Card>
            </Grid2>
          ))}
        </Grid2>
      )}
    </Stack>
  );
}
