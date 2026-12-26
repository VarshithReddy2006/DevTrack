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

it('uses one composer for study and career turns and shows external and handbook sources', async () => {
  vi.mocked(readinessService.getCopilotHistory).mockResolvedValue([]);
  vi.mocked(readinessService.sendCopilotChatRequest)
    .mockResolvedValueOnce({ answer: 'Use a FIFO queue.', sources: [
      { id: 'dsa-5', title: 'Trees', handbook: 'DSA', href: '/readiness/concepts/revision-notes?subject=dsa' },
      { id: 'official-web-1', title: 'Array bisection', handbook: 'Python docs', href: 'https://docs.python.org/3/library/bisect.html' },
    ] })
    .mockResolvedValueOnce({ answer: 'Practice trees this week.' });
  render(<MemoryRouter><AIGuidancePage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: 'Explain binary tree level-order traversal' }));
  expect(await screen.findByText('Use a FIFO queue.')).toBeVisible();
  fireEvent.click(screen.getByText('Sources (2)'));
  expect(screen.getByRole('link', { name: /DSA.*Trees/ })).toHaveAttribute('href', '/readiness/concepts/revision-notes?subject=dsa');
  expect(screen.getByRole('link', { name: /Python docs.*Array bisection/ })).toHaveAttribute('target', '_blank');

  const composer = screen.getByRole('textbox', { name: 'Message Pluto' });
  fireEvent.change(composer, { target: { value: 'Am I placement ready?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByText('Practice trees this week.')).toBeVisible();
  expect(screen.getByText('Use a FIFO queue.')).toBeVisible();
  expect(readinessService.sendCopilotChatRequest).toHaveBeenNthCalledWith(1, 'Explain binary tree level-order traversal');
  expect(readinessService.sendCopilotChatRequest).toHaveBeenNthCalledWith(2, 'Am I placement ready?');
  expect(screen.queryByRole('tab')).not.toBeInTheDocument();
});

it('supports mode switching, New Chat thread creation, and Markdown rendering', async () => {
  vi.mocked(readinessService.getCopilotHistory).mockResolvedValue([]);
  vi.mocked(readinessService.sendCopilotChatRequest)
    .mockResolvedValueOnce({
      answer: '### Hint\n- Track **running sum** at each index.',
    })
    .mockResolvedValueOnce({
      answer: '### Walkthrough\nReset running sum when it drops below zero.',
    });

  render(<MemoryRouter><AIGuidancePage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /No-Spoiler Hint/i }));
  expect(screen.getByRole('button', { name: /No-Spoiler Hint/i })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(screen.getByRole('button', { name: /New Chat/i }));
  const composer = screen.getByRole('textbox', { name: 'Message Pluto' });
  fireEvent.change(composer, { target: { value: 'Hint for Maximum Subarray' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  expect(await screen.findByText('running sum')).toBeInTheDocument();
  const walkthroughChip = await screen.findByRole('button', { name: 'I tried it — walk through the approach' });
  expect(walkthroughChip).toBeVisible();

  fireEvent.click(walkthroughChip);
  expect(await screen.findByText(/Reset running sum/)).toBeInTheDocument();
  expect(readinessService.sendCopilotChatRequest).toHaveBeenLastCalledWith(
    'I tried it — walk through the approach',
    expect.any(String),
    'auto'
  );
  // Walkthrough reply hides "I tried it — walk through the approach" chip
  expect(screen.queryByRole('button', { name: 'I tried it — walk through the approach' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'What edge cases should I watch out for?' })).toBeVisible();
});

it('does not force dsa hint mode for career prompts even when No-Spoiler Hint is toggled on', async () => {
  vi.mocked(readinessService.getCopilotHistory).mockResolvedValue([]);
  vi.mocked(readinessService.sendCopilotChatRequest).mockResolvedValue({
    answer: '### Direct Answer\nFocus on graphs.\n\n### Based on Your DevTrack Progress\n- Overall: 70%',
  });

  render(<MemoryRouter><AIGuidancePage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /No-Spoiler Hint/i }));
  const composer = screen.getByRole('textbox', { name: 'Message Pluto' });
  fireEvent.change(composer, { target: { value: 'Am I placement ready?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  expect(await screen.findByText(/Focus on graphs/)).toBeVisible();
  expect(readinessService.sendCopilotChatRequest).toHaveBeenCalledWith('Am I placement ready?');
  expect(screen.queryByRole('button', { name: 'I tried it — walk through the approach' })).not.toBeInTheDocument();
});

it('hides study follow-up chips on scope refusal replies', async () => {
  vi.mocked(readinessService.getCopilotHistory).mockResolvedValue([]);
  vi.mocked(readinessService.sendCopilotChatRequest).mockResolvedValue({
    answer:
      "I'm **Pluto**, DevTrack's engineering and career readiness assistant, so I can only help with:\n\n- **DSA & Problem Solving**",
  });

  render(<MemoryRouter><AIGuidancePage /></MemoryRouter>);

  const composer = await screen.findByRole('textbox', { name: 'Message Pluto' });
  fireEvent.change(composer, { target: { value: 'How do I make pasta?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  expect(await screen.findByText(/DevTrack's engineering and career readiness assistant/)).toBeVisible();
  expect(screen.queryByRole('button', { name: 'I tried it — walk through the approach' })).not.toBeInTheDocument();
});

it('keeps trace/edge-case prompts clean under No-Spoiler Hint mode and shows trace follow-up chips', async () => {
  vi.mocked(readinessService.getCopilotHistory).mockResolvedValue([]);
  vi.mocked(readinessService.sendCopilotChatRequest).mockResolvedValueOnce({
    answer: '### Step-by-Step Trace\n- Step 0: cur = -2\n\n### Key Edge Cases to Test\n- All negative numbers\n\n### Quick Check\n- What resets cur?',
  });

  render(<MemoryRouter><AIGuidancePage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /No-Spoiler Hint/i }));
  const composer = screen.getByRole('textbox', { name: 'Message Pluto' });
  fireEvent.change(composer, { target: { value: "Trace Kadane's algorithm on [-2, 1, -3, 4]" } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

  expect(await screen.findByText(/Step 0: cur = -2/)).toBeVisible();
  expect(readinessService.sendCopilotChatRequest).toHaveBeenCalledWith(
    "Trace Kadane's algorithm on [-2, 1, -3, 4]",
    'career-copilot',
    'dsa'
  );
  expect(screen.getByRole('button', { name: 'Trace this on a small example' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'What edge cases should I watch out for?' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'I tried it — walk through the approach' })).toBeVisible();

  // "why is my approach failing" prompt does not get hint suffix appended
  vi.mocked(readinessService.sendCopilotChatRequest).mockResolvedValueOnce({
    answer: '### Pattern\n- **Dry Run & Complexity:** Trace each pointer move.',
  });
  fireEvent.change(composer, { target: { value: 'Why is my approach failing on [-2, -1]?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByText(/Trace each pointer move/)).toBeVisible();
  expect(readinessService.sendCopilotChatRequest).toHaveBeenLastCalledWith(
    'Why is my approach failing on [-2, -1]?',
    'career-copilot',
    'dsa'
  );
  // Dry Run & Complexity counts as walkthrough reply so hint/walkthrough chips hide
  expect(screen.queryByRole('button', { name: 'I tried it — walk through the approach' })).not.toBeInTheDocument();
});
