import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  ChevronDown,
  Coffee,
  SkipForward,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import { motion } from 'framer-motion';

import { ConfirmationModal } from '../ui/ConfirmationModal';
import { useRuntimeState, type RuntimeState } from '../../hooks/useRuntimeState';
import { activityService } from '../../services/activityService';
import type { FocusSessionState } from '../../services/activityService';
import { useQueryClient } from '@tanstack/react-query';
import { useMissionStore } from '../../store/missionStore';
import { AmbientSoundControl } from '../../features/focus/components/AmbientSoundControl';
import { FocusZenOverlay } from '../../features/focus/components/FocusZenOverlay';
import {
  playBreakDoneBell,
  playCompleteBell,
  playPauseClick,
  playStartChime,
  playTick,
} from '../../features/focus/audio/soundEffects';

const AUTO_BREAK_STORAGE_KEY = 'devtrack:focus-autobreak-v1';

export const SESSION_MODES = [
  { id: 'deep_work', label: 'Deep Work', color: 'text-[#0F766E] dark:text-[#10B981]', bg: 'bg-[#0F766E] dark:bg-[#10B981]', hoverBg: 'hover:bg-[#0D645D] dark:hover:bg-[#059669]', stroke: '#0F766E', dur: 90 },
  { id: 'backend', label: 'Backend Build', color: 'text-[#111315] dark:text-zinc-200', bg: 'bg-[#111315] dark:bg-zinc-200', hoverBg: 'hover:bg-[#1E2226]', stroke: '#111315', dur: 50 },
  { id: 'dsa', label: 'DSA Sprint', color: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-600', hoverBg: 'hover:bg-emerald-700', stroke: '#10b981', dur: 45 },
  { id: 'debug', label: 'Debugging', color: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-600', hoverBg: 'hover:bg-amber-700', stroke: '#D97706', dur: 25 },
  { id: 'learn', label: 'Learning', color: 'text-teal-700 dark:text-teal-300', bg: 'bg-teal-600', hoverBg: 'hover:bg-teal-700', stroke: '#0D9488', dur: 60 },
  { id: 'arch', label: 'Architecture', color: 'text-slate-700 dark:text-slate-300', bg: 'bg-slate-700', hoverBg: 'hover:bg-slate-800', stroke: '#334155', dur: 120 },
];

export const DURATION_PRESETS = [15, 25, 45, 60, 90] as const;

export function focusRemainingSeconds(session: FocusSessionState, now = Date.now()): number {
  const totalMs = (session.duration ?? 0) * 60_000;
  const activeMs = session.activeDurationMs ?? 0;
  const runningMs = session.status !== 'paused' && session.isActive
    ? Math.max(0, now - Date.parse(session.lastResumedAt ?? session.startedAt ?? '')) : 0;
  return Math.max(0, Math.ceil((totalMs - activeMs - (Number.isFinite(runningMs) ? runningMs : 0)) / 1000));
}

function readAutoBreakPref(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(AUTO_BREAK_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export interface PomodoroTimerProps {
  showAmbientSound?: boolean;
  onSessionComplete?: (session: any) => void;
  initialModeId?: string;
  initialDuration?: number;
  muted?: boolean;
  onToggleMute?: () => void;
  isZenOpen?: boolean;
  onToggleZen?: () => void;
  onRunningChange?: (running: boolean) => void;
  desktopNotify?: boolean;
  disableShortcuts?: boolean;
}

export const PomodoroTimer = ({
  showAmbientSound = false,
  onSessionComplete,
  initialModeId,
  initialDuration,
  muted = false,
  onToggleMute,
  isZenOpen = false,
  onToggleZen,
  onRunningChange,
  desktopNotify = false,
  disableShortcuts = false,
}: PomodoroTimerProps) => {
  const { data: runtimeState } = useRuntimeState();
  const queryClient = useQueryClient();
  const getActiveMission = useMissionStore((state) => state.getActiveMission);
  const activeMission = getActiveMission();

  const resolvedInitialMode = SESSION_MODES.find((m) => m.id === initialModeId) || SESSION_MODES[0];
  const resolvedInitialDuration =
    initialDuration && initialDuration > 0 ? Math.min(180, Math.max(5, initialDuration)) : resolvedInitialMode.dur;

  const [activeMode, setActiveMode] = useState(resolvedInitialMode);
  const [selectedDuration, setSelectedDuration] = useState<number>(resolvedInitialDuration);
  const [timeLeft, setTimeLeft] = useState<number>(resolvedInitialDuration * 60);
  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'finished'>('idle');
  const [changing, setChanging] = useState(false);

  // Client-side break cycle state (never alters server work XP accounting)
  const [phase, setPhase] = useState<'work' | 'break'>('work');
  const [breakDurationMins, setBreakDurationMins] = useState<number>(5);
  const [completedSprintsCount, setCompletedSprintsCount] = useState<number>(0);
  const [autoBreak, setAutoBreak] = useState<boolean>(() => readAutoBreakPref());
  const [breakOfferMins, setBreakOfferMins] = useState<number | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const originalTitleRef = useRef<string | null>(null);

  const [modeConfirmOpen, setModeConfirmOpen] = useState(false);
  const [pendingMode, setPendingMode] = useState<typeof SESSION_MODES[0] | null>(null);
  const [localZen, setLocalZen] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const serverSyncedRef = useRef(true);
  const localSessionActiveRef = useRef(false);
  const finishingRef = useRef(false);
  const lastTickWallMsRef = useRef<number>(Date.now());
  const appliedDeepLinkKeyRef = useRef<string | null>(null);

  const zenVisible = onToggleZen ? isZenOpen : localZen;
  const toggleZen = useCallback(() => {
    if (onToggleZen) {
      onToggleZen();
    } else {
      setLocalZen((v) => !v);
    }
  }, [onToggleZen]);

  useEffect(() => {
    try {
      window.localStorage?.setItem(AUTO_BREAK_STORAGE_KEY, String(autoBreak));
    } catch {
      // Ignore storage errors
    }
  }, [autoBreak]);

  // Report running state upward so companion/audio tracks both focus & break cleanly
  useEffect(() => {
    onRunningChange?.(status === 'running');
  }, [onRunningChange, status]);

  // Apply deep-linked focus parameters once per deep link while idle in work phase
  useEffect(() => {
    if (runtimeState?.sessionContext?.isActive || status !== 'idle' || phase !== 'work') return;
    if (!initialModeId && !initialDuration) return;
    const key = `${initialModeId ?? ''}:${initialDuration ?? ''}`;
    if (appliedDeepLinkKeyRef.current === key) return;
    appliedDeepLinkKeyRef.current = key;
    const nextMode = SESSION_MODES.find((m) => m.id === initialModeId) || SESSION_MODES[0];
    const nextDuration =
      initialDuration && initialDuration > 0 ? Math.min(180, Math.max(5, initialDuration)) : nextMode.dur;
    setActiveMode(nextMode);
    setSelectedDuration(nextDuration);
    setTimeLeft(nextDuration * 60);
  }, [initialModeId, initialDuration, phase, runtimeState?.sessionContext?.isActive, status]);

  // Sync with backend runtime session recovery
  useEffect(() => {
    if (localSessionActiveRef.current || finishingRef.current || phase === 'break') return;
    if (runtimeState?.sessionContext?.isActive) {
      const session = runtimeState.sessionContext;
      const remaining = focusRemainingSeconds(session);
      const modeId = session.mode;
      const mode = SESSION_MODES.find((m) => m.id === modeId) || SESSION_MODES[0];

      serverSyncedRef.current = true;
      setPhase('work');
      setBreakOfferMins(null);
      setActiveMode(mode);
      setSelectedDuration(session.duration ?? mode.dur);
      setTimeLeft(remaining);
      setStatus(session.status === 'paused' ? 'paused' : remaining > 0 ? 'running' : 'finished');
    }
  }, [phase, runtimeState]);

  const sendDesktopAlert = useCallback(
    (title: string, body: string) => {
      if (!desktopNotify || typeof Notification === 'undefined') return;
      if (Notification.permission !== 'granted') return;
      try {
        new Notification(title, { body });
      } catch {
        // Ignore Notification errors in headless/restricted contexts
      }
    },
    [desktopNotify]
  );

  const applySession = (session: FocusSessionState) => {
    queryClient.setQueryData<RuntimeState>(['runtime-state'], (previous) =>
      previous ? { ...previous, sessionContext: { ...previous.sessionContext, ...session } } : previous
    );
    if (session.isActive) {
      setTimeLeft(focusRemainingSeconds(session));
      setStatus(session.status === 'paused' ? 'paused' : 'running');
    } else {
      setStatus('idle');
    }
  };

  const activateLocalSession = (noticeMessage: string) => {
    serverSyncedRef.current = false;
    localSessionActiveRef.current = true;
    lastTickWallMsRef.current = Date.now();
    setPhase('work');
    setBreakOfferMins(null);
    setTimeLeft(selectedDuration * 60);
    setStatus('running');
    setSyncNotice(noticeMessage);
    if (!muted) playStartChime();
  };

  const handleStartFocus = async () => {
    if (changing) return;
    setBreakOfferMins(null);
    setSyncNotice(null);
    setChanging(true);
    try {
      let response: Awaited<ReturnType<typeof activityService.startFocusSession>>;
      try {
        response = await activityService.startFocusSession(selectedDuration, activeMode.id);
      } catch (firstErr: any) {
        const isConflict =
          firstErr?.statusCode === 409 || firstErr?.code === 'FOCUS_SESSION_ALREADY_OPEN';
        if (isConflict) {
          await activityService.cancelFocusSession().catch(() => undefined);
          response = await activityService.startFocusSession(selectedDuration, activeMode.id);
        } else {
          throw firstErr;
        }
      }

      if (response?.data?.isActive) {
        serverSyncedRef.current = true;
        localSessionActiveRef.current = false;
        lastTickWallMsRef.current = Date.now();
        if (!muted) playStartChime();
        applySession(response.data);
        void queryClient.invalidateQueries({ queryKey: ['runtime-state'] });
      } else {
        activateLocalSession('Running locally — server session state unavailable.');
      }
    } catch (err) {
      console.warn('Starting local focus timer fallback after startFocusSession error:', err);
      activateLocalSession('Running locally — server sync unavailable right now.');
    } finally {
      setChanging(false);
    }
  };

  const startLocalBreak = useCallback(
    (mins: number) => {
      serverSyncedRef.current = false;
      localSessionActiveRef.current = true;
      lastTickWallMsRef.current = Date.now();
      setPhase('break');
      setBreakDurationMins(mins);
      setBreakOfferMins(null);
      setTimeLeft(mins * 60);
      setStatus('running');
      if (!muted) playStartChime();
    },
    [muted]
  );

  const skipBreak = useCallback(() => {
    localSessionActiveRef.current = false;
    serverSyncedRef.current = true;
    setPhase('work');
    setStatus('idle');
    setTimeLeft(selectedDuration * 60);
    setBreakOfferMins(null);
  }, [selectedDuration]);

  const handleStopFocus = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    try {
      let serverResultData: Partial<FocusSessionState> | undefined;
      if (serverSyncedRef.current) {
        try {
          const res = await activityService.stopFocusSession();
          serverResultData = res?.data;
          void queryClient.invalidateQueries({ queryKey: ['runtime-state'] });
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        } catch (err) {
          console.warn('Server stopFocusSession failed; logging sprint locally:', err);
          setSyncNotice('Completed locally — could not reach server to sync XP.');
        }
      }

      const nextCount = completedSprintsCount + 1;
      setCompletedSprintsCount(nextCount);
      const nextBreakMins = nextCount % 4 === 0 ? 15 : 5;

      const currentMission = useMissionStore.getState().getActiveMission();
      if (currentMission) {
        useMissionStore
          .getState()
          .logFocusSession(currentMission.id, selectedDuration, activeMode.id);
      }

      if (!muted) playCompleteBell();
      sendDesktopAlert(
        'Focus Sprint Complete',
        `${activeMode.label} finished (${selectedDuration}m).`
      );

      if (onSessionComplete) {
        onSessionComplete({
          plannedSec: selectedDuration * 60,
          mode: activeMode.id,
          xpAwarded: serverSyncedRef.current ? 25 : 0,
          xpReason: serverSyncedRef.current ? 'qualified' : 'offline_local',
          status: 'completed',
          ...(serverResultData || {}),
        });
      }

      localSessionActiveRef.current = false;
      serverSyncedRef.current = true;

      if (autoBreak) {
        startLocalBreak(nextBreakMins);
      } else {
        setStatus('idle');
        setTimeLeft(selectedDuration * 60);
        setBreakOfferMins(nextBreakMins);
      }
    } finally {
      finishingRef.current = false;
    }
  };

  const handleCancelFocus = async (): Promise<boolean> => {
    if (changing) return false;
    setChanging(true);
    try {
      if (serverSyncedRef.current) {
        await activityService.cancelFocusSession().catch(() => undefined);
        void queryClient.invalidateQueries({ queryKey: ['runtime-state'] });
      }
      localSessionActiveRef.current = false;
      serverSyncedRef.current = true;
      setSyncNotice(null);
      setPhase('work');
      setStatus('idle');
      setTimeLeft(selectedDuration * 60);
      return true;
    } finally {
      setChanging(false);
    }
  };

  const handleFinished = useCallback(() => {
    if (phase === 'break') {
      if (!muted) playBreakDoneBell();
      sendDesktopAlert('Break Complete', 'Rest interval finished — ready for your next sprint.');
      skipBreak();
      return;
    }
    setStatus('finished');
    void handleStopFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, muted, sendDesktopAlert, skipBreak]);

  useEffect(() => {
    if (status === 'running') {
      lastTickWallMsRef.current = Date.now();
      timerRef.current = setInterval(() => {
        const now = Date.now();
        const elapsedMs = Math.max(0, now - lastTickWallMsRef.current);
        lastTickWallMsRef.current = now;
        const stepSec = elapsedMs >= 2500 ? Math.max(1, Math.floor(elapsedMs / 1000)) : 1;

        if (!muted) playTick();
        setTimeLeft((prev) => Math.max(0, prev - stepSec));
      }, 1000);

      if (phase === 'work' && serverSyncedRef.current) {
        heartbeatRef.current = setInterval(() => {
          activityService.heartbeatFocusSession().catch(() => {});
        }, 30000);
      }
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    };
  }, [status, phase, muted]);

  useEffect(() => {
    if (status === 'running' && timeLeft === 0 && !finishingRef.current) {
      handleFinished();
    }
  }, [handleFinished, status, timeLeft]);

  const handleStartPause = async () => {
    if (phase === 'break' || !serverSyncedRef.current) {
      if (status === 'running') {
        if (!muted) playPauseClick();
        setStatus('paused');
      } else {
        lastTickWallMsRef.current = Date.now();
        if (!muted) playStartChime();
        setStatus('running');
      }
      return;
    }

    if (changing) return;
    if (status === 'idle') {
      await handleStartFocus();
    } else if (status === 'running' || status === 'paused') {
      setChanging(true);
      const nextFallbackStatus = status === 'running' ? 'paused' : 'running';
      try {
        await queryClient.cancelQueries({ queryKey: ['runtime-state'] });
        const response =
          status === 'running'
            ? await activityService.pauseFocusSession()
            : await activityService.resumeFocusSession();
        if (!muted) {
          if (status === 'running') playPauseClick();
          else playStartChime();
        }
        applySession(response.data);
        void queryClient.invalidateQueries({ queryKey: ['runtime-state'] });
      } catch (err) {
        console.warn('Focus pause/resume server request failed; continuing locally:', err);
        serverSyncedRef.current = false;
        localSessionActiveRef.current = true;
        if (!muted) {
          if (status === 'running') playPauseClick();
          else playStartChime();
        }
        setStatus(nextFallbackStatus);
        setSyncNotice('Running locally — server sync unavailable right now.');
      } finally {
        setChanging(false);
      }
    }
  };

  const handleReset = () => {
    if (phase === 'break') {
      skipBreak();
      return;
    }
    if (status !== 'idle') {
      void handleCancelFocus();
      return;
    }
    localSessionActiveRef.current = false;
    serverSyncedRef.current = true;
    setSyncNotice(null);
    setStatus('idle');
    setTimeLeft(selectedDuration * 60);
    setBreakOfferMins(null);
  };

  const updateIdleDuration = (minutes: number) => {
    if (status !== 'idle' || phase === 'break') return;
    const clamped = Math.max(5, Math.min(180, minutes));
    setSelectedDuration(clamped);
    setTimeLeft(clamped * 60);
    setBreakOfferMins(null);
  };

  const selectMode = (mode: typeof SESSION_MODES[0]) => {
    if (phase === 'break') return;
    if (status === 'idle') {
      setActiveMode(mode);
      setSelectedDuration(mode.dur);
      setStatus('idle');
      setTimeLeft(mode.dur * 60);
      setBreakOfferMins(null);
    } else {
      setPendingMode(mode);
      setModeConfirmOpen(true);
    }
  };

  const cycleModeFromRing = () => {
    const idx = SESSION_MODES.findIndex((m) => m.id === activeMode.id);
    const next = SESSION_MODES[(idx + 1) % SESSION_MODES.length]!;
    selectMode(next);
  };

  const handleConfirmModeChange = async () => {
    if (!pendingMode) return;
    const mode = pendingMode;
    setModeConfirmOpen(false);
    setPendingMode(null);
    if (!(await handleCancelFocus())) return;
    setActiveMode(mode);
    setSelectedDuration(mode.dur);
    setStatus('idle');
    setTimeLeft(mode.dur * 60);
  };

  const formatTime = (seconds: number) =>
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  const breakLabel = breakDurationMins >= 15 ? 'Long Break' : 'Short Break';
  const totalSeconds = (phase === 'break' ? breakDurationMins : selectedDuration) * 60;
  const progressPercent = totalSeconds > 0 ? ((totalSeconds - timeLeft) / totalSeconds) * 100 : 0;
  const radius = 110;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  // Live Browser Tab Countdown (restored cleanly on idle or unmount)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (originalTitleRef.current === null) {
      originalTitleRef.current = document.title;
    }

    if (status === 'running' || status === 'paused') {
      const label = phase === 'break' ? breakLabel : activeMode.label;
      document.title = `${formatTime(timeLeft)} · ${label} — DevTrack`;
    } else if (originalTitleRef.current !== null) {
      document.title = originalTitleRef.current;
    }
  }, [activeMode.label, breakLabel, phase, status, timeLeft]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined' && originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
      }
    };
  }, []);

  // Keyboard Shortcuts: Space (Play/Pause), R (Reset), F (Zen), M (Mute)
  const shortcutHandlersRef = useRef({
    handleStartPause,
    handleReset,
    toggleZen,
    onToggleMute,
  });
  shortcutHandlersRef.current = { handleStartPause, handleReset, toggleZen, onToggleMute };

  useEffect(() => {
    if (disableShortcuts) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (modeConfirmOpen) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
        const tag = target.tagName;
        if ((tag === 'BUTTON' || tag === 'A') && event.key === ' ') return;
      }

      if (event.key === ' ') {
        event.preventDefault();
        void shortcutHandlersRef.current.handleStartPause();
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        shortcutHandlersRef.current.handleReset();
      } else if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        shortcutHandlersRef.current.toggleZen();
      } else if (event.key === 'm' || event.key === 'M') {
        if (shortcutHandlersRef.current.onToggleMute) {
          event.preventDefault();
          shortcutHandlersRef.current.onToggleMute();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disableShortcuts, modeConfirmOpen]);

  const activeStroke = phase === 'break' ? '#10b981' : activeMode.stroke;
  const activeGoalTitle = activeMission?.title ?? 'Deep Focus Sprint';

  return (
    <>
      <div
        className={`bg-white/95 dark:bg-[#121216]/95 backdrop-blur-2xl rounded-[32px] p-6 sm:p-8 relative overflow-hidden flex flex-col items-center transition-all duration-300 w-full shadow-sm border border-[#E5E3DC] dark:border-white/10 ${
          status === 'running' ? 'ring-2 ring-[#0F766E]/35 dark:ring-[#10B981]/35' : ''
        }`}
      >
        {/* Top Phase & Auto Break Bar */}
        <div className="w-full flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider border ${
                phase === 'break'
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-[#0F766E]/25 dark:border-[#10B981]/30 bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#0F766E] dark:text-[#10B981]'
              }`}
            >
              {phase === 'break' ? <Coffee size={13} /> : null}
              {phase === 'break' ? breakLabel : `${activeMode.label} Mode`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={autoBreak}
              onClick={() => setAutoBreak((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                autoBreak
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <Coffee size={13} />
              Auto Break (5m)
            </button>

            {onToggleZen && (
              <button
                type="button"
                onClick={toggleZen}
                aria-label="Open Zen Mode"
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Zen Mode (F)"
              >
                <Maximize2 size={13} />
              </button>
            )}
          </div>
        </div>

        {showAmbientSound && (
          <div className="w-full mb-5">
            <AmbientSoundControl
              running={status === 'running'}
              muted={muted}
              onToggleMute={onToggleMute}
            />
          </div>
        )}

        {/* Centered Radial Timer Ring */}
        <div className="relative w-[272px] h-[272px] flex items-center justify-center my-2">
          {status === 'running' && (
            <motion.div
              animate={{ scale: [1, 1.04, 1], opacity: [0.14, 0.24, 0.14] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-0 rounded-full blur-2xl"
              style={{ backgroundColor: activeStroke }}
            />
          )}

          <svg className="w-full h-full transform -rotate-90 relative z-10">
            <circle
              cx="136"
              cy="136"
              r={radius}
              fill="transparent"
              stroke="currentColor"
              className="text-slate-100 dark:text-white/10"
              strokeWidth="12"
            />
            <motion.circle
              cx="136"
              cy="136"
              r={radius}
              fill="transparent"
              stroke={activeStroke}
              strokeWidth="12"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
            {Array.from({ length: 12 }).map((_, i) => (
              <circle
                cx={136 + (radius + 18) * Math.cos((i * Math.PI) / 6)}
                cy={136 + (radius + 18) * Math.sin((i * Math.PI) / 6)}
                r="1.5"
                fill="currentColor"
                className="text-slate-300 dark:text-slate-600"
                key={i}
              />
            ))}
            <motion.circle
              cx={136 + radius * Math.cos(2 * Math.PI * (progressPercent / 100))}
              cy={136 + radius * Math.sin(2 * Math.PI * (progressPercent / 100))}
              r="7.5"
              fill="white"
              stroke={activeStroke}
              strokeWidth="4"
              className="transition-all duration-500"
            />
          </svg>

          {/* Ring Interior */}
          <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
            <button
              type="button"
              onClick={cycleModeFromRing}
              disabled={phase === 'break'}
              aria-label={`Cycle focus mode (${activeMode.label})`}
              className={`flex items-center gap-1 text-[11px] font-black mb-1 hover:opacity-80 transition-opacity cursor-pointer disabled:cursor-default ${
                phase === 'break' ? 'text-emerald-600 dark:text-emerald-400' : activeMode.color
              }`}
            >
              {phase === 'break' ? breakLabel : activeMode.label}
              {phase === 'work' && <ChevronDown size={13} />}
            </button>

            <span className="text-[4.25rem] font-black text-slate-900 dark:text-slate-100 tracking-tighter tabular-nums leading-none mb-1.5">
              {formatTime(timeLeft)}
            </span>

            <span
              className={`text-[11px] font-black uppercase tracking-[0.22em] ${
                status === 'running'
                  ? phase === 'break'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : activeMode.color
                  : 'text-slate-400 dark:text-slate-400'
              }`}
            >
              {status === 'running'
                ? 'In Progress'
                : status === 'paused'
                ? 'Paused'
                : status === 'finished'
                ? 'Complete'
                : 'Ready To Focus'}
            </span>
          </div>
        </div>

        {/* 1-Click Duration Presets & -5m / +5m Adjustment Bar (Idle Only) */}
        <div
          className="flex flex-wrap items-center justify-center gap-1.5 my-4"
          role="group"
          aria-label="Duration presets"
        >
          <button
            type="button"
            disabled={status !== 'idle' || phase === 'break' || selectedDuration <= 5}
            onClick={() => updateIdleDuration(selectedDuration - 5)}
            aria-label="Decrease duration by 5 minutes"
            className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Minus size={11} />
            5m
          </button>

          {DURATION_PRESETS.map((mins) => {
            const isActivePreset = selectedDuration === mins && phase === 'work';
            return (
              <button
                key={mins}
                type="button"
                disabled={status !== 'idle' || phase === 'break'}
                aria-pressed={isActivePreset}
                onClick={() => updateIdleDuration(mins)}
                className={`rounded-full px-3 py-1 text-xs font-bold border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isActivePreset
                    ? 'bg-[#111315] dark:bg-[#10B981] text-white dark:text-[#052E16] border-[#111315] dark:border-[#10B981]'
                    : 'bg-[#F6F5F1] dark:bg-white/[0.04] text-[#5A5E66] dark:text-slate-300 border-[#E5E3DC] dark:border-white/10 hover:border-[#0F766E]/40 dark:hover:border-white/20'
                }`}
              >
                {mins}m
              </button>
            );
          })}

          <button
            type="button"
            disabled={status !== 'idle' || phase === 'break' || selectedDuration >= 180}
            onClick={() => updateIdleDuration(selectedDuration + 5)}
            aria-label="Increase duration by 5 minutes"
            className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus size={11} />
            5m
          </button>
        </div>

        {/* Three Clear Primary Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 w-full max-w-md">
          <button
            type="button"
            onClick={() => void handleStartPause()}
            disabled={changing || status === 'finished'}
            className={`min-w-[155px] flex-1 py-3 px-6 rounded-2xl text-sm font-black text-white flex items-center justify-center gap-2 transition-all duration-200 shadow-md cursor-pointer disabled:opacity-50 ${
              status === 'running'
                ? 'bg-amber-500 hover:bg-amber-600'
                : phase === 'break'
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : `${activeMode.bg} ${activeMode.hoverBg}`
            }`}
          >
            {status === 'running' ? (
              <>
                <Pause size={16} fill="currentColor" />
                Pause
              </>
            ) : (
              <>
                <Play size={16} fill="currentColor" />
                {status === 'paused' ? 'Resume Focus' : 'Start Focus'}
              </>
            )}
          </button>

          {phase === 'break' ? (
            <button
              type="button"
              onClick={skipBreak}
              className="py-3 px-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.06] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <SkipForward size={15} />
              Skip Break
            </button>
          ) : (
            <button
              type="button"
              disabled={(status !== 'running' && status !== 'paused') || changing}
              onClick={() => void handleStopFocus()}
              className="py-3 px-4 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 size={15} />
              Finish &amp; Save
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            disabled={changing}
            aria-label="Reset timer"
            title="Reset / Cancel (R)"
            className="w-11 h-11 rounded-2xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/10 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RotateCcw size={16} />
          </button>
        </div>

        {syncNotice && (
          <div
            role="status"
            className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 px-3 py-1.5 text-[11px] font-medium text-amber-800 dark:text-amber-200"
          >
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              aria-label="Dismiss sync notice"
              className="font-bold hover:opacity-75 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* On-Demand Break Offer after finishing work sprint cleanly */}
        {breakOfferMins && status === 'idle' && phase === 'work' && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 px-4 py-2.5 text-xs">
            <span className="font-semibold text-emerald-800 dark:text-emerald-200">
              Sprint logged! Ready for a {breakOfferMins}m recharge?
            </span>
            <button
              type="button"
              onClick={() => startLocalBreak(breakOfferMins)}
              className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              Start {breakOfferMins}m Break
            </button>
            <button
              type="button"
              onClick={() => setBreakOfferMins(null)}
              className="rounded-lg px-2 py-1 font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mode Selector Pills */}
        <div className="flex justify-center mt-6 w-full">
          <div className="flex flex-wrap items-center justify-center gap-1.5 bg-slate-100/70 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 rounded-2xl p-1.5 max-w-full">
            {SESSION_MODES.map((mode) => {
              const isSelected = activeMode.id === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => selectMode(mode)}
                  className={`relative px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? `bg-white dark:bg-[#1E1E28] shadow-xs ${mode.color}`
                      : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? mode.bg : 'bg-transparent'}`} />
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-4 text-[11px] text-slate-400 dark:text-slate-500 font-medium text-center">
          Shortcuts: Space play/pause · R reset · F zen · M mute
        </p>
      </div>

      {/* Distraction-Free Zen Overlay */}
      <FocusZenOverlay
        isOpen={zenVisible}
        onClose={toggleZen}
        goalTitle={activeGoalTitle}
        phase={phase}
        phaseLabel={phase === 'break' ? breakLabel : 'Focus'}
        modeLabel={activeMode.label}
        formattedTime={formatTime(timeLeft)}
        progressPercent={progressPercent}
        strokeColor={activeStroke}
        status={status}
        muted={muted}
        onTogglePlayPause={() => void handleStartPause()}
        onFinish={() => void handleStopFocus()}
        onSkipBreak={phase === 'break' ? skipBreak : undefined}
        onToggleMute={onToggleMute ?? (() => {})}
      />

      <ConfirmationModal
        isOpen={modeConfirmOpen}
        title="Switch Session Mode"
        message={`Are you sure you want to switch to ${pendingMode?.label} mode? This will reset the current running timer.`}
        confirmLabel="Switch Mode"
        cancelLabel="Continue Focus"
        type="warning"
        onConfirm={handleConfirmModeChange}
        onCancel={() => {
          setModeConfirmOpen(false);
          setPendingMode(null);
        }}
      />
    </>
  );
};
