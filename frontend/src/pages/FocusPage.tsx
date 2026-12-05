import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMissionStore } from '../store/missionStore';
import { useProjectsStore } from '../store/projectsStore';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { PomodoroTimer } from '../components/dashboard/PomodoroTimer';
import { FocusTodayCompact } from '../features/focus/components/FocusTodayCompact';
import { FocusCompanionPanel } from '../features/focus/components/FocusCompanionPanel';
import { FocusResultDialog } from '../features/focus/components/FocusResultDialog';
import { FocusHistoryDrawer } from '../features/focus/components/FocusHistoryDrawer';
import type { FocusSessionModel } from '../features/focus/services/focusService';
import {
  isSfxEnabled,
  isTickEnabled,
  playCompleteBell,
  setSfxEnabled,
  setTickEnabled,
} from '../features/focus/audio/soundEffects';

const FocusPage: React.FC = () => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const missionParam = searchParams.get('mission')?.trim() || '';
  const projectParam = searchParams.get('project')?.trim() || '';
  const durationParam = Number(searchParams.get('duration'));
  const initialDuration =
    Number.isFinite(durationParam) && durationParam > 0
      ? Math.min(180, Math.round(durationParam))
      : undefined;
  const initialModeId = searchParams.get('mode')?.trim() || (missionParam ? 'dsa' : undefined);

  const appliedGoalRef = useRef<string | null>(null);
  useEffect(() => {
    const goalKey = missionParam || projectParam;
    if (!goalKey || appliedGoalRef.current === goalKey) return;
    appliedGoalRef.current = goalKey;

    const store = useMissionStore.getState();
    let targetTitle = missionParam;
    let targetCategory: 'dsa' | 'backend' = 'dsa';

    if (!targetTitle && projectParam) {
      const matchedProject = useProjectsStore
        .getState()
        .listData?.projects.find((p) => p.id === projectParam);
      targetTitle = matchedProject?.name || `Project Sprint`;
      targetCategory = 'backend';
    }

    if (!targetTitle) return;

    const existing = store.missions.find(
      (m) => m.title.trim().toLowerCase() === targetTitle.toLowerCase()
    );
    if (existing) {
      store.setActiveMission(existing.id);
    } else {
      store.createMission({
        title: targetTitle,
        description: missionParam
          ? 'Targeted algorithmic mastery sprint launched from DSA Intelligence.'
          : 'Focused build sprint launched from Projects workspace.',
        category: targetCategory,
        priority: 'high',
        status: 'active',
        estimatedHours: 1,
        tags: [targetCategory],
      });
    }
  }, [missionParam, projectParam]);

  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState(false);
  const [completedResult, setCompletedResult] = useState<FocusSessionModel | null>(null);
  const [isResultDialogOpen, setIsResultDialogOpen] = useState(false);
  const [isZenOpen, setIsZenOpen] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);

  const [muted, setMuted] = useState(false);
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const [tickOn, setTickOn] = useState(() => isTickEnabled());
  const [desktopNotify, setDesktopNotify] = useState(false);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const handleToggleSfx = useCallback(() => {
    setSfxOn((prev) => {
      const next = !prev;
      setSfxEnabled(next);
      return next;
    });
  }, []);

  const handleToggleTick = useCallback(() => {
    setTickOn((prev) => {
      const next = !prev;
      setTickEnabled(next);
      return next;
    });
  }, []);

  const handleTestSound = useCallback(() => {
    if (!sfxOn) {
      setSfxEnabled(true);
      setSfxOn(true);
    }
    setMuted(false);
    playCompleteBell();
  }, [sfxOn]);

  const handleToggleDesktopNotify = useCallback(() => {
    if (desktopNotify) {
      setDesktopNotify(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setDesktopNotify(false);
      return;
    }
    if (Notification.permission === 'granted') {
      setDesktopNotify(true);
      return;
    }
    if (Notification.permission !== 'denied' && typeof Notification.requestPermission === 'function') {
      void Notification.requestPermission().then((perm) => {
        setDesktopNotify(perm === 'granted');
      });
    }
  }, [desktopNotify]);

  const handleSessionComplete = (result: any) => {
    setCompletedResult(result);
    setIsResultDialogOpen(true);
  };

  return (
    <ErrorBoundary>
      <div className="flex flex-col gap-6 max-w-[1320px] mx-auto w-full py-6 px-4 lg:px-8 pb-20 relative">
        {/* Subtle calm surface background */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10 bg-gradient-to-br from-[#FAFBFD] via-[#F8F9FC] to-[#F5F7FB] dark:from-[#09090B] dark:via-[#0D0D11] dark:to-[#111116]" />

        {/* Compact Top Studio Bar */}
        <FocusTodayCompact
          onOpenHistory={() => setIsHistoryDrawerOpen(true)}
          onToggleZen={() => setIsZenOpen((v) => !v)}
          zenActive={isZenOpen}
          refreshKey={completedResult}
        />

        {/* Clean 2-Column Studio Grid: 7 cols Timer / 5 cols Session Companion */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 min-w-0" aria-label="Focus timer">
            <PomodoroTimer
              showAmbientSound={false}
              initialModeId={initialModeId}
              initialDuration={initialDuration}
              onSessionComplete={handleSessionComplete}
              muted={muted}
              onToggleMute={handleToggleMute}
              isZenOpen={isZenOpen}
              onToggleZen={() => setIsZenOpen((v) => !v)}
              onRunningChange={setTimerRunning}
              desktopNotify={desktopNotify}
              disableShortcuts={isHistoryDrawerOpen || isResultDialogOpen}
            />
          </section>

          <aside className="lg:col-span-5 min-w-0" aria-label="Session companion">
            <FocusCompanionPanel
              running={timerRunning}
              muted={muted}
              onToggleMute={handleToggleMute}
              sfxEnabled={sfxOn}
              onToggleSfx={handleToggleSfx}
              tickEnabled={tickOn}
              onToggleTick={handleToggleTick}
              onTestSound={handleTestSound}
              desktopNotify={desktopNotify}
              onToggleDesktopNotify={handleToggleDesktopNotify}
            />
          </aside>
        </div>

        <FocusResultDialog
          isOpen={isResultDialogOpen}
          onClose={() => setIsResultDialogOpen(false)}
          result={completedResult}
        />

        <FocusHistoryDrawer
          isOpen={isHistoryDrawerOpen}
          onClose={() => setIsHistoryDrawerOpen(false)}
        />
      </div>
    </ErrorBoundary>
  );
};

export default FocusPage;
