import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid2,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import {
  useApplicationsControllerConfirm,
  useApplicationsControllerPrepare,
} from '../../api/generated/applications/applications';
import type { AssistedApplyReviewDto, JobItemDto } from '../../api/generated/model';
import { useResumeVersionsControllerList } from '../../api/generated/resume-versions/resume-versions';
import { ErrorAlert } from '../../components/ErrorAlert';
import { downloadAuthenticatedFile } from '../../utils/download';
import { getApiErrorMessage } from '../../utils/error';

interface AssistedApplyDialogProps {
  job: JobItemDto | null;
  onClose: () => void;
  onRecorded: () => void;
}

export function AssistedApplyDialog({ job, onClose, onRecorded }: AssistedApplyDialogProps) {
  const prepare = useApplicationsControllerPrepare();
  const confirm = useApplicationsControllerConfirm();
  const versionsQuery = useResumeVersionsControllerList();

  const [selectedVersionId, setSelectedVersionId] = useState<string>('');
  const [review, setReview] = useState<AssistedApplyReviewDto | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!job) {
      setReview(null);
      setConfirmed(false);
      setNotes('');
      setErrorMsg(null);
      return;
    }

    const matchingVersion = (versionsQuery.data ?? []).find((v) => v.jobId === job.id);
    const verId = matchingVersion?.id ?? versionsQuery.data?.[0]?.id ?? '';
    setSelectedVersionId(verId);
    setConfirmed(false);

    prepare
      .mutateAsync({
        data: {
          jobId: job.id,
          ...(verId ? { resumeVersionId: verId } : {}),
        },
      })
      .then((res) => setReview(res))
      .catch((err) => setErrorMsg(getApiErrorMessage(err, 'Could not prepare application review.')));
  }, [job?.id]);

  const handleVersionChange = async (versionId: string) => {
    if (!job) return;
    setSelectedVersionId(versionId);
    setErrorMsg(null);
    try {
      const res = await prepare.mutateAsync({
        data: {
          jobId: job.id,
          ...(versionId ? { resumeVersionId: versionId } : {}),
        },
      });
      setReview(res);
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  const handleConfirm = async () => {
    if (!job || !confirmed) return;
    setErrorMsg(null);
    try {
      await confirm.mutateAsync({
        data: {
          jobId: job.id,
          resumeVersionId: selectedVersionId || undefined,
          notes: notes.trim() || undefined,
          confirmed: true,
        },
      });
      onRecorded();
      onClose();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not record application.'));
    }
  };

  return (
    <Dialog open={Boolean(job)} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle>
        Assisted Apply Review — {job?.title}
      </DialogTitle>
      <DialogContent dividers>
        {errorMsg ? (
          <Box sx={{ mb: 2 }}>
            <ErrorAlert message={errorMsg} />
          </Box>
        ) : null}

        {review ? (
          <Stack spacing={2.5}>
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              {review.notice}
            </Alert>

            <TextField
              select
              label="Attached tailored resume version"
              value={selectedVersionId}
              onChange={(e) => void handleVersionChange(e.target.value)}
            >
              <MenuItem value="">Primary resume (no tailored version yet)</MenuItem>
              {(versionsQuery.data ?? []).map((ver) => (
                <MenuItem key={ver.id} value={ver.id}>
                  {ver.label}
                </MenuItem>
              ))}
            </TextField>

            {selectedVersionId ? (
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DownloadRoundedIcon />}
                  onClick={() =>
                    void downloadAuthenticatedFile(
                      `/api/exports/resume-versions/${selectedVersionId}/pdf`,
                      'tailored-resume.pdf',
                    )
                  }
                >
                  Download PDF
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DownloadRoundedIcon />}
                  onClick={() =>
                    void downloadAuthenticatedFile(
                      `/api/exports/resume-versions/${selectedVersionId}/docx`,
                      'tailored-resume.docx',
                    )
                  }
                >
                  Download DOCX
                </Button>
              </Stack>
            ) : null}

            <Divider />

            <Typography variant="subtitle1">Prefilled Candidate Details</Typography>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField label="Full name" value={review.fullName} InputProps={{ readOnly: true }} />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField label="Email" value={review.email} InputProps={{ readOnly: true }} />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField label="Phone" value={review.phone} InputProps={{ readOnly: true }} />
              </Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}>
                <TextField label="Location" value={review.location} InputProps={{ readOnly: true }} />
              </Grid2>
              <Grid2 size={12}>
                <TextField
                  label="Summary"
                  value={review.summary}
                  multiline
                  minRows={2}
                  InputProps={{ readOnly: true }}
                />
              </Grid2>
            </Grid2>

            {review.coverLetter ? (
              <TextField
                label="Cover letter"
                value={review.coverLetter}
                multiline
                minRows={4}
                InputProps={{ readOnly: true }}
              />
            ) : null}

            {review.answers.length > 0 ? (
              <Box>
                <Typography variant="subtitle2" gutterBottom>
                  Prepared Answers
                </Typography>
                <Stack spacing={1.5}>
                  {review.answers.map((ans, idx) => (
                    <Box
                      key={idx}
                      sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}
                    >
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        {ans.question}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        {ans.answer}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            ) : null}

            <TextField
              label="Personal notes for tracker"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note about recruiter, referral, or follow-up"
            />

            <FormControlLabel
              control={
                <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
              }
              label="I have reviewed all fields, attached my resume, and confirm recording this application as Applied."
            />
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Loading review details...
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        {job?.applyUrl ? (
          <Button
            endIcon={<OpenInNewRoundedIcon />}
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open official apply page
          </Button>
        ) : (
          <Button endIcon={<OpenInNewRoundedIcon />} disabled>
            Open official apply page
          </Button>
        )}
        <Stack direction="row" spacing={1}>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!confirmed || confirm.isPending}
            onClick={() => void handleConfirm()}
          >
            {confirm.isPending ? 'Saving...' : 'Confirm & mark applied'}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
