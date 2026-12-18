import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Navbar } from '../components/landing/Navbar';
import { Hero } from '../components/landing/Hero';
import { CapabilitiesMarquee } from '../components/landing/CapabilitiesMarquee';
import { GuidedPathStoryboard } from '../components/landing/GuidedPathStoryboard';
import { StudioFeaturesShowcase } from '../components/landing/StudioFeaturesShowcase';
import { Cp31PartnerSpotlight } from '../components/landing/Cp31PartnerSpotlight';
import { WhyDevTrackComparison } from '../components/landing/WhyDevTrackComparison';
import { LandingFaq } from '../components/landing/LandingFaq';
import { Footer } from '../components/landing/Footer';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from '../components/landing/landingMotion';
import { JOURNAL_ARTICLES } from '../data/editorialContent';
import { usePageSeo } from '../hooks/usePageSeo';

export const LandingPage: React.FC = () => {
  usePageSeo({
    title: 'DevTrack — All-in-One Developer Progress, DSA & Career Tracker',
    description:
      'Track DSA across the 24-topic Striver roadmap and rating-based CP-31 Practice Sheet (800–1900) with 24h Codeforces sync, master System Design & Core CS, ship milestone projects, get no-spoiler Pluto AI hints, and audit your ATS resume in one studio.',
    path: '/',
  });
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

        {/* Scene 3: Scroll-Driven 4-Frame Zigzag Path Storyboard */}
        <GuidedPathStoryboard />

        {/* Scene 3B: Interactive ResoLLM-style Feature Tabs + Typewriter */}
        <StudioFeaturesShowcase />

        {/* Scene 3C: Official CP-31 × TLE Eliminators Affiliate Partner Spotlight */}
        <Cp31PartnerSpotlight />

        {/* Scene 4: Fragmented Prep vs DevTrack Studio Comparison */}
        <WhyDevTrackComparison />

        {/* Scene 4A: Compact Journal Strip */}
        <section className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)]">
          <div className="mx-auto max-w-5xl px-6">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.95, ease: CINEMATIC_EASE }}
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
