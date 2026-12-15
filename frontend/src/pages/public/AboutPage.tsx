import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicPageLayout } from './PublicPageLayout';
import { ABOUT_CONTENT } from '../../data/editorialContent';
import { usePageSeo } from '../../hooks/usePageSeo';

export const AboutPage: React.FC = () => {
  usePageSeo({
    title: 'About DevTrack — Engineering Progress & Career Readiness Studio',
    description:
      'Learn how DevTrack unifies DSA mastery, Core CS concept flows, milestone project tracking, and ATS resume audits into one focused workspace for software engineers.',
    path: '/about',
  });
  return (
    <PublicPageLayout
      eyebrow={ABOUT_CONTENT.eyebrow}
      title="Closing the distance between learning and"
      italicEmphasis="real engineering."
      subtitle={ABOUT_CONTENT.intro}
    >
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
        {ABOUT_CONTENT.principles.map((principle) => (
          <article
            key={principle.number}
            className="sd-glass-panel rounded-3xl p-7 sm:p-8 flex flex-col justify-between gap-5"
          >
            <span className="font-mono text-[13px] font-semibold text-[#0F766E]">
              {principle.number}
            </span>
            <div className="space-y-2.5">
              <h2 className="text-xl font-semibold tracking-tight text-[#111315]">
                {principle.title}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#5A5E66]">
                {principle.body}
              </p>
            </div>
          </article>
        ))}
      </section>

      <section className="sd-glass-panel rounded-[28px] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="max-w-xl space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#0F766E]">
            WHY THIS STUDIO EXISTS
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#111315]">
            Built around deliberate attention, sequential clarity, and real software output.
          </h2>
          <p className="text-[15px] leading-relaxed text-[#5A5E66]">
            DevTrack refuses noisy metrics and gamified clutter. Whether revising kernel primitives, drafting architecture specs in a 50-minute sprint, or sharpening resume bullets from shipped work, the environment stays calm and purposeful.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 shrink-0">
          <Link
            to="/signup"
            className="sd-gradient-bg inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-[14.5px] font-medium text-white shadow-[0_12px_28px_-10px_rgba(15,118,110,0.55)] hover:opacity-95 transition-opacity"
          >
            <span>Enter Studio</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/careers"
            className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-white border border-[rgba(17,19,21,0.12)] text-[14.5px] font-medium text-[#111315] hover:border-[rgba(15,118,110,0.3)] transition-colors"
          >
            <span>Open Roles</span>
          </Link>
        </div>
      </section>
    </PublicPageLayout>
  );
};

export default AboutPage;
