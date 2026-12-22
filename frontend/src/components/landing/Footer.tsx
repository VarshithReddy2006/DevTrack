import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BrandMark } from './BrandMark';

interface FooterColumn {
  heading: string;
  links: Array<{ label: string; to: string }>;
}

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: 'Product',
    links: [
      { label: 'Concept Flows', to: '/docs#concept-flows' },
      { label: 'Pluto AI', to: '/signup' },
      { label: 'Projects & Milestones', to: '/docs#projects-and-readiness' },
      { label: 'Resume Intelligence', to: '/docs#projects-and-readiness' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Documentation', to: '/docs' },
      { label: 'Engineering Guides', to: '/guides' },
      { label: 'Architecture', to: '/architecture' },
      { label: 'Journal', to: '/blog' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About DevTrack', to: '/about' },
      { label: 'Careers', to: '/careers' },
      { label: 'Contact', to: '/contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms of Service', to: '/terms' },
      { label: 'Security', to: '/security' },
      { label: 'Cookie Policy', to: '/cookies' },
    ],
  },
];

export const Footer: React.FC = () => {
  const location = useLocation();

  // Scroll to the section named in the URL hash. location.key changes on every
  // navigation, so clicking a footer hash link while already on the target page
  // still scrolls.
  useEffect(() => {
    if (!location.hash) return;
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'smooth' });
  }, [location.key, location.hash]);

  return (
    <footer className="relative bg-[#111315] text-[#F6F5F1] overflow-hidden">
      <div className="mx-auto max-w-5xl px-6 pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-12">
          {/* Brand Summary */}
          <div className="md:col-span-2 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white hover:opacity-85 transition-opacity">
              <BrandMark size={28} />
              <span className="font-semibold tracking-tight text-base">DevTrack</span>
            </Link>
            <p className="text-[14px] leading-relaxed text-white/60 max-w-xs">
              One guided path from core engineering concepts and Pluto AI to verifiable career proof.
            </p>
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#10B981]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] inline-block" />
              <span>Studio Daylight Workspace</span>
            </div>
          </div>

          {/* 4 Navigation Columns */}
          <div className="md:col-span-4 grid grid-cols-2 sm:grid-cols-4 gap-8">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading} className="space-y-3.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/90">
                  {col.heading}
                </h3>
                <ul className="space-y-2.5">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.to}
                        className="text-[13.5px] text-white/60 hover:text-[#10B981] transition-colors"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Luminous Solid-Crown Wordmark Fading into Obsidian */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="relative mt-14 mb-6 select-none overflow-hidden"
        >
          {/* Soft emerald under-glow behind the wordmark */}
          <div
            className="pointer-events-none absolute inset-x-12 top-2 h-24 rounded-full blur-3xl opacity-25"
            style={{ background: 'radial-gradient(closest-side, #10B981, transparent)' }}
          />
          <svg viewBox="0 0 1100 180" className="relative w-full h-24 sm:h-36">
            <defs>
              <linearGradient id="sd-wordmark-stroke" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.9" />
                <stop offset="52%" stopColor="#0F766E" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#111315" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="sd-wordmark-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.18" />
                <stop offset="85%" stopColor="#111315" stopOpacity="0" />
              </linearGradient>
            </defs>
            <text
              x="50%"
              y="148"
              textAnchor="middle"
              fill="url(#sd-wordmark-fill)"
              stroke="url(#sd-wordmark-stroke)"
              strokeWidth="1.75"
              fontFamily="'Plus Jakarta Sans', Inter, sans-serif"
              fontWeight="700"
              fontSize="162"
              letterSpacing="-6"
            >
              DevTrack
            </text>
          </svg>
        </motion.div>

        {/* Bottom Copyright Strip */}
        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[12.5px] text-white/55">
          <p>© {new Date().getFullYear()} DevTrack. Built for engineers committed to mastery.</p>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link to="/security" className="hover:text-white transition-colors">
              Security
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
