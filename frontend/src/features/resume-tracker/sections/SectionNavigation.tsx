import React from 'react';
import { Eye, Crosshair, AlertTriangle } from 'lucide-react';

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: Eye },
  { id: 'job-match', label: 'Job Match', icon: Crosshair },
  { id: 'missing-skills', label: 'Missing Skills', icon: AlertTriangle },
] as const;

interface SectionNavigationProps {
  activeSection: string;
  onSectionSelect: (id: string) => void;
}

export const SectionNavigation: React.FC<SectionNavigationProps> = ({ activeSection, onSectionSelect }) => {
  return (
    <nav
      aria-label="Resume analysis sections"
      className="w-full sticky top-[72px] z-20 rounded-2xl bg-white/95 dark:bg-[#14191F]/95 backdrop-blur-xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-1.5 shadow-[0_6px_24px_-12px_rgba(17,19,21,0.12)]"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {SECTIONS.map((section) => {
          const isActive = activeSection === section.id;
          const Icon = section.icon;

          return (
            <button
              key={section.id}
              type="button"
              onClick={() => onSectionSelect(section.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#0D3532] dark:bg-[#10B981] text-white dark:text-[#052E16] shadow-xs'
                  : 'text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#0F766E] dark:hover:text-[#F3F5F7] hover:bg-[#F6F5F1] dark:hover:bg-[#1B222A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{section.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
