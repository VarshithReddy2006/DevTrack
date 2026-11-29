import React, { useMemo } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { ConceptItem, RevisionCuratedLink } from '../../../services/readinessService';
import {
  deduplicateCuratedLinks,
  formatCuratedLinkLabel,
  safeYouTubeHref,
} from '../utils/conceptHelpers';

export interface ConceptFlowSpineProps {
  concepts: ConceptItem[];
  activeConceptId: string;
  onSelectConcept: (conceptId: string) => void;
  accentColor: string;
  curatedLinks: RevisionCuratedLink[];
}

interface SpineGroup {
  moduleKey: string;
  moduleTitle: string;
  items: Array<{ concept: ConceptItem; stepNumber: number }>;
}

export const ConceptFlowSpine: React.FC<ConceptFlowSpineProps> = ({
  concepts,
  activeConceptId,
  onSelectConcept,
  accentColor,
  curatedLinks,
}) => {
  const groups = useMemo<SpineGroup[]>(() => {
    const ordered: SpineGroup[] = [];
    const byKey = new Map<string, SpineGroup>();

    concepts.forEach((concept, idx) => {
      const moduleKey = concept.moduleId || `mod-${concept.moduleOrder ?? 0}`;
      const moduleTitle = concept.moduleTitle || 'Core Concepts';
      let group = byKey.get(moduleKey);
      if (!group) {
        group = { moduleKey, moduleTitle, items: [] };
        byKey.set(moduleKey, group);
        ordered.push(group);
      }
      group.items.push({ concept, stepNumber: idx + 1 });
    });

    return ordered;
  }, [concepts]);

  const dedupedLinks = useMemo(() => deduplicateCuratedLinks(curatedLinks), [curatedLinks]);

  return (
    <aside aria-label="Concept progression spine" className="w-full lg:w-72 shrink-0">
      {/* Mobile Compact Selector */}
      <div className="lg:hidden space-y-2 mb-4">
        <label htmlFor="mobile-concept-step" className="block text-xs font-bold uppercase tracking-wider text-slate-600">
          Jump to step
        </label>
        <select
          id="mobile-concept-step"
          value={activeConceptId}
          onChange={(e) => onSelectConcept(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {groups.map((group) => (
            <optgroup key={group.moduleKey} label={group.moduleTitle}>
              {group.items.map(({ concept, stepNumber }) => (
                <option key={concept.id} value={concept.id}>
                  {concept.completed ? '✓ ' : ''}
                  {stepNumber}. {concept.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Desktop Connected Vertical Timeline Spine + Shared Curated Links */}
      <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-2">
        <nav aria-label="Sequential concept steps" className="hidden lg:block space-y-6">
          {groups.map((group) => (
            <div key={group.moduleKey} className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
                {group.moduleTitle}
              </div>

              <ol className="relative ml-3 border-l border-slate-200 space-y-1">
                {group.items.map(({ concept, stepNumber }) => {
                  const isActive = concept.id === activeConceptId;
                  return (
                    <li key={concept.id} className="relative pl-5">
                      <button
                        type="button"
                        onClick={() => onSelectConcept(concept.id)}
                        aria-current={isActive ? 'step' : undefined}
                        className={`group w-full text-left py-1.5 px-2 rounded-lg text-xs transition-colors flex items-start gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          isActive
                            ? 'bg-slate-100 font-bold text-slate-900'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`absolute -left-[10px] top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] font-bold tabular-nums ${
                            concept.completed
                              ? 'text-emerald-600'
                              : isActive
                                ? 'text-slate-900 ring-2'
                                : 'border border-slate-300 text-slate-500'
                          }`}
                          style={
                            isActive && !concept.completed
                              ? ({ '--tw-ring-color': accentColor, borderColor: accentColor } as React.CSSProperties)
                              : undefined
                          }
                        >
                          {concept.completed ? (
                            <CheckCircle2 size={15} className="text-emerald-600 fill-white" aria-hidden="true" />
                          ) : (
                            stepNumber
                          )}
                        </span>
                        <span className="leading-snug">{concept.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </nav>

        {/* Compact Curated Links below Spine (rendered once across breakpoints) */}
        {dedupedLinks.length > 0 && (
          <div className="mt-4 lg:mt-6 pt-4 lg:pt-5 border-t border-slate-200 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
              Curated Links
            </div>
            <ul className="flex flex-wrap lg:flex-col gap-x-4 gap-y-2 px-1">
              {dedupedLinks.map((link) => (
                <li key={link.url}>
                  <a
                    href={safeYouTubeHref(link.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-2 text-xs text-slate-700 hover:text-indigo-700 transition-colors"
                  >
                    <span className="font-medium leading-snug">{formatCuratedLinkLabel(link)}</span>
                    <ArrowUpRight
                      size={13}
                      className="text-slate-400 group-hover:text-indigo-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </aside>
  );
};
