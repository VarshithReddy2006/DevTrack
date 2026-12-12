// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DsaCurriculumSection } from './components/DsaCurriculumSection';
import { dsaCurriculumApi } from './dsaCurriculumApi';

vi.mock('./dsaCurriculumApi', () => ({
  dsaCurriculumApi: {
    getOverview: vi.fn(),
    getTopicDetail: vi.fn(),
    getPatternDetail: vi.fn(),
    updateProblemProgress: vi.fn(),
    startAssessment: vi.fn(),
    submitAssessment: vi.fn(),
  },
}));

function renderSection() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <DsaCurriculumSection />
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DsaCurriculumSection (Phase 1)', () => {
  it('renders separate ordered topic cards, topic explanation, Striver link, LeetCode link, and English-only hint', async () => {
    vi.mocked(dsaCurriculumApi.getOverview).mockResolvedValue({
      curriculumVersion: '2.0.0',
      stages: [
        {
          id: 'foundations',
          order: 1,
          title: 'Stage 1 — Foundations',
          subtitle: 'Core foundations',
          isAdvanced: false,
        },
        {
          id: 'advanced',
          order: 4,
          title: 'Stage 4 — Advanced DSA',
          subtitle: 'Advanced structures',
          isAdvanced: true,
        },
      ],
      summary: {
        overallReadiness: 25,
        coreReadiness: 25,
        advancedReadiness: 0,
        topicsCompleted: 0,
        totalTopics: 12,
        patternsMastered: 1,
        totalPatterns: 36,
        essentialProblemsCompleted: 2,
        totalEssentialProblems: 80,
        canonicalProblemsSolved: 2,
        totalCanonicalProblems: 95,
        assessmentAccuracy: null,
        insufficientAssessmentData: true,
      },
      topics: [
        {
          id: 'arrays',
          number: 1,
          stageId: 'foundations',
          title: 'Arrays',
          shortDescription: 'Two pointers, sliding windows, prefix sums.',
          explanation: {
            whatItIs: 'Contiguous memory array.',
            whyWeUseIt: 'O(1) indexing.',
            whyWeNeedIt: 'Reduce O(N^2) to O(N).',
            timeComplexitySummary: 'O(N)',
            spaceComplexitySummary: 'O(1)',
          },
          striverPlaylistUrl: 'https://www.youtube.com/playlist?list=PLgUwDviBIf0rENwdL0nEH0uGom9no0nyB',
          availablePatterns: 14,
          patternsMastered: 1,
          problemsCompleted: 2,
          totalProblems: 14,
          readinessPercentage: 25,
          masteryStatus: 'Practicing',
          recommendedNextPattern: { id: 'arrays-kadane', title: "Kadane's Algorithm" },
        },
      ],
      weakestPatterns: [],
      recommendations: [
        {
          type: 'unexplored_pattern',
          patternId: 'arrays-kadane',
          patternTitle: "Kadane's Algorithm",
          topicId: 'arrays',
          topicTitle: 'Arrays',
          reason: 'Next pattern in Arrays',
          priority: 75,
        },
      ],
    });

    vi.mocked(dsaCurriculumApi.getTopicDetail).mockResolvedValue({
      curriculumVersion: '2.0.0',
      topic: {
        id: 'arrays',
        number: 1,
        stageId: 'foundations',
        title: 'Arrays',
        shortDescription: 'Two pointers, sliding windows, prefix sums.',
        explanation: {
          whatItIs: 'Contiguous memory array.',
          whyWeUseIt: 'O(1) indexing.',
          whyWeNeedIt: 'Reduce O(N^2) to O(N).',
          timeComplexitySummary: 'O(N)',
          spaceComplexitySummary: 'O(1)',
        },
        striverPlaylistUrl: 'https://www.youtube.com/playlist?list=PLgUwDviBIf0rENwdL0nEH0uGom9no0nyB',
      },
      subtopics: [
        {
          id: 'arrays-sub-1',
          topicId: 'arrays',
          order: 1,
          title: 'Prefix Sums & Kadane’s',
          description: 'Max-sum subarrays in O(N).',
          patterns: [
            {
              id: 'arrays-kadane',
              topicId: 'arrays',
              subtopicId: 'arrays-sub-1',
              stageId: 'foundations',
              order: 1,
              title: "Kadane's Algorithm",
              whatItIs: 'Track best subarray ending at i.',
              whyItExists: 'Avoid O(N^2) scans.',
              prerequisites: [],
              whenToUse: ['Max subarray sum'],
              whenNotToUse: ['Exact sum K'],
              signals: ['Largest sum'],
              visualDryRun: 'curr = max(x, curr + x)',
              bruteForce: 'O(N^2)',
              optimizedApproach: 'O(N)',
              templates: { python: 'pass', java: '//', cpp: '//', javascript: '//' },
              timeComplexity: 'O(N)',
              spaceComplexity: 'O(1)',
              edgeCases: [],
              commonMistakes: [],
              relatedPatterns: [],
              striverVideoUrl: 'https://www.youtube.com/watch?v=AHZpyENo7k4',
              problemIds: ['maximum-subarray'],
              mastery: null,
              problems: [
                {
                  id: 'maximum-subarray',
                  title: 'Maximum Subarray',
                  difficulty: 'Medium',
                  leetcodeUrl: 'https://leetcode.com/problems/maximum-subarray/',
                  englishHint: 'Decide whether extending the previous sum helps or hurts at each step.',
                  isEssential: true,
                  level: 2,
                  patternIds: ['arrays-kadane'],
                  userStatus: 'not_started',
                  source: null,
                  hintUsedCount: 0,
                  solvedIndependently: false,
                },
              ],
            },
          ],
        },
      ],
    });

    vi.mocked(dsaCurriculumApi.updateProblemProgress).mockResolvedValue();

    renderSection();

    expect(await screen.findByText('Stage 1 — Foundations')).toBeInTheDocument();
    expect(screen.getByText('Not Assessed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Arrays/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Open Arrays/i }));

    expect(await screen.findByText('Contiguous memory array.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Watch Striver Arrays Playlist/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /LeetCode/i })).toHaveAttribute(
      'href',
      'https://leetcode.com/problems/maximum-subarray/'
    );
    expect(screen.getByRole('link', { name: /Explain in Chat/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/readiness/copilot?q=')
    );

    // Reveal English-only hint
    fireEvent.click(screen.getByRole('button', { name: /^Hint$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Decide whether extending the previous sum helps or hurts/i)).toBeInTheDocument();
    });
  });

  it('launches Assessment Mode hiding hints/answers until submitted', async () => {
    vi.mocked(dsaCurriculumApi.getOverview).mockResolvedValue({
      curriculumVersion: '2.0.0',
      stages: [
        { id: 'foundations', order: 1, title: 'Stage 1 — Foundations', subtitle: 'Core', isAdvanced: false },
      ],
      summary: {
        overallReadiness: 0,
        coreReadiness: 0,
        advancedReadiness: 0,
        topicsCompleted: 0,
        totalTopics: 24,
        patternsMastered: 0,
        totalPatterns: 50,
        essentialProblemsCompleted: 0,
        totalEssentialProblems: 110,
        canonicalProblemsSolved: 0,
        totalCanonicalProblems: 120,
        assessmentAccuracy: null,
        insufficientAssessmentData: true,
      },
      topics: [],
      weakestPatterns: [],
      recommendations: [],
    });

    vi.mocked(dsaCurriculumApi.startAssessment).mockResolvedValue({
      sessionId: 'sess-1',
      mode: 'mixed',
      targetId: 'core',
      status: 'in_progress',
      candidatePatterns: [
        { id: 'trees-traversals', title: 'Tree Traversals' },
        { id: 'arrays-kadane', title: "Kadane's Algorithm" },
      ],
      questions: [
        {
          canonicalProblemId: 'maximum-subarray',
          title: 'Maximum Subarray',
          difficulty: 'Medium',
          leetcodeUrl: 'https://leetcode.com/problems/maximum-subarray/',
        },
      ],
    });

    vi.mocked(dsaCurriculumApi.submitAssessment).mockResolvedValue({
      sessionId: 'sess-1',
      status: 'completed',
      score: 1,
      total: 1,
      accuracy: 100,
      results: [
        {
          canonicalProblemId: 'maximum-subarray',
          title: 'Maximum Subarray',
          expectedPatternId: 'arrays-kadane',
          expectedPatternTitle: "Kadane's Algorithm",
          selectedPatternId: 'arrays-kadane',
          usedHint: false,
          passed: true,
          englishHint: 'Extend or restart at each index.',
        },
      ],
    });

    renderSection();
    fireEvent.click(await screen.findByRole('button', { name: /Start Assessment/i }));

    expect(await screen.findByText(/Assessment Mode · Pattern Labels & Hints Hidden/i)).toBeInTheDocument();
    expect(screen.queryByText(/Thinking Hint:/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: "Kadane's Algorithm" }));
    fireEvent.click(screen.getByRole('button', { name: /Submit Assessment/i }));

    expect(await screen.findByText(/Assessment Complete: 1\/1 \(100% Accuracy\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Extend or restart at each index/i)).toBeInTheDocument();
  });
});
