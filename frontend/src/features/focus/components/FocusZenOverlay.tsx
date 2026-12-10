import React, { useEffect } from 'react';
import { Minimize2, Pause, Play, CheckCircle2, Volume2, VolumeX, SkipForward } from 'lucide-react';
import { motion } from 'framer-motion';

export interface FocusZenOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  goalTitle: string;
  phase: 'work' | 'break';
  phaseLabel: string;
  modeLabel: string;
  formattedTime: string;
  progressPercent: number;
  strokeColor: string;
  status: 'idle' | 'running' | 'paused' | 'finished';
  muted: boolean;
  onTogglePlayPause: () => void;
  onFinish: () => void;
  onSkipBreak?: () => void;
  onToggleMute: () => void;
}

export const FocusZenOverlay: React.FC<FocusZenOverlayProps> = ({
  isOpen,
  onClose,
  goalTitle,
  phase,
  phaseLabel,
  modeLabel,
  formattedTime,
  progressPercent,
  strokeColor,
  status,
  muted,
  onTogglePlayPause,
  onFinish,
  onSkipBreak,
  onToggleMute,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const radius = 132;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = Math.max(0, Math.min(100, progressPercent));
  const strokeDashoffset = circumference - (clampedPct / 100) * circumference;
  const isBreak = phase === 'break';

  return (
    <div
      data-testid="focus-zen-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Zen Focus Mode"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between p-6 sm:p-10 bg-white/95 dark:bg-[#09090D]/95 backdrop-blur-2xl text-slate-900 dark:text-slate-100"
    >
      {/* Top Bar */}
      <div className="w-full max-w-4xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider border ${
              isBreak
                ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {phaseLabel}
          </span>
          {!isBreak && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {modeLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-[#F6F5F1] dark:bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX size={15} className="text-rose-500" /> : <Volume2 size={15} />}
            <span>{muted ? 'Unmute' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-[#F6F5F1] dark:bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Minimize2 size={14} />
            Exit Zen (Esc / F)
          </button>
        </div>
      </div>

      {/* Center Goal + Large Radial Countdown */}
      <div className="flex flex-col items-center text-center gap-6 my-auto">
        <div className="space-y-1 max-w-xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
            {isBreak ? 'Recharge Interval' : 'Active Sprint Goal'}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isBreak ? phaseLabel : goalTitle}
          </h2>
        </div>

        <div className="relative w-[310px] h-[310px] flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90">
            <circle
              cx="155"
              cy="155"
              r={radius}
              fill="transparent"
              stroke="currentColor"
              className="text-slate-100 dark:text-white/10"
              strokeWidth="12"
            />
            <motion.circle
              cx="155"
              cy="155"
              r={radius}
              fill="transparent"
              stroke={isBreak ? '#10b981' : strokeColor}
              strokeWidth="12"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-500"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[4.5rem] sm:text-[5rem] font-black tracking-tighter tabular-nums leading-none text-slate-900 dark:text-white">
              {formattedTime}
            </span>
            <span className="mt-2 text-xs font-bold uppercase tracking-[0.22em] text-slate-400 dark:text-slate-400">
              {status === 'running'
                ? isBreak
                  ? 'Resting'
                  : 'Focusing'
                : status === 'paused'
                ? 'Paused'
                : 'Ready'}
            </span>
          </div>
        </div>

        {/* Zen Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onTogglePlayPause}
            className={`inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold text-white shadow-lg transition-all cursor-pointer ${
              status === 'running'
                ? 'bg-amber-500 hover:bg-amber-600'
                : isBreak
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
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
                {status === 'paused' ? 'Resume' : 'Start Focus'}
              </>
            )}
          </button>

          {isBreak && onSkipBreak ? (
            <button
              type="button"
              onClick={onSkipBreak}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F6F5F1] dark:bg-white/[0.06] px-5 py-3.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <SkipForward size={16} />
              Skip Break
            </button>
          ) : (
            (status === 'running' || status === 'paused') && (
              <button
                type="button"
                onClick={onFinish}
                className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 px-5 py-3.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors cursor-pointer"
              >
                <CheckCircle2 size={16} />
                Finish
              </button>
            )
          )}
        </div>
      </div>

      {/* Calm Footer Shortcut Hint */}
      <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
        Shortcuts: Space play/pause · M mute · Esc / F exit Zen
      </p>
    </div>
  );
};

export default FocusZenOverlay;
