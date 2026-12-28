import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ColorModeProvider } from '../../hooks/useColorMode';
import { JobsFeature } from './JobsFeature';

vi.mock('../../api/generated/jobs/jobs', () => ({
  useJobsControllerList: () => ({
    data: {
      items: [],
      total: 0,
      page: 1,
      limit: 30,
      postedWithinDays: 1,
      externalLinks: [
        { platform: 'LinkedIn', url: 'https://linkedin.com/jobs', note: 'Copy pack' },
        { platform: 'Naukri', url: 'https://naukri.com', note: 'Copy pack' },
      ],
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useJobsControllerSourcesStatus: () => ({
    data: { sources: [{ source: 'greenhouse', configured: false }], recentLogs: [] },
    refetch: vi.fn(),
  }),
  useJobsControllerRefresh: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock('../../api/generated/applications/applications', () => ({
  useApplicationsControllerCreate: () => ({ mutateAsync: vi.fn() }),
  useApplicationsControllerPrepare: () => ({ mutateAsync: vi.fn() }),
  useApplicationsControllerConfirm: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock('../../api/generated/resume-versions/resume-versions', () => ({
  useResumeVersionsControllerList: () => ({ data: [] }),
  useResumeVersionsControllerTailor: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock('../../api/generated/resumes/resumes', () => ({
  useResumesControllerList: () => ({ data: [] }),
}));

describe('JobsFeature', () => {
  it('renders 24h/3d/7d filters and external Copy Pack chips', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ColorModeProvider>
          <MemoryRouter>
            <JobsFeature />
          </MemoryRouter>
        </ColorModeProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Last 24h')).toBeInTheDocument();
    expect(screen.getByText('Last 3 days')).toBeInTheDocument();
    expect(screen.getByText('Last 7 days')).toBeInTheDocument();
    expect(screen.getByText('LinkedIn + Copy Pack')).toBeInTheDocument();
    expect(screen.getByText('Naukri + Copy Pack')).toBeInTheDocument();
  });
});
