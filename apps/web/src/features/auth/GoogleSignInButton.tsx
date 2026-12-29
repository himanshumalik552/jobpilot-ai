import { useEffect, useRef } from 'react';
import { Box, Button, Typography } from '@mui/material';
import GoogleIcon from '@mui/icons-material/Google';
import { useAuthControllerGetConfig } from '../../api/generated/auth/auth';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: Record<string, string | number>,
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}

const BUILD_TIME_GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || '';

export function GoogleSignInButton({ onCredential, disabled }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const configQuery = useAuthControllerGetConfig({
    query: {
      enabled: !BUILD_TIME_GOOGLE_CLIENT_ID,
      staleTime: 5 * 60_000,
      retry: 1,
    },
  });

  const googleClientId =
    BUILD_TIME_GOOGLE_CLIENT_ID || configQuery.data?.googleClientId?.trim() || '';

  useEffect(() => {
    if (!googleClientId || !containerRef.current) return;

    const init = () => {
      if (!window.google?.accounts?.id || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (res) => {
          if (res.credential) onCredential(res.credential);
        },
      });
      containerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        shape: 'pill',
      });
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      if (window.google?.accounts?.id) {
        init();
      } else {
        existing.addEventListener('load', init, { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = init;
    document.body.appendChild(script);
  }, [googleClientId, onCredential]);

  if (!googleClientId) {
    return (
      <Box>
        <Button fullWidth variant="outlined" startIcon={<GoogleIcon />} disabled>
          Continue with Google
        </Button>
        {!configQuery.isLoading ? (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mt: 0.75, textAlign: 'center' }}
          >
            Google sign-in is unavailable right now.
          </Typography>
        ) : null}
      </Box>
    );
  }

  return (
    <Box
      ref={containerRef}
      sx={{
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: disabled ? 'none' : 'auto',
        opacity: disabled ? 0.6 : 1,
      }}
    />
  );
}
