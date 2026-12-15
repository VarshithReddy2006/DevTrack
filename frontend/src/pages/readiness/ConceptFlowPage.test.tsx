// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConceptFlowPage from './ConceptFlowPage';
import type { ConceptWorkspaceResponse, RevisionSubjectEntry } from '../../services/readinessService';

vi.hoisted(() => {
  window.scrollTo = vi.fn();
});

const mocks = vi.hoisted(() => ({
  getConceptWorkspace: vi.fn(),
  updateConceptProgress: vi.fn(),
  getRevisionNotesCatalog: vi.fn(),
  fetchRevisionNotePdf: vi.fn(),
}));

vi.mock('../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getConceptWorkspace: mocks.getConceptWorkspace,
      updateConceptProgress: mocks.updateConceptProgress,
      getRevisionNotesCatalog: mocks.getRevisionNotesCatalog,
      fetchRevisionNotePdf: mocks.fetchRevisionNotePdf,
    },
  };
});

const dbmsWorkspace: ConceptWorkspaceResponse = {
  domain: 'cs-concepts',
  summary: {
    totalConcepts: 3,
    completedConcepts: 0,
    progressPercent: 0,
    coreTotal: 2,
    coreCompleted: 0,
    coreProgressPercent: 0,
    optionalTotal: 1,
    optionalCompleted: 0,
    optionalProgressPercent: 0,
    gotItCount: 0,
    reviseAgainCount: 0,
    lastUpdatedAt: null,
  },
  concepts: [
    {
      id: 'cs-dbms-acid',
      domain: 'cs-concepts',
      title: 'ACID & MVCC Isolation',
      subtitle: 'Snapshot Isolation & WAL',
      level: 'intermediate',
      track: 'core-cs',
      subTrack: 'dbms',
      isOptional: false,
      estimatedMinutes: 18,
      moduleId: 'cs-mod-3',
      moduleTitle: 'Module 3: DBMS & Practical SQL',
      moduleOrder: 3,
      subtopicOrder: 2,
      summary: 'MVCC gives lock-free consistent reads.',
      studyNotes: {
        coreDeepDive: ['Write-Ahead Log guarantees durability before page flushes.'],
        capacityAndScale: ['Vacuum keeps tuple bloat bounded under high updates.'],
        failureModes: ['Long idle transactions pin MVCC snapshots.'],
      },
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">MVCC</text></svg>',
      architectureFlow: ['Write WAL record', 'Commit visibility version'],
      tradeOffs: [],
      scaleBenchmarks: [{ label: 'WAL Latency', value: '<1 ms' }],
      youtubeLinks: [
        {
          title: 'CMU MVCC Internals',
          channel: 'CMU Database Group',
          url: 'https://www.youtube.com/@CMUDatabaseGroup',
        },
      ],
      rapidQA: [
        {
          id: 'q1',
          question: 'What is Write Skew under Snapshot Isolation?',
          answer: 'Two concurrent transactions modify disjoint rows breaking a shared invariant.',
        },
      ],
      practicePrompt: 'Avoid write skew cleanly.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
    {
      id: 'cs-dbms-btree',
      domain: 'cs-concepts',
      title: 'B+Tree vs LSM Storage Engines',
      subtitle: 'Read-first pages vs write-optimized SSTables',
      level: 'advanced',
      track: 'core-cs',
      subTrack: 'dbms',
      isOptional: false,
      estimatedMinutes: 20,
      moduleId: 'cs-mod-3',
      moduleTitle: 'Module 3: DBMS & Practical SQL',
      moduleOrder: 3,
      subtopicOrder: 3,
      summary: 'Choose storage layouts by read/write ratio.',
      diagramSvg: '',
      architectureFlow: ['Append MemTable', 'Flush sorted SSTable'],
      tradeOffs: [],
      scaleBenchmarks: [],
      rapidQA: [],
      practicePrompt: 'Explain Bloom filters.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
    {
      id: 'cs-ds-raft',
      domain: 'cs-concepts',
      title: 'Raft Consensus (Excluded)',
      subtitle: 'Should not appear in DBMS flow',
      level: 'advanced',
      track: 'distributed-systems',
      subTrack: 'distributed-systems',
      isOptional: true,
      estimatedMinutes: 20,
      moduleId: 'cs-mod-5',
      moduleTitle: 'Module 5: Distributed Systems',
      moduleOrder: 5,
      subtopicOrder: 1,
      summary: 'Excluded',
      architectureFlow: [],
      tradeOffs: [],
      scaleBenchmarks: [],
      rapidQA: [],
      practicePrompt: '',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
  ],
};

const dbmsHandbook: RevisionSubjectEntry = {
  slug: 'dbms-sql',
  title: 'DBMS & Practical SQL',
  subtitle: 'Normalization · MVCC · B+Trees vs LSM',
  summary: 'Relational internals and practical SQL guide.',
  accentHex: '#7C3AED',
  gradientFrom: '#F5F3FF',
  gradientTo: '#EDE9FE',
  level: 'Foundational -> Advanced',
  estimatedMinutes: 360,
  pageCount: 28,
  moduleCount: 6,
  diagramCount: 12,
  qaCount: 36,
  downloadFilename: 'DevTrack-DBMS-and-SQL-Revision-Notes.pdf',
  workspaceRoute: '/readiness/concepts/dbms-sql',
  modules: [],
  curatedLinks: [
    {
      title: 'Gate Smashers DBMS Playlist',
      channelOrSource: 'Gate Smashers · DBMS',
      url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y',
      kind: 'verified',
      moduleFocus: 'Modules 1-4',
      description: 'DBMS lectures.',
    },
    {
      title: 'Gate Smashers SQL Playlist',
      channelOrSource: 'Gate Smashers · SQL',
      url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiHqU4HKL7-SITyuSIcD93id',
      kind: 'verified',
      moduleFocus: 'Modules 5-6',
      description: 'SQL queries.',
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ConceptFlowPage', () => {
  it('renders linear concept flow without nested card grids, navigates steps cleanly, reveals Q&As, and exposes View/Download PDF', async () => {
    mocks.getConceptWorkspace.mockResolvedValue(dbmsWorkspace);
    mocks.getRevisionNotesCatalog.mockResolvedValue([dbmsHandbook]);
    mocks.fetchRevisionNotePdf.mockResolvedValue({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: 'DevTrack-DBMS-and-SQL-Revision-Notes.pdf',
    });
    mocks.updateConceptProgress.mockResolvedValue({
      ...dbmsWorkspace,
      concepts: dbmsWorkspace.concepts.map((c) =>
        c.id === 'cs-dbms-acid' ? { ...c, completed: true, confidence: 'got_it' } : c
      ),
    });

    const createObjectUrlSpy = vi.fn(() => 'blob:dbms-preview');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectUrlSpy });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectUrlSpy });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/readiness/concepts/dbms-sql']}>
          <Routes>
            <Route path="/readiness/concepts/:subjectSlug" element={<ConceptFlowPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Header & filtered linear steps (Distributed Systems excluded, no repeated Module PDF buttons)
    expect(await screen.findByRole('heading', { name: 'DBMS & Practical SQL' })).toBeInTheDocument();
    expect(screen.getByText('0 / 2 mastered')).toBeInTheDocument();
    expect(screen.queryByText(/Raft Consensus/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /Module PDF/i })).toBeNull();

    // Curated links deduplicated & cleanly labeled
    expect(screen.getByRole('link', { name: /Gate Smashers · DBMS/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Gate Smashers · SQL/i })).toBeInTheDocument();

    // Diagram & expandable Q&A
    expect(screen.getByTestId('concept-diagram-container').innerHTML).toContain('<svg');
    fireEvent.click(screen.getByRole('button', { name: 'Show Answer' }));
    expect(screen.getByText(/Two concurrent transactions modify disjoint rows/i)).toBeInTheDocument();

    // View PDF opens inline PDF Preview modal tab
    fireEvent.click(screen.getByRole('button', { name: 'View PDF' }));
    expect(await screen.findByTitle('DBMS & Practical SQL PDF Preview')).toHaveAttribute(
      'src',
      'blob:dbms-preview'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close revision notes modal' }));

    // Download PDF fetches stamped PDF directly
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() =>
      expect(mocks.fetchRevisionNotePdf).toHaveBeenCalledWith('dbms-sql', 'attachment')
    );

    // Complete & Continue marks first step mastered and advances to Step 2
    fireEvent.click(screen.getByRole('button', { name: /Complete & Continue/i }));
    await waitFor(() =>
      expect(mocks.updateConceptProgress).toHaveBeenCalledWith('cs-concepts', 'cs-dbms-acid', {
        completed: true,
        confidence: 'got_it',
      })
    );
    expect(
      await screen.findByRole('heading', { name: 'B+Tree vs LSM Storage Engines' })
    ).toBeInTheDocument();

    // Previous Concept navigates back to Step 1
    fireEvent.click(screen.getByRole('button', { name: /Previous Concept/i }));
    expect(
      await screen.findByRole('heading', { name: 'ACID & MVCC Isolation' })
    ).toBeInTheDocument();
  });
});
