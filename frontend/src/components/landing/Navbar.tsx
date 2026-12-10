import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrandMark } from './BrandMark';
import { ThemeToggle } from '../shared/ThemeToggle';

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
  const navigate = useNavigate();
  const location = useLocation();
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close drawer on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (mobileOpen && drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setMobileOpen(false);
      }
    };
    if (mobileOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [mobileOpen]);

  const handleNavClick = useCallback((item: NavItem) => {
    setMobileOpen(false);
    if (item.hashId) {
      if (location.pathname !== '/') {
        navigate('/');
        setTimeout(() => {
          document.getElementById(item.hashId!)?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById(item.hashId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    navigate(item.to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname, navigate]);

  return (
    <header className="fixed top-4 inset-x-0 z-50 px-4 sm:px-6 pointer-events-none">
      <motion.nav
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-5xl pointer-events-auto"
      >
        <motion.div
          className={`flex items-center justify-between gap-4 h-14 px-4 sm:px-6 rounded-full border transition-all duration-500 ${
            scrolled
              ? 'bg-white/92 dark:bg-[#14191F]/92 border-[rgba(17,19,21,0.12)] dark:border-white/10 shadow-[0_14px_40px_-18px_rgba(17,19,21,0.16)] dark:shadow-[0_14px_40px_-18px_rgba(0,0,0,0.4)] backdrop-blur-xl'
              : 'bg-white/80 dark:bg-[#14191F]/80 border-[rgba(17,19,21,0.08)] dark:border-white/5 shadow-[0_8px_24px_-16px_rgba(17,19,21,0.08)] dark:shadow-[0_8px_24px_-16px_rgba(0,0,0,0.2)] backdrop-blur-md'
          }`}
        >
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-[#111315] dark:text-[#F3F5F7] hover:opacity-85 transition-opacity"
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
                  className={`text-[13px] font-medium tracking-[-0.01em] transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0F766E] dark:text-[#34D399]'
                      : 'text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/login"
              className="px-3.5 py-1.5 text-[13px] font-medium text-[#111315] dark:text-[#F3F5F7] hover:text-[#0F766E] dark:hover:text-[#34D399] transition-colors"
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

          <motion.button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-full text-[#111315] dark:text-[#F3F5F7] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            whileTap={{ scale: 0.9 }}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </motion.button>
        </motion.div>

        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="fixed inset-0 bg-black/30 dark:bg-black/60 z-[50]"
                onClick={() => setMobileOpen(false)}
              />
              <motion.div
                ref={drawerRef}
                initial={{ opacity: 0, height: 0, y: -10 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="md:hidden mx-auto max-w-5xl mt-2 pointer-events-auto rounded-3xl bg-white/95 dark:bg-[#121216]/95 backdrop-blur-xl border border-[rgba(17,19,21,0.1)] dark:border-white/10 p-5 shadow-xl z-[51]"
              >
              <div className="flex flex-col gap-3">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className="text-left px-3 py-2 rounded-xl text-[15px] font-medium text-[#111315] dark:text-[#F3F5F7] hover:bg-black/[0.04] dark:hover:bg-white/5"
                  >
                    {item.label}
                  </button>
                ))}
                <div className="pt-3 mt-1 border-t border-[rgba(17,19,21,0.08)] dark:border-white/10 flex flex-col gap-2.5">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 text-center rounded-full border border-[rgba(17,19,21,0.14)] dark:border-white/15 text-[14px] font-medium text-[#111315] dark:text-[#F3F5F7]"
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
            </motion.div>
            </>
          )}
        </AnimatePresence>
      </motion.nav>
    </header>
  );
};

export default Navbar;