// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SystemDesignPage from './SystemDesignPage';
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
});

const mocks = vi.hoisted(() => ({
  getConceptWorkspace: vi.fn(),
  updateConceptProgress: vi.fn(),
  downloadSystemDesignPdf: vi.fn(),
  downloadSystemDesignModulePdf: vi.fn(),
}));

vi.mock('../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getConceptWorkspace: mocks.getConceptWorkspace,
      updateConceptProgress: mocks.updateConceptProgress,
      downloadSystemDesignPdf: mocks.downloadSystemDesignPdf,
      downloadSystemDesignModulePdf: mocks.downloadSystemDesignModulePdf,
    },
  };
});

vi.mock('../../features/flags/hooks/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

const sampleWorkspace: ConceptWorkspaceResponse = {
  domain: 'system-design',
  summary: {
    totalConcepts: 2,
    completedConcepts: 0,
    progressPercent: 0,
    coreTotal: 2,
    coreCompleted: 0,
    coreProgressPercent: 0,
    optionalTotal: 0,
    optionalCompleted: 0,
    optionalProgressPercent: 0,
    gotItCount: 0,
    reviseAgainCount: 0,
    lastUpdatedAt: null,
  },
  concepts: [
    {
      id: 'sd-caching-patterns',
      domain: 'system-design',
      title: 'Caching Patterns',
      subtitle: 'Cache-Aside, Write-Through & Stampede Prevention',
      level: 'intermediate',
      track: 'system-design',
      isOptional: false,
      estimatedMinutes: 18,
      moduleId: 'sd-mod-4',
      moduleTitle: 'Module 4: Caching & Performance Optimization',
      moduleOrder: 4,
      subtopicOrder: 2,
      summary: 'Keep read-heavy workloads sub-millisecond.',
      studyNotes: {
        coreDeepDive: ['Cache-Aside loads lazily on miss and invalidates after DB commits.'],
        capacityAndScale: ['Redis Cluster delivers 100k+ ops/sec per core at <1ms P99.'],
        failureModes: ['Missing singleflight lock triggers thundering herd storms on hotkey expiry.'],
      },
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">Cache Diagram</text></svg>',
      architectureFlow: ['Check Redis', 'Acquire singleflight lock on miss'],
      tradeOffs: [
        {
          topic: 'Cache-Aside',
          whenToUse: 'Read-heavy endpoints',
          whenToAvoid: 'Write-through strict invariants',
          alternative: 'Write-Through',
        },
      ],
      scaleBenchmarks: [{ label: 'Redis Ops/s', value: '100k ops/s' }],
      youtubeLinks: [
        {
          title: 'Caching Strategies & Stampedes',
          channel: 'ByteByteGo',
          url: 'https://www.youtube.com/@ByteByteGo/search?query=caching',
          focus: 'Thundering herd protection',
        },
      ],
      rapidQA: [
        {
          id: 'q1',
          question: 'How do you stop a cache stampede?',
          answer: 'Use singleflight coalescing and jittered TTLs.',
        },
        {
          id: 'q2',
          question: 'When should you pick LFU over LRU?',
          answer: 'When sequential batch scans would flush hot keys from LRU.',
        },
        {
          id: 'q3',
          question: 'How do negative sentinels prevent cache penetration?',
          answer: 'Short-TTL null values stop repeated DB queries for nonexistent keys.',
        },
        {
          id: 'q4',
          question: 'Why invalidate cache keys AFTER committing DB writes?',
          answer: 'To prevent racing readers from restoring stale values into Redis.',
        },
        {
          id: 'q5',
          question: 'What is Write-Behind caching risked for?',
          answer: 'Async RAM buffers risk losing mutations if nodes crash pre-flush.',
        },
      ],
      practicePrompt: 'Protect a product catalog at 50k QPS.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
    {
      id: 'sd-case-url-shortener',
      domain: 'system-design',
      title: 'Case Study: URL Shortener',
      subtitle: 'Base62 shortener & Redis redirect cache',
      level: 'case-study',
      track: 'system-design',
      isOptional: false,
      estimatedMinutes: 20,
      moduleId: 'sd-mod-7',
      moduleTitle: 'Module 7: Real-World Case Studies',
      moduleOrder: 7,
      subtopicOrder: 1,
      summary: 'Serve 100:1 redirects with zero collisions.',
      studyNotes: {
        coreDeepDive: ['Encode 64-bit counter values in Base62.'],
        capacityAndScale: ['62^7 yields 3.5 trillion unique short keys.'],
        failureModes: ['Open redirects require URL scheme validation.'],
      },
      diagramSvg:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><rect width="200" height="60"/><text x="10" y="30">URL Shortener</text></svg>',
      architectureFlow: ['Claim counter range', 'Encode Base62'],
      tradeOffs: [],
      scaleBenchmarks: [],
      youtubeLinks: [
        {
          title: 'Design TinyURL',
          channel: 'Hello Interview',
          url: 'https://www.youtube.com/@hello_interview/search?query=tinyURL',
          focus: 'Base62 & 302 redirects',
        },
      ],
      rapidQA: [
        {
          id: 'q-url-1',
          question: 'Why HTTP 302 over 301?',
          answer: 'Allows origin analytics capture.',
        },
      ],
      practicePrompt: 'Sketch read/write paths.',
      completed: false,
      confidence: null,
      updatedAt: null,
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('SystemDesignPage', () => {
  it('groups concepts into modules, renders diagrams/YouTube/5 Q&As, downloads PDF notes, and persists mastery', async () => {
    mocks.getConceptWorkspace.mockResolvedValue(sampleWorkspace);
    mocks.downloadSystemDesignPdf.mockResolvedValue({
      blob: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      filename: 'devtrack-sd-sd-caching-patterns.pdf',
    });
    mocks.downloadSystemDesignModulePdf.mockResolvedValue({
      blob: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      filename: 'devtrack-sd-sd-mod-4.pdf',
    });
    mocks.updateConceptProgress.mockResolvedValue({
      ...sampleWorkspace,
      summary: {
        ...sampleWorkspace.summary,
        completedConcepts: 1,
        progressPercent: 50,
        coreCompleted: 1,
        coreProgressPercent: 50,
        gotItCount: 1,
      },
      concepts: sampleWorkspace.concepts.map((c) =>
        c.id === 'sd-caching-patterns'
          ? { ...c, completed: true, confidence: 'got_it' }
          : c
      ),
    });

    const createObjectUrlSpy = vi.fn(() => 'blob:mock-pdf');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectUrlSpy });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectUrlSpy });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SystemDesignPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('0 / 2 concepts mastered (0%)')).toBeInTheDocument();
    expect(screen.queryByText(/Crash Course Filter/i)).toBeNull();
    expect(screen.queryByText('Blitz')).toBeNull();

    // Module tree grouping & SVG diagram & study notes & YouTube links
    expect(
      screen.getByRole('button', { name: /Module 4: Caching & Performance Optimization/i })
    ).toHaveAttribute('aria-expanded', 'true');
    const diagramBox = screen.getByTestId('concept-diagram-container');
    expect(diagramBox.querySelector('svg')).toBeInTheDocument();
    expect(screen.getByText('Core Deep Dive')).toBeInTheDocument();
    const ytLink = screen.getByRole('link', { name: /Caching Strategies & Stampedes/i });
    expect(ytLink).toHaveAttribute('target', '_blank');
    expect(ytLink).toHaveAttribute('rel', 'noopener noreferrer');

    // All 5 Q&As shown + Reveal All toggle works cleanly
    expect(screen.getByText(/Interview Questions & Model Answers \(5\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reveal All Answers/i }));
    expect(screen.getByText(/Use singleflight coalescing and jittered TTLs\./i)).toBeInTheDocument();
    expect(screen.getByText(/Async RAM buffers risk losing mutations/i)).toBeInTheDocument();

    // Instant PDF download for active concept
    fireEvent.click(screen.getByRole('button', { name: /Download PDF Notes/i }));
    await waitFor(() => {
      expect(mocks.downloadSystemDesignPdf).toHaveBeenCalledWith('sd-caching-patterns');
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });

    // Select Module 4 filter tab -> Download Module PDF appears and works
    fireEvent.click(screen.getByRole('tab', { name: /^M4 \(1\)$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Download Module PDF/i }));
    await waitFor(() => {
      expect(mocks.downloadSystemDesignModulePdf).toHaveBeenCalledWith('sd-mod-4');
    });
    fireEvent.click(screen.getByRole('tab', { name: /^All Modules/i }));

    // Persist mastery via Got It
    fireEvent.click(screen.getByRole('button', { name: /Got It/i }));
    await waitFor(() => {
      expect(mocks.updateConceptProgress).toHaveBeenCalledWith(
        'system-design',
        'sd-caching-patterns',
        { confidence: 'got_it', completed: true }
      );
    });
    expect(await screen.findByText('1 / 2 concepts mastered (50%)')).toBeInTheDocument();

    // Filter to Case Studies
    fireEvent.click(screen.getByRole('tab', { name: 'Case Studies' }));
    expect(await screen.findByRole('heading', { name: 'Case Study: URL Shortener' })).toBeInTheDocument();

    // Action bridges
    expect(screen.getByRole('link', { name: /Start 25m Focus/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/focus?')
    );
    expect(screen.getByRole('link', { name: /Mock Interview/i })).toHaveAttribute(
      'href',
      '/interview'
    );
  });
});
