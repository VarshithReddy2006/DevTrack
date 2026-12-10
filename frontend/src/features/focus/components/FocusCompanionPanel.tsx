import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Target, Trash2, X } from 'lucide-react';
import { useMissionStore, type MissionCategory } from '../../../store/missionStore';
import { AmbientSoundControl } from './AmbientSoundControl';

const CHECKLIST_STORAGE_KEY = 'devtrack:focus-checklist-v1';

interface ChecklistStep {
  id: string;
  text: string;
  done: boolean;
}

const GOAL_CATEGORIES: { value: MissionCategory; label: string }[] = [
  { value: 'backend', label: 'Backend' },
  { value: 'dsa', label: 'DSA' },
  { value: 'frontend', label: 'Frontend' },
  { value: 'architecture', label: 'Architecture' },
  { value: 'learning', label: 'Learning' },
  { value: 'bugfix', label: 'Debug' },
];

function readChecklists(): Record<string, ChecklistStep[]> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, ChecklistStep[]>;
  } catch {
    return {};
  }
}

function writeChecklists(all: Record<string, ChecklistStep[]>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota issues
  }
}

export interface FocusCompanionPanelProps {
  running: boolean;
  muted: boolean;
  onToggleMute: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  tickEnabled: boolean;
  onToggleTick: () => void;
  onTestSound: () => void;
  desktopNotify: boolean;
  onToggleDesktopNotify: () => void;
}

export const FocusCompanionPanel: React.FC<FocusCompanionPanelProps> = ({
  running,
  muted,
  onToggleMute,
  sfxEnabled,
  onToggleSfx,
  tickEnabled,
  onToggleTick,
  onTestSound,
  desktopNotify,
  onToggleDesktopNotify,
}) => {
  const missions = useMissionStore((s) => s.missions);
  const activeMissionId = useMissionStore((s) => s.activeMissionId);
  const setActiveMission = useMissionStore((s) => s.setActiveMission);
  const createMission = useMissionStore((s) => s.createMission);

  const activeMission = missions.find((m) => m.id === activeMissionId) ?? missions[0];
  const checklistKey = activeMission?.id || 'default';

  const [quickGoalOpen, setQuickGoalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<MissionCategory>('backend');

  const [checklistsByGoal, setChecklistsByGoal] = useState<Record<string, ChecklistStep[]>>(() =>
    readChecklists()
  );
  const [stepText, setStepText] = useState('');

  useEffect(() => {
    writeChecklists(checklistsByGoal);
  }, [checklistsByGoal]);

  const steps = checklistsByGoal[checklistKey] ?? [];
  const completedCount = steps.filter((s) => s.done).length;

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = goalTitle.trim();
    if (!trimmed) return;
    const prevIds = new Set(useMissionStore.getState().missions.map((m) => m.id));
    createMission({
      title: trimmed,
      description: 'Focus session goal',
      category: goalCategory,
      priority: 'high',
      status: 'active',
      estimatedHours: 1,
      tags: [goalCategory],
    });
    const created = useMissionStore
      .getState()
      .missions.find((m) => !prevIds.has(m.id));
    if (created) {
      setActiveMission(created.id);
    }
    setGoalTitle('');
    setQuickGoalOpen(false);
  };

  const updateStepsForGoal = (updater: (prev: ChecklistStep[]) => ChecklistStep[]) => {
    setChecklistsByGoal((prev) => ({
      ...prev,
      [checklistKey]: updater(prev[checklistKey] ?? []),
    }));
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = stepText.trim();
    if (!trimmed) return;
    updateStepsForGoal((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: trimmed, done: false },
    ]);
    setStepText('');
  };

  const handleToggleStep = (id: string) => {
    updateStepsForGoal((prev) =>
      prev.map((step) => (step.id === id ? { ...step, done: !step.done } : step))
    );
  };

  const handleRemoveStep = (id: string) => {
    updateStepsForGoal((prev) => prev.filter((step) => step.id !== id));
  };

  const handleClearDone = () => {
    updateStepsForGoal((prev) => prev.filter((step) => !step.done));
  };

  return (
    <div className="flex flex-col gap-4" data-testid="focus-companion-panel">
      {/* 1. Current Goal Selector + Inline Quick Goal */}
      <section className="rounded-3xl bg-white/85 dark:bg-[#121216] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
              <Target size={15} />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Session Goal
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setQuickGoalOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 bg-[#F6F5F1] dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            {quickGoalOpen ? <X size={12} /> : <Plus size={12} />}
            {quickGoalOpen ? 'Close' : 'Quick Goal'}
          </button>
        </div>

        <div>
          <label
            htmlFor="focus-goal-select"
            className="sr-only"
          >
            Select active focus goal
          </label>
          <select
            id="focus-goal-select"
            aria-label="Active focus goal"
            value={activeMission?.id ?? ''}
            onChange={(e) => setActiveMission(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-[#F6F5F1]/70 dark:bg-[#191922] px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-400 cursor-pointer"
          >
            {missions.length === 0 ? (
              <option value="">General Focus Sprint</option>
            ) : (
              missions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))
            )}
          </select>
        </div>

        {activeMission && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-white/[0.06] px-2 py-0.5 font-semibold uppercase tracking-wider text-[10px] text-slate-600 dark:text-slate-300">
              {activeMission.category}
            </span>
            <span className="tabular-nums">
              {activeMission.focusSessions} sessions · {activeMission.focusHours}h logged
            </span>
          </div>
        )}

        {quickGoalOpen && (
          <form
            onSubmit={handleAddGoal}
            data-testid="quick-goal-form"
            className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/[0.06] p-3 space-y-2.5"
          >
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g. Finish Graph DP Revision..."
              aria-label="Quick goal title"
              className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#191922] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500"
              required
            />
            <div className="flex flex-wrap gap-1">
              {GOAL_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  aria-pressed={goalCategory === cat.value}
                  onClick={() => setGoalCategory(cat.value)}
                  className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                    goalCategory === cat.value
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuickGoalOpen(false)}
                className="px-2.5 py-1 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!goalTitle.trim()}
                className="px-3 py-1 rounded-md text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
              >
                Save Goal
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Sprint Micro-Checklist */}
      <section className="rounded-3xl bg-white/85 dark:bg-[#121216] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-300">
              <CheckSquare size={15} />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Sprint Checklist
            </h2>
            {steps.length > 0 && (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                {completedCount}/{steps.length}
              </span>
            )}
          </div>

          {completedCount > 0 && (
            <button
              type="button"
              onClick={handleClearDone}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <Trash2 size={11} />
              Clear done
            </button>
          )}
        </div>

        <form onSubmit={handleAddStep} className="flex items-center gap-2">
          <input
            type="text"
            value={stepText}
            onChange={(e) => setStepText(e.target.value)}
            placeholder="Add step..."
            aria-label="Add checklist step"
            className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-[#F6F5F1]/70 dark:bg-[#191922] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            disabled={!stepText.trim()}
            className="rounded-xl bg-slate-900 dark:bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-40 transition-colors cursor-pointer"
          >
            Add
          </button>
        </form>

        {steps.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 py-1">
            Break this sprint into small concrete steps to stay locked in.
          </p>
        ) : (
          <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {steps.map((step) => (
              <li
                key={step.id}
                className="group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 bg-[#F6F5F1]/70 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.06]"
              >
                <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={step.done}
                    onChange={() => handleToggleStep(step.id)}
                    aria-label={`Toggle ${step.text}`}
                    className="h-4 w-4 rounded border-slate-300 dark:border-white/20 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                  />
                  <span
                    className={`text-xs font-medium truncate ${
                      step.done
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {step.text}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => handleRemoveStep(step.id)}
                  aria-label={`Remove ${step.text}`}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-70 sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer shrink-0"
                >
                  <X size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Audio & Sound Controls */}
      <AmbientSoundControl
        running={running}
        muted={muted}
        onToggleMute={onToggleMute}
        sfxEnabled={sfxEnabled}
        onToggleSfx={onToggleSfx}
        tickEnabled={tickEnabled}
        onToggleTick={onToggleTick}
        onTestSound={onTestSound}
        desktopNotify={desktopNotify}
        onToggleDesktopNotify={onToggleDesktopNotify}
        showStudioExtras
      />
    </div>
  );
};

export default FocusCompanionPanel;
