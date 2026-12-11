import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import axiosClient from '../../../utils/axiosClient';
import { readinessService } from '../../../services/readinessService';
import EducationCopilot from './EducationCopilot';

vi.mock('../../../utils/axiosClient', () => ({ default: { post: vi.fn() } }));
vi.mock('../../../services/readinessService', () => ({
  readinessService: { getRevisionNotesCatalog: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function mount() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><EducationCopilot active /></MemoryRouter>
    </QueryClientProvider>
  );
}

it('submits a learning question and renders handbook evidence as a source link', async () => {
  vi.mocked(axiosClient.post).mockResolvedValue({
    data: { data: {
      status: 'evidence', message: 'Matching handbook excerpt',
      sources: [{ id: 'dsa-2', title: 'Binary search', handbook: 'DSA', href: '/readiness/concepts/revision-notes?subject=dsa',
        passages: [{ label: 'Concept', text: 'Maintain the search interval.' }] }],
    } },
  });
  mount();
  fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), { target: { value: 'Explain binary search' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByText('Maintain the search interval.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'DSA' })).toHaveAttribute('href', '/readiness/concepts/revision-notes?subject=dsa');
  expect(axiosClient.post).toHaveBeenCalledWith('/readiness/guidance/education',
    expect.objectContaining({ mode: 'learn', question: 'Explain binary search' }), expect.anything());
});

it('requires a handbook in notes mode and shows when evidence is insufficient', async () => {
  vi.mocked(readinessService.getRevisionNotesCatalog).mockResolvedValue([
    { slug: 'dsa', title: 'DSA' } as Awaited<ReturnType<typeof readinessService.getRevisionNotesCatalog>>[number],
  ]);
  vi.mocked(axiosClient.post).mockResolvedValue({
    data: { data: { status: 'insufficient_evidence', message: 'No matching handbook evidence.', sources: [] } },
  });
  mount();
  fireEvent.click(screen.getByRole('button', { name: /^Revision Notes$/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Your question' }), { target: { value: 'Explain chemistry' } });
  expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled();
  await screen.findByRole('option', { name: 'DSA' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Revision handbook' }), { target: { value: 'dsa' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByText('No matching handbook evidence.')).toBeVisible();
  expect(axiosClient.post).toHaveBeenCalledWith('/readiness/guidance/education',
    expect.objectContaining({ mode: 'notes', subject: 'dsa' }), expect.anything());
});
