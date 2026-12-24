import React from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Monitor, Moon, Sun } from 'lucide-react';
import { PageShell } from '../components/layout/PageShell';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { PersonalInfoCard } from '../components/profile/PersonalInfoCard';
import { CareerGoalsCard } from '../components/profile/CareerGoalsCard';
import { CPProfilesCard } from '../components/profile/CPProfilesCard';
import {
  LeetCodeStatsCard,
  CodeforcesStatsCard,
  CodeChefStatsCard,
  GithubStatsCard,
} from '../components/profile/PlatformStatsCard';
import { ProfileAchievementsCard } from '../components/profile/ProfileAchievementsCard';
import { SocialProfilesCard } from '../components/profile/SocialProfilesCard';
import { extractGithubHandle, useProfileStore } from '../store/profileStore';
import { useUIStore } from '../store/uiStore';
import { useLogout } from '../hooks/useLogout';
import { useDashboardData } from '../hooks/useDashboardData';
import { useUserStore } from '../store/userStore';
import { Icon } from '../components/shared/Icon';
import { getPublicProfile } from '../services/profileService';
import '../components/profile/ProfilePage.css';
import { DEFAULT_PROFILE, EMPTY_PLATFORM_STATE } from '../types/profile.types';
import { PUBLICATION_SECTIONS, type PublicPortfolioTheme, type PublicationSection } from '../services/publicationService';

interface ProfilePageProps {
  isPublicView?: boolean;
}

type ProfileTab = 'telemetry' | 'platforms' | 'identity';

const PROFILE_TABS: { id: ProfileTab; label: string; icon: string }[] = [
  { id: 'telemetry', label: 'Overview & Telemetry', icon: 'chart-bar' },
  { id: 'platforms', label: 'Platforms & Links', icon: 'code' },
  { id: 'identity', label: 'Identity, Goals & Preferences', icon: 'user' },
];

const THEME_OPTIONS: Array<{
  id: 'light' | 'dark' | 'system';
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'light', label: 'Light', icon: <Sun size={14} aria-hidden="true" /> },
  { id: 'dark', label: 'Dark', icon: <Moon size={14} aria-hidden="true" /> },
  { id: 'system', label: 'System', icon: <Monitor size={14} aria-hidden="true" /> },
];

function normalizeTabParam(raw: string | null): ProfileTab {
  if (raw === 'platforms' || raw === 'identity' || raw === 'telemetry') {
    return raw;
  }
  return 'telemetry';
}

const ProfilePage: React.FC<ProfilePageProps> = ({ isPublicView = false }) => {
  const { username } = useParams<{ username: string }>();
  const { logout, isLoggingOut } = useLogout('/');
  const {
    profile,
    leetcode,
    codeforces,
    codechef,
    github,
    statsLoading,
    achievements,
    achievementsLoading,
    syncState,
    syncMessage,
    syncProgressPercent,
    lastSyncedAt,
    isDirty,
    isSaving,
    saveError,
    loadError,
    isLoading: isProfileLoading,
    fetchProfile,
    fetchPlatformStats,
    fetchAchievements,
    saveProfile,
    updateField,
    addTechStack,
    removeTechStack,
    fetchAllPlatforms,
    populateFromDashboard,
  } = useProfileStore();

  const { data: dashboard, loading: dashLoading } = useDashboardData();
  const authUser = useUserStore((s) => s.user);
  const [publicProfile, setPublicProfile] = React.useState<any>(null);
  const [isPublicLoading, setIsPublicLoading] = React.useState(isPublicView);
  const [searchParams, setSearchParams] = useSearchParams();
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const activeTab = normalizeTabParam(searchParams.get('tab'));

  const selectTab = React.useCallback(
    (nextTab: ProfileTab) => {
      const next = new URLSearchParams(searchParams);
      next.set('tab', nextTab);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  React.useEffect(() => {
    if (isPublicView && username) {
      setIsPublicLoading(true);
      getPublicProfile(username)
        .then((res) => setPublicProfile(res.data.data))
        .catch((err) => console.error('Failed to load public profile:', err))
        .finally(() => setIsPublicLoading(false));
    } else if (!isPublicView) {
      fetchProfile();
      fetchPlatformStats();
      fetchAchievements();
    }
  }, [isPublicView, username, fetchProfile, fetchPlatformStats, fetchAchievements]);

  React.useEffect(() => {
    if (!isPublicView && dashboard?.platformStats) {
      populateFromDashboard(dashboard.platformStats, dashboard.githubStats);
    }
  }, [isPublicView, dashboard?.platformStats, dashboard?.githubStats, populateFromDashboard]);

  // Derived active values depending on view mode
  const activeProfile = React.useMemo(() => {
    if (isPublicView && publicProfile) {
      return {
        ...DEFAULT_PROFILE,
        fullName: publicProfile.identity?.displayName || publicProfile.username,
        avatarUrl: publicProfile.identity?.avatarUrl || '',
        bio: '',
        role: publicProfile.identity?.levelName || 'Engineer',
      };
    }
    return {
      ...profile,
      avatarUrl: profile.avatarUrl || authUser?.avatarUrl || '',
    };
  }, [isPublicView, publicProfile, profile, authUser?.avatarUrl]);

  const handleAvatarChange = React.useCallback(
    async (dataUrl: string) => {
      updateField('avatarUrl', dataUrl);
      await saveProfile();
    },
    [updateField, saveProfile]
  );

  const handleAvatarRemove = React.useCallback(async () => {
    updateField('avatarUrl', '');
    await saveProfile();
  }, [updateField, saveProfile]);

  const activeLeetcode = React.useMemo(() => {
    if (isPublicView && publicProfile) {
      const lc = publicProfile.dsa?.platformBreakdown?.find((p: any) => p.platform === 'leetcode');
      const state = EMPTY_PLATFORM_STATE<any>();
      if (lc) {
        state.data = { solvedProblem: lc.solved, contestRating: lc.rating || 0 };
      }
      return state;
    }
    return leetcode;
  }, [isPublicView, publicProfile, leetcode]);

  const activeCodeforces = React.useMemo(() => {
    if (isPublicView && publicProfile) {
      const cf = publicProfile.dsa?.platformBreakdown?.find((p: any) => p.platform === 'codeforces');
      const state = EMPTY_PLATFORM_STATE<any>();
      if (cf) {
        state.data = { totalSolved: cf.solved, maxRating: cf.rating || 0 };
      }
      return state;
    }
    return codeforces;
  }, [isPublicView, publicProfile, codeforces]);

  const activeCodechef = isPublicView ? EMPTY_PLATFORM_STATE<any>() : codechef;

  const activeGithub = React.useMemo(() => {
    if (isPublicView && publicProfile) {
      const gh = publicProfile.github;
      const state = EMPTY_PLATFORM_STATE<any>();
      if (gh && gh.isVerified) {
        state.data = { publicRepos: gh.verifiedProjectCount };
      }
      return state;
    }
    return github;
  }, [isPublicView, publicProfile, github]);

  // Coding problems solved total only (exclude GitHub repository count)
  const totalSolved = React.useMemo(() => {
    if (isPublicView && publicProfile) return publicProfile.dsa?.totalSolved || 0;
    let total = 0;
    if (activeLeetcode.data) total += activeLeetcode.data.solvedProblem || 0;
    if (activeCodeforces.data) total += activeCodeforces.data.totalSolved || 0;
    if (activeCodechef.data) total += activeCodechef.data.totalProblemsSolved || 0;
    return total;
  }, [isPublicView, publicProfile, activeLeetcode, activeCodeforces, activeCodechef]);

  const bestRating = React.useMemo(() => {
    if (isPublicView && publicProfile) return publicProfile.dsa?.bestContestRating || 0;
    const ratings: number[] = [];
    if (activeLeetcode.data?.contestRating) ratings.push(activeLeetcode.data.contestRating);
    if (activeCodeforces.data?.maxRating) ratings.push(activeCodeforces.data.maxRating);
    if (activeCodechef.data?.highestRating) ratings.push(activeCodechef.data.highestRating);
    return ratings.length > 0 ? Math.max(...ratings) : 0;
  }, [isPublicView, publicProfile, activeLeetcode, activeCodeforces, activeCodechef]);

  const currentStreak = isPublicView
    ? publicProfile?.consistency?.currentStreak || 0
    : dashboard?.streak ?? 0;

  const githubHandle = React.useMemo(
    () => extractGithubHandle(activeProfile.githubUrl),
    [activeProfile.githubUrl]
  );

  const hasConfiguredHandles = Boolean(
    activeProfile.leetcodeUsername?.trim() ||
      activeProfile.codeforcesUsername?.trim() ||
      activeProfile.codechefUsername?.trim() ||
      githubHandle
  );

  const handleCancel = () => {
    fetchProfile();
  };

  const hasAnyStats = Boolean(
    activeLeetcode.data ||
      activeCodeforces.data ||
      activeCodechef.data ||
      activeGithub.data ||
      (isPublicView && publicProfile)
  );
  const isLoading = isPublicView
    ? isPublicLoading
    : dashLoading ||
      statsLoading ||
      activeLeetcode.loading ||
      activeCodeforces.loading ||
      activeCodechef.loading ||
      activeGithub.loading ||
      isProfileLoading;

  const portfolioTheme: PublicPortfolioTheme = publicProfile?.settings?.theme ?? 'modern-dark';
  const portfolioSections =
    publicProfile?.sections ?? Object.fromEntries(PUBLICATION_SECTIONS.map((section) => [section, true]));
  const sectionOrder: PublicationSection[] =
    publicProfile?.settings?.sectionOrder?.length === PUBLICATION_SECTIONS.length
      ? publicProfile.settings.sectionOrder
      : [...PUBLICATION_SECTIONS];

  // Public view telemetry list (preserving public portfolio card order)
  const sortedPlatforms = React.useMemo(() => {
    const platforms = [
      {
        id: 'leetcode',
        solved: activeLeetcode.data?.solvedProblem || 0,
        component: (
          <LeetCodeStatsCard
            key="lc"
            state={activeLeetcode as any}
            username={activeLeetcode.data?.username || activeProfile.leetcodeUsername || 'user'}
            isPublicView={isPublicView}
          />
        ),
      },
      {
        id: 'codeforces',
        solved: activeCodeforces.data?.totalSolved || 0,
        component: (
          <CodeforcesStatsCard
            key="cf"
            state={activeCodeforces as any}
            username={activeCodeforces.data?.handle || activeProfile.codeforcesUsername || 'user'}
            isPublicView={isPublicView}
          />
        ),
      },
      {
        id: 'codechef',
        solved: activeCodechef.data?.totalProblemsSolved || 0,
        component: (
          <CodeChefStatsCard
            key="cc"
            state={activeCodechef as any}
            username={activeCodechef.data?.name || activeProfile.codechefUsername || 'user'}
            isPublicView={isPublicView}
          />
        ),
      },
      {
        id: 'github',
        solved: activeGithub.data?.publicRepos || 0,
        component: (
          <GithubStatsCard
            key="gh"
            state={activeGithub as any}
            username={activeGithub.data?.username || githubHandle || 'user'}
            isPublicView={isPublicView}
          />
        ),
      },
    ];

    const activePlats = platforms.filter((p) => {
      const state =
        p.id === 'leetcode'
          ? activeLeetcode
          : p.id === 'codeforces'
          ? activeCodeforces
          : p.id === 'codechef'
          ? activeCodechef
          : activeGithub;
      return state.data || state.loading;
    });

    return activePlats.sort((a, b) => a.solved - b.solved);
  }, [activeLeetcode, activeCodeforces, activeCodechef, activeGithub, activeProfile, githubHandle, isPublicView]);

  const renderPublicSection = (section: PublicationSection) => {
    if (portfolioSections[section] !== true) return null;
    if (section === 'streak') {
      return (
        <ProfileHeader
          key={section}
          fullName={activeProfile.fullName}
          bio={activeProfile.bio}
          avatarUrl={activeProfile.avatarUrl}
          totalSolved={totalSolved}
          currentStreak={currentStreak}
          bestRating={bestRating}
          isPublicView={true}
        />
      );
    }
    if (section === 'dsa') {
      return (
        <section key={section} aria-labelledby="public-dsa-heading" className="profile-public-section">
          <h3 id="public-dsa-heading">DSA telemetry</h3>
          <div className="platform-stats-grid">
            {sortedPlatforms.filter((platform) => platform.id !== 'github').map((platform) => platform.component)}
          </div>
        </section>
      );
    }
    if (section === 'github') {
      return (
        <section key={section} aria-labelledby="public-github-heading" className="profile-public-section">
          <h3 id="public-github-heading">GitHub telemetry</h3>
          <div className="platform-stats-grid">
            {sortedPlatforms.filter((platform) => platform.id === 'github').map((platform) => platform.component)}
          </div>
        </section>
      );
    }
    if (section === 'projects') {
      return (
        <section key={section} aria-labelledby="public-projects-heading" className="profile-card profile-public-section">
          <h3 id="public-projects-heading">Verified projects</h3>
          <p>
            {Array.isArray(publicProfile?.projects) ? publicProfile.projects.length : 0} verified projects are included
            in this portfolio.
          </p>
        </section>
      );
    }
    return (
      <section key={section} aria-labelledby="public-activity-heading" className="profile-card profile-public-section">
        <h3 id="public-activity-heading">Activity</h3>
        <p>
          {Array.isArray(publicProfile?.activityHeatmap?.weeks)
            ? publicProfile.activityHeatmap.weeks.filter((day: { count?: number }) => (day.count ?? 0) > 0).length
            : 0}{' '}
          active days are represented in the public snapshot.
        </p>
      </section>
    );
  };

  if (isPublicView && !publicProfile && !isPublicLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center text-slate-400 font-bold uppercase tracking-widest text-sm">
        Profile Not Found
      </div>
    );
  }

  const showStickySaveBar = !isPublicView && (isDirty || Boolean(saveError));

  return (
    <div
      className={`${
        isPublicView ? 'profile-page-container px-4 py-6 sm:px-8' : 'profile-page-container'
      } ${isPublicView ? `portfolio-theme-${portfolioTheme}` : ''}`}
      style={isPublicView && isPublicLoading ? { visibility: 'hidden' } : undefined}
      aria-busy={isPublicView ? isPublicLoading : undefined}
    >
      <div className="profile-page-glow" />

      <PageShell
        title={isPublicView ? 'Verified Proof-of-Work' : 'Engineering Profile'}
        subtitle={
          isPublicView
            ? 'Immutable activity metrics & telemetry'
            : 'Manage your engineering identity, connected platforms, and verified achievements'
        }
        status={!isPublicView && loadError && !isProfileLoading ? 'error' : 'success'}
        error={!isPublicView && loadError && !isProfileLoading ? loadError : null}
        onRetry={
          !isPublicView && loadError
            ? () => {
                void fetchProfile();
                void fetchPlatformStats();
                void fetchAchievements();
              }
            : undefined
        }
      >
        <div
          className={`mx-auto w-full max-w-[1000px] profile-content-wrapper ${
            showStickySaveBar ? 'profile-content-wrapper--dirty' : ''
          }`}
        >
          {isPublicView ? (
            <div className="flex flex-col gap-8">{sectionOrder.map(renderPublicSection)}</div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* ─── 1. Hero Header ───────────────────────────────────────── */}
              <ProfileHeader
                fullName={activeProfile.fullName}
                bio={activeProfile.bio}
                avatarUrl={activeProfile.avatarUrl}
                targetRole={activeProfile.role}
                totalSolved={totalSolved}
                currentStreak={currentStreak}
                bestRating={bestRating}
                isPublicView={false}
                syncState={syncState}
                syncProgressPercent={syncProgressPercent}
                lastSyncedAt={lastSyncedAt}
                onSyncAll={fetchAllPlatforms}
                onAvatarChange={handleAvatarChange}
                onAvatarRemove={handleAvatarRemove}
              />

              {/* ─── 2. Segmented Tab Bar ─────────────────────────────────── */}
              <nav
                aria-label="Profile sections"
                role="tablist"
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.03] p-1.5 backdrop-blur-sm"
              >
                {PROFILE_TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => selectTab(tab.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                        isActive
                          ? 'bg-slate-900 text-white shadow-sm dark:bg-teal-600 dark:text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon name={tab.icon} size={14} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* ─── 3. Tab 1: Overview & Telemetry ──────────────────────── */}
              {activeTab === 'telemetry' && (
                <div className="flex flex-col gap-6">
                  {hasConfiguredHandles || hasAnyStats || isLoading ? (
                    <section aria-labelledby="connected-platforms-heading">
                      <div className="flex items-center justify-between mb-3 px-1">
                        <h3
                          id="connected-platforms-heading"
                          className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2"
                        >
                          <Icon name="chart-bar" size={14} />
                          Connected Platforms
                        </h3>
                        <button
                          type="button"
                          onClick={() => selectTab('platforms')}
                          className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                        >
                          Edit Handles
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <LeetCodeStatsCard
                          state={activeLeetcode as any}
                          username={activeLeetcode.data?.username || activeProfile.leetcodeUsername || ''}
                          configuredUsername={activeProfile.leetcodeUsername}
                          onSyncAll={fetchAllPlatforms}
                        />
                        <CodeforcesStatsCard
                          state={activeCodeforces as any}
                          username={activeCodeforces.data?.handle || activeProfile.codeforcesUsername || ''}
                          configuredUsername={activeProfile.codeforcesUsername}
                          onSyncAll={fetchAllPlatforms}
                        />
                        <CodeChefStatsCard
                          state={activeCodechef as any}
                          username={activeCodechef.data?.name || activeProfile.codechefUsername || ''}
                          configuredUsername={activeProfile.codechefUsername}
                          onSyncAll={fetchAllPlatforms}
                        />
                        <GithubStatsCard
                          state={activeGithub as any}
                          username={activeGithub.data?.username || githubHandle || ''}
                          configuredUsername={githubHandle}
                          onSyncAll={fetchAllPlatforms}
                        />
                      </div>
                    </section>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-slate-50/70 dark:bg-white/[0.03] rounded-3xl border border-dashed border-slate-200 dark:border-white/10">
                      <Icon name="code" size={28} className="text-slate-400 mb-3" />
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        No coding platforms connected yet
                      </h3>
                      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                        Add your LeetCode, Codeforces, CodeChef, or GitHub handle to sync live problem stats and rating telemetry.
                      </p>
                      <button
                        type="button"
                        onClick={() => selectTab('platforms')}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:opacity-90 transition-opacity"
                      >
                        <Icon name="plus" size={14} />
                        Connect Platforms
                      </button>
                    </div>
                  )}

                  <ProfileAchievementsCard
                    unlocked={achievements.unlocked}
                    available={achievements.available}
                    isLoading={achievementsLoading}
                  />
                </div>
              )}

              {/* ─── 4. Tab 2: Platforms & Links ─────────────────────────── */}
              {activeTab === 'platforms' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  <CPProfilesCard
                    profile={activeProfile}
                    leetcode={activeLeetcode as any}
                    codeforces={activeCodeforces as any}
                    codechef={activeCodechef as any}
                    onUpdate={updateField}
                    onFetchAll={fetchAllPlatforms}
                    syncState={syncState}
                    syncMessage={syncMessage}
                    lastSyncedAt={lastSyncedAt}
                  />
                  <SocialProfilesCard profile={activeProfile} onUpdate={updateField} />
                </div>
              )}

              {/* ─── 5. Tab 3: Identity, Goals & Preferences ─────────────── */}
              {activeTab === 'identity' && (
                <div className="flex flex-col gap-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    <PersonalInfoCard profile={activeProfile} onUpdate={updateField} />
                    <CareerGoalsCard
                      profile={activeProfile}
                      onUpdate={updateField}
                      onAddTech={addTechStack}
                      onRemoveTech={removeTechStack}
                    />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                    {/* Appearance Card synced with useUIStore */}
                    <section
                      aria-labelledby="appearance-preferences-heading"
                      className="profile-card flex flex-col justify-between gap-4 p-6"
                    >
                      <div>
                        <h3
                          id="appearance-preferences-heading"
                          className="text-sm font-extrabold text-slate-900 dark:text-slate-100"
                        >
                          Appearance
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Choose Light, Dark, or match your device setting. Saved locally in this browser.
                        </p>
                      </div>
                      <div
                        role="group"
                        aria-label="Theme preference"
                        className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] p-1.5 self-start"
                      >
                        {THEME_OPTIONS.map((option) => {
                          const active = theme === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setTheme(option.id)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                                active
                                  ? 'bg-white text-teal-700 shadow-2xs border border-teal-200/80 dark:bg-teal-600 dark:text-white dark:border-teal-500'
                                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white border border-transparent'
                              }`}
                            >
                              {option.icon}
                              <span>{option.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {/* Clean non-floating Account & Session Card */}
                    <section
                      aria-labelledby="account-session-heading"
                      className="profile-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6"
                    >
                      <div>
                        <h3
                          id="account-session-heading"
                          className="text-sm font-extrabold text-slate-900 dark:text-slate-100"
                        >
                          Account &amp; Session
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Sign out of your active DevTrack session on this device.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={logout}
                        disabled={isLoggingOut}
                        aria-busy={isLoggingOut}
                        aria-label={isLoggingOut ? 'Signing out' : 'Sign Out'}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 disabled:opacity-50 disabled:cursor-wait transition-colors shrink-0"
                      >
                        <Icon name="log-out" size={15} />
                        <span>{isLoggingOut ? 'Signing out…' : 'Sign Out'}</span>
                      </button>
                    </section>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ─── 6. Unsaved Changes Sticky Bar (Conditional Only) ────────── */}
        <AnimatePresence>
          {showStickySaveBar && (
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[720px] rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-slate-900/95 px-5 py-3.5 shadow-xl backdrop-blur-md"
            >
              {saveError && (
                <p role="alert" className="mb-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {saveError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span>{isDirty ? 'You have unsaved profile changes' : 'Unable to save changes'}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  {isDirty && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={isSaving}
                      className="rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 disabled:opacity-50 transition-colors"
                    >
                      Discard
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={saveProfile}
                    disabled={!isDirty || isSaving}
                    className="rounded-xl bg-slate-900 dark:bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40 transition-opacity"
                  >
                    {isSaving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </PageShell>
    </div>
  );
};

export default ProfilePage;
