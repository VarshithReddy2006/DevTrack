import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { BrandMark } from './BrandMark';

interface NavItem {
  label: string;
  to: string;
  hashId?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Path', to: '/#path', hashId: 'path' },
  { label: 'Studio', to: '/#loop', hashId: 'loop' },
  { label: 'Journal', to: '/blog' },
  { label: 'Careers', to: '/careers' },
];

export const Navbar: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Scroll to the section named in the URL hash once the homepage has rendered
  // (e.g. after navigating to "/#path" from a subpage).
  useEffect(() => {
    if (location.pathname !== '/' || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileOpen(false);
      mobileToggleRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleNavClick = (item: NavItem) => {
    setMobileOpen(false);
    if (item.hashId) {
      if (location.pathname !== '/') {
        navigate(item.to);
      } else {
        document.getElementById(item.hashId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigate(item.to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className={`fixed inset-x-0 z-50 px-4 sm:px-6 pointer-events-none transition-all duration-500 ${
        scrolled ? 'top-2' : 'top-4 sm:top-5'
      }`}
    >
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 pointer-events-auto bg-black/30 dark:bg-black/60 md:hidden"
        />
      )}
      <div
        className={`relative mx-auto pointer-events-auto transition-all duration-500 ease-out rounded-full border ${
          scrolled
            ? 'max-w-4xl bg-white/95 border-[rgba(17,19,21,0.12)] shadow-[0_14px_40px_-18px_rgba(17,19,21,0.18)] backdrop-blur-xl'
            : 'max-w-5xl bg-white/82 border-[rgba(17,19,21,0.08)] shadow-[0_8px_24px_-16px_rgba(17,19,21,0.08)] backdrop-blur-md'
        }`}
      >
        <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-[#111315] hover:opacity-85 transition-opacity"
          >
            <BrandMark size={28} />
            <span className="font-semibold tracking-tight text-[15px]">DevTrack</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = !item.hashId && (location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item)}
                  className={`text-[13px] font-medium tracking-[-0.01em] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40 rounded-md px-1 ${
                    active ? 'text-[#0F766E]' : 'text-[#5A5E66] hover:text-[#111315]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div
              className="relative"
              onMouseEnter={() => setResourcesOpen(true)}
              onMouseLeave={() => setResourcesOpen(false)}
            >
              <button
                type="button"
                aria-expanded={resourcesOpen}
                onClick={() => setResourcesOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[13px] font-medium tracking-[-0.01em] text-[#5A5E66] hover:text-[#111315] transition-colors cursor-pointer"
              >
                <span>Resources</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${resourcesOpen ? 'rotate-180 text-[#0F766E]' : ''}`} />
              </button>
              {resourcesOpen && (
                <div className="absolute left-0 top-full pt-2.5 w-60 z-50">
                  <div className="rounded-2xl border border-[rgba(17,19,21,0.09)] bg-white/95 backdrop-blur-xl p-2 shadow-[0_18px_40px_-18px_rgba(17,19,21,0.2)]">
                    {[
                      { label: 'Architecture', desc: 'System flows & design', to: '/architecture' },
                      { label: 'Engineering Guides', desc: 'Structured study playbooks', to: '/guides' },
                      { label: 'Documentation', desc: 'Platform & sync reference', to: '/docs' },
                    ].map((link) => (
                      <Link
                        key={link.to}
                        to={link.to}
                        onClick={() => setResourcesOpen(false)}
                        className="block rounded-xl px-3 py-2 hover:bg-[#F6F5F1] transition-colors"
                      >
                        <div className="text-[12.5px] font-semibold text-[#111315]">{link.label}</div>
                        <div className="text-[11px] text-[#5A5E66]">{link.desc}</div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to="/login"
              className="px-3.5 py-1.5 text-[13px] font-medium text-[#111315] hover:text-[#0F766E] transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="sd-gradient-bg inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.65)] hover:opacity-95 transition-opacity"
            >
              <span>Enter Studio</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            ref={mobileToggleRef}
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? 'landing-mobile-navigation' : undefined}
            className="md:hidden p-2 rounded-full text-[#111315] hover:bg-black/5 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
      {mobileOpen && (
        <motion.nav
          id="landing-mobile-navigation"
          aria-label="Mobile navigation"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8, pointerEvents: 'none' }}
          className="relative md:hidden mx-auto max-w-5xl mt-2 pointer-events-auto rounded-3xl bg-white/95 dark:bg-[#121216]/95 backdrop-blur-xl border border-[rgba(17,19,21,0.1)] dark:border-white/15 p-5 shadow-xl"
        >
          <div className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                className="text-left px-3 py-2 rounded-xl text-[15px] font-medium text-[#111315] dark:text-slate-100 hover:bg-black/[0.04] dark:hover:bg-white/10"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 mt-1 border-t border-[rgba(17,19,21,0.08)] dark:border-white/15 flex flex-col gap-2.5">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="w-full py-2.5 text-center rounded-full border border-[rgba(17,19,21,0.14)] dark:border-white/20 text-[14px] font-medium text-[#111315] dark:text-slate-100"
              >
                Sign In
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="w-full py-2.5 text-center rounded-full sd-gradient-bg text-[14px] font-medium text-white"
              >
                Enter Studio
              </Link>
            </div>
          </div>
        </motion.nav>
      )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
