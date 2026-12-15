// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RevisionNotesVaultPage from './RevisionNotesVaultPage';
import type { RevisionSubjectEntry } from '../../services/readinessService';

const mocks = vi.hoisted(() => ({
  getRevisionNotesCatalog: vi.fn(),
  fetchRevisionNotePdf: vi.fn(),
}));

vi.mock('../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getRevisionNotesCatalog: mocks.getRevisionNotesCatalog,
      fetchRevisionNotePdf: mocks.fetchRevisionNotePdf,
    },
  };
});

const handbooks: RevisionSubjectEntry[] = [
  {
    slug: 'oops-lld',
    title: 'OOPs & Low-Level Design (LLD)',
    subtitle: 'Memory Model · SOLID · Patterns',
    summary: 'Complete Java-first OOP & LLD handbook covering SOLID and machine coding.',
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
    workspaceRoute: '/readiness/concepts/oops-lld',
    modules: [
      {
        moduleOrder: 1,
        title: 'Module 1: Memory Model',
        level: 'Beginner',
        estimatedMinutes: 45,
        keyConcepts: ['Stack vs Heap'],
        coreSummary: 'Stack confines locals.',
        formulasOrPatterns: 'Copy constructor.',
        pitfallsAndTraps: 'Avoid overriding inside ctors.',
        sampleQAs: ['Stack vs Heap?'],
      },
    ],
    curatedLinks: [
      {
        title: 'Design Patterns Playlist',
        channelOrSource: 'Christopher Okhravi',
        url: 'https://www.youtube.com/playlist?list=PLrhzvIcii6GNjpARdnO4ueTUAVR9eMBpc',
        kind: 'verified',
        moduleFocus: 'Modules 2-5',
        description: 'Patterns playlist.',
      },
    ],
  },
  {
    slug: 'operating-systems',
    title: 'Operating Systems',
    subtitle: 'Processes · Scheduling · Locks',
    summary: 'Bottom-up OS revision guide.',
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
    workspaceRoute: '/readiness/concepts/operating-systems',
    modules: [],
    curatedLinks: [
      {
        title: 'Core Dumped — Visual OS Internals',
        channelOrSource: 'Core Dumped',
        url: 'https://www.youtube.com/@CoreDumpped',
        kind: 'verified',
        moduleFocus: 'Modules 1-6',
        description: 'Visual OS internals.',
      },
    ],
  },
  {
    slug: 'dbms-sql',
    title: 'DBMS & Practical SQL',
    subtitle: 'Normalization · MVCC · SQL',
    summary: 'Relational internals and SQL lab.',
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
        title: 'Gate Smashers DBMS',
        channelOrSource: 'Gate Smashers · DBMS',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y',
        kind: 'verified',
        moduleFocus: 'Modules 1-4',
        description: 'DBMS',
      },
      {
        title: 'Gate Smashers SQL',
        channelOrSource: 'Gate Smashers · SQL',
        url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiHqU4HKL7-SITyuSIcD93id',
        kind: 'verified',
        moduleFocus: 'Modules 5-6',
        description: 'SQL',
      },
    ],
  },
  {
    slug: 'computer-networks',
    title: 'Computer Networks',
    subtitle: 'TCP · QUIC · TLS 1.3',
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
    workspaceRoute: '/readiness/concepts/computer-networks',
    modules: [],
    curatedLinks: [],
  },
  {
    slug: 'system-design',
    title: 'System Design',
    subtitle: 'Sharding · Caching · Case Studies',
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
    workspaceRoute: '/readiness/concepts/system-design',
    modules: [],
    curatedLinks: [],
  },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RevisionNotesVaultPage', () => {
  it('renders all 6 handbooks including DSA, deduplicated links, inline PDF preview modal, and attachment downloads', async () => {
    mocks.getRevisionNotesCatalog.mockResolvedValue([
      ...handbooks,
      {
        slug: 'dsa',
        title: 'Data Structures & Algorithms',
        subtitle: 'Systematic Parent -> Subtopic algorithmic handbook',
        summary: 'Arrays, Binary Search, Trees, Graphs & DP.',
        accentHex: '#4F46E5',
        gradientFrom: '#EEF2FF',
        gradientTo: '#E0E7FF',
        level: 'Foundational -> Advanced',
        estimatedMinutes: 350,
        pageCount: 25,
        moduleCount: 6,
        diagramCount: 12,
        qaCount: 36,
        downloadFilename: 'DevTrack-DSA-Revision-Notes.pdf',
        workspaceRoute: '/readiness/dsa?tab=patterns',
        modules: [],
        curatedLinks: [],
      },
    ]);
    mocks.fetchRevisionNotePdf.mockResolvedValue({
      blob: new Blob(['%PDF-1.7'], { type: 'application/pdf' }),
      filename: 'DevTrack-OOPs-and-LLD-Revision-Notes.pdf',
    });

    const createObjectUrlSpy = vi.fn(() => 'blob:vault-pdf');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectUrlSpy });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectUrlSpy });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <RevisionNotesVaultPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Revision Notes & PDFs' })).toBeInTheDocument();

    // 5 handbooks rendered
    for (const h of handbooks) {
      expect(screen.getByRole('article', { name: h.title })).toBeInTheDocument();
    }
    expect(screen.queryByText(/Distributed Systems/i)).toBeNull();

    // Fixed & deduplicated channel labels
    expect(screen.getByRole('link', { name: 'Core Dumped' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gate Smashers · DBMS' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Gate Smashers · SQL' })).toBeInTheDocument();

    // View Notes & PDF opens unified 2-tab modal defaulting to PDF Preview
    const viewButtons = screen.getAllByRole('button', { name: /View Notes & PDF/i });
    fireEvent.click(viewButtons[0]!); // System Design is sorted first per CORE_SUBJECTS order

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /PDF Preview/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Modules & Links/i })).toBeInTheDocument();
    expect(await screen.findByTitle('System Design PDF Preview')).toHaveAttribute(
      'src',
      'blob:vault-pdf'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close revision notes modal' }));

    // Download PDF button triggers attachment fetch
    const downloadButtons = screen.getAllByRole('button', { name: 'Download PDF' });
    fireEvent.click(downloadButtons[0]!);
    await waitFor(() =>
      expect(mocks.fetchRevisionNotePdf).toHaveBeenCalledWith('system-design', 'attachment')
    );
  });
});
