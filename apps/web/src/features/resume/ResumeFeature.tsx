import { useEffect, useRef, useState } from 'react';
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
  Divider,
  Grid2,
  IconButton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import { useSearchParams } from 'react-router-dom';
import type { ParsedResumeDataDto, ResumeResponseDto } from '../../api/generated/model';
import {
  useResumeVersionsControllerList,
  useResumeVersionsControllerRemove,
  useResumeVersionsControllerTailor,
} from '../../api/generated/resume-versions/resume-versions';
import {
  useResumesControllerList,
  useResumesControllerRemove,
  useResumesControllerReparse,
  useResumesControllerUpdate,
  useResumesControllerUpload,
} from '../../api/generated/resumes/resumes';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
import { ErrorAlert } from '../../components/ErrorAlert';
import { LoadingCards } from '../../components/LoadingCards';
import { PageHeader } from '../../components/PageHeader';
import { downloadAuthenticatedFile } from '../../utils/download';
import { getApiErrorMessage } from '../../utils/error';
import { ResumeVersionEditor } from './ResumeVersionEditor';

export function ResumeFeature() {
  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'resumes' | 'versions'>(
    searchParams.get('version') ? 'versions' : 'resumes',
  );
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [selectedVersionId, setSelectedVersionId] = useState<string>(
    searchParams.get('version') ?? '',
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedResumeDataDto | null>(null);
  const [skillsText, setSkillsText] = useState('');
  const [deleteResumeTarget, setDeleteResumeTarget] = useState<ResumeResponseDto | null>(null);

  const [tailorOpen, setTailorOpen] = useState(false);
  const [tailorJobTitle, setTailorJobTitle] = useState('');
  const [tailorCompany, setTailorCompany] = useState('');
  const [tailorJd, setTailorJd] = useState('');

  const resumesQuery = useResumesControllerList();
  const versionsQuery = useResumeVersionsControllerList();
  const uploadMutation = useResumesControllerUpload();
  const updateMutation = useResumesControllerUpdate();
  const reparseMutation = useResumesControllerReparse();
  const deleteResumeMutation = useResumesControllerRemove();
  const tailorMutation = useResumeVersionsControllerTailor();
  const deleteVersionMutation = useResumeVersionsControllerRemove();

  const resumes = resumesQuery.data ?? [];
  const versions = versionsQuery.data ?? [];

  const activeResume = resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;
  const activeVersion = versions.find((v) => v.id === selectedVersionId) ?? versions[0] ?? null;

  useEffect(() => {
    if (!activeResume) {
      setDraft(null);
      return;
    }
    setSelectedResumeId(activeResume.id);
    setDraft(activeResume.parsedData);
    setSkillsText((activeResume.parsedData?.skills ?? []).join(', '));
  }, [activeResume?.id, activeResume?.updatedAt]);

  useEffect(() => {
    const versionParam = searchParams.get('version');
    if (versionParam) {
      setSelectedVersionId(versionParam);
      setTab('versions');
    }
  }, [searchParams]);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      const created = await uploadMutation.mutateAsync({
        data: { file, title: file.name.replace(/\.(pdf|docx)$/i, '') },
      });
      await resumesQuery.refetch();
      setSelectedResumeId(created.id);
      setFeedback(
        created.parseStatus === 'parsed_ai'
          ? 'Resume uploaded and parsed with Gemini AI.'
          : 'Resume uploaded and parsed with built-in extractor (add GEMINI_API_KEY for full AI parsing).',
      );
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Resume upload failed.'));
    }
  };

  const handleSaveResume = async () => {
    if (!activeResume || !draft) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await updateMutation.mutateAsync({
        id: activeResume.id,
        data: {
          parsedData: {
            ...draft,
            skills,
          },
        },
      });
      await resumesQuery.refetch();
      setFeedback('Resume fields saved.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Could not save resume changes.'));
    }
  };

  const handleCreateTailored = async () => {
    if (!activeResume || !tailorJd.trim()) return;
    setErrorMsg(null);
    try {
      const version = await tailorMutation.mutateAsync({
        data: {
          resumeId: activeResume.id,
          jobTitle: tailorJobTitle.trim() || undefined,
          company: tailorCompany.trim() || undefined,
          jobDescription: tailorJd.trim(),
        },
      });
      setTailorOpen(false);
      setTailorJobTitle('');
      setTailorCompany('');
      setTailorJd('');
      await versionsQuery.refetch();
      setSelectedVersionId(version.id);
      setSearchParams({ version: version.id });
      setTab('versions');
      setFeedback('Tailored resume version created with ATS report.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'Tailoring failed.'));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Resume"
        subtitle="Upload PDF/DOCX, edit every parsed field, tailor per job, check ATS score, and export."
        action={
          <Stack direction="row" spacing={1}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              hidden
              onChange={(e) => {
                void handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button
              variant="contained"
              startIcon={<CloudUploadOutlinedIcon />}
              disabled={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadMutation.isPending ? 'Uploading...' : 'Upload PDF / DOCX'}
            </Button>
          </Stack>
        }
      />

      <Tabs value={tab} onChange={(_, val: 'resumes' | 'versions') => setTab(val)} sx={{ mb: 3 }}>
        <Tab value="resumes" label={`Base Resumes (${resumes.length})`} />
        <Tab value="versions" label={`Tailored Versions (${versions.length})`} />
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

      {tab === 'resumes' ? (
        resumesQuery.isLoading ? (
          <LoadingCards count={2} />
        ) : resumes.length === 0 ? (
          <EmptyState
            icon={<DescriptionOutlinedIcon fontSize="large" />}
            title="Upload your base resume"
            description="Attach a PDF or DOCX (max 10 MB). Contact info, summary, skills, experience, education, projects, and certifications are parsed into editable fields."
            actionLabel="Upload PDF / DOCX"
            onAction={() => fileInputRef.current?.click()}
          />
        ) : (
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {resumes.map((res) => (
                <Chip
                  key={res.id}
                  label={`${res.title}${res.isPrimary ? ' (Primary)' : ''}`}
                  color={activeResume?.id === res.id ? 'primary' : 'default'}
                  variant={activeResume?.id === res.id ? 'filled' : 'outlined'}
                  onClick={() => setSelectedResumeId(res.id)}
                />
              ))}
            </Stack>

            {activeResume && draft ? (
              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ sm: 'center' }}
                    spacing={1.5}
                    sx={{ mb: 2 }}
                  >
                    <Box>
                      <Typography variant="h6">{activeResume.title}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {activeResume.fileName} · Parse status: {activeResume.parseStatus}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<AutoFixHighRoundedIcon />}
                        onClick={() => setTailorOpen(true)}
                      >
                        Tailor for job
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<RefreshRoundedIcon />}
                        disabled={reparseMutation.isPending}
                        onClick={async () => {
                          await reparseMutation.mutateAsync({ id: activeResume.id });
                          await resumesQuery.refetch();
                          setFeedback('Resume re-parsed.');
                        }}
                      >
                        Re-parse
                      </Button>
                      <Button
                        size="small"
                        startIcon={<DownloadRoundedIcon />}
                        onClick={() =>
                          void downloadAuthenticatedFile(
                            `/api/resumes/${activeResume.id}/download`,
                            activeResume.fileName,
                          )
                        }
                      >
                        Original
                      </Button>
                      <IconButton
                        size="small"
                        color="error"
                        aria-label="Delete resume"
                        onClick={() => setDeleteResumeTarget(activeResume)}
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>

                  <Grid2 container spacing={2}>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        label="Full name"
                        value={draft.contact?.fullName ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, fullName: e.target.value },
                          })
                        }
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        label="Email"
                        value={draft.contact?.email ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, email: e.target.value },
                          })
                        }
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        label="Phone"
                        value={draft.contact?.phone ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, phone: e.target.value },
                          })
                        }
                      />
                    </Grid2>
                    <Grid2 size={{ xs: 12, sm: 6 }}>
                      <TextField
                        label="Location"
                        value={draft.contact?.location ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, location: e.target.value },
                          })
                        }
                      />
                    </Grid2>
                    <Grid2 size={12}>
                      <TextField
                        label="Professional summary"
                        multiline
                        minRows={3}
                        value={draft.summary ?? ''}
                        onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                      />
                    </Grid2>
                    <Grid2 size={12}>
                      <TextField
                        label="Skills (comma separated)"
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                      />
                    </Grid2>
                  </Grid2>

                  <Divider sx={{ my: 2.5 }} />
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Typography variant="subtitle1">Experience</Typography>
                    <Button
                      size="small"
                      startIcon={<AddRoundedIcon />}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          experience: [
                            ...(draft.experience ?? []),
                            { company: '', title: '', bullets: [''] },
                          ],
                        })
                      }
                    >
                      Add role
                    </Button>
                  </Stack>
                  <Stack spacing={2}>
                    {(draft.experience ?? []).map((exp, idx) => (
                      <Box key={idx} sx={{ p: 2, borderRadius: 2, border: 1, borderColor: 'divider' }}>
                        <Grid2 container spacing={1.5}>
                          <Grid2 size={{ xs: 12, sm: 5 }}>
                            <TextField
                              size="small"
                              label="Job title"
                              value={exp.title}
                              onChange={(e) => {
                                const next = [...draft.experience];
                                next[idx] = { ...exp, title: e.target.value };
                                setDraft({ ...draft, experience: next });
                              }}
                            />
                          </Grid2>
                          <Grid2 size={{ xs: 12, sm: 4 }}>
                            <TextField
                              size="small"
                              label="Company"
                              value={exp.company}
                              onChange={(e) => {
                                const next = [...draft.experience];
                                next[idx] = { ...exp, company: e.target.value };
                                setDraft({ ...draft, experience: next });
                              }}
                            />
                          </Grid2>
                          <Grid2 size={{ xs: 10, sm: 2.5 }}>
                            <TextField
                              size="small"
                              label="Dates"
                              value={exp.startDate ?? ''}
                              placeholder="2022 - Present"
                              onChange={(e) => {
                                const next = [...draft.experience];
                                next[idx] = { ...exp, startDate: e.target.value };
                                setDraft({ ...draft, experience: next });
                              }}
                            />
                          </Grid2>
                          <Grid2 size={{ xs: 2, sm: 0.5 }}>
                            <IconButton
                              size="small"
                              color="error"
                              aria-label="Remove experience"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  experience: draft.experience.filter((_, i) => i !== idx),
                                })
                              }
                            >
                              <DeleteOutlineRoundedIcon fontSize="small" />
                            </IconButton>
                          </Grid2>
                          <Grid2 size={12}>
                            <TextField
                              size="small"
                              label="Bullets (one per line)"
                              multiline
                              minRows={2}
                              value={(exp.bullets ?? []).join('\n')}
                              onChange={(e) => {
                                const next = [...draft.experience];
                                next[idx] = {
                                  ...exp,
                                  bullets: e.target.value.split('\n'),
                                };
                                setDraft({ ...draft, experience: next });
                              }}
                            />
                          </Grid2>
                        </Grid2>
                      </Box>
                    ))}
                  </Stack>

                  <Divider sx={{ my: 2.5 }} />
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Typography variant="subtitle1">Education</Typography>
                    <Button
                      size="small"
                      startIcon={<AddRoundedIcon />}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          education: [
                            ...(draft.education ?? []),
                            { institution: '', degree: '' },
                          ],
                        })
                      }
                    >
                      Add education
                    </Button>
                  </Stack>
                  <Stack spacing={1.5}>
                    {(draft.education ?? []).map((edu, idx) => (
                      <Grid2 key={idx} container spacing={1.5} alignItems="center">
                        <Grid2 size={{ xs: 12, sm: 5 }}>
                          <TextField
                            size="small"
                            label="Institution"
                            value={edu.institution}
                            onChange={(e) => {
                              const next = [...draft.education];
                              next[idx] = { ...edu, institution: e.target.value };
                              setDraft({ ...draft, education: next });
                            }}
                          />
                        </Grid2>
                        <Grid2 size={{ xs: 10, sm: 6 }}>
                          <TextField
                            size="small"
                            label="Degree"
                            value={edu.degree}
                            onChange={(e) => {
                              const next = [...draft.education];
                              next[idx] = { ...edu, degree: e.target.value };
                              setDraft({ ...draft, education: next });
                            }}
                          />
                        </Grid2>
                        <Grid2 size={{ xs: 2, sm: 1 }}>
                          <IconButton
                            size="small"
                            color="error"
                            aria-label="Remove education"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                education: draft.education.filter((_, i) => i !== idx),
                              })
                            }
                          >
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </IconButton>
                        </Grid2>
                      </Grid2>
                    ))}
                  </Stack>

                  <Divider sx={{ my: 2.5 }} />
                  <Button
                    variant="contained"
                    startIcon={<SaveRoundedIcon />}
                    disabled={updateMutation.isPending}
                    onClick={() => void handleSaveResume()}
                  >
                    {updateMutation.isPending ? 'Saving...' : 'Save resume edits'}
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </Stack>
        )
      ) : versions.length === 0 ? (
        <EmptyState
          icon={<AutoFixHighRoundedIcon fontSize="large" />}
          title="No tailored resume versions yet"
          description="Click Tailor resume on any job card or Tailor for job inside a base resume to generate before/after suggestions, an ATS score, PDF/DOCX exports, and a cover letter."
          actionLabel="Go to Base Resumes"
          onAction={() => setTab('resumes')}
        />
      ) : (
        <Stack spacing={2.5}>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            {versions.map((v) => (
              <Chip
                key={v.id}
                label={`${v.label} (${v.atsReport?.overallScore ?? 0})`}
                color={activeVersion?.id === v.id ? 'primary' : 'default'}
                variant={activeVersion?.id === v.id ? 'filled' : 'outlined'}
                onClick={() => setSelectedVersionId(v.id)}
                onDelete={async () => {
                  await deleteVersionMutation.mutateAsync({ id: v.id });
                  await versionsQuery.refetch();
                }}
              />
            ))}
          </Stack>

          {activeVersion ? (
            <ResumeVersionEditor
              key={activeVersion.id}
              version={activeVersion}
              onUpdated={async () => {
                await versionsQuery.refetch();
              }}
            />
          ) : null}
        </Stack>
      )}

      {/* Tailor modal */}
      <Dialog open={tailorOpen} onClose={() => setTailorOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Tailor resume to a job description</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              label="Job title"
              value={tailorJobTitle}
              onChange={(e) => setTailorJobTitle(e.target.value)}
            />
            <TextField
              label="Company"
              value={tailorCompany}
              onChange={(e) => setTailorCompany(e.target.value)}
            />
            <TextField
              label="Job description"
              multiline
              minRows={6}
              required
              value={tailorJd}
              onChange={(e) => setTailorJd(e.target.value)}
              placeholder="Paste the full job description here..."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setTailorOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!tailorJd.trim() || tailorMutation.isPending}
            onClick={() => void handleCreateTailored()}
          >
            {tailorMutation.isPending ? 'Tailoring...' : 'Create tailored version'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteResumeTarget)}
        title="Delete resume?"
        description={`Delete "${deleteResumeTarget?.title}" and its stored file?`}
        confirmLabel="Delete"
        confirmColor="error"
        loading={deleteResumeMutation.isPending}
        onClose={() => setDeleteResumeTarget(null)}
        onConfirm={async () => {
          if (!deleteResumeTarget) return;
          await deleteResumeMutation.mutateAsync({ id: deleteResumeTarget.id });
          setDeleteResumeTarget(null);
          await resumesQuery.refetch();
        }}
      />
    </Box>
  );
}
