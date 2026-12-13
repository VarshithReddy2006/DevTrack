import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { MissingSkillsSection } from './MissingSkillsSection';
import { useSessionState } from '../state/useSessionState';
import type { ResumeSession } from '../types/resumeContracts';

const mockSession: ResumeSession = {
  sessionId: 'session-missing-1',
  userId: 'user-1',
  createdAt: '2026-12-13T00:00:00.000Z',
  updatedAt: '2026-12-13T00:00:00.000Z',
  status: 'completed',
  fileInfo: {
    fileName: 'resume.pdf',
    fileSize: 1024,
    mimeType: 'application/pdf',
  },
  stages: {
    upload: { status: 'success' },
    ats: { status: 'success' },
    intelligence: { status: 'success' },
    credibility: { status: 'success' },
    recommendations: { status: 'success' },
  },
  reportData: {
    executiveSummary: {},
    atsAnalysis: { atsScore: 76 },
    roleAlignment: { fullstack: 80, ml: 30 },
    roleGapAnalysis: {
      detectedBestRole: 'Full Stack Developer',
      selectedTargetRole: 'Full Stack Developer',
      roles: [
        {
          role: 'Full Stack Developer',
          slug: 'full-stack-developer',
          matchScore: 80,
          matchedCount: 8,
          totalRequired: 10,
          demonstratedSkills: ['React / Frontend Framework', 'Node.js / Express'],
          listedOnlySkills: ['Docker'],
          missingSkills: {
            critical: [],
            recommended: [
              { skill: 'Testing', phase: 'Quality', hint: 'Add Vitest or Playwright coverage.' },
            ],
          },
          sectionChecklist: [],
        },
        {
          role: 'AI Engineer',
          slug: 'ai-engineer',
          matchScore: 30,
          matchedCount: 3,
          totalRequired: 11,
          demonstratedSkills: ['Python'],
          listedOnlySkills: ['Prompt Engineering'],
          missingSkills: {
            critical: [
              { skill: 'RAG Pipelines', phase: 'LLM Applications & RAG', hint: 'Detail an end-to-end RAG workflow.' },
            ],
            recommended: [
              { skill: 'AI Agents & Tool Calling', phase: 'Agents & Safety', hint: 'Show tool calling or MCP.' },
            ],
          },
          sectionChecklist: [],
        },
      ],
    },
    credibilityAnalysis: { overallScore: 72 },
    infrastructureMaturity: { missingLayers: ['Container Orchestration'] },
    recommendations: [],
    recruiterProjection: {},
    riskAnalysis: {},
    operationalReadiness: {},
    confidenceReport: {},
    finalVerdict: 'Moderate',
  },
};

describe('MissingSkillsSection', () => {
  beforeEach(() => {
    useSessionState.setState({ currentSession: mockSession });
  });

  it('displays missing skills, listed-only skills, and missing infra layers across branches', () => {
    render(
      <MemoryRouter>
        <MissingSkillsSection />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Full Stack Developer Skill Gaps' })).toBeInTheDocument();
    expect(screen.getByText('Testing')).toBeInTheDocument();
    expect(screen.getByText('Container Orchestration')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /AI Engineer/i }));

    expect(screen.getByRole('heading', { name: 'AI Engineer Skill Gaps' })).toBeInTheDocument();
    expect(screen.getByText('RAG Pipelines')).toBeInTheDocument();
    expect(screen.getByText('AI Agents & Tool Calling')).toBeInTheDocument();
    expect(screen.getByText('Prompt Engineering')).toBeInTheDocument();
  });
});
