import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Navbar } from '../components/landing/Navbar';
import { Hero } from '../components/landing/Hero';
import { CapabilitiesMarquee } from '../components/landing/CapabilitiesMarquee';
import { ImpactMetricsGrid } from '../components/landing/ImpactMetricsGrid';
import { GuidedPathStoryboard } from '../components/landing/GuidedPathStoryboard';
import { ConnectedLoopReel } from '../components/landing/ConnectedLoopReel';
import { TrackOutcomesGrid } from '../components/landing/TrackOutcomesGrid';
import { LandingFaq } from '../components/landing/LandingFaq';
import { Footer } from '../components/landing/Footer';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from '../components/landing/landingMotion';
import { JOURNAL_ARTICLES } from '../data/editorialContent';

export const LandingPage: React.FC = () => {
  const featuredArticles = JOURNAL_ARTICLES.slice(0, 3);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 28 });

  return (
    <div className="sd-world sd-paper-grain min-h-screen antialiased selection:bg-[#0F766E]/15 selection:text-[#0F766E]">
      {/* Architectural Top Scroll Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX, transformOrigin: 'left' }}
        className="fixed top-0 inset-x-0 h-[2px] sd-gradient-bg z-[60] pointer-events-none"
      />

      <Navbar />

      <main>
        {/* Scene 1: Cycling Outcome Hero + Aesthetic Mini-Dashboard Preview */}
        <Hero />

        {/* Scene 2A: Slow-Motion Capabilities Marquee */}
        <CapabilitiesMarquee />

        {/* Scene 2B: 4-Card Measurable Growth KPI Grid */}
        <ImpactMetricsGrid />

        {/* Scene 3: Scroll-Driven 4-Frame Zigzag Path Storyboard */}
        <GuidedPathStoryboard />

        {/* Mid-Page Conversion Landmark */}
        <section className="py-12 sm:py-16">
          <div className="mx-auto max-w-5xl px-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.85, ease: CINEMATIC_EASE }}
              className="sd-hairline-grid rounded-3xl border border-[rgba(17,19,21,0.08)] bg-white/95 px-6 py-10 sm:px-12 sm:py-12 text-center shadow-[0_18px_40px_-28px_rgba(15,118,110,0.22)]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
                FREE TO START
              </p>
              <h2 className="mt-2.5 text-2xl sm:text-[2.2rem] font-semibold tracking-[-0.025em] text-[#111315]">
                Ready to turn preparation into{' '}
                <span className="sd-serif-italic sd-gradient-text font-normal">verifiable proof?</span>
              </h2>
              <p className="mt-2.5 text-[14.5px] text-[#5A5E66] max-w-xl mx-auto">
                Sync LeetCode, Codeforces, and GitHub, practice with Pluto AI, and audit your resume in minutes.
              </p>
              <div className="mt-6 flex justify-center">
                <Link
                  to="/signup"
                  className="sd-gradient-bg sd-shimmer-btn inline-flex items-center gap-2 px-7 py-3 rounded-full text-[14px] font-medium text-white shadow-[0_12px_28px_-10px_rgba(15,118,110,0.58)] hover:opacity-95 transition-opacity"
                >
                  <span>Start Free Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Scene 4: Auto-Cycling 4-Pill Connected Loop Reel */}
        <ConnectedLoopReel />

        {/* Scene 5: 3-Column Developer Track Outcomes */}
        <TrackOutcomesGrid />

        {/* Scene 4A: Compact Journal Strip */}
        <section className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)]">
          <div className="mx-auto max-w-5xl px-6">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45 }}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10"
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
                  ENGINEERING JOURNAL
                </p>
                <h2 className="mt-2.5 text-3xl sm:text-[2.25rem] font-semibold tracking-[-0.025em] text-[#111315]">
                  Notes on technical{' '}
                  <span className="sd-serif-italic sd-gradient-text font-normal">craft & clarity.</span>
                </h2>
              </div>
              <Link
                to="/blog"
                className="group inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#111315] hover:text-[#0F766E] transition-colors"
              >
                <span>View all essays</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {featuredArticles.map((article, idx) => (
                <motion.div
                  key={article.slug}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={VIEWPORT_ONCE}
                  transition={{ duration: 0.85, delay: idx * 0.12, ease: CINEMATIC_EASE }}
                  whileHover={{ y: -6 }}
                >
                  <Link
                    to={`/blog/${article.slug}`}
                    className="group h-full rounded-3xl bg-white/95 border border-[rgba(17,19,21,0.08)] p-6 flex flex-col justify-between gap-5 hover:border-[rgba(15,118,110,0.35)] hover:shadow-[0_18px_40px_-24px_rgba(15,118,110,0.28)] transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold uppercase tracking-[0.12em] text-[#0F766E]">
                          {article.category}
                        </span>
                        <span className="font-mono text-[#5A5E66]">{article.readTime}</span>
                      </div>
                      <h3 className="text-[17.5px] font-semibold tracking-tight leading-snug text-[#111315] group-hover:text-[#0F766E] transition-colors">
                        {article.title}
                      </h3>
                      <p className="text-[13.5px] leading-relaxed text-[#5A5E66]">
                        {article.excerpt}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1 text-[13px] font-medium text-[#111315] group-hover:text-[#0F766E]">
                      <span>Read</span>
                      <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Scene 7: FAQ Accordion */}
        <LandingFaq />

        {/* Scene 8: Minimal Daylight Horizon Finale */}
        <section className="py-24 sm:py-32 relative overflow-hidden border-t border-[rgba(17,19,21,0.08)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-1/2 w-[960px] h-[420px] sd-horizon-glow sd-aurora-breathe"
          />
          <motion.svg
            aria-hidden="true"
            viewBox="0 0 800 800"
            animate={{ rotate: -360 }}
            transition={{ duration: 54, repeat: Infinity, ease: 'linear' }}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[680px] h-[680px] opacity-[0.14]"
          >
            <circle cx="400" cy="400" r="280" fill="none" stroke="#0F766E" strokeWidth="1" strokeDasharray="3 9" />
          </motion.svg>

          <motion.div
            initial={{ opacity: 0, y: 26, scale: 0.97 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 0.95, ease: CINEMATIC_EASE }}
            className="relative mx-auto max-w-2xl px-6 text-center space-y-5"
          >
            <h2 className="text-3xl sm:text-[3rem] font-semibold tracking-[-0.028em] leading-[1.1] text-[#111315]">
              Walk the path.{' '}
              <span className="sd-serif-italic sd-gradient-text font-normal">Master the craft.</span>
            </h2>
            <p className="text-[16px] leading-relaxed text-[#5A5E66]">
              One calm flow from DSA V2 and Pluto AI to verifiable engineering proof.
            </p>
            <div className="pt-2 flex justify-center">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
                <Link
                  to="/signup"
                  className="sd-gradient-bg sd-shimmer-btn inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-[15px] font-medium text-white shadow-[0_14px_34px_-10px_rgba(15,118,110,0.65)] transition-shadow hover:shadow-[0_18px_40px_-8px_rgba(16,185,129,0.55)]"
                >
                  <span>Create Your Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default LandingPage;
