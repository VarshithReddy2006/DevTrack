import { describe, expect, it } from 'vitest';
import { analyzeResumeRoleGaps } from '../../../modules/resume/reports/roleSkillGapAnalyzer.js';

describe('analyzeResumeRoleGaps', () => {
  it('evaluates all DevTrack branches and sorts them from highest to lowest fit', () => {
    const sections = {
      Summary: 'Full Stack Developer building React and Node.js web apps.',
      Skills: 'HTML, CSS, JavaScript, TypeScript, React, Node.js, Express, SQL, PostgreSQL, Git, Docker',
      Experience: 'Built a React and TypeScript dashboard with Node.js REST APIs and PostgreSQL, improving latency by 35%.',
      Projects: 'Deployed full stack app on AWS with Docker and GitHub Actions CI/CD.',
    };
    const fullText = Object.values(sections).join('\n');

    const result = analyzeResumeRoleGaps(fullText, sections, 'Full Stack Developer');

    expect(result.roles.length).toBe(7);
    const roleNames = result.roles.map((r) => r.role);
    expect(roleNames).toEqual(
      expect.arrayContaining([
        'Frontend Developer',
        'Backend Developer',
        'Full Stack Developer',
        'DevOps Engineer',
        'AI Engineer',
        'Data Analyst',
        'Mobile Developer',
      ]),
    );
    for (let i = 1; i < result.roles.length; i += 1) {
      expect(result.roles[i - 1].matchScore).toBeGreaterThanOrEqual(result.roles[i].matchScore);
    }
    expect(result.selectedTargetRole).toBe('Full Stack Developer');
  });

  it('distinguishes demonstrated, listed-only, and missing skills for AI Engineer', () => {
    const sections = {
      Skills: 'Python, Prompt Engineering, Git',
      Experience: 'Built Python automation scripts and trained PyTorch image classifiers.',
      Projects: 'Created an OpenAI API chatbot with 40% faster response time.',
    };
    const fullText = Object.values(sections).join('\n');

    const result = analyzeResumeRoleGaps(fullText, sections, 'AI Engineer');
    expect(result.selectedTargetRole).toBe('AI Engineer');

    const aiProfile = result.roles.find((r) => r.role === 'AI Engineer');
    expect(aiProfile).toBeDefined();
    expect(aiProfile!.demonstratedSkills).toEqual(
      expect.arrayContaining(['Python', 'LLM APIs & SDKs (OpenAI / Gemini)', 'PyTorch / TensorFlow']),
    );
    expect(aiProfile!.listedOnlySkills).toContain('Prompt Engineering');
    expect(aiProfile!.missingSkills.critical.map((m) => m.skill)).toEqual(
      expect.arrayContaining(['RAG Pipelines', 'Vector Databases', 'Embeddings & Semantic Search']),
    );
    expect(aiProfile!.missingSkills.recommended.map((m) => m.skill)).toEqual(
      expect.arrayContaining(['AI Agents & Tool Calling', 'AI Safety & Evaluation']),
    );
  });

  it('supports Mobile Developer and DevOps Engineer branch resolution', () => {
    const sections = {
      Experience: 'Shipped Flutter and React Native apps to App Store and Play Store.',
    };
    const result = analyzeResumeRoleGaps(sections.Experience, sections, 'App Development');
    expect(result.selectedTargetRole).toBe('Mobile Developer');

    const mobile = result.roles.find((r) => r.role === 'Mobile Developer');
    expect(mobile?.demonstratedSkills).toEqual(
      expect.arrayContaining(['React Native / Flutter', 'App Store Deployment']),
    );
  });

  it('avoids substring false positives like "reactive" matching "react" and guards non-string inputs', () => {
    const result = analyzeResumeRoleGaps(
      'Built reactive microservices with scalable architecture.',
      { Experience: 'Built reactive systems.', Extra: null as any },
      'Frontend Developer',
    );
    const frontend = result.roles.find((r) => r.role === 'Frontend Developer');
    expect(frontend?.demonstratedSkills).not.toContain('React / Next.js');

    expect(() => analyzeResumeRoleGaps(null as any, { Skills: 123 as any })).not.toThrow();
  });
});
