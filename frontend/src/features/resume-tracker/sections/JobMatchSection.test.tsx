import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { JobMatchSection } from './JobMatchSection';
import { useSessionState } from '../state/useSessionState';
import type { ResumeSession } from '../types/resumeContracts';

const baseSession: ResumeSession = {
  sessionId: 'session-role-1',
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
    atsAnalysis: { atsScore: 78 },
    roleAlignment: { backend: 70, fullstack: 82 },
    roleGapAnalysis: {
      detectedBestRole: 'Full Stack Developer',
      selectedTargetRole: 'Full Stack Developer',
      roles: [
        {
          role: 'Full Stack Developer',
          slug: 'full-stack-developer',
          matchScore: 82,
          matchedCount: 9,
          totalRequired: 11,
          demonstratedSkills: ['React / Frontend Framework', 'Node.js / Express'],
          listedOnlySkills: ['Docker'],
          missingSkills: {
            critical: [],
            recommended: [
              { skill: 'Testing', phase: 'Quality', hint: 'Add unit/E2E testing coverage.' },
            ],
          },
          sectionChecklist: [
            { label: 'Core stack demonstrated', met: true, detail: '9 of 11 proven' },
          ],
        },
        {
          role: 'AI Engineer',
          slug: 'ai-engineer',
          matchScore: 34,
          matchedCount: 3,
          totalRequired: 11,
          demonstratedSkills: ['Python'],
          listedOnlySkills: ['Prompt Engineering'],
          missingSkills: {
            critical: [
              { skill: 'RAG Pipelines', phase: 'LLM Applications & RAG', hint: 'Detail an end-to-end RAG workflow.' },
              { skill: 'Vector Databases', phase: 'LLM Applications & RAG', hint: 'Include pgvector or Pinecone.' },
            ],
            recommended: [
              { skill: 'AI Safety & Evaluation', phase: 'Agents & Safety', hint: 'Add automated LLM evals.' },
            ],
          },
          sectionChecklist: [
            { label: 'Core stack demonstrated', met: false, detail: '1 of 11 proven' },
          ],
        },
      ],
    },
    credibilityAnalysis: { overallScore: 74 },
    infrastructureMaturity: {},
    recommendations: [],
    recruiterProjection: {},
    riskAnalysis: {},
    operationalReadiness: {},
    confidenceReport: {},
    finalVerdict: 'Strong',
  },
};

describe('JobMatchSection', () => {
  beforeEach(() => {
    useSessionState.setState({ currentSession: baseSession });
  });

  it('switches branches and displays missing critical/recommended skills for AI Engineer', () => {
    render(
      <MemoryRouter>
        <JobMatchSection />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Full Stack Developer Audit' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /AI Engineer/i }));

    expect(screen.getByRole('heading', { name: 'AI Engineer Audit' })).toBeInTheDocument();
    expect(screen.getByText('RAG Pipelines')).toBeInTheDocument();
    expect(screen.getByText('Vector Databases')).toBeInTheDocument();
    expect(screen.getByText('AI Safety & Evaluation')).toBeInTheDocument();
    expect(screen.getByText('Prompt Engineering')).toBeInTheDocument();
    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ask Pluto to Draft/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/pluto?q='),
    );
  });
});
