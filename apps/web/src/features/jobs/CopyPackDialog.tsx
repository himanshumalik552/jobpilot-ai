import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { exportsControllerCopyPack } from '../../api/generated/exports/exports';
import type { CopyPackResponseDto } from '../../api/generated/model';
import { useResumeVersionsControllerList } from '../../api/generated/resume-versions/resume-versions';

interface CopyPackDialogProps {
  open: boolean;
  externalUrl?: string;
  externalTitle?: string;
  initialVersionId?: string;
  onClose: () => void;
}

export function CopyPackDialog({
  open,
  externalUrl,
  externalTitle,
  initialVersionId,
  onClose,
}: CopyPackDialogProps) {
  const versionsQuery = useResumeVersionsControllerList();
  const [selectedVersionId, setSelectedVersionId] = useState(initialVersionId ?? '');
  const [pack, setPack] = useState<CopyPackResponseDto | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const id = initialVersionId || versionsQuery.data?.[0]?.id || '';
    setSelectedVersionId(id);
    if (!id) {
      setPack(null);
      return;
    }
    exportsControllerCopyPack(id)
      .then(setPack)
      .catch(() => setPack(null));
  }, [open, initialVersionId, versionsQuery.data]);

  const copyText = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedLabel(`${label} copied`);
    setTimeout(() => setCopiedLabel(null), 2000);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth scroll="paper">
      <DialogTitle>Copy Pack{externalTitle ? ` — ${externalTitle}` : ''}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            For sites without a public apply API (such as LinkedIn or Naukri), open the site
            directly, paste your tailored sections below, and click the final Apply button yourself.
          </Alert>

          {copiedLabel ? (
            <Alert severity="success" sx={{ borderRadius: 2 }}>
              {copiedLabel}
            </Alert>
          ) : null}

          <TextField
            select
            label="Select tailored resume version"
            value={selectedVersionId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedVersionId(id);
              if (id) {
                exportsControllerCopyPack(id)
                  .then(setPack)
                  .catch(() => setPack(null));
              }
            }}
          >
            {(versionsQuery.data ?? []).length === 0 ? (
              <MenuItem value="" disabled>
                No tailored versions saved yet
              </MenuItem>
            ) : null}
            {(versionsQuery.data ?? []).map((ver) => (
              <MenuItem key={ver.id} value={ver.id}>
                {ver.label}
              </MenuItem>
            ))}
          </TextField>

          {pack ? (
            <>
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="subtitle2">Tailored Resume (Plain Text)</Typography>
                  <Button
                    size="small"
                    startIcon={<ContentCopyRoundedIcon />}
                    onClick={() => void copyText('Resume', pack.resumePlainText)}
                  >
                    Copy resume
                  </Button>
                </Stack>
                <TextField value={pack.resumePlainText} multiline minRows={6} InputProps={{ readOnly: true }} />
              </Box>

              {pack.coverLetter ? (
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="subtitle2">Cover Letter</Typography>
                    <Button
                      size="small"
                      startIcon={<ContentCopyRoundedIcon />}
                      onClick={() => void copyText('Cover letter', pack.coverLetter ?? '')}
                    >
                      Copy cover letter
                    </Button>
                  </Stack>
                  <TextField value={pack.coverLetter} multiline minRows={4} InputProps={{ readOnly: true }} />
                </Box>
              ) : null}

              {pack.commonAnswers.length > 0 ? (
                <Stack spacing={1.5}>
                  <Typography variant="subtitle2">Common Application Answers</Typography>
                  {pack.commonAnswers.map((item, idx) => (
                    <Box key={idx} sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          {item.question}
                        </Typography>
                        <Button
                          size="small"
                          startIcon={<ContentCopyRoundedIcon />}
                          onClick={() => void copyText('Answer', item.answer)}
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
              ) : null}
            </>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Create a tailored resume version from any job or the Resume page to unlock Copy Pack.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Close</Button>
        {externalUrl ? (
          <Button
            variant="contained"
            endIcon={<OpenInNewRoundedIcon />}
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open job site
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
