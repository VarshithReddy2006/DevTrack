import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  Compass,
  Loader2,
  Timer,
} from 'lucide-react';
import { useOnboarding } from '../../../hooks/useOnboarding';
import { useUIStore } from '../../../store/uiStore';
import { connectPlatform } from '../../../services/profileService';
import { BrandMark } from '../../../components/landing/BrandMark';
import leetcodeLogo from '../../../assets/logos/LeetCode.png';
import codeforcesLogo from '../../../assets/logos/Codeforces.png';
import githubLogo from '../../../assets/logos/github.png';

type PlatformKey = 'leetcode' | 'codeforces' | 'github';
type LinkStatus = 'idle' | 'syncing' | 'connected';

interface StepMeta {
  id: string;
  label: string;
}

const STEPS: StepMeta[] = [
  { id: 'welcome', label: 'Focus' },
  { id: 'connect', label: 'Profiles' },
  { id: 'personalize', label: 'Ready' },
];

const TRACK_OPTIONS = [
  { id: 'dsa', label: 'DSA & Contests', hint: 'Weekly rounds & problem streaks' },
  { id: 'system-design', label: 'System Design & CS', hint: 'Concept spine & architecture' },
  { id: 'dev', label: 'Project Builds', hint: 'Shipped repos & sprint tasks' },
  { id: 'fullstack', label: 'Full-Stack Prep', hint: 'End-to-end interview readiness' },
] as const;

const FOCUS_TARGETS = ['1h', '2h', '4h', '6h'] as const;

const PLATFORM_ITEMS: Array<{
  key: PlatformKey;
  name: string;
  placeholder: string;
  logo: string;
  invertInDark?: boolean;
}> = [
  {
    key: 'leetcode',
    name: 'LeetCode',
    placeholder: 'LeetCode username',
    logo: leetcodeLogo,
  },
  {
    key: 'codeforces',
    name: 'Codeforces',
    placeholder: 'Codeforces handle',
    logo: codeforcesLogo,
  },
  {
    key: 'github',
    name: 'GitHub',
    placeholder: 'GitHub username',
    logo: githubLogo,
    invertInDark: true,
  },
];

export const OnboardingModal: React.FC = () => {
  const { progress, isLoading, completeStep, completeOnboarding } = useOnboarding();
  const addToast = useUIStore((s) => s.addToast);

  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const initializedRef = useRef(false);

  const [focusTarget, setFocusTarget] = useState<string>('dsa');
  const [focusGoal, setFocusGoal] = useState<string>('2h');

  const [handles, setHandles] = useState<Record<PlatformKey, string>>({
    leetcode: '',
    codeforces: '',
    github: '',
  });
  const [statuses, setStatuses] = useState<Record<PlatformKey, LinkStatus>>({
    leetcode: 'idle',
    codeforces: 'idle',
    github: 'idle',
  });

  useEffect(() => {
    if (progress && !progress.isCompleted) {
      setIsOpen(true);
      if (!initializedRef.current) {
        initializedRef.current = true;
        const firstIncomplete = progress.steps.findIndex((s) => !s.completed && !s.skipped);
        if (firstIncomplete !== -1) {
          setCurrentStepIdx(Math.min(firstIncomplete, STEPS.length - 1));
        }
      }
    } else {
      initializedRef.current = false;
      setIsOpen(false);
    }
  }, [progress]);

  if (isLoading || !progress || !isOpen) return null;

  const handleNext = () => {
    const currentStepId = STEPS[currentStepIdx].id;
    completeStep(currentStepId);

    if (currentStepIdx < STEPS.length - 1) {
      setCurrentStepIdx((prev) => prev + 1);
      return;
    }

    completeOnboarding();
    setIsOpen(false);
    addToast({
      type: 'success',
      title: 'Workspace Ready',
      message: 'Welcome to DevTrack! Your Engineering Studio is ready.',
      duration: 3500,
    });
  };

  const handleSkip = () => {
    completeOnboarding();
    setIsOpen(false);
    addToast({
      type: 'info',
      title: 'Setup Skipped',
      message: 'You can connect coding profiles anytime from your Profile page.',
      duration: 3000,
    });
  };

  const handleConnectPlatform = async (platform: PlatformKey) => {
    const username = handles[platform].trim();
    if (!username || statuses[platform] === 'syncing') return;

    setStatuses((prev) => ({ ...prev, [platform]: 'syncing' }));
    try {
      await connectPlatform(platform, username);
      setStatuses((prev) => ({ ...prev, [platform]: 'connected' }));
      addToast({
        type: 'success',
        title: 'Profile Linked',
        message: `Connected ${username} on ${platform}.`,
      });
    } catch {
      setStatuses((prev) => ({ ...prev, [platform]: 'idle' }));
      addToast({
        type: 'error',
        title: 'Could not link right now',
        message: 'You can continue setup and link this handle later in Profile.',
      });
    }
  };

  const linkedCount = Object.values(statuses).filter((s) => s === 'connected').length;
  const selectedTrackLabel =
    TRACK_OPTIONS.find((t) => t.id === focusTarget)?.label ?? 'DSA & Contests';

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-md p-2.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-step-title"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 16 }}
          transition={{ type: 'spring', damping: 28, stiffness: 280 }}
          className="w-full max-w-xl max-h-[90dvh] flex flex-col rounded-[28px] bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.1)] dark:border-white/12 shadow-[0_24px_80px_rgba(0,0,0,0.28)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_28px_80px_rgba(0,0,0,0.7)] overflow-hidden"
        >
          {/* Compact Top Header + 3-Step Horizontal Progress */}
          <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-[rgba(17,19,21,0.08)] dark:border-white/10 bg-[#F6F5F1]/70 dark:bg-[#0F141A] shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size={26} />
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-[#111315] dark:text-[#F3F5F7] leading-none truncate">
                    DevTrack Setup
                  </p>
                  <p className="text-[10.5px] font-medium text-[#5A5E66] dark:text-[#A6B0BD] mt-1">
                    Step {currentStepIdx + 1} of {STEPS.length}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSkip}
                className="text-[11.5px] font-semibold text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7] px-2.5 py-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                Skip setup
              </button>
            </div>

            {/* 3-Step Pill Indicator */}
            <div className="mt-4 grid grid-cols-3 gap-2" aria-label="Onboarding progress">
              {STEPS.map((step, idx) => {
                const isActive = idx === currentStepIdx;
                const isDone = idx < currentStepIdx;
                return (
                  <div key={step.id} className="space-y-1.5">
                    <div
                      className={`h-1.5 rounded-full transition-colors duration-300 ${
                        isDone || isActive
                          ? 'bg-gradient-to-r from-[#0F766E] to-[#10B981] dark:from-[#10B981] dark:to-[#34D399]'
                          : 'bg-[rgba(17,19,21,0.1)] dark:bg-white/12'
                      }`}
                    />
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10.5px] font-semibold truncate ${
                          isActive
                            ? 'text-[#0F766E] dark:text-[#34D399]'
                            : isDone
                              ? 'text-[#111315] dark:text-[#D5DCE4]'
                              : 'text-[#5A5E66] dark:text-[#8C98A8]'
                        }`}
                      >
                        {idx + 1}. {step.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scrollable Step Content */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6">
            <AnimatePresence mode="wait">
              {/* STEP 1: FOCUS & DAILY TARGET */}
              {currentStepIdx === 0 && (
                <motion.div
                  key="welcome"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-5"
                >
                  <div>
                    <h2
                      id="onboarding-step-title"
                      className="text-xl sm:text-2xl font-bold text-[#111315] dark:text-[#F3F5F7] tracking-tight leading-snug"
                    >
                      Welcome to your Engineering Studio.
                    </h2>
                    <p className="text-[13px] text-[#5A5E66] dark:text-[#A6B0BD] mt-1.5 leading-relaxed">
                      Pick your primary focus so we can highlight the right tools first.
                    </p>
                  </div>

                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#A6B0BD] mb-2.5">
                      Primary Focus
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {TRACK_OPTIONS.map((track) => {
                        const selected = focusTarget === track.id;
                        return (
                          <button
                            key={track.id}
                            type="button"
                            onClick={() => setFocusTarget(track.id)}
                            aria-pressed={selected}
                            className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                              selected
                                ? 'border-[#0F766E] dark:border-[#34D399] bg-[#ECFDF5] dark:bg-[#10B981]/14'
                                : 'border-[rgba(17,19,21,0.09)] dark:border-white/10 bg-[#F6F5F1]/70 dark:bg-[#1B222A] hover:border-[#0F766E]/40 dark:hover:border-[#34D399]/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                                {track.label}
                              </span>
                              {selected && (
                                <span className="w-4 h-4 rounded-full bg-[#0F766E] dark:bg-[#34D399] text-white dark:text-[#052E16] flex items-center justify-center shrink-0">
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD] mt-1">
                              {track.hint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#A6B0BD] mb-2.5">
                      Daily Deep-Work Target
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {FOCUS_TARGETS.map((time) => {
                        const selected = focusGoal === time;
                        return (
                          <button
                            key={time}
                            type="button"
                            onClick={() => setFocusGoal(time)}
                            aria-pressed={selected}
                            className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#111315] dark:bg-[#10B981] border-[#111315] dark:border-[#10B981] text-white dark:text-[#052E16]'
                                : 'bg-[#F6F5F1]/80 dark:bg-[#1B222A] border-[rgba(17,19,21,0.1)] dark:border-white/10 text-[#5A5E66] dark:text-[#D5DCE4] hover:border-[#0F766E]/40'
                            }`}
                          >
                            {time} / day
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 2: LINK CODING PROFILES (OPTIONAL) */}
              {currentStepIdx === 1 && (
                <motion.div
                  key="connect"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-4"
                >
                  <div>
                    <h2
                      id="onboarding-step-title"
                      className="text-xl sm:text-2xl font-bold text-[#111315] dark:text-[#F3F5F7] tracking-tight leading-snug"
                    >
                      Connect your profiles.
                    </h2>
                    <p className="text-[13px] text-[#5A5E66] dark:text-[#A6B0BD] mt-1.5 leading-relaxed">
                      Optional — link handles to sync stats and contest progress, or continue and add them later.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {PLATFORM_ITEMS.map((item) => {
                      const status = statuses[item.key];
                      const isConnected = status === 'connected';
                      const isSyncing = status === 'syncing';
                      return (
                        <div
                          key={item.key}
                          className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-[rgba(17,19,21,0.09)] dark:border-white/10 bg-[#F6F5F1]/60 dark:bg-[#1B222A]"
                        >
                          <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.08)] dark:border-white/12 flex items-center justify-center p-1.5 shrink-0">
                            <img
                              src={item.logo}
                              alt={`${item.name} logo`}
                              className={`w-full h-full object-contain ${item.invertInDark ? 'dark:invert' : ''}`}
                            />
                          </div>

                          <input
                            type="text"
                            aria-label={item.placeholder}
                            placeholder={item.placeholder}
                            value={handles[item.key]}
                            onChange={(e) =>
                              setHandles((prev) => ({ ...prev, [item.key]: e.target.value }))
                            }
                            disabled={isConnected || isSyncing}
                            className="min-w-0 flex-1 px-3 py-2 bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.1)] dark:border-white/12 rounded-xl text-xs font-medium text-[#111315] dark:text-[#F3F5F7] placeholder:text-[#5A5E66] dark:placeholder:text-[#8C98A8] focus:outline-none focus:border-[#0F766E] dark:focus:border-[#34D399]"
                          />

                          <button
                            type="button"
                            onClick={() => handleConnectPlatform(item.key)}
                            disabled={isConnected || isSyncing || !handles[item.key].trim()}
                            className={`shrink-0 px-3.5 py-2 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                              isConnected
                                ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#0F766E] dark:text-[#34D399] border border-[#0F766E]/30 dark:border-emerald-400/35'
                                : 'bg-[#0F766E] dark:bg-[#10B981] text-white dark:text-[#052E16] hover:opacity-95'
                            }`}
                          >
                            {isSyncing ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : isConnected ? (
                              'Linked ✓'
                            ) : (
                              'Link'
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 3: READY TO LAUNCH */}
              {currentStepIdx === 2 && (
                <motion.div
                  key="ready"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-5"
                >
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] dark:bg-[#10B981]/16 text-[#0F766E] dark:text-[#34D399] text-[10.5px] font-bold uppercase tracking-[0.14em] mb-2.5">
                      <Check className="w-3 h-3 stroke-[3]" />
                      <span>Studio Configured</span>
                    </div>
                    <h2
                      id="onboarding-step-title"
                      className="text-xl sm:text-2xl font-bold text-[#111315] dark:text-[#F3F5F7] tracking-tight leading-snug"
                    >
                      You&apos;re all set to build.
                    </h2>
                    <p className="text-[13px] text-[#5A5E66] dark:text-[#A6B0BD] mt-1.5 leading-relaxed">
                      Configured for <strong className="text-[#111315] dark:text-[#F3F5F7]">{selectedTrackLabel}</strong> at{' '}
                      <strong className="text-[#111315] dark:text-[#F3F5F7]">{focusGoal} / day</strong>
                      {linkedCount > 0 ? ` with ${linkedCount} linked profile${linkedCount > 1 ? 's' : ''}.` : '.'}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F6F5F1]/80 dark:bg-[#1B222A] border border-[rgba(17,19,21,0.08)] dark:border-white/10">
                      <CalendarDays className="w-4 h-4 text-[#0F766E] dark:text-[#34D399] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                          Upcoming DSA Contests &amp; Reminders
                        </p>
                        <p className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD] mt-0.5">
                          Weekly schedule across LeetCode, Codeforces, CodeChef, and AtCoder.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F6F5F1]/80 dark:bg-[#1B222A] border border-[rgba(17,19,21,0.08)] dark:border-white/10">
                      <Timer className="w-4 h-4 text-[#0F766E] dark:text-[#34D399] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                          Focus Sprints &amp; Rhythm
                        </p>
                        <p className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD] mt-0.5">
                          Track 25m / 50m / 90m deep-work blocks and build your 7-day cadence.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F6F5F1]/80 dark:bg-[#1B222A] border border-[rgba(17,19,21,0.08)] dark:border-white/10">
                      <Compass className="w-4 h-4 text-[#0F766E] dark:text-[#34D399] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                          Concept Spine &amp; Project Boards
                        </p>
                        <p className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD] mt-0.5">
                          Pair Core CS / System Design lessons with tracked engineering builds.
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Pinned Footer Controls — Never clipped on mobile */}
          <div className="px-5 sm:px-7 py-4 border-t border-[rgba(17,19,21,0.08)] dark:border-white/10 bg-white dark:bg-[#14191F] flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (currentStepIdx > 0) setCurrentStepIdx((prev) => prev - 1);
              }}
              disabled={currentStepIdx === 0}
              className={`inline-flex items-center gap-1 text-xs font-semibold text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7] transition-colors cursor-pointer ${
                currentStepIdx === 0 ? 'opacity-0 pointer-events-none' : ''
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="sd-gradient-bg inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-white shadow-[0_10px_24px_-10px_rgba(15,118,110,0.6)] hover:opacity-95 transition-opacity cursor-pointer"
            >
              <span>{currentStepIdx === STEPS.length - 1 ? 'Enter Dashboard' : 'Continue'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
