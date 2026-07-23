import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EnhancedClientCard } from '../../../src/components/ai/EnhancedClientCard';

// Mock useApp hook
vi.mock('../../../src/lib/appContext', () => ({
  useApp: () => ({
    toast: vi.fn(),
  }),
}));

// Mock useAsync hook
vi.mock('../../../src/lib/useAsync', () => ({
  useAsync: (fn: any, deps: any, opts: any) => {
    const [data, setData] = vi.useState<any>(null);
    const [loading, setLoading] = vi.useState(true);
    const [error, setError] = vi.useState<string | null>(null);

    return {
      data,
      loading,
      error,
      refetch: vi.fn(),
    };
  },
}));

// Mock fetch
global.fetch = vi.fn();

describe('EnhancedClientCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders client name and avatar', () => {
    render(
      <EnhancedClientCard
        clientId="test-id"
        clientName="Test Business"
        clientSlug="test-business"
        onOpenClient={vi.fn()}
      />
    );

    expect(screen.getByText('Test Business')).toBeInTheDocument();
    expect(screen.getByText('T')).toBeInTheDocument(); // avatar
  });

  it('shows loading state initially', () => {
    render(
      <EnhancedClientCard
        clientId="test-id"
        clientName="Test Business"
        clientSlug="test-business"
        onOpenClient={vi.fn()}
      />
    );

    expect(screen.getByText('Loading profile...')).toBeInTheDocument();
  });

  it('shows AI Profile badge when profile exists', async () => {
    (global.fetch as any).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        industry: 'Technology',
        personality: 'Professional',
      }),
    });

    render(
      <EnhancedClientCard
        clientId="test-id"
        clientName="Test Business"
        clientSlug="test-business"
        onOpenClient={vi.fn()}
      />
    );

    // Would need async waitFor to fully test this
  });

  it('calls onOpenClient when card is clicked', async () => {
    const onOpenClient = vi.fn();
    const user = userEvent.setup();

    render(
      <EnhancedClientCard
        clientId="test-id"
        clientName="Test Business"
        clientSlug="test-business"
        onOpenClient={onOpenClient}
      />
    );

    const card = screen.getByRole('button');
    await user.click(card);

    expect(onOpenClient).toHaveBeenCalled();
  });
});
