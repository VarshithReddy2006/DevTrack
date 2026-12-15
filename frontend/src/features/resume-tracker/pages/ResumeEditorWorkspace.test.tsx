import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { ChangeSet } from '@codemirror/state';
import { AxiosHeaders, type AxiosResponse } from 'axios';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import api from '../../../utils/axiosClient';
import { ResumeEditorWorkspace } from './ResumeEditorWorkspace';
import { EditorNavigationGuard } from '../context/EditorNavigationGuard';
import { useEditorState } from '../hooks/useEditorState';

vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ userId: 'editor-user' }) }));
vi.mock('../../../utils/axiosClient', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../components/BulletEditor', () => ({ default: ({ value, onChange, readOnly }: { value: string; onChange: (value: string) => void; readOnly: boolean }) => <textarea aria-label="Resume bullets" value={value} readOnly={readOnly} onChange={event => onChange(event.target.value)} /> }));
const response = (data: unknown): AxiosResponse => ({ data: { success: true, data }, status: 200, statusText: 'OK', headers: {}, config: { headers: new AxiosHeaders() } });
const profile = { _id: 'profile-id', targetRole: 'Backend Engineer', summary: 'Built a service.', selectedSkills: ['Docker'], activeVariant: 'backend-original' };
const variant = { _id: 'variant-id', variantId: 'backend-original', roleType: 'Backend', prioritizedSkills: ['Docker'], bulletEdits: [{ section: 'Experience', bulletIndex: 0, originalText: 'Worked on APIs.', editedText: 'Built a service.' }] };
const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => {
  get.mockReset(); post.mockReset();
  get.mockImplementation(async path => response(path === '/resume-intelligence/profile' ? profile : [variant]));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mount(path = '/resume/editor') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return { ...render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><EditorNavigationGuard><Link to="/other">Other page</Link><Routes><Route path="/resume/editor" element={<ResumeEditorWorkspace />} /><Route path="/other" element={<h1>Other page</h1>} /></Routes></EditorNavigationGuard></MemoryRouter></QueryClientProvider>), client };
}
async function edit() {
  const field = await screen.findByLabelText('Resume bullets');
  fireEvent.change(field, { target: { value: '# Experience\n- Reduced Docker latency by 30%.' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save as variant' })).toBeEnabled());
  return field;
}
async function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Save as variant' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save variant' }));
}

it('prefills a completed task, preserves the existing draft, and reopens the source with interview questions', async () => {
  const projectId = '1'.repeat(24), itemId = '2'.repeat(24);
  const source = { kind: 'task', projectId, itemId, title: 'Add Redis caching' };
  let saved = variant;
  get.mockImplementation(async path => response(path === '/resume-intelligence/profile' ? profile
    : path === `/projects/${projectId}` ? { name: 'DevTrack', milestones: [] }
      : path === `/projects/${projectId}/tasks` ? [{ id: itemId, title: source.title, status: 'done' }, { id: '3'.repeat(24), title: 'Open task', status: 'todo' }]
        : [saved]));
  post.mockImplementation(async (_path, input) => {
    if (!input || typeof input !== 'object') throw new Error('Missing request body');
    saved = { ...variant, ...input };
    return response(saved);
  });
  const page = mount(`/resume/editor?project=${projectId}`);
  fireEvent.click(await screen.findByRole('button', { name: 'Add Redis caching Task' }));
  expect(screen.queryByRole('button', { name: /Open task/ })).toBeNull();
  expect(screen.getByLabelText('Bullet draft')).toHaveValue('Added Redis caching');
  fireEvent.change(screen.getByLabelText('Bullet draft'), { target: { value: 'Added Redis caching to the contest feed.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Insert bullet' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save as variant' })).toBeEnabled());
  await submit();
  await screen.findByText(/Saved backend-original/);
  expect(saved.bulletEdits).toEqual([expect.objectContaining({ editedText: 'Built a service.' }), expect.objectContaining({ editedText: 'Added Redis caching to the contest feed.', source })]);
  page.unmount();
  mount();
  fireEvent.click(await screen.findByText('Source for “Added Redis caching to the contest feed.”'));
  expect(screen.getByRole('link', { name: 'Open project work' })).toHaveAttribute('href', `/projects?project=${projectId}&task=${itemId}`);
  expect(screen.getByText('How did you verify this work was complete?')).toBeInTheDocument();
});

it('loads GitHub contributions on request and offers the original cross-repository PR', async () => {
  const source = { kind: 'pull_request', repository: 'openmrs/openmrs-core', number: 5951, title: 'Fix validation' };
  get.mockImplementation(async path => response(path === '/resume-intelligence/profile' ? profile
    : path === '/resume-intelligence/github-contributions' ? { handle: 'example', sources: [source], partial: false } : [variant]));
  mount();
  await screen.findByLabelText('Resume bullets');
  expect(get).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole('button', { name: 'Show GitHub contributions' }));
  fireEvent.click(await screen.findByRole('button', { name: /Fix validation/ }));
  expect(screen.getByLabelText('Bullet draft')).toHaveValue('Fixed validation');
  expect(screen.getByRole('link', { name: 'Open pull request' })).toHaveAttribute('href', 'https://github.com/openmrs/openmrs-core/pull/5951');
  expect(screen.getByText('How did you verify the change before it was merged?')).toBeInTheDocument();
});

it('finds completed project work inside a job-target draft without losing unsaved edits', async () => {
  const jobTargetId = 'a'.repeat(24), projectId = 'b'.repeat(24), itemId = 'c'.repeat(24);
  get.mockImplementation(async (path, config) => {
    if (path === '/resume-intelligence/profile') return response(profile);
    if (path === `/job-targets/${jobTargetId}`) return response({ id: jobTargetId, status: 'submitted', role: 'Backend Intern', createdAt: '2026-12-09T00:00:00Z' });
    if (path === '/projects') {
      const page = config?.params.page;
      return response({ projects: page === 2 ? [{ id: projectId, name: 'DevTrack' }] : [{ id: 'd'.repeat(24), name: 'Another project' }], pagination: { hasNextPage: page === 1, hasPrevPage: page === 2 } });
    }
    if (path === `/projects/${projectId}`) return response({ name: 'DevTrack', milestones: [{ id: itemId, title: 'Implement retry handling', status: 'completed' }] });
    if (path === `/projects/${projectId}/tasks`) return response([]);
    return response([variant]);
  });
  post.mockImplementation(async (_path, input) => {
    if (!input || typeof input !== 'object') throw new Error('Missing request body');
    return response({ ...variant, ...input });
  });
  mount(`/resume/editor?jobTargetId=${jobTargetId}`);
  const field = await edit();
  expect(await screen.findByText('Tailoring for Backend Intern')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Choose a project' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Next projects' }));
  fireEvent.click(await screen.findByRole('button', { name: 'DevTrack' }));
  fireEvent.click(await screen.findByRole('button', { name: /Implement retry handling/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Insert bullet' }));
  expect(field).toHaveValue('# Experience\n- Reduced Docker latency by 30%.\n\n# Projects\n- Implemented retry handling');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save as variant' })).toBeEnabled());
  await submit();
  await screen.findByText(/Saved backend-original/);
  expect(post).toHaveBeenCalledWith('/resume-intelligence/variants', expect.objectContaining({ jobTargetId, bulletEdits: expect.arrayContaining([
    expect.objectContaining({ source: { kind: 'milestone', projectId, itemId, title: 'Implement retry handling' } }),
  ]) }));
});

it('keeps a source on its line after insertions and wording edits, and drops it when the line is deleted', () => {
  const source = { kind: 'pull_request' as const, repository: 'openmrs/openmrs-core', number: 5951, title: 'Fix validation' };
  const { result } = renderHook(() => useEditorState([{ section: 'Projects', bulletIndex: 7, originalText: '', editedText: 'Fixed validation', source }]));
  const change = (from: number, to: number, insert = '') => {
    const before = result.current.value;
    const after = before.slice(0, from) + insert + before.slice(to);
    act(() => result.current.setValue(after, ChangeSet.of({ from, to, insert }, before.length)));
  };
  const line = result.current.value.indexOf('- ');
  change(line, line, '- Different bullet\n');
  const word = result.current.value.indexOf('Fixed');
  change(word, word + 'Fixed'.length, 'Corrected');
  expect(result.current.bullets).toEqual([expect.not.objectContaining({ source }), expect.objectContaining({ editedText: 'Corrected validation', source })]);
  change(result.current.value.lastIndexOf('\n'), result.current.value.length);
  expect(result.current.bullets).toHaveLength(1);
  expect(result.current.bullets[0].source).toBeUndefined();
});

it('scores edits locally, saves the actual bullets once and resets dirty state only after confirmation', async () => {
  post.mockImplementation(async (_path, input) => {
    if (!input || typeof input !== 'object') throw new Error('Missing request body');
    return response({ ...variant, _id: 'new-id', variantId: 'backend-saved', ...input, prioritizedSkills: ['Docker'], atsScore: { score: 50 } });
  });
  mount(); await edit();
  expect(get).toHaveBeenCalledTimes(2);
  expect(post).not.toHaveBeenCalled();
  expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  await submit();
  expect(await screen.findByText(/Saved backend-saved/)).toBeInTheDocument();
  expect(screen.getByText('No unsaved changes')).toBeInTheDocument();
  expect(post).toHaveBeenCalledExactlyOnceWith('/resume-intelligence/variants', expect.objectContaining({ roleType: 'Backend', bulletEdits: [{ section: 'Experience', bulletIndex: 0, originalText: 'Built a service.', editedText: 'Reduced Docker latency by 30%.' }], clientScore: expect.any(Number) }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it.each(['network failure', 'normalized API failure', 'flag stripped the edits'])('keeps the draft and dirty state when %s', async failure => {
  if (failure === 'network failure') post.mockRejectedValue(new Error('Service unavailable.'));
  else if (failure === 'normalized API failure') post.mockRejectedValue({ message: 'Service unavailable.', code: 'SERVER_ERROR' });
  else post.mockResolvedValue(response({ ...variant, bulletEdits: undefined }));
  mount(); const field = await edit(); await submit();
  expect(await screen.findByRole('alert')).toHaveTextContent(failure === 'flag stripped the edits' ? 'did not confirm the edited bullets' : 'Service unavailable.');
  expect(field).toHaveValue('# Experience\n- Reduced Docker latency by 30%.');
  expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('cancels source changes and SPA navigation without losing edits, then allows confirmed navigation', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  mount(); const field = await edit();
  fireEvent.change(screen.getByLabelText('Resume source'), { target: { value: 'profile' } });
  expect(screen.getByLabelText('Resume source')).toHaveValue('variant-id');
  fireEvent.click(screen.getByRole('link', { name: 'Other page' }));
  expect(field).toHaveValue('# Experience\n- Reduced Docker latency by 30%.');
  expect(screen.queryByRole('heading', { name: 'Other page' })).not.toBeInTheDocument();
  expect(confirm).toHaveBeenCalledTimes(2);
  confirm.mockReturnValue(true);
  fireEvent.click(screen.getByRole('link', { name: 'Other page' }));
  expect(await screen.findByRole('heading', { name: 'Other page' })).toBeInTheDocument();
});

it('rejects malformed source responses and retries without exposing an unusable editor', async () => {
  get.mockResolvedValue(response({ arbitrary: true })); mount();
  expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load');
  expect(screen.queryByLabelText('Resume bullets')).not.toBeInTheDocument();
  get.mockImplementation(async path => response(path === '/resume-intelligence/profile' ? profile : [variant]));
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByLabelText('Resume bullets')).toHaveValue('# Experience\n- Built a service.');
});

it('replaces the real editor only after a verified restore and keeps saved section text and private cache consistent', async () => {
  const id = 'a'.repeat(24);
  const source = { ...variant, _id: id, bulletRevisionVersion: 2 };
  const recovered = [{ ...variant.bulletEdits[0], editedText: 'Restored Docker API.' }, { section: 'Skills', bulletIndex: 0, originalText: 'TypeScript', editedText: 'Current TypeScript skills.' }];
  const saved = { ...source, bulletEdits: recovered, atsScore: { score: 73 }, bulletRevisionVersion: 3 };
  get.mockImplementation(async path => response(path === '/resume-intelligence/profile' ? profile : path === '/resume-intelligence/variants' ? [source] : {
    currentVersion: 2,
    revisions: [1, 2].map(versionNumber => ({ resumeId: id, sectionId: '*', versionNumber, atsScore: 50 + versionNumber, createdAt: '2026-11-19T01:00:00Z', baseSnapshot: [], patch: [{ op: 'replace', path: '', value: variant.bulletEdits }] })),
  }));
  let finish!: (value: AxiosResponse) => void;
  post.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const view = mount(); const field = await edit();
  view.client.setQueryData(['resume-editor', 'other-user'], 'untouched');
  fireEvent.click(screen.getByRole('button', { name: 'Revision History' }));
  fireEvent.click(await screen.findByRole('button', { name: /Version 1.*ATS/ }, { timeout: 5000 }));
  fireEvent.click(await screen.findByRole('button', { name: 'Restore this version' }, { timeout: 5000 }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm restore' }, { timeout: 5000 }));
  await waitFor(() => expect(screen.getByLabelText('Resume source')).toBeDisabled());
  expect(field).toHaveProperty('readOnly', true);
  expect(field).toHaveValue('# Experience\n- Reduced Docker latency by 30%.');
  finish(response(saved));
  expect(await screen.findByText(/Restored version 1 as checkpoint 3/)).toHaveTextContent('73/100');
  expect(field).toHaveValue('# Experience\n- Restored Docker API.\n\n# Skills\n- Current TypeScript skills.');
  expect(field).toHaveProperty('readOnly', false);
  expect(screen.getByText('No unsaved changes')).toBeInTheDocument();
  expect(screen.getByLabelText('Resume source')).toBeEnabled();
  expect(view.client.getQueryData(['resume-editor', 'editor-user'])).toEqual({ profile, variants: [saved] });
  expect(view.client.getQueryData(['resume-editor', 'other-user'])).toBe('untouched');
  expect(post).toHaveBeenCalledExactlyOnceWith(`/resume/${id}/revisions/1/restore`, { expectedVersion: 2 });
});
