import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Compass, ShieldCheck, Timer } from 'lucide-react';
import { BrandMark } from '../landing/BrandMark';

interface StudioAuthShellProps {
  eyebrow: string;
  headline: string;
  italicEmphasis: string;
  subcopy: string;
  children: React.ReactNode;
}

export const STUDIO_CLERK_APPEARANCE = {
  variables: {
    colorPrimary: '#0F766E',
    colorBackground: '#FFFFFF',
    colorText: '#111315',
    colorTextSecondary: '#5A5E66',
    colorInputBackground: '#F6F5F1',
    colorInputText: '#111315',
    borderRadius: '16px',
    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'w-full shadow-none',
    card: 'w-full bg-white/95 border border-[rgba(17,19,21,0.09)] shadow-[0_24px_60px_-24px_rgba(17,19,21,0.12)] rounded-[24px] p-5 sm:p-7',
    headerTitle: 'text-[#111315] font-semibold tracking-tight text-xl',
    headerSubtitle: 'text-[#5A5E66] text-[14px]',
    socialButtonsBlockButton:
      'bg-[#F6F5F1] border border-[rgba(17,19,21,0.1)] text-[#111315] hover:bg-[#EFECE4] transition-colors rounded-xl',
    socialButtonsBlockButtonText: 'font-medium text-[13.5px] text-[#111315]',
    dividerLine: 'bg-[rgba(17,19,21,0.09)]',
    dividerText: 'text-[#5A5E66] text-xs uppercase tracking-wider',
    formFieldLabel: 'text-[#111315] font-medium text-[13px]',
    formFieldInput:
      'bg-[#F6F5F1] border border-[rgba(17,19,21,0.12)] text-[#111315] text-[14px] rounded-xl focus:border-[#0F766E] focus:ring-4 focus:ring-[rgba(15,118,110,0.12)]',
    formButtonPrimary:
      'sd-gradient-bg text-white font-medium text-[14.5px] rounded-xl py-3 shadow-[0_10px_24px_-10px_rgba(15,118,110,0.65)] hover:opacity-95 transition-opacity',
    footerActionText: 'text-[#5A5E66] text-[13px]',
    footerActionLink: 'text-[#0F766E] hover:text-[#111315] font-semibold transition-colors',
  },
} as const;

const PILLARS = [
  {
    icon: BookOpen,
    title: 'Linear Concept Flows',
    detail: 'Structured System Design, OS, DBMS, LLD & Networking progressions.',
  },
  {
    icon: Timer,
    title: 'Deliberate Focus Studio',
    detail: 'Protected deep-work blocks with subtle low-pass acoustics and checklists.',
  },
  {
    icon: ShieldCheck,
    title: 'Verifiable Career Proof',
    detail: 'Project milestones paired with readiness diagnostics and ATS bullet calibration.',
  },
];

export const StudioAuthShell: React.FC<StudioAuthShellProps> = ({
  eyebrow,
  headline,
  italicEmphasis,
  subcopy,
  children,
}) => {
  return (
    <div className="sd-world min-h-screen flex flex-col lg:flex-row antialiased selection:bg-[#0F766E]/15 selection:text-[#0F766E]">
      {/* Left Narrative Daylight Pane (46%) */}
      <aside className="relative lg:w-[46%] bg-[#F6F5F1] border-b lg:border-b-0 lg:border-r border-[rgba(17,19,21,0.08)] px-6 py-7 sm:px-12 sm:py-9 lg:px-14 lg:py-10 flex flex-col justify-between overflow-hidden sd-hairline-grid">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-20 w-[460px] h-[460px] sd-horizon-glow"
        />

        {/* Top Bar */}
        <div className="relative flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5 text-[#111315] hover:opacity-85 transition-opacity">
            <BrandMark size={30} />
            <span className="font-semibold tracking-tight text-base">DevTrack</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5A5E66] hover:text-[#111315] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>
        </div>

        {/* Center Editorial Messaging */}
        <div className="relative my-10 lg:my-0 space-y-7 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-[rgba(17,19,21,0.09)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
            <Compass className="w-3.5 h-3.5" />
            <span>{eyebrow}</span>
          </div>

          <div className="space-y-4">
            <h1 className="text-3xl sm:text-[2.45rem] font-semibold tracking-[-0.025em] leading-[1.12] text-[#111315]">
              {headline}{' '}
              <span className="sd-serif-italic sd-gradient-text font-normal">{italicEmphasis}</span>
            </h1>
            <p className="text-[15px] leading-relaxed text-[#5A5E66]">{subcopy}</p>
          </div>

          <div className="space-y-3 pt-2">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl bg-white/80 border border-[rgba(17,19,21,0.08)] p-4 flex items-start gap-3.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-[rgba(15,118,110,0.09)] flex items-center justify-center text-[#0F766E] shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold text-[#111315]">{pillar.title}</div>
                    <div className="text-[12.5px] leading-relaxed text-[#5A5E66] mt-0.5">{pillar.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Legal Links */}
        <div className="relative flex flex-wrap items-center gap-5 text-[12.5px] text-[#5A5E66]">
          <Link to="/about" className="hover:text-[#111315] transition-colors">
            Philosophy
          </Link>
          <Link to="/docs" className="hover:text-[#111315] transition-colors">
            Docs
          </Link>
          <Link to="/privacy" className="hover:text-[#111315] transition-colors">
            Privacy
          </Link>
          <Link to="/terms" className="hover:text-[#111315] transition-colors">
            Terms
          </Link>
        </div>
      </aside>

      {/* Right Light Auth Form Surface (54%) */}
      <main className="flex-1 bg-[#FFFFFF] flex items-center justify-center px-6 py-6 sm:px-10 sm:py-8">
        <div className="w-full max-w-[440px]">{children}</div>
      </main>
    </div>
  );
};

export default StudioAuthShell;
