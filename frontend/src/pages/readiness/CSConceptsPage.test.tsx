// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CSConceptsPage from './CSConceptsPage';
import type { ConceptWorkspaceResponse } from '../../services/readinessService';

vi.hoisted(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => true,
    }),
  });
  window.scrollTo = vi.fn();
});

const mocks = vi.hoisted(() => ({
  getConceptWorkspace: vi.fn(),
  updateConceptProgress: vi.fn(),
  downloadConceptPdf: vi.fn(),
  downloadConceptModulePdf: vi.fn(),
}));

vi.mock('../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getConceptWorkspace: mocks.getConceptWorkspace,
      updateConceptProgress: mocks.updateConceptProgress,
      downloadConceptPdf: mocks.downloadConceptPdf,
      downloadConceptModulePdf: mocks.downloadConceptModulePdf,
    },
  };
});

vi.mock('../../features/flags/hooks/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

const sampleWorkspace: ConceptWorkspaceResponse = {
  domain: 'cs-concepts',
  summary: {
    totalConcepts: 5,
    completedConcepts: 1,
    progressPercent: 20,
    coreTotal: 3,
    coreCompleted: 1,
    coreProgressPercent: 33,
    optionalTotal: 1,
    optionalCompleted: 0,
    optionalProgressPercent: 0,
    behavioralTotal: 1,
    behavioralCompleted: 0,
    behavioralProgressPercent: 0,
    gotItCount: 1,
    reviseAgainCount: 0,
    lastUpdatedAt: '2026-11-28T10:00:00.000Z',
  },
  concepts: [
    {
      id: 'cs-oops-solid-composition',
      domain: 'cs-concepts',
      title: 'SOLID Principles & Composition',
      subtitle: 'Decoupled interfaces & SRP/OCP/LSP/ISP/DIP',
      level: 'intermediate',
      track: 'core-cs',
      subTrack: 'oops',
      isOptional: false,
      estimatedMinutes: 18,
      moduleId: 'cs-mod-1',
      moduleTitle: 'Module 1: OOPs & Low-Level Design (LLD)',
      moduleOrder: 1,
      subtopicOrder: 3,
      summary: 'Favor composition over deep inheritance.',
      studyNotes: {
        coreDeepDive: ['Dependency Inversion decouples policy from concrete DB drivers.'],
        capacityAndScale: ['Interfaces isolate mocks to run unit suites in <1ms.'],
        failureModes: ['Subclasses throwing UnsupportedOperation break LSP contracts.'],
      },
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">SOLID</text></svg>',
      architectureFlow: ['Define interface contract', 'Inject implementation via constructor'],
      tradeOffs: [],
      scaleBenchmarks: [{ label: 'Test Run Time', value: '<1 ms' }],
      youtubeLinks: [
        {
          title: 'SOLID Principles with Easy Examples',
          channel: 'Concept & Coding',
          url: 'https://www.youtube.com/watch?v=XI7zep97c-Y',
        },
      ],
      rapidQA: [
        {
          id: 'qa-solid-1',
          question: 'How does DIP differ from DI?',
          answer: 'DIP is the abstraction principle; DI is constructor wiring.',
        },
      ],
      practicePrompt: 'Refactor switch checkout into Strategy interfaces.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
    {
      id: 'cs-os-processes-threads',
      domain: 'cs-concepts',
      title: 'Processes vs Threads & Context Switching',
      subtitle: 'Virtual address isolation and mode switch cost',
      level: 'beginner',
      track: 'core-cs',
      subTrack: 'os',
      isOptional: false,
      estimatedMinutes: 15,
      moduleId: 'cs-mod-2',
      moduleTitle: 'Module 2: Operating Systems (OS)',
      moduleOrder: 2,
      subtopicOrder: 1,
      summary: 'Threads share heap and descriptors while processes isolate virtual memory.',
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">OS</text></svg>',
      architectureFlow: ['Allocate PCB', 'Swap registers'],
      tradeOffs: [],
      scaleBenchmarks: [{ label: 'Switch Time', value: '1-3 us' }],
      youtubeLinks: [],
      rapidQA: [
        {
          id: 'qa-os-1',
          question: 'What triggers a TLB flush?',
          answer: 'Switching processes swaps page directory CR3.',
        },
      ],
      practicePrompt: 'Contrast event loop vs goroutines.',
      completed: true,
      confidence: 'got_it',
      updatedAt: '2026-11-28T10:00:00.000Z',
    },
    {
      id: 'cs-dbms-sql-window-cte',
      domain: 'cs-concepts',
      title: 'CTEs & Window Functions',
      subtitle: 'ROW_NUMBER, RANK, DENSE_RANK & LAG',
      level: 'advanced',
      track: 'core-cs',
      subTrack: 'dbms',
      isOptional: false,
      estimatedMinutes: 20,
      moduleId: 'cs-mod-3',
      moduleTitle: 'Module 3: DBMS & Practical SQL',
      moduleOrder: 3,
      subtopicOrder: 6,
      summary: 'Keep granular rows while ranking partitions cleanly.',
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">SQL</text></svg>',
      architectureFlow: ['WITH ranked AS (...)', 'Filter outer WHERE rnk <= 3'],
      tradeOffs: [],
      scaleBenchmarks: [{ label: 'Window Pass', value: 'O(N log N)' }],
      youtubeLinks: [],
      rapidQA: [
        {
          id: 'qa-sql-1',
          question: 'Why DENSE_RANK for Nth highest salary?',
          answer: 'DENSE_RANK leaves zero gaps after tied salaries.',
        },
      ],
      practicePrompt: 'Write Top-3 Earners per Department query.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
    {
      id: 'cs-ds-raft-consensus',
      domain: 'cs-concepts',
      title: 'Raft Consensus & Quorum Elections',
      subtitle: 'Leader election, log replication & split-brain defense',
      level: 'advanced',
      track: 'distributed-systems',
      subTrack: 'distributed-systems',
      isOptional: true,
      estimatedMinutes: 20,
      moduleId: 'cs-mod-5',
      moduleTitle: 'Module 5: Distributed Systems (Optional · Bonus Track)',
      moduleOrder: 5,
      subtopicOrder: 5,
      summary: 'Deterministic replicated state machine across majority quorums.',
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">Raft</text></svg>',
      architectureFlow: ['Randomized timeout election', 'Majority AppendEntries'],
      tradeOffs: [],
      scaleBenchmarks: [{ label: 'Quorum Size', value: 'N/2 + 1' }],
      youtubeLinks: [
        {
          title: 'Two Generals & Consensus',
          channel: 'Martin Kleppmann',
          url: 'https://www.youtube.com/watch?v=MDuWnzVnfpI',
        },
      ],
      rapidQA: [
        {
          id: 'qa-raft-1',
          question: 'Why randomized election timeouts?',
          answer: 'Breaks symmetric split-vote ties fast.',
        },
      ],
      practicePrompt: 'Trace a [2,3] partition.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
    {
      id: 'cs-beh-star-conflict-ownership',
      domain: 'cs-concepts',
      title: 'STAR Storytelling, Ownership & Conflict',
      subtitle: 'Signal-rich 3-minute engineering narratives',
      level: 'beginner',
      track: 'core-cs',
      subTrack: 'behavioral',
      isOptional: false,
      isBehavioral: true,
      estimatedMinutes: 15,
      moduleId: 'cs-mod-6',
      moduleTitle: 'Module 6: Behavioral & Engineering Leadership',
      moduleOrder: 6,
      subtopicOrder: 1,
      summary: 'Spend 70% of STAR responses on personal Action decisions and quantified results.',
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">STAR</text></svg>',
      architectureFlow: ['Headline -> Situation/Task (30s)', 'Personal Action + Metrics'],
      tradeOffs: [],
      scaleBenchmarks: [{ label: 'Story Length', value: '2.5-3.5m' }],
      youtubeLinks: [],
      rapidQA: [
        {
          id: 'qa-beh-1',
          question: 'Why replace We with I?',
          answer: 'Demonstrates direct ownership and engineering agency.',
        },
      ],
      practicePrompt: 'Draft a 3-minute STAR outline from a production project.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
  ],
};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CSConceptsPage Zero-Sidebar 2-View Hub', () => {
  it('renders Core CS modules by default, supports OOPs/DBMS/Behavioral tabs, toggles optional Distributed Systems, downloads watermarked PDFs, and navigates Topic Reader cleanly', async () => {
    mocks.getConceptWorkspace.mockResolvedValue(sampleWorkspace);
    mocks.downloadConceptModulePdf.mockResolvedValue({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: 'devtrack-cs-cs-mod-1.pdf',
    });
    mocks.downloadConceptPdf.mockResolvedValue({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: 'devtrack-cs-cs-ds-raft-consensus.pdf',
    });
    mocks.updateConceptProgress.mockResolvedValue({
      ...sampleWorkspace,
      concepts: sampleWorkspace.concepts.map((c) =>
        c.id === 'cs-ds-raft-consensus' ? { ...c, confidence: 'revise_again' } : c
      ),
    });

    const createObjectUrlSpy = vi.fn(() => 'blob:mock-cs-pdf');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectUrlSpy });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectUrlSpy });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CSConceptsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Zero sidebar + strict Core CS metrics + Behavioral & Distributed cards
    expect(await screen.findByText('1 / 3 (33%)')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.queryByText(/Crash Course Filter/i)).toBeNull();
    expect(screen.getByText('0 / 1 prepped')).toBeInTheDocument();

    // Default 'All Core CS' shows Core modules (OOPs, OS, DBMS) while hiding optional DS & Behavioral
    expect(screen.getByText('SOLID Principles & Composition')).toBeInTheDocument();
    expect(screen.getByText('Processes vs Threads & Context Switching')).toBeInTheDocument();
    expect(screen.getByText('CTEs & Window Functions')).toBeInTheDocument();
    expect(screen.queryByText('Raft Consensus & Quorum Elections')).not.toBeInTheDocument();
    expect(screen.queryByText('STAR Storytelling, Ownership & Conflict')).not.toBeInTheDocument();

    // Module PDF download works directly on Overview card
    const modPdfBtns = screen.getAllByRole('button', { name: /Module PDF/i });
    fireEvent.click(modPdfBtns[0]);
    await waitFor(() => {
      expect(mocks.downloadConceptModulePdf).toHaveBeenCalledWith('cs-concepts', 'cs-mod-1');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });

    // Behavioral tab reveals Module 6 cleanly
    fireEvent.click(screen.getByRole('tab', { name: 'Behavioral' }));
    expect(screen.getByText('STAR Storytelling, Ownership & Conflict')).toBeInTheDocument();
    expect(screen.queryByText('CTEs & Window Functions')).not.toBeInTheDocument();

    // Return to All Core CS and enable Optional Distributed Systems toggle
    fireEvent.click(screen.getByRole('tab', { name: 'All Core CS' }));
    const optSwitch = screen.getByRole('switch', {
      name: /Include Distributed Systems \(Optional/i,
    });
    expect(optSwitch).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(optSwitch);
    expect(optSwitch).toHaveAttribute('aria-checked', 'true');
    expect(await screen.findByText('Raft Consensus & Quorum Elections')).toBeInTheDocument();

    // Open Raft topic -> View 2 Full-Width Topic Reader
    fireEvent.click(screen.getByRole('button', { name: /5\.5.*Raft Consensus & Quorum Elections/i }));
    expect(
      await screen.findByRole('heading', { name: /5\.5 · Raft Consensus & Quorum Elections/i })
    ).toBeInTheDocument();
    expect(screen.getByText('Optional Bonus · Non-Penalizing')).toBeInTheDocument();
    expect(screen.getByTestId('concept-diagram-container').querySelector('svg')).toBeInTheDocument();

    // Download individual topic PDF notes
    fireEvent.click(screen.getByRole('button', { name: /Download PDF Notes/i }));
    await waitFor(() => {
      expect(mocks.downloadConceptPdf).toHaveBeenCalledWith(
        'cs-concepts',
        'cs-ds-raft-consensus'
      );
    });

    // Reveal answer + Revise Again persistence
    fireEvent.click(screen.getByRole('button', { name: /Reveal All Answers/i }));
    expect(screen.getByText(/Breaks symmetric split-vote ties fast\./i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Revise Again/i }));
    await waitFor(() => {
      expect(mocks.updateConceptProgress).toHaveBeenCalledWith(
        'cs-concepts',
        'cs-ds-raft-consensus',
        { confidence: 'revise_again' }
      );
    });
  });
});
