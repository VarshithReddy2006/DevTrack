// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReadinessPage from '../../../pages/ReadinessPage';
import type { RevisionSubjectEntry } from '../../../services/readinessService';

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
});

const mocks = vi.hoisted(() => ({
  getRevisionNotesCatalog: vi.fn(),
  fetchRevisionNotePdf: vi.fn(),
}));

vi.mock('@clerk/clerk-react', () => ({
  useAuth: () => ({ userId: 'user-1', isLoaded: true, isSignedIn: true }),
}));

vi.mock('../../flags/hooks/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

vi.mock('../hooks/useReadinessData', () => ({
  useReadinessData: () => ({
    loading: false,
    error: null,
    refetch: vi.fn(),
    data: {
      overallReadiness: 78,
      dynamicState: {
        confidence: 85,
        momentumTrend: 'improving',
        roleAlignment: { role: 'Backend Developer', score: 80, weakAreas: [] },
      },
      adaptiveRoadmap: [],
      nextBestActions: [],
      intelligenceFeed: [],
      rawMetrics: { dsa: { totalSolved: 150, consistencyScore: 80 } },
    },
  }),
}));

vi.mock('./PlacementRadarPanel', () => ({
  PlacementRadarPanel: () => <section data-testid="placement-radar">Placement radar</section>,
}));

vi.mock('./ReadinessHero', () => ({
  ReadinessHero: () => <section data-testid="readiness-hero">Readiness Hero</section>,
}));

vi.mock('../../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getRevisionNotesCatalog: mocks.getRevisionNotesCatalog,
      fetchRevisionNotePdf: mocks.fetchRevisionNotePdf,
    },
  };
});

const sampleSubjects: RevisionSubjectEntry[] = [
  {
    slug: 'oops-lld',
    title: 'OOPs & Low-Level Design (LLD)',
    subtitle: 'OOP Memory Model · SOLID · GoF Patterns · Machine Coding',
    summary: 'Complete Java-first OOP & LLD revision handbook.',
    accentHex: '#4338CA',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Beginner -> Advanced',
    estimatedMinutes: 480,
    pageCount: 43,
    moduleCount: 7,
    diagramCount: 12,
    qaCount: 38,
    downloadFilename: 'DevTrack-OOPs-and-LLD-Revision-Notes.pdf',
    workspaceRoute: '/readiness/cs-distributed',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Classes, Objects, Memory Model & Object Lifecycle',
        level: 'Beginner',
        estimatedMinutes: 45,
        keyConcepts: ['Stack vs heap allocation', 'Mark-and-sweep GC'],
        coreSummary: 'Stack confines locals while heap holds runtime instances.',
        formulasOrPatterns: 'Copy constructor deep copy.',
        pitfallsAndTraps: 'Never invoke overridable methods inside constructors.',
        sampleQAs: ['Where do objects, references and primitives live — stack or heap?'],
      },
    ],
    curatedLinks: [
      {
        title: 'Design Patterns Playlist',
        channelOrSource: 'Christopher Okhravi',
        url: 'https://www.youtube.com/playlist?list=PLrhzvIcii6GNjpARdnO4ueTUAVR9eMBpc',
        kind: 'verified',
        moduleFocus: 'Modules 2–5',
        description: 'Official Head-First Design Patterns playlist.',
      },
    ],
  },
  {
    slug: 'operating-systems',
    title: 'Operating Systems',
    subtitle: 'Processes · CPU Scheduling · Locks · Virtual Memory · I/O',
    summary: 'Bottom-up OS revision notes covering Linux internals.',
    accentHex: '#0F766E',
    gradientFrom: '#F0FDFA',
    gradientTo: '#CCFBF1',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 350,
    pageCount: 29,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    downloadFilename: 'DevTrack-Operating-Systems-Revision-Notes.pdf',
    workspaceRoute: '/readiness/cs-distributed',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Processes & Threads',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: ['fork()+COW', 'PCB/TCB'],
        coreSummary: 'Processes isolate virtual memory.',
        formulasOrPatterns: 'Warm TLB on intra-process switch.',
        pitfallsAndTraps: 'Zombie PID leaks.',
        sampleQAs: ['How does fork() avoid copying all RAM?'],
      },
    ],
    curatedLinks: [
      {
        title: 'Operating Systems Full Course',
        channelOrSource: 'Neso Academy',
        url: 'https://www.youtube.com/playlist?list=PLBlnK6fEyqRiVhbXDGLXDk_OQAeuVcp2O',
        kind: 'verified',
        moduleFocus: 'Modules 1–5',
        description: 'Core OS lectures.',
      },
    ],
  },
  {
    slug: 'dbms-sql',
    title: 'DBMS & Practical SQL',
    subtitle: 'Normalization · MVCC · B+Trees vs LSM · Joins & Window SQL',
    summary: 'Relational internals paired with SQL interview lab.',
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
    workspaceRoute: '/readiness/cs-distributed',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Normalization (1NF -> BCNF)',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: ['1NF->BCNF'],
        coreSummary: 'Eliminates anomalies cleanly.',
        formulasOrPatterns: 'Surrogate keys.',
        pitfallsAndTraps: 'Unindexed FK deletes.',
        sampleQAs: ['Distinguish 3NF and BCNF.'],
      },
    ],
    curatedLinks: [
      {
        title: 'CMU 15-445 Databases',
        channelOrSource: 'CMU Database Group (@CMUDatabaseGroup)',
        url: 'https://www.youtube.com/@CMUDatabaseGroup',
        kind: 'verified',
        moduleFocus: 'Modules 2–4',
        description: 'University deep dives.',
      },
    ],
  },
  {
    slug: 'computer-networks',
    title: 'Computer Networks',
    subtitle: 'OSI/TCP-IP · TCP Congestion · QUIC · HTTP/3 · DNS & TLS 1.3',
    summary: 'Packet-to-kernel networking guide.',
    accentHex: '#0284C7',
    gradientFrom: '#F0F9FF',
    gradientTo: '#E0F2FE',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 330,
    pageCount: 25,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    downloadFilename: 'DevTrack-Computer-Networks-Revision-Notes.pdf',
    workspaceRoute: '/readiness/cs-distributed',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: OSI & Subnetting',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: ['CIDR', 'NAT'],
        coreSummary: 'IP routes globally; MAC switches locally.',
        formulasOrPatterns: '2^(32-N) - 2.',
        pitfallsAndTraps: 'MTU fragmentation.',
        sampleQAs: ['Why both MAC and IP?'],
      },
    ],
    curatedLinks: [
      {
        title: 'Ben Eater Networking',
        channelOrSource: 'Ben Eater',
        url: 'https://www.youtube.com/playlist?list=PLowKtXNTBypH19whXTVoG3oKSuOcw_XeW',
        kind: 'verified',
        moduleFocus: 'Modules 1–2',
        description: 'Hardware packet capture walkthroughs.',
      },
    ],
  },
  {
    slug: 'system-design',
    title: 'System Design',
    subtitle: 'Estimation · Rate Limiting · Sharding · Caching · Case Studies',
    summary: 'Senior-bar distributed architecture handbook.',
    accentHex: '#4F46E5',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Foundational -> Advanced',
    estimatedMinutes: 365,
    pageCount: 25,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    downloadFilename: 'DevTrack-System-Design-Revision-Notes.pdf',
    workspaceRoute: '/readiness/system-design',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Foundations & CAP',
        level: 'Foundational',
        estimatedMinutes: 50,
        keyConcepts: ['CAP/PACELC'],
        coreSummary: 'Translate DAU to QPS and RAM.',
        formulasOrPatterns: '20% Pareto cache rule.',
        pitfallsAndTraps: 'Sizing only average QPS.',
        sampleQAs: ['Why does 99.99% need active failover?'],
      },
    ],
    curatedLinks: [
      {
        title: 'Hello Interview System Design',
        channelOrSource: 'Hello Interview (@hello_interview)',
        url: 'https://www.youtube.com/@hello_interview',
        kind: 'verified',
        moduleFocus: 'Modules 1–6',
        description: 'Staff engineering walkthroughs.',
      },
    ],
  },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Subject Revision Notes & PDF Library UI', () => {
  it('renders 5 separate subject cards without Distributed Systems PDFs, opens View Notes modal with PDF Preview, and downloads watermarked PDFs', async () => {
    mocks.getRevisionNotesCatalog.mockResolvedValue(sampleSubjects);
    mocks.fetchRevisionNotePdf.mockImplementation(async (slug: string, disposition: string) => ({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: `DevTrack-${slug}-${disposition}.pdf`,
    }));

    const createUrlSpy = vi.fn(() => 'blob:mock-revision-pdf');
    const revokeUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createUrlSpy });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeUrlSpy });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ReadinessPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // CS Concepts workspace card must no longer advertise Distributed Systems PDFs
    expect(screen.queryByText(/Distributed Systems PDFs/i)).toBeNull();

    // All 5 subject cards render cleanly
    expect(await screen.findByLabelText('OOPs & Low-Level Design (LLD)')).toBeInTheDocument();
    expect(screen.getByLabelText('Operating Systems')).toBeInTheDocument();
    expect(screen.getByLabelText('DBMS & Practical SQL')).toBeInTheDocument();
    expect(screen.getByLabelText('Computer Networks')).toBeInTheDocument();
    expect(screen.getByLabelText('System Design')).toBeInTheDocument();

    // Curated YouTube link opens in safe new tab
    const ytLink = screen.getByRole('link', { name: /Christopher Okhravi/i });
    expect(ytLink).toHaveAttribute(
      'href',
      'https://www.youtube.com/playlist?list=PLrhzvIcii6GNjpARdnO4ueTUAVR9eMBpc'
    );
    expect(ytLink).toHaveAttribute('target', '_blank');
    expect(ytLink).toHaveAttribute('rel', 'noopener noreferrer');

    // View Notes opens modal with Notes & Links + PDF Preview tabs
    const viewButtons = screen.getAllByRole('button', { name: 'View Notes' });
    expect(viewButtons).toHaveLength(5);
    fireEvent.click(viewButtons[0]);

    expect(
      await screen.findByRole('dialog')
    ).toBeInTheDocument();
    expect(screen.getByText(/Module Breakdown \(1 Modules\)/i)).toBeInTheDocument();
    expect(
      screen.getByText('Where do objects, references and primitives live — stack or heap?')
    ).toBeInTheDocument();

    // Switch to PDF Preview tab -> fetches inline watermarked PDF & renders iframe
    fireEvent.click(screen.getByRole('tab', { name: /PDF Preview \(43p\)/i }));
    await waitFor(() => {
      expect(mocks.fetchRevisionNotePdf).toHaveBeenCalledWith('oops-lld', 'inline');
    });
    const iframe = await screen.findByTitle('OOPs & Low-Level Design (LLD) PDF Preview');
    expect(iframe).toHaveAttribute('src', 'blob:mock-revision-pdf');

    // Closing modal revokes object URL cleanly
    fireEvent.click(screen.getByRole('button', { name: /Close revision notes modal/i }));
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-revision-pdf');

    // Download PDF button triggers attachment download on DBMS card
    const downloadButtons = screen.getAllByRole('button', { name: 'Download PDF' });
    fireEvent.click(downloadButtons[2]);
    await waitFor(() => {
      expect(mocks.fetchRevisionNotePdf).toHaveBeenCalledWith('dbms-sql', 'attachment');
    });
  });
});
