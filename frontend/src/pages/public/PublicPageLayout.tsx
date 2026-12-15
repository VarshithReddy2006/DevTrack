import React from 'react';
import { Navbar } from '../../components/landing/Navbar';
import { Footer } from '../../components/landing/Footer';

interface PublicPageLayoutProps {
  eyebrow?: string;
  title?: string;
  italicEmphasis?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const PublicPageLayout: React.FC<PublicPageLayoutProps> = ({
  eyebrow,
  title,
  italicEmphasis,
  subtitle,
  children,
}) => {
  return (
    <div className="sd-world min-h-screen flex flex-col antialiased selection:bg-[#0F766E]/15 selection:text-[#0F766E]">
      <Navbar />

      <main className="flex-1 pt-28 sm:pt-36 pb-24 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[920px] h-[420px] sd-horizon-glow"
        />
        <div className="relative mx-auto max-w-6xl px-6">
          {(eyebrow || title) && (
            <header className="max-w-3xl mb-14 space-y-4">
              {eyebrow && (
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#0F766E]">
                  {eyebrow}
                </p>
              )}
              {title && (
                <h1 className="text-3xl sm:text-[3rem] font-semibold tracking-[-0.028em] leading-[1.1] text-[#111315]">
                  {title}{' '}
                  {italicEmphasis && (
                    <span className="sd-serif-italic sd-gradient-text font-normal">
                      {italicEmphasis}
                    </span>
                  )}
                </h1>
              )}
              {subtitle && (
                <p className="text-[16.5px] leading-relaxed text-[#5A5E66] max-w-2xl">
                  {subtitle}
                </p>
              )}
            </header>
          )}
          {children}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default PublicPageLayout;
