import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Bell, Sparkles } from 'lucide-react';
import { AmbientEngine, type AmbientPreset } from '../audio/ambientEngine';

export type AmbientPlaybackMode = 'running-only' | 'continuous';

const AMBIENT_STORAGE_KEY = 'devtrack:focus-ambient-prefs-v1';

interface AmbientPrefs {
  preset: AmbientPreset | 'off';
  volume: number;
  playbackMode: AmbientPlaybackMode;
}

const DEFAULT_AMBIENT_PREFS: AmbientPrefs = {
  preset: 'off',
  volume: 0.4,
  playbackMode: 'running-only',
};

const VALID_PRESETS = new Set<string>(['off', 'rain', 'white-noise', 'brown-noise', 'forest', 'lo-fi']);

function readAmbientPrefs(): AmbientPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_AMBIENT_PREFS };
    const raw = window.localStorage.getItem(AMBIENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AMBIENT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AmbientPrefs>;
    return {
      preset:
        typeof parsed.preset === 'string' && VALID_PRESETS.has(parsed.preset)
          ? (parsed.preset as AmbientPreset | 'off')
          : 'off',
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_AMBIENT_PREFS.volume,
      playbackMode: parsed.playbackMode === 'continuous' ? 'continuous' : 'running-only',
    };
  } catch {
    return { ...DEFAULT_AMBIENT_PREFS };
  }
}

function writeAmbientPrefs(prefs: AmbientPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(AMBIENT_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage failures
  }
}

const presets: ReadonlyArray<{ value: AmbientPreset | 'off'; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 'rain', label: 'Rain' },
  { value: 'white-noise', label: 'White Noise' },
  { value: 'brown-noise', label: 'Brown Noise' },
  { value: 'forest', label: 'Forest' },
  { value: 'lo-fi', label: 'Lo-Fi' },
];

export interface AmbientSoundControlProps {
  running: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  sfxEnabled?: boolean;
  onToggleSfx?: () => void;
  tickEnabled?: boolean;
  onToggleTick?: () => void;
  onTestSound?: () => void;
  desktopNotify?: boolean;
  onToggleDesktopNotify?: () => void;
  showStudioExtras?: boolean;
}

export function AmbientSoundControl({
  running,
  muted = false,
  onToggleMute,
  sfxEnabled = true,
  onToggleSfx,
  tickEnabled = false,
  onToggleTick,
  onTestSound,
  desktopNotify = false,
  onToggleDesktopNotify,
  showStudioExtras = false,
}: AmbientSoundControlProps) {
  const initialPrefs = useRef(readAmbientPrefs()).current;
  const [preset, setPreset] = useState<AmbientPreset | 'off'>(initialPrefs.preset);
  const [volume, setVolume] = useState(initialPrefs.volume);
  const [playbackMode, setPlaybackMode] = useState<AmbientPlaybackMode>(initialPrefs.playbackMode);
  const [error, setError] = useState(false);
  const engine = useRef<AmbientEngine | null>(null);
  const request = useRef(0);

  const shouldPlay = !muted && preset !== 'off' && (playbackMode === 'continuous' || running);

  useEffect(() => {
    writeAmbientPrefs({ preset, volume, playbackMode });
  }, [preset, volume, playbackMode]);

  useEffect(() => {
    if (preset === 'off') return;
    const current = engine.current;
    if (!current) {
      // Only start a saved ambient preset automatically once playback actually needs to become active
      if (!shouldPlay) return;
      const change = ++request.current;
      try {
        engine.current = new AmbientEngine();
        void engine.current.play(preset, volume, true).catch(() => {
          if (request.current === change) setError(true);
        });
      } catch {
        setError(true);
      }
      return;
    }
    const change = ++request.current;
    void current.setActive(shouldPlay).catch(() => {
      if (request.current === change) setError(true);
    });
  }, [preset, shouldPlay, volume]);

  useEffect(() => () => {
    request.current++;
    engine.current?.stop();
    engine.current = null;
  }, []);

  function select(next: AmbientPreset | 'off') {
    const change = ++request.current;
    setError(false);
    setPreset(next);

    if (next === 'off') {
      engine.current?.stop();
      engine.current = null;
      return;
    }

    const activeNow = !muted && (playbackMode === 'continuous' || running);
    try {
      engine.current ??= new AmbientEngine();
      void engine.current.play(next, volume, activeNow).catch(() => {
        if (request.current === change) setError(true);
      });
    } catch {
      setError(true);
    }
  }

  return (
    <fieldset className="relative z-10 flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] p-4 text-slate-700 dark:text-slate-200">
      <legend className="px-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
        Ambient sound
      </legend>

      <div className="flex flex-wrap gap-1.5">
        {presets.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={preset === value}
            onClick={() => select(value)}
            className="rounded-full px-3 py-1.5 text-xs font-semibold border border-transparent text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-emerald-600 aria-pressed:bg-emerald-100 dark:aria-pressed:bg-emerald-500/25 aria-pressed:text-emerald-800 dark:aria-pressed:text-emerald-200 dark:aria-pressed:border-emerald-500/40 transition-colors cursor-pointer"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          Volume
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            onChange={(event) => {
              const next = Number(event.currentTarget.value) / 100;
              setVolume(next);
              engine.current?.setVolume(next);
            }}
            className="w-24 cursor-pointer accent-emerald-600 dark:accent-emerald-400"
          />
        </label>

        {/* Playback behavior toggle */}
        <div
          className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] p-0.5 text-[11px] font-semibold"
          role="group"
          aria-label="Ambient playback trigger"
        >
          <button
            type="button"
            aria-pressed={playbackMode === 'running-only'}
            onClick={() => setPlaybackMode('running-only')}
            className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
              playbackMode === 'running-only'
                ? 'bg-white dark:bg-[#1E1E28] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Play only while running
          </button>
          <button
            type="button"
            aria-pressed={playbackMode === 'continuous'}
            onClick={() => setPlaybackMode('continuous')}
            className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
              playbackMode === 'continuous'
                ? 'bg-white dark:bg-[#1E1E28] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Continuous preview
          </button>
        </div>
      </div>

      {showStudioExtras && (
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-200/80 dark:border-white/10">
          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.05] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F6F5F1] dark:hover:bg-white/10 cursor-pointer"
            >
              {muted ? <VolumeX size={13} className="text-rose-500" /> : <Volume2 size={13} className="text-emerald-500" />}
              {muted ? 'Unmute (M)' : 'Mute (M)'}
            </button>
          )}
          {onToggleSfx && (
            <button
              type="button"
              onClick={onToggleSfx}
              aria-pressed={sfxEnabled}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                sfxEnabled
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-500 dark:text-slate-400'
              }`}
            >
              <Sparkles size={12} />
              Chimes {sfxEnabled ? 'On' : 'Off'}
            </button>
          )}
          {onToggleTick && (
            <button
              type="button"
              onClick={onToggleTick}
              aria-pressed={tickEnabled}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                tickEnabled
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-500 dark:text-slate-400'
              }`}
            >
              Tick {tickEnabled ? 'On' : 'Off'}
            </button>
          )}
          {onTestSound && (
            <button
              type="button"
              onClick={onTestSound}
              className="rounded-lg border border-slate-200 dark:border-white/10 bg-[#F6F5F1] dark:bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              Test Sound
            </button>
          )}
          {onToggleDesktopNotify && (
            <button
              type="button"
              onClick={onToggleDesktopNotify}
              aria-pressed={desktopNotify}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                desktopNotify
                  ? 'border-teal-200 dark:border-teal-500/30 bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-200'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-500 dark:text-slate-400'
              }`}
            >
              <Bell size={12} />
              Desktop Alert {desktopNotify ? 'On' : 'Off'}
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="status" className="text-xs text-rose-700 dark:text-rose-400">
          Audio could not start. Select a preset to try again.
        </p>
      )}
      {!error && preset !== 'off' && muted && (
        <p className="text-xs text-slate-600 dark:text-slate-400">Audio muted.</p>
      )}
      {!error && preset !== 'off' && !muted && playbackMode === 'running-only' && !running && (
        <p className="text-xs text-slate-600 dark:text-slate-400">Plays while the timer is running.</p>
      )}
    </fieldset>
  );
}
