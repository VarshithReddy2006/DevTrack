import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { readinessService } from '../../services/readinessService';
import AIGuidancePage from './AIGuidancePage';

vi.mock('../../services/readinessService', () => ({
  readinessService: { getCopilotHistory: vi.fn(), sendCopilotChatRequest: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('uses one composer for study and career turns and shows handbook sources inline', async () => {
  vi.mocked(readinessService.getCopilotHistory).mockResolvedValue([]);
  vi.mocked(readinessService.sendCopilotChatRequest)
    .mockResolvedValueOnce({ answer: 'Use a FIFO queue.', sources: [{ id: 'dsa-5', title: 'Trees', handbook: 'DSA', href: '/readiness/concepts/revision-notes?subject=dsa' }] })
    .mockResolvedValueOnce({ answer: 'Practice trees this week.' });
  render(<MemoryRouter><AIGuidancePage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: 'Explain binary tree level-order traversal' }));
  expect(await screen.findByText('Use a FIFO queue.')).toBeVisible();
  fireEvent.click(screen.getByText('Sources (1)'));
  expect(screen.getByRole('link', { name: /DSA.*Trees/ })).toHaveAttribute('href', '/readiness/concepts/revision-notes?subject=dsa');

  const composer = screen.getByRole('textbox', { name: 'Message DevTrack Copilot' });
  fireEvent.change(composer, { target: { value: 'Am I placement ready?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByText('Practice trees this week.')).toBeVisible();
  expect(screen.getByText('Use a FIFO queue.')).toBeVisible();
  expect(readinessService.sendCopilotChatRequest).toHaveBeenNthCalledWith(1, 'Explain binary tree level-order traversal');
  expect(readinessService.sendCopilotChatRequest).toHaveBeenNthCalledWith(2, 'Am I placement ready?');
  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
});
