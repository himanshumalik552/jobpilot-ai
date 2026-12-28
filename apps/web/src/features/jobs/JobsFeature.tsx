import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  Grid2,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import BookmarkAddOutlinedIcon from '@mui/icons-material/BookmarkAddOutlined';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import { useNavigate } from 'react-router-dom';
import { useApplicationsControllerCreate } from '../../api/generated/applications/applications';
import {
  useJobsControllerList,
  useJobsControllerRefresh,
  useJobsControllerSourcesStatus,
} from '../../api/generated/jobs/jobs';
import type { JobItemDto } from '../../api/generated/model';
import { useResumeVersionsControllerTailor } from '../../api/generated/resume-versions/resume-versions';
import { useResumesControllerList } from '../../api/generated/resumes/resumes';
import { EmptyState } from '../../components/EmptyState';
import { ErrorAlert } from '../../components/ErrorAlert';
import { LoadingCards } from '../../components/LoadingCards';
import { PageHeader } from '../../components/PageHeader';
import { getApiErrorMessage } from '../../utils/error';
import { CompaniesFeature } from '../companies/CompaniesFeature';
import { AssistedApplyDialog } from './AssistedApplyDialog';
import { CopyPackDialog } from './CopyPackDialog';

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hours = Math.max(0, Math.floor(diffMs / 3_600_000));
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function JobsFeature() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'feed' | 'companies'>('feed');
  const [postedWithinDays, setPostedWithinDays] = useState<1 | 3 | 7>(1);
  const [search, setSearch] = useState('');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applyJob, setApplyJob] = useState<JobItemDto | null>(null);
  const [copyPackTarget, setCopyPackTarget] = useState<{ url?: string; title?: string } | null>(
    null,
  );

  const jobsQuery = useJobsControllerList({
    postedWithinDays,
    search: search.trim() || undefined,
    remoteOnly: remoteOnly || undefined,
    limit: 30,
  });
  const sourcesQuery = useJobsControllerSourcesStatus();
  const refreshJobs = useJobsControllerRefresh();
  const createApp = useApplicationsControllerCreate();
  const resumesQuery = useResumesControllerList();
  const tailorMutation = useResumeVersionsControllerTailor();

  const handleRefresh = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await refreshJobs.mutateAsync();
      setFeedback(
        `Refresh complete: ${res.totalFetched} fetched, ${res.totalInserted} new, ${res.totalDeduplicated} deduplicated.`,
      );
      await Promise.all([jobsQuery.refetch(), sourcesQuery.refetch()]);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Job refresh failed.'));
    }
  };

  const handleTailor = async (job: JobItemDto) => {
    const primary = resumesQuery.data?.[0];
    if (!primary) {
      setErrorMsg('Upload a base resume on the Resume tab first to tailor it for this job.');
      return;
    }
    setErrorMsg(null);
    try {
      const created = await tailorMutation.mutateAsync({
        data: { resumeId: primary.id, jobId: job.id },
      });
      navigate(`/resume?version=${created.id}`);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not start tailoring.'));
    }
  };

  const handleSave = async (job: JobItemDto) => {
    setErrorMsg(null);
    try {
      await createApp.mutateAsync({
        data: {
          jobId: job.id,
          company: job.company,
          roleTitle: job.title,
          location: job.location,
          applyUrl: job.applyUrl,
          source: job.source,
          status: 'saved',
        },
      });
      setFeedback(`Saved "${job.title}" at ${job.company} to your Tracker.`);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not save job to tracker.'));
    }
  };

  const configuredCount = (sourcesQuery.data?.sources ?? []).filter((s) => s.configured).length;
  const items = jobsQuery.data?.items ?? [];
  const externalLinks = jobsQuery.data?.externalLinks ?? [];

  return (
    <Box>
      <PageHeader
        title="Jobs"
        subtitle="Fresh, deduplicated roles from legal APIs, public ATS boards, and robots-compliant JSON-LD."
        action={
          <Button
            variant="contained"
            startIcon={<RefreshRoundedIcon />}
            disabled={refreshJobs.isPending}
            onClick={() => void handleRefresh()}
          >
            {refreshJobs.isPending ? 'Refreshing...' : 'Refresh feed'}
          </Button>
        }
      />

      <Tabs value={tab} onChange={(_, val: 'feed' | 'companies') => setTab(val)} sx={{ mb: 3 }}>
        <Tab value="feed" label={`Fresh Feed (${jobsQuery.data?.total ?? 0})`} />
        <Tab value="companies" label="Companies & Discovery" />
      </Tabs>

      {feedback ? (
        <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setFeedback(null)}>
          {feedback}
        </Alert>
      ) : null}
      {errorMsg ? (
        <Box sx={{ mb: 2 }}>
          <ErrorAlert message={errorMsg} />
        </Box>
      ) : null}

      {tab === 'companies' ? (
        <CompaniesFeature onRolesPulled={() => void jobsQuery.refetch()} />
      ) : (
        <Stack spacing={2.5}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
                  <TextField
                    label="Search title, company, or skill"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    size="small"
                  />
                  <FormControlLabel
                    control={
                      <Switch
                        checked={remoteOnly}
                        onChange={(e) => setRemoteOnly(e.target.checked)}
                      />
                    }
                    label="Remote only"
                    sx={{ flexShrink: 0 }}
                  />
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                  {([1, 3, 7] as const).map((days) => (
                    <Chip
                      key={days}
                      label={days === 1 ? 'Last 24h' : `Last ${days} days`}
                      color={postedWithinDays === days ? 'primary' : 'default'}
                      variant={postedWithinDays === days ? 'filled' : 'outlined'}
                      onClick={() => setPostedWithinDays(days)}
                    />
                  ))}
                  <Box sx={{ flex: 1 }} />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${configuredCount} / ${sourcesQuery.data?.sources?.length ?? 9} sources configured`}
                  />
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          {externalLinks.length > 0 ? (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {externalLinks.map((link) => (
                <Chip
                  key={link.platform}
                  icon={<OpenInNewRoundedIcon fontSize="small" />}
                  label={`${link.platform} + Copy Pack`}
                  variant="outlined"
                  onClick={() => setCopyPackTarget({ url: link.url, title: link.platform })}
                />
              ))}
            </Stack>
          ) : null}

          {jobsQuery.isLoading ? (
            <LoadingCards count={3} />
          ) : jobsQuery.isError ? (
            <ErrorAlert
              title="Could not load jobs"
              message={getApiErrorMessage(jobsQuery.error)}
              onRetry={() => void jobsQuery.refetch()}
            />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<WorkOutlineRoundedIcon fontSize="large" />}
              title={`No fresh jobs in the last ${postedWithinDays === 1 ? '24 hours' : `${postedWithinDays} days`}`}
              description="Configure Adzuna, Jooble, JSearch, or PUBLIC_ATS_BOARDS in your .env, or switch to Companies & Discovery to pull roles directly from public Greenhouse, Lever, Ashby, Workable, or SmartRecruiters boards."
              actionLabel="Discover companies"
              onAction={() => setTab('companies')}
            />
          ) : (
            <Grid2 container spacing={2}>
              {items.map((job) => (
                <Grid2 key={job.id} size={12}>
                  <Card>
                    <CardContent sx={{ p: 3 }}>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        justifyContent="space-between"
                        alignItems={{ sm: 'flex-start' }}
                        spacing={1.5}
                      >
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="h6">{job.title}</Typography>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                            {job.company} · {job.location}
                            {job.salaryText ? ` · ${job.salaryText}` : ''}
                          </Typography>
                          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                            <Chip size="small" label={job.source} variant="outlined" />
                            <Chip size="small" label={formatRelativeTime(job.postedAt)} variant="outlined" />
                            {job.isRemote ? <Chip size="small" label="Remote" color="success" variant="outlined" /> : null}
                            {job.supportsAssistedApply ? (
                              <Chip size="small" label="Assisted Apply" color="primary" variant="outlined" />
                            ) : null}
                          </Stack>
                        </Box>
                        <Chip
                          label={`${job.matchScore}% match`}
                          color={job.matchScore >= 70 ? 'success' : job.matchScore >= 45 ? 'primary' : 'default'}
                          sx={{ fontWeight: 700 }}
                        />
                      </Stack>

                      {job.description ? (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            mt: 1.5,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {job.description}
                        </Typography>
                      ) : null}

                      {job.matchedKeywords.length > 0 ? (
                        <Stack direction="row" spacing={0.75} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                          {job.matchedKeywords.slice(0, 6).map((kw) => (
                            <Chip key={kw} size="small" label={kw} />
                          ))}
                        </Stack>
                      ) : null}

                      <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<AutoFixHighRoundedIcon />}
                          disabled={tailorMutation.isPending}
                          onClick={() => void handleTailor(job)}
                        >
                          Tailor resume
                        </Button>
                        {job.supportsAssistedApply ? (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<SendRoundedIcon />}
                            onClick={() => setApplyJob(job)}
                          >
                            Assisted apply
                          </Button>
                        ) : (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<ContentCopyRoundedIcon />}
                            onClick={() =>
                              setCopyPackTarget({ url: job.applyUrl, title: `${job.title} @ ${job.company}` })
                            }
                          >
                            Copy pack
                          </Button>
                        )}
                        <Button
                          size="small"
                          startIcon={<BookmarkAddOutlinedIcon />}
                          onClick={() => void handleSave(job)}
                        >
                          Save
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid2>
              ))}
            </Grid2>
          )}
        </Stack>
      )}

      <AssistedApplyDialog
        job={applyJob}
        onClose={() => setApplyJob(null)}
        onRecorded={() => setFeedback('Application recorded in your Tracker as Applied.')}
      />

      <CopyPackDialog
        open={Boolean(copyPackTarget)}
        externalUrl={copyPackTarget?.url}
        externalTitle={copyPackTarget?.title}
        onClose={() => setCopyPackTarget(null)}
      />
    </Box>
  );
}
