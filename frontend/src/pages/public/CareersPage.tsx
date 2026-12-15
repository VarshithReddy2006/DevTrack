import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, MapPin } from 'lucide-react';
import { PublicPageLayout } from './PublicPageLayout';
import { CAREERS_CONTENT } from '../../data/editorialContent';
import { usePageSeo } from '../../hooks/usePageSeo';

export const CareersPage: React.FC = () => {
  usePageSeo({
    title: 'Careers — DevTrack',
    description:
      'Join DevTrack to build calm, high-craft infrastructure for developer learning, DSA readiness, and engineering career proof.',
    path: '/careers',
  });
  const [expandedRoleId, setExpandedRoleId] = useState<string>(CAREERS_CONTENT.roles[0].id);

  return (
    <PublicPageLayout
      eyebrow={CAREERS_CONTENT.eyebrow}
      title="Building calm infrastructure for"
      italicEmphasis="lifelong technical craft."
      subtitle={CAREERS_CONTENT.intro}
    >
      {/* Engineering Values */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-16">
        {CAREERS_CONTENT.values.map((val) => (
          <div key={val.title} className="sd-glass-panel rounded-3xl p-6 sm:p-7 space-y-2.5">
            <h2 className="text-lg font-semibold tracking-tight text-[#111315]">{val.title}</h2>
            <p className="text-[14.5px] leading-relaxed text-[#5A5E66]">{val.description}</p>
          </div>
        ))}
      </section>

      {/* Open Roles */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#0F766E]">
              OPEN POSITIONS
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#111315]">
              Join the core builders
            </h2>
          </div>
          <p className="text-[13.5px] text-[#5A5E66]">
            {CAREERS_CONTENT.roles.length} active roles · Remote-friendly
          </p>
        </div>

        <div className="space-y-4">
          {CAREERS_CONTENT.roles.map((role) => {
            const open = expandedRoleId === role.id;
            return (
              <div
                key={role.id}
                className="sd-glass-panel rounded-[24px] overflow-hidden transition-all"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setExpandedRoleId(open ? '' : role.id)}
                  className="w-full text-left px-6 py-6 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
                      <span className="font-semibold uppercase tracking-wider text-[#0F766E]">
                        {role.team}
                      </span>
                      <span className="text-[#5A5E66]">·</span>
                      <span className="inline-flex items-center gap-1 text-[#5A5E66]">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{role.location}</span>
                      </span>
                      <span className="text-[#5A5E66]">·</span>
                      <span className="font-mono text-[#5A5E66]">{role.commitment}</span>
                    </div>
                    <h3 className="text-xl font-semibold tracking-tight text-[#111315]">
                      {role.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 text-[13px] font-medium text-[#0F766E] shrink-0">
                    <span>{open ? 'Hide details' : 'View role'}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </div>
                </button>

                {open && (
                  <div className="px-6 pb-7 sm:px-8 pt-2 border-t border-[rgba(17,19,21,0.07)] space-y-6">
                    <p className="text-[15px] leading-relaxed text-[#5A5E66] pt-3">
                      {role.summary}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2.5">
                        <h4 className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#111315]">
                          What You Will Own
                        </h4>
                        <ul className="space-y-2 text-[14px] text-[#5A5E66] list-disc pl-5">
                          {role.responsibilities.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-2.5">
                        <h4 className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#111315]">
                          What Matters Most
                        </h4>
                        <ul className="space-y-2 text-[14px] text-[#5A5E66] list-disc pl-5">
                          {role.expectations.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-2">
                      <Link
                        to={`/contact?role=${encodeURIComponent(role.title)}`}
                        className="sd-gradient-bg inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[13.5px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.55)] hover:opacity-95 transition-opacity"
                      >
                        <span>Introduce Yourself</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </PublicPageLayout>
  );
};

export default CareersPage;
