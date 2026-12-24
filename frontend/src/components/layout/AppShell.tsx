// AppShell — Premium Engineering OS layout matching Design.pdf exactly
// Dark navy sidebar (88px collapsed / 260px expanded) + 72px sticky topbar

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { UserButton } from '@clerk/clerk-react';
import { dark } from '@clerk/themes';
import { useIsDarkMode } from '../../hooks/useIsDarkMode';
import {
  LayoutDashboard,
  FolderKanban,
  UserRound,
  Shield,
  ChevronLeft,
  ChevronRight,
  Menu,
  Search,
  Sparkles,
  X,
  TrendingUp,
  FileText,
} from 'lucide-react';
import { BrandMark } from '../landing/BrandMark';
import { GlobalCopilotDrawer } from '../../features/readiness/components/GlobalCopilotDrawer';
import { useDialogFocus } from '../ui/useDialogFocus';
import { cn } from '../../lib/design-system/tokens.css';
import { useSseConnectionState } from '../../hooks/useSse';
import { useUIStore } from '../../store/uiStore';
import { NotificationBell } from '../../features/notifications/NotificationBell';
import { NotificationDrawer } from '../../features/notifications/NotificationDrawer';
import { ThemeToggle } from '../shared/ThemeToggle';
import { isFeatureEnabled } from '../../lib/feature-flags';
import { useUserStore } from '../../store/userStore';
import { useProfileStore } from '../../store/profileStore';
import { UserAvatar } from '../shared/UserAvatar';
import { OnboardingModal } from '../../features/onboarding';
import { useSyncIntelligence } from '../../runtime-intelligence/useSyncIntelligence';
import { NetworkStatusIndicator } from '../../features/realtime/components/NetworkStatusIndicator';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

const coreNav: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/dashboard' },
  { id: 'pluto', label: 'Pluto', icon: <Sparkles size={20} />, path: '/pluto' },
  { id: 'projects', label: 'Projects', icon: <FolderKanban size={20} />, path: '/projects' },
  { id: 'resume', label: 'Resume', icon: <FileText size={20} />, path: '/resume' },
  { id: 'readiness', label: 'Readiness', icon: <TrendingUp size={20} />, path: '/readiness' },
  { id: 'profile', label: 'Profile', icon: <UserRound size={20} />, path: '/profile' },
];

export const AppShell = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { connectionStatus: connectionState } = useSseConnectionState();

  // Mount the Runtime Intelligence Engine synchronizer
  useSyncIntelligence();

  const toggleSearch = useUIStore((s) => s.toggleSearch);
  const isDark = useIsDarkMode();
  const user = useUserStore((s) => s.user);
  const profileName = useProfileStore((s) => s.profile.fullName);
  const profileAvatar = useProfileStore((s) => s.profile.avatarUrl);
  const displayName = profileName?.trim() || user?.displayName || user?.username || 'Developer';
  const avatarUrl = (profileAvatar || user?.avatarUrl || '').trim() || null;

  const navItems = [
    ...coreNav,
    ...(isFeatureEnabled('admin_panel') && user?.role === 'admin'
      ? [{ id: 'admin', label: 'Admin', icon: <Shield size={20} />, path: '/admin' } as NavItem]
      : []),
  ];

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandOpen(true);
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const sidebarWidth = collapsed ? 'w-[5.25rem]' : 'w-[14.5rem]';
  const mainMargin = collapsed ? 'md:ml-[5.25rem]' : 'md:ml-[14.5rem]';

  return (
    <div className="min-h-screen max-w-full overflow-x-clip bg-[#F6F5F1] dark:bg-[#0B0E11] text-[#111315] dark:text-[#F3F5F7] flex transition-colors duration-300">
      {/* ─── DESKTOP SIDEBAR ─── */}
      <aside
        className={cn(
          'hidden md:flex flex-col fixed left-0 top-0 h-screen z-40',
          'bg-white/80 dark:bg-[#0F141A]/95 backdrop-blur-2xl border-r border-[rgba(17,19,21,0.08)] dark:border-white/10 transition-all duration-300 ease-out shadow-sm',
          sidebarWidth
        )}
      >
        {/* Logo */}
        <div className={cn('h-[72px] flex items-center border-b border-[rgba(17,19,21,0.08)] dark:border-white/10', collapsed ? 'px-0 justify-center' : 'px-5')}>
          <Link to="/dashboard" className="flex items-center gap-2.5 min-w-0 text-[#111315] dark:text-[#F3F5F7]">
            <BrandMark size={28} />
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-[14px] tracking-tight text-[#111315] dark:text-[#F3F5F7] leading-none">DevTrack</span>
                <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#34D399] mt-1">
                  <span className="dark:hidden">Studio Daylight</span>
                  <span className="hidden dark:inline">Studio Obsidian</span>
                </span>
              </div>
            )}
          </Link>
        </div>

        {/* Section label */}
        {!collapsed && (
          <div className="px-5 pt-6 pb-2">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#8C98A8]">Workspace Flow</span>
          </div>
        )}

        {/* Nav items */}
        <nav className={cn('flex-1 px-2.5 space-y-1 mt-3', collapsed && 'pt-4')} aria-label="Main">
          {navItems.map((item) => (
            <SidebarNavLink
              key={item.id}
              item={item}
              collapsed={collapsed}
              active={location.pathname.startsWith(item.path)}
            />
          ))}
        </nav>

        {/* Profile dock */}
        <div className="px-2.5 pb-4 pt-2 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            aria-label={`Open profile for ${displayName}`}
            className={cn(
              'w-full flex items-center rounded-xl hover:bg-[#F6F5F1] dark:hover:bg-[#1B222A] border border-transparent hover:border-[rgba(17,19,21,0.08)] dark:hover:border-white/12 transition-all duration-300',
              collapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-2'
            )}
          >
            <UserAvatar
              src={avatarUrl}
              name={displayName}
              size="sm"
              shape="rounded"
              className="border border-[rgba(17,19,21,0.1)] dark:border-white/12 shadow-2xs"
            />
            {!collapsed && (
              <div className="text-left min-w-0">
                <p className="text-xs font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">{displayName}</p>
                <p className="text-[10px] font-medium text-[#5A5E66] dark:text-[#A6B0BD]">Engineering Studio</p>
              </div>
            )}
          </button>
        </div>

        {/* Collapse toggle */}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.12)] dark:border-white/15 shadow-sm flex items-center justify-center text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7] hover:border-[#0F766E]/40 dark:hover:border-[#34D399]/40 transition-all duration-200"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        </button>
      </aside>

      {/* ─── MOBILE SIDEBAR OVERLAY ─── */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed left-0 top-0 h-full w-[260px] bg-white dark:bg-[#0D0D11] border-r border-[rgba(17,19,21,0.08)] dark:border-zinc-800/80 z-50 md:hidden shadow-2xl"
            >
              <div className="h-[72px] flex items-center justify-between px-5 border-b border-[rgba(17,19,21,0.07)] dark:border-zinc-800/80">
                <div className="flex items-center gap-2.5 text-[#111315] dark:text-white">
                  <BrandMark size={28} />
                  <span className="font-bold text-[15px] text-[#111315] dark:text-zinc-100">DevTrack</span>
                </div>
                <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-1.5 text-zinc-400 hover:text-[#111827] dark:hover:text-zinc-200">
                  <X size={20} />
                </button>
              </div>
              <nav className="p-2.5 space-y-1 mt-2 flex-1">
                {navItems.map((item) => (
                  <SidebarNavLink
                    key={item.id}
                    item={item}
                    collapsed={false}
                    active={location.pathname.startsWith(item.path)}
                  />
                ))}
              </nav>
              <div className="p-2.5 border-t border-[rgba(17,19,21,0.07)] dark:border-zinc-800/80">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/profile');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F6F5F1] dark:hover:bg-zinc-800/60"
                >
                  <UserAvatar src={avatarUrl} name={displayName} size="sm" shape="rounded" />
                  <div className="text-left min-w-0">
                    <p className="text-xs font-semibold text-[#111315] dark:text-zinc-100 truncate">{displayName}</p>
                    <p className="text-[10px] font-medium text-[#5A5E66] dark:text-zinc-400">Engineering Studio</p>
                  </div>
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ─── MAIN CONTENT AREA ─── */}
      <main className={cn('flex-1 min-w-0 max-w-full overflow-x-clip min-h-screen flex flex-col transition-all duration-300', mainMargin)}>
        {/* ─── TOPBAR (72px sticky with refined center layer) ─── */}
        <header className="sticky top-0 z-30 h-[72px] bg-gradient-to-b from-[#F6F5F1] to-[#F6F5F1]/90 dark:from-[#0B0E11] dark:to-[#0B0E11]/92 backdrop-blur-2xl border-b border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-sm flex items-center transition-colors duration-300">
          <div className="w-full max-w-[1440px] mx-auto px-4 md:px-8 flex items-center justify-between gap-4">
            {/* Mobile menu button */}
            <div className="flex items-center gap-2 md:hidden">
              <button
                type="button"
                className="p-2 text-zinc-500 hover:text-slate-800 dark:text-[#A6B0BD] dark:hover:text-[#F3F5F7] transition-colors"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu size={20} />
              </button>
            </div>

            {/* Central Unified Grouped Action Command Layer */}
            <div className="flex-1 min-w-0 flex items-center justify-center max-w-4xl mx-auto w-full gap-2 sm:gap-4">
              {/* Search Command Bar */}
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="flex items-center gap-2.5 flex-1 min-w-0 max-w-lg px-3 sm:px-4 py-2 rounded-full border border-[rgba(17,19,21,0.1)] dark:border-white/12 bg-white/90 dark:bg-[#14191F] text-[#5A5E66] dark:text-[#A6B0BD] text-sm hover:border-[#0F766E]/40 dark:hover:border-[#34D399]/40 focus:outline focus:outline-2 focus:outline-[#0F766E]/40 hover:bg-[#0F766E]/5 dark:hover:bg-[#1B222A] transition-all duration-300 shadow-sm group"
              >
                <Search size={14} className="shrink-0 text-[#5A5E66] dark:text-[#8C98A8] group-hover:text-[#0F766E] dark:group-hover:text-[#34D399] transition-colors" />
                <span className="truncate text-[12px] font-medium text-[#5A5E66] dark:text-[#D5DCE4] tracking-tight">Jump to concept, project, or sprint…</span>
                <kbd className="hidden sm:flex ml-auto shrink-0 text-[9px] px-1.5 py-0.5 rounded-[5px] bg-[#F6F5F1] dark:bg-[#1B222A] border border-[rgba(17,19,21,0.09)] dark:border-white/12 text-[#5A5E66] dark:text-[#A6B0BD] font-mono tracking-widest items-center justify-center">⌘K</kbd>
              </button>

              {/* Realtime Status Dot */}
              <div className="hidden sm:flex shrink-0 items-center border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-[#14191F] rounded-full px-3 py-1.5 shadow-sm">
                <NetworkStatusIndicator status={connectionState} />
              </div>

              {/* Theme Toggle */}
              <div className="shrink-0">
                <ThemeToggle />
              </div>

              {/* Notifications */}
              <div className="shrink-0 border border-slate-200/80 dark:border-white/12 bg-white/80 dark:bg-[#14191F] rounded-full p-1.5 shadow-sm flex items-center justify-center">
                <NotificationBell onClick={() => setNotificationsOpen(true)} />
              </div>

              {/* Profile Mini Cluster (Clerk UserButton) */}
              <div className="hidden md:flex items-center ml-2">
                <UserButton
                  afterSignOutUrl="/login"
                  appearance={{
                    ...(isDark
                      ? {
                          baseTheme: dark,
                          variables: {
                            colorBackground: '#14191F',
                            colorInputBackground: '#1B222A',
                            colorText: '#F3F5F7',
                            colorTextSecondary: '#A6B0BD',
                            colorPrimary: '#34D399',
                            colorNeutral: '#F3F5F7',
                          },
                        }
                      : {}),
                    elements: {
                      userButtonAvatarBox:
                        'w-8 h-8 rounded-full border border-slate-200 dark:border-zinc-700 shadow-sm',
                      ...(isDark
                        ? {
                            userButtonPopoverCard:
                              'bg-[#121216] border border-white/10 shadow-2xl',
                            userButtonPopoverMain: 'bg-[#121216]',
                            userButtonPopoverActions: 'bg-[#121216]',
                            userButtonPopoverFooter:
                              'bg-[#0D0D11] border-t border-white/10',
                            userButtonPopoverActionButton:
                              'text-slate-200 hover:bg-white/[0.06] hover:text-white',
                            userButtonPopoverActionButtonText: 'text-slate-200',
                            userButtonPopoverActionButtonIcon: 'text-slate-400',
                            userPreviewMainIdentifier: 'text-slate-100',
                            userPreviewSecondaryIdentifier: 'text-slate-400',
                          }
                        : {}),
                    },
                  }}
                  userProfileProps={{
                    appearance: isDark
                      ? {
                          baseTheme: dark,
                          variables: {
                            colorBackground: '#121216',
                            colorInputBackground: '#18181D',
                            colorText: '#F8FAFC',
                            colorTextSecondary: '#94A3B8',
                            colorPrimary: '#10B981',
                          },
                        }
                      : undefined,
                  }}
                />
              </div>
            </div>
          </div>
        </header>

        {/* ─── PAGE CONTENT ─── */}
        <div className="flex-1 overflow-x-clip pb-20 md:pb-0">
          <div className="max-w-[1440px] mx-auto px-4 md:px-10 lg:px-14 py-8 md:py-10">
            <Outlet />
          </div>
        </div>
      </main>
      <GlobalCopilotDrawer />

      {/* ─── MOBILE BOTTOM NAVIGATION (Premium Glassmorphic) ─── */}
      <nav 
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/85 dark:bg-[#0D0D11]/90 backdrop-blur-2xl border-t border-[rgba(17,19,21,0.08)] dark:border-zinc-800/80 px-2 py-2 flex justify-around items-center shadow-[0_-4px_24px_rgba(15,118,110,0.06)]"
        aria-label="Mobile Navigation"
      >
        {coreNav.map((item) => {
          const active = location.pathname.startsWith(item.path);
          return (
            <Link
              key={item.id}
              to={item.path}
              className={cn(
                "flex flex-col items-center gap-1.5 py-1 px-2 sm:px-3.5 min-w-0 rounded-xl transition-all duration-300 relative",
                active ? "text-[#0F766E] dark:text-[#10B981]" : "text-slate-400 hover:text-slate-600"
              )}
            >
              {active && (
                <motion.div
                  layoutId="mobile-nav-active"
                  className="absolute inset-0 bg-[#0F766E]/10 rounded-xl"
                  transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                />
              )}
              <span className={cn("transition-transform duration-300 relative z-10 shrink-0", active && "scale-110 text-[#0F766E] dark:text-[#10B981]")}>
                {item.icon}
              </span>
              <span className="text-[9px] font-bold tracking-tight relative z-10 leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* ─── COMMAND PALETTE ─── */}
      <AnimatePresence>
        {commandOpen && (
          <CommandPalette
            items={navItems}
            onClose={() => setCommandOpen(false)}
            onNavigate={(path) => {
              navigate(path);
              setCommandOpen(false);
            }}
            onSearch={toggleSearch}
          />
        )}
      </AnimatePresence>

      <NotificationDrawer open={notificationsOpen} onClose={() => setNotificationsOpen(false)} />
      <OnboardingModal />
    </div>
  );
};

/* ─── Sidebar Nav Link ─── */
function SidebarNavLink({
  item,
  collapsed,
  active,
}: {
  item: NavItem;
  collapsed: boolean;
  active: boolean;
}) {
  return (
      <Link
        to={item.path}
        className={cn(
          'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 group',
          active
            ? 'bg-[#0F766E]/10 dark:bg-[#10B981]/16 text-[#0F766E] dark:text-[#34D399] font-semibold'
            : 'text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7] hover:bg-[#F6F5F1] dark:hover:bg-[#1B222A]',
          collapsed && 'justify-center px-0 mx-1'
        )}
      >
        {/* Active indicator bar */}
        {active && (
          <motion.div
            layoutId="sidebar-active"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-[#0F766E] dark:bg-[#34D399]"
            transition={{ type: 'spring', damping: 30, stiffness: 500 }}
          />
        )}
        <span className={cn(active ? 'text-[#0F766E] dark:text-[#34D399]' : 'text-[#5A5E66]/80 dark:text-[#8C98A8] group-hover:dark:text-[#F3F5F7] group-hover:scale-110', 'transition-all duration-300')}>{item.icon}</span>
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
  );
}

/* ─── Command Palette ─── */
function CommandPalette({
  items,
  onClose,
  onNavigate,
  onSearch,
}: {
  items: NavItem[];
  onClose: () => void;
  onNavigate: (path: string) => void;
  onSearch: () => void;
}) {
  const dialogRef = useDialogFocus<HTMLDivElement>(onClose);
  const [query, setQuery] = useState('');
  const filtered = query
    ? items.filter((i) => i.label.toLowerCase().includes(query.toLowerCase()))
    : items;

  return (
    <motion.div
      ref={dialogRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/15 backdrop-blur-md flex items-start justify-center pt-[16vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      tabIndex={-1}
    >
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16, scale: 0.97 }}
        transition={{ type: 'spring', damping: 30, stiffness: 400 }}
        className="w-full max-w-lg bg-white/95 dark:bg-[#121216]/95 backdrop-blur-2xl border border-zinc-200/80 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 p-4 border-b border-zinc-100 dark:border-white/10">
          <Search size={18} className="text-[#0F766E] dark:text-[#10B981] shrink-0" />
          <input
            data-dialog-initial-focus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Where do you want to go?"
            className="flex-1 bg-transparent outline-none text-sm text-[#111827] dark:text-slate-100 placeholder:text-zinc-400 dark:placeholder:text-slate-500 font-medium !border-0 !shadow-none"
          />
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="p-2 max-h-72 overflow-y-auto">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.path)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-600 dark:text-slate-300 hover:text-[#111827] dark:hover:text-white hover:bg-[#F6F5F1] dark:hover:bg-white/[0.06] transition-colors"
            >
              {item.icon}
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="py-6 text-center text-sm text-zinc-500 dark:text-slate-400">No matches</p>
          )}
        </div>
        <div className="px-4 py-3 border-t border-zinc-100 dark:border-white/10 text-xs text-zinc-500 dark:text-slate-400 bg-zinc-50/50 dark:bg-white/[0.03]">
          <button type="button" onClick={onSearch} className="hover:text-[#0F766E] dark:hover:text-[#10B981] font-semibold transition-colors">
            Advanced search
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default AppShell;
