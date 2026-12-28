import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid2,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ViewKanbanOutlinedIcon from '@mui/icons-material/ViewKanbanOutlined';
import {
  useApplicationsControllerCreate,
  useApplicationsControllerList,
  useApplicationsControllerRemove,
  useApplicationsControllerStats,
  useApplicationsControllerUpdate,
} from '../../api/generated/applications/applications';
import type { ApplicationResponseDto } from '../../api/generated/model';
import { useResumeVersionsControllerList } from '../../api/generated/resume-versions/resume-versions';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { ErrorAlert } from '../../components/ErrorAlert';
import { LoadingCards } from '../../components/LoadingCards';
import { PageHeader } from '../../components/PageHeader';
import { getApiErrorMessage } from '../../utils/error';

const STAGES: Array<{ key: 'saved' | 'applied' | 'interview' | 'offer' | 'rejected'; label: string }> = [
  { key: 'saved', label: 'Saved' },
  { key: 'applied', label: 'Applied' },
  { key: 'interview', label: 'Interview' },
  { key: 'offer', label: 'Offer' },
  { key: 'rejected', label: 'Rejected' },
];

export function TrackerFeature() {
  const [stageFilter, setStageFilter] = useState<'all' | 'saved' | 'applied' | 'interview' | 'offer' | 'rejected'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<ApplicationResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ApplicationResponseDto | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [location, setLocation] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [resumeVersionId, setResumeVersionId] = useState('');
  const [status, setStatus] = useState<'saved' | 'applied' | 'interview' | 'offer' | 'rejected'>('saved');

  const statsQuery = useApplicationsControllerStats();
  const listQuery = useApplicationsControllerList(
    stageFilter === 'all' ? undefined : { status: stageFilter },
  );
  const versionsQuery = useResumeVersionsControllerList();
  const createApp = useApplicationsControllerCreate();
  const updateApp = useApplicationsControllerUpdate();
  const deleteApp = useApplicationsControllerRemove();

  const refetchAll = async () => {
    await Promise.all([listQuery.refetch(), statsQuery.refetch()]);
  };

  const handleAdd = async () => {
    if (!company.trim() || !roleTitle.trim()) return;
    await createApp.mutateAsync({
      data: {
        company: company.trim(),
        roleTitle: roleTitle.trim(),
        location: location.trim() || undefined,
        applyUrl: applyUrl.trim() || undefined,
        notes,
        status,
        resumeVersionId: resumeVersionId || undefined,
        followUpAt: followUpDate ? new Date(followUpDate).toISOString() : undefined,
      },
    });
    setAddOpen(false);
    setCompany('');
    setRoleTitle('');
    setLocation('');
    setApplyUrl('');
    setNotes('');
    setFollowUpDate('');
    setResumeVersionId('');
    setStatus('saved');
    setFeedback('Application added to tracker.');
    await refetchAll();
  };

  const openEdit = (app: ApplicationResponseDto) => {
    setEditing(app);
    setStatus(app.status);
    setNotes(app.notes ?? '');
    setResumeVersionId(app.resumeVersionId ?? '');
    setFollowUpDate(app.followUpAt ? app.followUpAt.slice(0, 10) : '');
  };

  const handleUpdate = async () => {
    if (!editing) return;
    await updateApp.mutateAsync({
      id: editing.id,
      data: {
        status,
        notes,
        resumeVersionId: resumeVersionId || null,
        followUpAt: followUpDate ? new Date(followUpDate).toISOString() : null,
      },
    });
    setEditing(null);
    setFeedback('Application updated.');
    await refetchAll();
  };

  const stats = statsQuery.data;
  const apps = listQuery.data ?? [];

  return (
    <Box>
      <PageHeader
        title="Tracker"
        subtitle="Manage Saved, Applied, Interview, Offer, and Rejected roles with notes and reminders."
        action={
          <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setAddOpen(true)}>
            Add application
          </Button>
        }
      />

      {feedback ? (
        <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setFeedback(null)}>
          {feedback}
        </Alert>
      ) : null}

      <Grid2 container spacing={2} sx={{ mb: 3 }}>
        {STAGES.map((stage) => {
          const count = stats ? stats[stage.key] : 0;
          const active = stageFilter === stage.key;
          return (
            <Grid2 key={stage.key} size={{ xs: 6, sm: 4, md: 2.4 }}>
              <Card
                onClick={() => setStageFilter(active ? 'all' : stage.key)}
                sx={{
                  cursor: 'pointer',
                  borderColor: active ? 'primary.main' : 'divider',
                  borderWidth: active ? 2 : 1,
                }}
              >
                <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
                  <Typography variant="caption" color="text.secondary">
                    {stage.label}
                  </Typography>
                  <Typography variant="h5" sx={{ mt: 0.5 }}>
                    {count}
                  </Typography>
                </CardContent>
              </Card>
            </Grid2>
          );
        })}
      </Grid2>

      {listQuery.isLoading ? (
        <LoadingCards count={3} />
      ) : listQuery.isError ? (
        <ErrorAlert
          message={getApiErrorMessage(listQuery.error)}
          onRetry={() => void refetchAll()}
        />
      ) : apps.length === 0 ? (
        <EmptyState
          icon={<ViewKanbanOutlinedIcon fontSize="large" />}
          title="No applications in this view"
          description="Save roles from the Jobs feed, complete Assisted Apply review, or add an application manually to track follow-ups and resume versions."
          actionLabel="Add application"
          onAction={() => setAddOpen(true)}
        />
      ) : (
        <Stack spacing={2}>
          {apps.map((app) => {
            const linkedVersion = (versionsQuery.data ?? []).find(
              (v) => v.id === app.resumeVersionId,
            );
            return (
              <Card key={app.id}>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ sm: 'center' }}
                    spacing={1.5}
                  >
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="h6">{app.roleTitle}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {app.company}
                        {app.location ? ` · ${app.location}` : ''}
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                        <Chip size="small" label={app.status.toUpperCase()} color="primary" variant="outlined" />
                        {linkedVersion ? (
                          <Chip size="small" label={`Resume: ${linkedVersion.label}`} variant="outlined" />
                        ) : null}
                        {app.followUpAt ? (
                          <Chip
                            size="small"
                            color="warning"
                            variant="outlined"
                            label={`Follow up: ${app.followUpAt.slice(0, 10)}`}
                          />
                        ) : null}
                      </Stack>
                      {app.notes ? (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          {app.notes}
                        </Typography>
                      ) : null}
                    </Box>

                    <Stack direction="row" spacing={1} alignItems="center">
                      <TextField
                        select
                        size="small"
                        value={app.status}
                        sx={{ minWidth: 130 }}
                        aria-label={`Stage for ${app.roleTitle}`}
                        onChange={async (e) => {
                          await updateApp.mutateAsync({
                            id: app.id,
                            data: { status: e.target.value as typeof status },
                          });
                          await refetchAll();
                        }}
                      >
                        {STAGES.map((s) => (
                          <MenuItem key={s.key} value={s.key}>
                            {s.label}
                          </MenuItem>
                        ))}
                      </TextField>
                      <Button size="small" variant="outlined" onClick={() => openEdit(app)}>
                        Edit
                      </Button>
                      {app.applyUrl ? (
                        <IconButton
                          size="small"
                          href={app.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open application link"
                        >
                          <OpenInNewRoundedIcon fontSize="small" />
                        </IconButton>
                      ) : null}
                      <IconButton
                        size="small"
                        color="error"
                        aria-label="Delete application"
                        onClick={() => setDeleteTarget(app)}
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      {/* Add dialog */}
      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add application</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField label="Company" value={company} onChange={(e) => setCompany(e.target.value)} required />
            <TextField label="Role title" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} required />
            <TextField label="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
            <TextField label="Apply URL" value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} />
            <TextField select label="Stage" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              {STAGES.map((s) => (
                <MenuItem key={s.key} value={s.key}>
                  {s.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Resume version used"
              value={resumeVersionId}
              onChange={(e) => setResumeVersionId(e.target.value)}
            >
              <MenuItem value="">None</MenuItem>
              {(versionsQuery.data ?? []).map((v) => (
                <MenuItem key={v.id} value={v.id}>
                  {v.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Follow-up reminder date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
            <TextField label="Notes" multiline minRows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!company.trim() || !roleTitle.trim() || createApp.isPending}
            onClick={() => void handleAdd()}
          >
            Add
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit application — {editing?.roleTitle}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField select label="Stage" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              {STAGES.map((s) => (
                <MenuItem key={s.key} value={s.key}>
                  {s.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Resume version used"
              value={resumeVersionId}
              onChange={(e) => setResumeVersionId(e.target.value)}
            >
              <MenuItem value="">None</MenuItem>
              {(versionsQuery.data ?? []).map((v) => (
                <MenuItem key={v.id} value={v.id}>
                  {v.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Follow-up reminder date"
              type="date"
              InputLabelProps={{ shrink: true }}
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
            <TextField label="Notes" multiline minRows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setEditing(null)}>Cancel</Button>
          <Button variant="contained" disabled={updateApp.isPending} onClick={() => void handleUpdate()}>
            Save changes
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete application?"
        description={`Remove "${deleteTarget?.roleTitle}" at ${deleteTarget?.company} from your tracker?`}
        confirmLabel="Delete"
        confirmColor="error"
        loading={deleteApp.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteApp.mutateAsync({ id: deleteTarget.id });
          setDeleteTarget(null);
          await refetchAll();
        }}
      />
    </Box>
  );
}
