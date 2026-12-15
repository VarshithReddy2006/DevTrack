// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConceptsHubPage from './ConceptsHubPage';
import type { ConceptWorkspaceResponse, RevisionSubjectEntry } from '../../services/readinessService';

const mocks = vi.hoisted(() => ({
  getConceptWorkspace: vi.fn(),
  getRevisionNotesCatalog: vi.fn(),
}));

vi.mock('../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getConceptWorkspace: mocks.getConceptWorkspace,
      getRevisionNotesCatalog: mocks.getRevisionNotesCatalog,
    },
  };
});

const emptySummary = {
  totalConcepts: 0,
  completedConcepts: 0,
  progressPercent: 0,
  coreTotal: 0,
  coreCompleted: 0,
  coreProgressPercent: 0,
  optionalTotal: 0,
  optionalCompleted: 0,
  optionalProgressPercent: 0,
  gotItCount: 0,
  reviseAgainCount: 0,
  lastUpdatedAt: null,
};

function makeConcept(
  overrides: Partial<ConceptWorkspaceResponse['concepts'][number]>
): ConceptWorkspaceResponse['concepts'][number] {
  return {
    id: 'id',
    domain: 'cs-concepts',
    title: 'Topic',
    subtitle: 'Sub',
    level: 'beginner',
    track: 'core-cs',
    isOptional: false,
    estimatedMinutes: 15,
    summary: 'Summary',
    architectureFlow: [],
    tradeOffs: [],
    scaleBenchmarks: [],
    rapidQA: [],
    practicePrompt: '',
    completed: false,
    confidence: null,
    updatedAt: null,
    ...overrides,
  };
}

const sdWorkspace: ConceptWorkspaceResponse = {
  domain: 'system-design',
  summary: emptySummary,
  concepts: [
    makeConcept({ id: 'sd-1', domain: 'system-design', track: 'system-design', completed: true }),
    makeConcept({ id: 'sd-2', domain: 'system-design', track: 'system-design', completed: false }),
  ],
};

const csWorkspace: ConceptWorkspaceResponse = {
  domain: 'cs-concepts',
  summary: emptySummary,
  concepts: [
    makeConcept({ id: 'oops-1', subTrack: 'oops', completed: true }),
    makeConcept({ id: 'os-1', subTrack: 'os', completed: false }),
    makeConcept({ id: 'dbms-1', subTrack: 'dbms', completed: false }),
    makeConcept({ id: 'net-1', subTrack: 'networks', completed: false }),
    makeConcept({
      id: 'ds-opt-1',
      subTrack: 'distributed-systems',
      track: 'distributed-systems',
      isOptional: true,
      title: 'Distributed Systems Consensus',
    }),
  ],
};

const revisionCatalog: RevisionSubjectEntry[] = [
  {
    slug: 'system-design',
    title: 'System Design',
    subtitle: 'Sub',
    summary: 'Sum',
    accentHex: '#4F46E5',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Intermediate',
    estimatedMinutes: 300,
    pageCount: 25,
    moduleCount: 6,
    diagramCount: 12,
    qaCount: 36,
    downloadFilename: 'sd.pdf',
    workspaceRoute: '/readiness/concepts/system-design',
    modules: [],
    curatedLinks: [],
  },
  {
    slug: 'oops-lld',
    title: 'OOPs & Low-Level Design (LLD)',
    subtitle: 'Sub',
    summary: 'Sum',
    accentHex: '#4338CA',
    gradientFrom: '#EEF2FF',
    gradientTo: '#E0E7FF',
    level: 'Intermediate',
    estimatedMinutes: 300,
    pageCount: 43,
    moduleCount: 7,
    diagramCount: 12,
    qaCount: 38,
    downloadFilename: 'oops.pdf',
    workspaceRoute: '/readiness/concepts/oops-lld',
    modules: [],
    curatedLinks: [],
  },
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ConceptsHubPage', () => {
  it('renders 6 clean Subject Cards without Distributed Systems clutter', async () => {
    mocks.getConceptWorkspace.mockImplementation(async (domain: string) =>
      domain === 'system-design' ? sdWorkspace : csWorkspace
    );
    mocks.getRevisionNotesCatalog.mockResolvedValue(revisionCatalog);

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <ConceptsHubPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(
      await screen.findByRole('heading', { name: 'System Design & CS Core Concepts' })
    ).toBeInTheDocument();

    // 6 clean Subject Cards
    expect(screen.getByRole('link', { name: /System Design/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/system-design'
    );
    expect(screen.getByRole('link', { name: /OOPs & LLD/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/oops-lld'
    );
    expect(screen.getByRole('link', { name: /Operating Systems/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/operating-systems'
    );
    expect(screen.getByRole('link', { name: /DBMS & Practical SQL/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/dbms-sql'
    );
    expect(screen.getByRole('link', { name: /Computer Networks/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/computer-networks'
    );
    expect(screen.getByRole('link', { name: /Revision Notes & PDFs/i })).toHaveAttribute(
      'href',
      '/readiness/concepts/revision-notes'
    );

    // Overall mastery excludes optional Distributed Systems (2 completed out of 6 total)
    expect(screen.getByLabelText('Overall concept mastery')).toHaveTextContent('2 / 6 mastered');
    expect(screen.getByText('1/2 mastered · 25p PDF')).toBeInTheDocument();
    expect(screen.getByText('1/1 mastered · 43p PDF')).toBeInTheDocument();

    // Zero Distributed Systems UI clutter
    expect(screen.queryByText(/Distributed Systems/i)).toBeNull();
  });
});
