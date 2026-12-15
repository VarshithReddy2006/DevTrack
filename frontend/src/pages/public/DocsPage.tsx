import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, Layers } from 'lucide-react';
import { PublicPageLayout } from './PublicPageLayout';
import { DOCS_GUIDES } from '../../data/editorialContent';
import { usePageSeo } from '../../hooks/usePageSeo';

interface DocsPageProps {
  mode?: 'docs' | 'guides' | 'architecture';
}

const HEADER_META: Record<
  NonNullable<DocsPageProps['mode']>,
  { eyebrow: string; title: string; italic: string; subtitle: string }
> = {
  docs: {
    eyebrow: 'DOCUMENTATION',
    title: 'Operating inside',
    italic: 'DevTrack Studio.',
    subtitle:
      'Reference guides covering sequential Concept Flows, deliberate Focus Studio shortcuts, Project milestones, and career readiness diagnostics.',
  },
  guides: {
    eyebrow: 'ENGINEERING GUIDES',
    title: 'Practical playbooks for',
    italic: 'compounding execution.',
    subtitle:
      'Step-by-step methodologies for balancing deep conceptual study with measurable architecture projects.',
  },
  architecture: {
    eyebrow: 'SYSTEM ARCHITECTURE',
    title: 'How four pillars reinforce',
    italic: 'one engineering loop.',
    subtitle:
      'DevTrack connects structured CS fundamentals, protected focus sprints, repository telemetry, and career calibration inside one unified workflow.',
  },
};

const KEYBOARD_SHORTCUTS = [
  { keyName: 'Space', description: 'Start or pause active Focus Studio countdown' },
  { keyName: 'F', description: 'Toggle distraction-free Zen Focus view' },
  { keyName: 'M', description: 'Mute or unmute synthesized ambient acoustics' },
  { keyName: 'R', description: 'Reset the current session timer block cleanly' },
];

export const DocsPage: React.FC<DocsPageProps> = ({ mode = 'docs' }) => {
  const meta = HEADER_META[mode];
  const path = mode === 'docs' ? '/docs' : mode === 'guides' ? '/guides' : '/architecture';
  usePageSeo({
    title: `${meta.eyebrow} — DevTrack`,
    description: meta.subtitle,
    path,
  });

  return (
    <PublicPageLayout
      eyebrow={meta.eyebrow}
      title={meta.title}
      italicEmphasis={meta.italic}
      subtitle={meta.subtitle}
    >
      {/* Architecture Diagram Flow Card */}
      <section className="sd-glass-panel rounded-[28px] p-7 sm:p-9 mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#0F766E]">
              CLOSED-LOOP ARCHITECTURE
            </span>
            <h2 className="text-xl font-semibold tracking-tight text-[#111315]">
              From Mental Model to Career Verification
            </h2>
          </div>
          <Link
            to="/signup"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#0F766E] hover:opacity-80"
          >
            <span>Try inside Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { icon: BookOpen, step: '01', name: 'Concept Flows', desc: 'Master core OS, DBMS, Network & System Design fundamentals sequentially.' },
            { icon: Compass, step: '02', name: 'Focus Studio', desc: 'Convert planned topics into protected 25–90 minute deep blocks.' },
            { icon: Layers, step: '03', name: 'Project Workspaces', desc: 'Execute deliverables via milestones, Kanban tasks & repository links.' },
            { icon: ArrowRight, step: '04', name: 'Readiness & Resume', desc: 'Diagnose capability gaps and distill proof into ATS-clear bullets.' },
          ].map((node) => {
            const Icon = node.icon;
            return (
              <div
                key={node.step}
                className="rounded-2xl bg-[#F7F6F2] border border-[rgba(17,19,21,0.08)] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[12px] font-semibold text-[#0F766E]">{node.step}</span>
                  <Icon className="w-4 h-4 text-[#0F766E]" />
                </div>
                <h3 className="text-[15px] font-semibold text-[#111315]">{node.name}</h3>
                <p className="text-[13px] leading-relaxed text-[#5A5E66]">{node.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Guide Sections */}
      <div className="space-y-6 mb-12">
        {DOCS_GUIDES.map((section) => (
          <section
            key={section.id}
            id={section.id}
            className="sd-glass-panel rounded-[26px] p-7 sm:p-8 space-y-5 scroll-mt-28"
          >
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#0F766E]">
                {section.eyebrow}
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#111315]">
                {section.title}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#5A5E66] max-w-3xl">
                {section.summary}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {section.steps.map((step) => (
                <div
                  key={step.title}
                  className="rounded-2xl bg-[#F7F6F2] border border-[rgba(17,19,21,0.07)] p-5 space-y-1.5"
                >
                  <h3 className="text-[15px] font-semibold text-[#111315]">{step.title}</h3>
                  <p className="text-[13.5px] leading-relaxed text-[#5A5E66]">{step.detail}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Focus Studio Shortcuts Reference */}
      <section className="sd-glass-panel rounded-[26px] p-7 sm:p-8">
        <h2 className="text-lg font-semibold tracking-tight text-[#111315] mb-4">
          Focus Studio Keyboard Controls
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {KEYBOARD_SHORTCUTS.map((sc) => (
            <div
              key={sc.keyName}
              className="rounded-2xl bg-[#F7F6F2] border border-[rgba(17,19,21,0.07)] p-4 flex items-center gap-3.5"
            >
              <kbd className="px-2.5 py-1 rounded-lg bg-white border border-[rgba(17,19,21,0.12)] font-mono text-[12px] font-semibold text-[#111315] shrink-0">
                {sc.keyName}
              </kbd>
              <span className="text-[13px] text-[#5A5E66] leading-snug">{sc.description}</span>
            </div>
          ))}
        </div>
      </section>
    </PublicPageLayout>
  );
};

export default DocsPage;
