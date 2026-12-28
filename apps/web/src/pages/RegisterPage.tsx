import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Button, Divider, Link, Stack, TextField, Typography } from '@mui/material';
import { useForm } from 'react-hook-form';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ErrorAlert } from '../components/ErrorAlert';
import { AuthCardLayout } from '../features/auth/AuthCardLayout';
import { useAuth } from '../features/auth/AuthContext';
import { GoogleSignInButton } from '../features/auth/GoogleSignInButton';
import { getApiErrorMessage } from '../utils/error';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(160),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(128, 'Password is too long'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isGooglePending, setIsGooglePending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount(values);
      navigate('/jobs', { replace: true });
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Could not create your account.'));
    }
  };

  const handleGoogleCredential = async (idToken: string) => {
    setServerError(null);
    setIsGooglePending(true);
    try {
      await loginWithGoogle(idToken);
      navigate('/jobs', { replace: true });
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
            Create your account
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Find fresh jobs and tailor ATS-ready resumes in minutes.
          </Typography>
        </Box>

        {serverError ? <ErrorAlert title="Registration failed" message={serverError} /> : null}

        <Stack component="form" spacing={2} onSubmit={handleSubmit(onSubmit)} noValidate>
          <TextField
            label="Full name"
            autoComplete="name"
            error={Boolean(errors.fullName)}
            helperText={errors.fullName?.message}
            {...register('fullName')}
          />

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
            autoComplete="new-password"
            error={Boolean(errors.password)}
            helperText={errors.password?.message ?? 'Minimum 8 characters'}
            {...register('password')}
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            disabled={isSubmitting || isGooglePending}
            fullWidth
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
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
          Already have an account?{' '}
          <Link component={RouterLink} to="/login" fontWeight={600} underline="hover">
            Sign in
          </Link>
        </Typography>
      </Stack>
    </AuthCardLayout>
  );
}
