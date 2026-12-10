import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { OnboardingModal } from './OnboardingModal';

const mockCompleteStep = vi.fn();
const mockCompleteOnboarding = vi.fn();
const mockAddToast = vi.fn();
const mockConnectPlatform = vi.fn();

vi.mock('../../../hooks/useOnboarding', () => ({
  useOnboarding: () => ({
    progress: {
      isCompleted: false,
      currentStep: 0,
      steps: [
        { id: 'welcome', title: 'Welcome', description: '', completed: false, skipped: false },
        { id: 'connect', title: 'Profiles', description: '', completed: false, skipped: false },
        { id: 'personalize', title: 'Ready', description: '', completed: false, skipped: false },
      ],
      startedAt: null,
      completedAt: null,
    },
    isLoading: false,
    completeStep: mockCompleteStep,
    completeOnboarding: mockCompleteOnboarding,
  }),
}));

vi.mock('../../../store/uiStore', () => ({
  useUIStore: (selector: (s: { addToast: typeof mockAddToast }) => unknown) =>
    selector({ addToast: mockAddToast }),
}));

vi.mock('../../../services/profileService', () => ({
  connectPlatform: (...args: unknown[]) => mockConnectPlatform(...args),
}));

describe('OnboardingModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConnectPlatform.mockResolvedValue(undefined);
  });

  it('walks through the 3-step onboarding flow and completes onboarding', async () => {
    render(<OnboardingModal />);

    expect(screen.getByText('Welcome to your Engineering Studio.')).toBeTruthy();
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /System Design & CS/i }));
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));

    expect(mockCompleteStep).toHaveBeenCalledWith('welcome');
    expect(await screen.findByText('Connect your profiles.')).toBeTruthy();
    expect(screen.getByText('Step 2 of 3')).toBeTruthy();

    const leetcodeInput = screen.getByLabelText('LeetCode username');
    fireEvent.change(leetcodeInput, { target: { value: 'varshith_lc' } });
    const linkButtons = screen.getAllByRole('button', { name: 'Link' });
    fireEvent.click(linkButtons[0]);

    await waitFor(() => {
      expect(mockConnectPlatform).toHaveBeenCalledWith('leetcode', 'varshith_lc');
    });

    fireEvent.click(screen.getByRole('button', { name: /Continue/i }));
    expect(mockCompleteStep).toHaveBeenCalledWith('connect');
    expect(await screen.findByText("You're all set to build.")).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Enter Dashboard/i }));
    expect(mockCompleteStep).toHaveBeenCalledWith('personalize');
    expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1);
  });

  it('allows skipping onboarding immediately', () => {
    render(<OnboardingModal />);

    fireEvent.click(screen.getByRole('button', { name: /Skip setup/i }));
    expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1);
  });
});
