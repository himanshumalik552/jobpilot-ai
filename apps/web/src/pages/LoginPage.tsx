import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Divider, Link, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ErrorAlert } from '../components/ErrorAlert';
import { AuthCardLayout } from '../features/auth/AuthCardLayout';
import { useAuth } from '../features/auth/AuthContext';
import { GoogleSignInButton } from '../features/auth/GoogleSignInButton';
import { getApiErrorMessage } from '../utils/error';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isGooglePending, setIsGooglePending] = useState(false);

  const redirectTo =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/jobs';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Unable to sign in. Check your credentials.'));
    }
  };

  const handleGoogleCredential = async (idToken: string) => {
    setServerError(null);
    setIsGooglePending(true);
    try {
      await loginWithGoogle(idToken);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Google sign-in failed.'));
    } finally {
      setIsGooglePending(false);
    }
  };

  return (
    <AuthCardLayout>
      <Stack spacing={2.5}>
        <Box>
          <Typography variant="h5" component="h1">
            Welcome back
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Sign in to continue your job search and tailored resumes.
          </Typography>
        </Box>

        {serverError ? <ErrorAlert title="Sign-in failed" message={serverError} /> : null}

        <Stack component="form" spacing={2} onSubmit={handleSubmit(onSubmit)} noValidate>
          <TextField
            label="Email address"
            type="email"
            autoComplete="email"
            error={Boolean(errors.email)}
            helperText={errors.email?.message}
            {...register('email')}
          />

          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            error={Boolean(errors.password)}
            helperText={errors.password?.message}
            {...register('password')}
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={isSubmitting || isGooglePending}
            fullWidth
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </Stack>

        <Divider>
          <Typography variant="caption" color="text.secondary">
            OR
          </Typography>
        </Divider>

        <GoogleSignInButton
          onCredential={handleGoogleCredential}
          disabled={isSubmitting || isGooglePending}
        />

        <Typography variant="body2" color="text.secondary" textAlign="center">
          New to JobPilot AI?{' '}
          <Link component={RouterLink} to="/register" fontWeight={600} underline="hover">
            Create an account
          </Link>
        </Typography>
      </Stack>
    </AuthCardLayout>
  );
}
