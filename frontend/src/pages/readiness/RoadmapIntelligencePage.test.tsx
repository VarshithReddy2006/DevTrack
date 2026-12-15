// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RoadmapIntelligencePage from './RoadmapIntelligencePage';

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
  getDomainIntelligence: vi.fn(),
  getMilestoneRoadmap: vi.fn(),
  generateMilestoneRoadmap: vi.fn(),
  toggleMilestoneTask: vi.fn(),
  getSkillResource: vi.fn(),
  toggleSkillProgress: vi.fn(),
  getRoadmapCatalog: vi.fn(),
  setIntent: vi.fn(),
}));

vi.mock('../../services/readinessService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/readinessService')>();
  return {
    ...actual,
    readinessService: {
      ...actual.readinessService,
      getDomainIntelligence: mocks.getDomainIntelligence,
      getMilestoneRoadmap: mocks.getMilestoneRoadmap,
      generateMilestoneRoadmap: mocks.generateMilestoneRoadmap,
      toggleMilestoneTask: mocks.toggleMilestoneTask,
      getSkillResource: mocks.getSkillResource,
      toggleSkillProgress: mocks.toggleSkillProgress,
      getRoadmapCatalog: mocks.getRoadmapCatalog,
      setIntent: mocks.setIntent,
    },
  };
});

vi.mock('../../features/flags/hooks/useFeatureFlags', () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

vi.mock('../../services/jobTargetsService', () => ({
  listJobTargets: vi.fn().mockResolvedValue([]),
}));

vi.mock('../../services/analyticsService', () => ({
  analyticsService: {
    trackEvent: vi.fn(),
    submitFeedback: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('../../hooks/useSse', () => ({
  useSseConnectionState: () => ({ isManaged: false, connectionStatus: 'connected' }),
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <RoadmapIntelligencePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RoadmapIntelligencePage', () => {
  it('hydrates verified skills, wires milestone timeline, and dynamically loads selected learning resources', async () => {
    mocks.getDomainIntelligence.mockResolvedValue({
      success: true,
      data: {
        domain: 'roadmap',
        noRoleSelected: false,
        targetRole: 'Full Stack Developer',
        goal: 'First Job',
        experienceLevel: 'Intermediate',
        weeklyHours: 10,
        targetDeadlineWeeks: 12,
        currentStage: 'Intermediate',
        roadmapProgress: 38,
        verifiedSkills: ['React', 'Node.js', 'TypeScript'],
        verifiedSkillSources: [
          { skill: 'React', source: 'github' },
          { skill: 'Node.js', source: 'resume' },
          { skill: 'TypeScript', source: 'project' },
        ],
        completedRoadmapSkills: [],
        missingSkills: ['Docker', 'Redis', 'SQL'],
        prioritySkills: ['Docker', 'Redis', 'SQL'],
        nextSkill: 'Docker',
        nextThreeSkills: ['Docker', 'Redis', 'SQL'],
        highestImpactSkill: 'Docker',
        readinessGain: 8,
        skillGains: {
          Docker: 12,
          Redis: 9,
          SQL: 6,
        },
        estimatedWeeksToNextMilestone: 5,
        confidence: 78,
        lastSyncedAt: new Date().toISOString(),
        verificationCoverage: 64,
        nextSkillResource: {
          skill: 'Docker',
          whyLearn: 'Containerization for consistent deployments.',
          estimatedTime: '1-2 Weeks',
          practiceProject: {
            title: 'Containerize a Node.js REST API',
            description: 'Write a Dockerfile and docker-compose.yml.',
          },
          resources: [
            {
              title: 'Docker Official Docs',
              type: 'docs',
              url: 'https://docs.docker.com/',
              provider: 'Official',
            },
          ],
        },
        skillResources: {
          Docker: {
            skill: 'Docker',
            whyLearn: 'Containerization for consistent deployments.',
            estimatedTime: '1-2 Weeks',
            practiceProject: {
              title: 'Containerize a Node.js REST API',
              description: 'Write a Dockerfile and docker-compose.yml.',
            },
            resources: [
              {
                title: 'Docker Official Docs',
                type: 'docs',
                url: 'https://docs.docker.com/',
                provider: 'Official',
              },
            ],
          },
        },
      },
    });

    mocks.getMilestoneRoadmap.mockResolvedValue({
      id: 'rm-1',
      targetRoleId: 'full-stack-developer',
      targetRole: 'Full Stack Developer',
      targetSource: 'role_catalog',
      targetDeadlineWeeks: 12,
      baselineReadinessScore: 70,
      missingSkills: ['Docker', 'Redis', 'SQL'],
      deferredSkills: [],
      source: 'template',
      degradedReason: null,
      generatedAt: new Date().toISOString(),
      progress: 0,
      milestones: [
        {
          milestoneId: 'm1',
          sequence: 1,
          startWeek: 1,
          endWeek: 2,
          skills: ['Docker'],
          objective: 'Containerize services with Docker',
          projectArchitecture: 'Multi-container API',
          keyConcepts: ['Multi-stage builds'],
          dsaPatterns: ['Graphs'],
          verificationCriteria: ['Image under 200MB'],
          tasks: [
            {
              taskId: 't1',
              kind: 'project',
              title: 'Build multi-stage Dockerfile',
              completed: false,
              completedAt: null,
            },
          ],
          completed: false,
          completedAt: null,
          progress: 0,
        },
      ],
    });

    mocks.getSkillResource.mockResolvedValue({
      skill: 'Redis',
      whyLearn: 'In-memory caching for low-latency APIs.',
      estimatedTime: '1 Week',
      practiceProject: {
        title: 'API Request Caching',
        description: 'Cache expensive queries in Redis.',
      },
      resources: [
        {
          title: 'Redis Documentation',
          type: 'docs',
          url: 'https://redis.io/docs/',
          provider: 'Official',
        },
      ],
    });

    mocks.toggleMilestoneTask.mockResolvedValue({
      id: 'rm-1',
      targetRoleId: 'full-stack-developer',
      targetRole: 'Full Stack Developer',
      targetSource: 'role_catalog',
      targetDeadlineWeeks: 12,
      baselineReadinessScore: 70,
      missingSkills: ['Docker', 'Redis', 'SQL'],
      deferredSkills: [],
      source: 'template',
      degradedReason: null,
      generatedAt: new Date().toISOString(),
      progress: 100,
      milestones: [
        {
          milestoneId: 'm1',
          sequence: 1,
          startWeek: 1,
          endWeek: 2,
          skills: ['Docker'],
          objective: 'Containerize services with Docker',
          projectArchitecture: 'Multi-container API',
          keyConcepts: ['Multi-stage builds'],
          dsaPatterns: ['Graphs'],
          verificationCriteria: ['Image under 200MB'],
          tasks: [
            {
              taskId: 't1',
              kind: 'project',
              title: 'Build multi-stage Dockerfile',
              completed: true,
              completedAt: new Date().toISOString(),
            },
          ],
          completed: true,
          completedAt: new Date().toISOString(),
          progress: 100,
        },
      ],
    });

    renderPage();

    // Verified skills render cleanly and legacy Trust & Confidence strip is omitted
    expect(await screen.findByText('Target: Full Stack Developer · 10 hrs/wk')).toBeInTheDocument();
    expect(screen.getByText('Verified · GitHub')).toBeInTheDocument();
    expect(screen.getByText('Verified · Resume')).toBeInTheDocument();
    expect(screen.queryByText('Trust & Confidence')).toBeNull();

    // Milestone timeline rendered and checkbox persists via API
    expect(await screen.findByText('2-Week Sprint Roadmap')).toBeInTheDocument();
    const milestoneCheckbox = await screen.findByRole('checkbox', { name: 'Build multi-stage Dockerfile' });
    fireEvent.click(milestoneCheckbox);
    await waitFor(() => {
      expect(mocks.toggleMilestoneTask).toHaveBeenCalledWith('m1', 't1', true);
    });

    // Clicking step 2 ("Redis") in Learning Path loads its resource & execution links
    const redisStepBtn = screen.getByRole('button', { name: /2\s*Up Next\s*Redis/i });
    fireEvent.click(redisStepBtn);
    await waitFor(() => {
      expect(mocks.getSkillResource).toHaveBeenCalledWith('Redis');
    });
    expect(await screen.findByText('Learning Resource: Redis')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start 25m Focus Block/i })).toHaveAttribute(
      'href',
      '/focus?mission=Master%20Redis&duration=25&mode=core'
    );
    expect(screen.getByRole('link', { name: /Create in Projects/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/projects?create=1&title=API%20Request%20Caching')
    );
    expect(screen.getByText('+12% readiness gain')).toBeInTheDocument();
    expect(screen.getByText('+9% readiness gain')).toBeInTheDocument();
  });

  it('displays ordered roadmap.sh stages, omits Crash Course mode, shows sync banner, and supports backend Career Discovery catalog with Mobile sub-tracks', async () => {
    mocks.getDomainIntelligence.mockResolvedValue({
      success: true,
      data: {
        domain: 'roadmap',
        noRoleSelected: false,
        targetRole: 'Backend Developer',
        preferredDomain: '',
        goal: 'First Job',
        experienceLevel: 'Intermediate',
        weeklyHours: 10,
        targetDeadlineWeeks: 12,
        currentStage: 'Intermediate',
        roadmapProgress: 45,
        rolePhases: [
          { phase: 1, title: 'Internet, Language & VCS', skills: ['Internet & HTTP', 'Node.js'] },
          { phase: 2, title: 'Databases & Persistence', skills: ['SQL', 'NoSQL (MongoDB)'] },
          { phase: 3, title: 'Caching & Reliability', skills: ['Redis'] },
        ],
        verifiedSkills: ['Node.js', 'SQL'],
        verifiedSkillSources: [
          { skill: 'Node.js', source: 'resume' },
          { skill: 'SQL', source: 'project' },
        ],
        completedRoadmapSkills: [],
        missingSkills: ['Internet & HTTP', 'NoSQL (MongoDB)', 'Redis'],
        prioritySkills: ['Internet & HTTP', 'NoSQL (MongoDB)', 'Redis'],
        nextSkill: 'Internet & HTTP',
        nextThreeSkills: ['Internet & HTTP', 'NoSQL (MongoDB)', 'Redis'],
        highestImpactSkill: 'Internet & HTTP',
        readinessGain: 10,
        skillGains: { 'Internet & HTTP': 11, Redis: 7 },
        estimatedWeeksToNextMilestone: 4,
        confidence: 75,
        lastSyncedAt: new Date().toISOString(),
        verificationCoverage: 50,
        nextSkillResource: {
          skill: 'Internet & HTTP',
          whyLearn: 'HTTP foundations.',
          estimatedTime: '1 Week',
          practiceProject: { title: 'HTTP Inspector', description: 'Inspect headers.' },
          resources: [],
        },
      },
    });

    mocks.getMilestoneRoadmap.mockResolvedValue({
      id: 'rm-sync',
      targetRoleId: 'backend-developer',
      targetRole: 'Backend Developer',
      targetSource: 'role_catalog',
      targetDeadlineWeeks: 12,
      baselineReadinessScore: 55,
      missingSkills: ['Node.js', 'Redis'],
      deferredSkills: [],
      source: 'template',
      degradedReason: null,
      generatedAt: new Date().toISOString(),
      progress: 0,
      milestones: [
        {
          milestoneId: 'm1',
          sequence: 1,
          startWeek: 1,
          endWeek: 2,
          skills: ['Node.js'],
          objective: 'Build Node.js API',
          projectArchitecture: 'API service',
          keyConcepts: ['Event loop'],
          dsaPatterns: ['Queues'],
          verificationCriteria: ['Builds cleanly'],
          tasks: [
            {
              taskId: 't1',
              kind: 'verify',
              title: 'Verify: Submit project',
              completed: false,
              completedAt: null,
            },
          ],
          completed: false,
          completedAt: null,
          progress: 0,
        },
      ],
    });

    mocks.getRoadmapCatalog.mockResolvedValue([
      {
        role: 'Backend Developer',
        slug: 'backend-developer',
        roadmapUrl: 'https://roadmap.sh/backend',
        phases: [{ phase: 1, title: 'Internet, Language & VCS', skills: ['Internet & HTTP', 'Node.js'] }],
        skills: ['Internet & HTTP', 'Node.js'],
      },
      {
        role: 'Mobile Developer',
        slug: 'mobile-developer',
        roadmapUrl: 'https://roadmap.sh/react-native',
        phases: [{ phase: 1, title: 'Mobile Basics & Language', skills: ['Mobile UI & Design Basics', 'JavaScript / TypeScript'] }],
        skills: ['Mobile UI & Design Basics', 'JavaScript / TypeScript'],
        subTracks: [
          {
            id: 'cross-platform',
            label: 'Cross-Platform: React Native / Flutter',
            roadmapUrl: 'https://roadmap.sh/react-native',
            phases: [{ phase: 1, title: 'Mobile Basics', skills: ['Mobile UI & Design Basics', 'JavaScript / TypeScript'] }],
          },
          {
            id: 'android',
            label: 'Android: Kotlin',
            roadmapUrl: 'https://roadmap.sh/android',
            phases: [{ phase: 1, title: 'Mobile Basics & Kotlin', skills: ['Mobile UI & Design Basics', 'Kotlin'] }],
          },
        ],
      },
    ]);

    renderPage();

    // Desync banner renders when completed skill ("Node.js") overlaps incomplete milestone
    expect(
      await screen.findByText(/Skills updated — Regenerate Sprint Plan/i)
    ).toBeInTheDocument();

    // Ordered prerequisite stages render on Skill Mastery Board & Crash Course Blitz is absent
    expect(screen.getByText('Stage 1: Internet, Language & VCS')).toBeInTheDocument();
    expect(screen.getByText('Stage 2: Databases & Persistence')).toBeInTheDocument();
    expect(screen.queryByText(/Crash Course Blitz/i)).toBeNull();
    expect(screen.queryByText('Trust & Confidence')).toBeNull();

    // Verify task links to /projects instead of /readiness/evidence
    expect(screen.getByRole('link', { name: /Open practice: Verify: Submit project/i })).toHaveAttribute(
      'href',
      '/projects'
    );

    // Open Career Discovery and select Mobile Developer + Android Kotlin sub-track
    fireEvent.click(screen.getByRole('button', { name: /Reset & Learn Something Else/i }));
    await waitFor(() => {
      expect(mocks.getRoadmapCatalog).toHaveBeenCalled();
    });
    const roleSelect = screen.getByRole('combobox', { name: /Target Role/i });
    fireEvent.click(roleSelect);
    fireEvent.click(screen.getByRole('option', { name: 'Mobile Developer' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Android: Kotlin' }));
    expect(await screen.findByRole('button', { name: /2\.\s*Kotlin/i })).toBeInTheDocument();
  });
});
