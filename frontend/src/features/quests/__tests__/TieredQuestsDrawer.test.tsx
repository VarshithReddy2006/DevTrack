import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TieredQuestsDrawer } from '../components/TieredQuestsDrawer';
import type { ApiQuest } from '../services/questsService';

const mocks = vi.hoisted(() => ({
  useQuests: vi.fn(),
  mutate: vi.fn(),
  claim: { isPending: false, variables: undefined as string | undefined, isError: false, error: null as unknown, reset: vi.fn() },
}));

vi.mock('../hooks/useQuests', () => ({ useQuests: mocks.useQuests }));
vi.mock('../hooks/useClaimQuest', () => ({
  useClaimQuest: () => ({ ...mocks.claim, mutate: mocks.mutate }),
}));

const claimImmediately = (_id: string, options: { onSuccess: () => void }) => options.onSuccess();

const daily: ApiQuest = {
  questId: 'daily-1', definitionId: 'definition-1', periodKey: 'daily:2026-11-19', cadence: 'daily', division: 'bronze', kind: 'dsa_solve',
  title: 'Solve 2 distinct problems', targetCount: 2, currentCount: 1, completed: false, claimed: false,
  completedAt: null, claimedAt: null, startsAt: '2026-11-19T00:00:00.000Z', expiresAt: '2026-11-20T00:00:00.000Z', xpReward: 20, trophyReward: 1,
};

const completed: ApiQuest = { ...daily, questId: 'daily-2', title: 'Solve 3 distinct problems', targetCount: 3, currentCount: 3, completed: true };

beforeEach(() => {
  vi.setSystemTime(new Date('2026-11-19T12:00:00.000Z'));
  mocks.mutate.mockReset();
  mocks.claim.reset.mockReset();
  Object.assign(mocks.claim, { isPending: false, variables: undefined, isError: false, error: null });
  mocks.useQuests.mockReturnValue({ data: { serverTime: '2026-11-19T12:00:00.000Z', leagueTrophies: 4, quests: [daily, completed, { ...daily, questId: 'weekly-1', cadence: 'weekly', title: 'Solve 10 distinct problems' }] }, isLoading: false, isError: false });
});

afterEach(() => vi.useRealTimers());

describe('TieredQuestsDrawer', () => {
  it('renders daily progress and a server-aligned reset countdown', () => {
    render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    expect(screen.getByText('Solve 2 distinct problems')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText('12h 0m 0s')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Solve 2 distinct problems progress' })).toHaveAttribute('aria-valuenow', '1');
  });

  it('switches between daily and weekly tabs', () => {
    render(<TieredQuestsDrawer open onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Weekly Quests' }));

    expect(screen.getByText('Solve 10 distinct problems')).toBeInTheDocument();
    expect(screen.queryByText('Solve 2 distinct problems')).not.toBeInTheDocument();
  });

  it('only enables claim for completed and unclaimed quests', () => {
    render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'In progress' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Claim +20 XP' })).toBeEnabled();
  });

  it('claims a completed quest and shows the celebration', async () => {
    mocks.mutate.mockImplementation((_id: string, options: { onSuccess: () => void }) => options.onSuccess());
    render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Claim +20 XP' }));

    expect(mocks.mutate).toHaveBeenCalledWith('daily-2', expect.any(Object));
    expect(await screen.findByRole('status', { name: 'Reward claimed' })).toBeInTheDocument();
  });

  it('surfaces a rejected claim and keeps the quest retryable', () => {
    Object.assign(mocks.claim, { isError: true, variables: 'daily-2', error: { message: 'Quest is incomplete or expired', statusCode: 409 } });
    render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Solve 3 distinct problems: Quest is incomplete or expired');
    expect(screen.getByRole('button', { name: 'Claim +20 XP' })).toBeEnabled();
  });

  it('clears a stale claim error on dismiss and when the drawer closes', () => {
    Object.assign(mocks.claim, { isError: true, variables: 'daily-2', error: { message: 'Quest not found' } });
    const onClose = vi.fn();
    const { rerender } = render(<TieredQuestsDrawer open onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(mocks.claim.reset).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<TieredQuestsDrawer open={false} onClose={onClose} />);
    expect(mocks.claim.reset).toHaveBeenCalledTimes(2);
  });

  it('drops an optimistic claimed marker once the snapshot disagrees with it', () => {
    mocks.mutate.mockImplementation(claimImmediately);
    const { rerender } = render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Claim +20 XP' }));
    expect(screen.getByRole('button', { name: 'Claimed' })).toBeDisabled();

    mocks.useQuests.mockReturnValue({ data: { serverTime: '2026-11-19T12:00:00.000Z', leagueTrophies: 4, quests: [daily, completed] }, isLoading: false, isError: false });
    rerender(<TieredQuestsDrawer open onClose={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Claim +20 XP' })).toBeEnabled();
  });

  it('stops the celebration when the drawer closes', () => {
    vi.useFakeTimers();
    mocks.mutate.mockImplementation(claimImmediately);
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const { rerender } = render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Claim +20 XP' }));
    expect(screen.getByRole('status', { name: 'Reward claimed' })).toBeInTheDocument();

    rerender(<TieredQuestsDrawer open={false} onClose={vi.fn()} />);
    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  it('keeps the celebration alive for the whole confetti run', () => {
    vi.useFakeTimers();
    mocks.mutate.mockImplementation(claimImmediately);
    render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Claim +20 XP' }));
    act(() => vi.advanceTimersByTime(880));
    expect(screen.getByRole('status', { name: 'Reward claimed' })).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(20));
    expect(screen.queryByRole('status', { name: 'Reward claimed' })).not.toBeInTheDocument();
  });

  it('clears the celebration timer when the drawer unmounts mid-celebration', () => {
    vi.useFakeTimers();
    mocks.mutate.mockImplementation(claimImmediately);
    const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');
    const { unmount } = render(<TieredQuestsDrawer open onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Claim +20 XP' }));
    expect(screen.getByRole('status', { name: 'Reward claimed' })).toBeInTheDocument();

    unmount();
    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  it('uses the shared drawer accessibility behavior', async () => {
    const onClose = vi.fn();
    render(<TieredQuestsDrawer open onClose={onClose} />);
    const drawer = screen.getByRole('dialog', { name: 'Tiered Quests' });
    expect(drawer).toHaveAttribute('aria-modal', 'true');

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
