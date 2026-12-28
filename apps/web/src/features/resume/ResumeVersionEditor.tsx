import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid2,
  LinearProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import type { ResumeVersionResponseDto } from '../../api/generated/model';
import {
  useResumeVersionsControllerAtsCheck,
  useResumeVersionsControllerCoverLetter,
  useResumeVersionsControllerUpdate,
  useResumeVersionsControllerUpdateChanges,
} from '../../api/generated/resume-versions/resume-versions';
import { downloadAuthenticatedFile } from '../../utils/download';
import { CopyPackDialog } from '../jobs/CopyPackDialog';

interface ResumeVersionEditorProps {
  version: ResumeVersionResponseDto;
  onUpdated: () => Promise<void>;
}

export function ResumeVersionEditor({ version, onUpdated }: ResumeVersionEditorProps) {
  const updateChanges = useResumeVersionsControllerUpdateChanges();
  const atsCheck = useResumeVersionsControllerAtsCheck();
  const generateCover = useResumeVersionsControllerCoverLetter();
  const updateMeta = useResumeVersionsControllerUpdate();

  const [coverLetterDraft, setCoverLetterDraft] = useState(version.coverLetter ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [copyPackOpen, setCopyPackOpen] = useState(false);

  const report = version.atsReport;

  const decideChange = async (changeId: string, status: 'accepted' | 'rejected') => {
    await updateChanges.mutateAsync({
      id: version.id,
      data: { decisions: [{ id: changeId, status }] },
    });
    setMessage(`Suggestion ${status}. ATS score updated.`);
    await onUpdated();
  };

  const decideAll = async (status: 'accepted' | 'rejected') => {
    await updateChanges.mutateAsync({
      id: version.id,
      data: { decisions: version.changes.map((c) => ({ id: c.id, status })) },
    });
    setMessage(`All suggestions marked ${status}.`);
    await onUpdated();
  };

  return (
    <Stack spacing={2.5}>
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h6">{version.label}</Typography>
              <Typography variant="body2" color="text.secondary">
                Tailoring mode: {version.tailorMode} · {version.changes.length} suggestions
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="contained"
                startIcon={<DownloadRoundedIcon />}
                onClick={() =>
                  void downloadAuthenticatedFile(
                    `/api/exports/resume-versions/${version.id}/pdf`,
                    'tailored-resume.pdf',
                  )
                }
              >
                PDF
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<DownloadRoundedIcon />}
                onClick={() =>
                  void downloadAuthenticatedFile(
                    `/api/exports/resume-versions/${version.id}/docx`,
                    'tailored-resume.docx',
                  )
                }
              >
                DOCX
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<ContentCopyRoundedIcon />}
                onClick={() => setCopyPackOpen(true)}
              >
                Copy Pack
              </Button>
            </Stack>
          </Stack>
          {message ? (
            <Alert severity="success" sx={{ mt: 2, borderRadius: 2 }} onClose={() => setMessage(null)}>
              {message}
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {/* ATS Score Card */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Box>
              <Typography variant="h6">ATS Score: {report?.overallScore ?? 0} / 100</Typography>
              <Typography variant="caption" color="text.secondary">
                Single-column template · Standard fonts · No tables, images, or text boxes ·{' '}
                {report?.wordCount ?? 0} words
              </Typography>
            </Box>
            <Button
              size="small"
              startIcon={<FactCheckOutlinedIcon />}
              disabled={atsCheck.isPending}
              onClick={async () => {
                await atsCheck.mutateAsync({ id: version.id });
                await onUpdated();
              }}
            >
              Recheck
            </Button>
          </Stack>

          {report ? (
            <Stack spacing={2}>
              <Grid2 container spacing={2}>
                {[
                  { label: 'Keyword match', value: report.keywordMatchScore, max: 40 },
                  { label: 'Headings', value: report.headingsScore, max: 20 },
                  { label: 'Formatting safety', value: report.formattingSafetyScore, max: 25 },
                  { label: 'Length', value: report.lengthScore, max: 15 },
                ].map((metric) => (
                  <Grid2 key={metric.label} size={{ xs: 6, md: 3 }}>
                    <Typography variant="caption" color="text.secondary">
                      {metric.label}: {metric.value}/{metric.max}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={(metric.value / metric.max) * 100}
                      sx={{ mt: 0.75, height: 8, borderRadius: 4 }}
                    />
                  </Grid2>
                ))}
              </Grid2>

              {report.missingKeywords.length > 0 ? (
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    Missing keywords (add only if genuinely part of your experience):
                  </Typography>
                  <Stack direction="row" spacing={0.75} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                    {report.missingKeywords.map((kw) => (
                      <Chip key={kw} size="small" label={kw} variant="outlined" color="warning" />
                    ))}
                  </Stack>
                </Box>
              ) : null}

              {report.suggestions.length > 0 ? (
                <Box>
                  {report.suggestions.map((tip, idx) => (
                    <Typography key={idx} variant="body2" color="text.secondary">
                      • {tip}
                    </Typography>
                  ))}
                </Box>
              ) : null}
            </Stack>
          ) : null}
        </CardContent>
      </Card>

      {/* Before / After Tailoring Suggestions */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={1}
            sx={{ mb: 2 }}
          >
            <Typography variant="h6">Before & After Suggestions</Typography>
            {version.changes.length > 0 ? (
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="outlined" onClick={() => void decideAll('accepted')}>
                  Accept all
                </Button>
                <Button size="small" color="inherit" onClick={() => void decideAll('rejected')}>
                  Reject all
                </Button>
              </Stack>
            ) : null}
          </Stack>

          {version.changes.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No rewrites suggested for this job description (add more skills/summary details to
              your base resume or configure GEMINI_API_KEY for deeper AI tailoring).
            </Typography>
          ) : (
            <Stack spacing={2}>
              {version.changes.map((change) => (
                <Box
                  key={change.id}
                  sx={{ p: 2, borderRadius: 2.5, border: 1, borderColor: 'divider' }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 1 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip size="small" label={change.section} variant="outlined" />
                      <Chip
                        size="small"
                        label={change.status}
                        color={
                          change.status === 'accepted'
                            ? 'success'
                            : change.status === 'rejected'
                              ? 'default'
                              : 'warning'
                        }
                      />
                    </Stack>
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        variant={change.status === 'accepted' ? 'contained' : 'outlined'}
                        color="success"
                        startIcon={<CheckRoundedIcon />}
                        onClick={() => void decideChange(change.id, 'accepted')}
                      >
                        Accept
                      </Button>
                      <Button
                        size="small"
                        variant={change.status === 'rejected' ? 'contained' : 'outlined'}
                        color="inherit"
                        startIcon={<CloseRoundedIcon />}
                        onClick={() => void decideChange(change.id, 'rejected')}
                      >
                        Reject
                      </Button>
                    </Stack>
                  </Stack>

                  <Typography variant="caption" color="text.secondary">
                    {change.reason}
                  </Typography>

                  <Grid2 container spacing={2} sx={{ mt: 0.5 }}>
                    <Grid2 size={{ xs: 12, md: 6 }}>
                      <Typography variant="caption" color="error.main" fontWeight={600}>
                        Before
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>
                        {change.before}
                      </Typography>
                    </Grid2>
                    <Grid2 size={{ xs: 12, md: 6 }}>
                      <Typography variant="caption" color="success.main" fontWeight={600}>
                        After
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>
                        {change.after}
                      </Typography>
                    </Grid2>
                  </Grid2>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* Cover Letter & Common Application Answers */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={1}
            sx={{ mb: 2 }}
          >
            <Typography variant="h6">Cover Letter & Common Answers</Typography>
            <Button
              size="small"
              variant="contained"
              startIcon={<AutoAwesomeRoundedIcon />}
              disabled={generateCover.isPending}
              onClick={async () => {
                const updated = await generateCover.mutateAsync({ id: version.id });
                setCoverLetterDraft(updated.coverLetter ?? '');
                setMessage('Generated cover letter and answers in your configured tone.');
                await onUpdated();
              }}
            >
              {generateCover.isPending ? 'Generating...' : 'Generate'}
            </Button>
          </Stack>

          <TextField
            label="Cover letter"
            value={coverLetterDraft}
            onChange={(e) => setCoverLetterDraft(e.target.value)}
            multiline
            minRows={6}
            placeholder="Click Generate to draft a cover letter in your tone, or write your own."
          />
          <Button
            size="small"
            startIcon={<SaveRoundedIcon />}
            sx={{ mt: 1.5 }}
            disabled={updateMeta.isPending}
            onClick={async () => {
              await updateMeta.mutateAsync({
                id: version.id,
                data: { coverLetter: coverLetterDraft },
              });
              setMessage('Cover letter saved.');
              await onUpdated();
            }}
          >
            Save cover letter
          </Button>

          {version.commonAnswers.length > 0 ? (
            <>
              <Divider sx={{ my: 2.5 }} />
              <Stack spacing={1.5}>
                {version.commonAnswers.map((item, idx) => (
                  <Box
                    key={idx}
                    sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" color="text.secondary" fontWeight={600}>
                        {item.question}
                      </Typography>
                      <Button
                        size="small"
                        startIcon={<ContentCopyRoundedIcon />}
                        onClick={() => void navigator.clipboard.writeText(item.answer)}
                      >
                        Copy
                      </Button>
                    </Stack>
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      {item.answer}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </>
          ) : null}
        </CardContent>
      </Card>

      <CopyPackDialog
        open={copyPackOpen}
        initialVersionId={version.id}
        onClose={() => setCopyPackOpen(false)}
      />
    </Stack>
  );
}
