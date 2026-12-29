import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ColorModeProvider } from '../../hooks/useColorMode';
import { LoginPage } from '../../pages/LoginPage';
import { AuthProvider } from './AuthContext';

vi.mock('../../api/generated/auth/auth', () => ({
  authControllerRefresh: vi.fn().mockRejectedValue(new Error('No session')),
  authControllerLogin: vi.fn(),
  authControllerRegister: vi.fn(),
  authControllerGoogle: vi.fn(),
  authControllerLogout: vi.fn(),
  useAuthControllerGetConfig: () => ({ data: { googleClientId: null }, isLoading: false }),
}));

describe('LoginPage', () => {
  it('renders accessible sign-in controls', async () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ColorModeProvider>
          <MemoryRouter>
            <AuthProvider>
              <LoginPage />
            </AuthProvider>
          </MemoryRouter>
        </ColorModeProvider>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^sign in$/i })).toBeInTheDocument();
  });
});
