// ============================================================================
// soundEffects.ts — Tactile Web Audio API sound effects for Focus Studio
// ============================================================================

const SFX_STORAGE_KEY = 'devtrack:focus-sfx-prefs-v1';

interface SfxPrefs {
  enabled: boolean;
  tickEnabled: boolean;
}

const DEFAULT_PREFS: SfxPrefs = {
  enabled: true,
  tickEnabled: false,
};

let sharedContext: AudioContext | null = null;

function readPrefs(): SfxPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_PREFS };
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SfxPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      tickEnabled:
        typeof parsed.tickEnabled === 'boolean' ? parsed.tickEnabled : DEFAULT_PREFS.tickEnabled,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function writePrefs(prefs: SfxPrefs): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SFX_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage failures in sandboxed browsers
  }
}

function getSfxContext(): AudioContext | null {
  try {
    const scope = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
    const Context = scope.AudioContext ?? scope.webkitAudioContext;
    if (!Context) return null;

    if (!sharedContext || sharedContext.state === 'closed') {
      sharedContext = new Context();
    }
    if (sharedContext.state === 'suspended') {
      void sharedContext.resume().catch(() => undefined);
    }
    return sharedContext;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  options: {
    startFreq: number;
    endFreq?: number;
    type?: OscillatorType;
    delay?: number;
    duration?: number;
    peakGain?: number;
  }
): void {
  const {
    startFreq,
    endFreq,
    type = 'sine',
    delay = 0,
    duration = 0.25,
    peakGain = 0.12,
  } = options;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t0 = ctx.currentTime + delay;

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, t0);
  if (typeof endFreq === 'number') {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
  }

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.03, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export function isSfxEnabled(): boolean {
  return readPrefs().enabled;
}

export function setSfxEnabled(enabled: boolean): void {
  const current = readPrefs();
  writePrefs({ ...current, enabled });
}

export function isTickEnabled(): boolean {
  return readPrefs().tickEnabled;
}

export function setTickEnabled(tickEnabled: boolean): void {
  const current = readPrefs();
  writePrefs({ ...current, tickEnabled });
}

export function resetSfxContextForTests(): void {
  sharedContext = null;
}

/** Crisp, gentle ascending two-note tone on sprint start/resume. */
export function playStartChime(): void {
  if (!isSfxEnabled()) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  try {
    playTone(ctx, { startFreq: 523.25, type: 'sine', delay: 0, duration: 0.22, peakGain: 0.11 });
    playTone(ctx, { startFreq: 659.25, type: 'sine', delay: 0.11, duration: 0.34, peakGain: 0.12 });
  } catch {
    // Graceful no-op when audio scheduling fails
  }
}

/** Subtle muted click when pausing or toggling controls. */
export function playPauseClick(): void {
  if (!isSfxEnabled()) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  try {
    playTone(ctx, {
      startFreq: 320,
      endFreq: 180,
      type: 'triangle',
      delay: 0,
      duration: 0.06,
      peakGain: 0.08,
    });
  } catch {
    // Graceful no-op
  }
}

/** Warm harmonic completion bell on finishing a focus sprint. */
export function playCompleteBell(): void {
  if (!isSfxEnabled()) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  try {
    playTone(ctx, { startFreq: 659.25, type: 'sine', delay: 0, duration: 1.2, peakGain: 0.14 });
    playTone(ctx, { startFreq: 880.0, type: 'sine', delay: 0.16, duration: 1.5, peakGain: 0.14 });
    playTone(ctx, { startFreq: 1318.51, type: 'sine', delay: 0.32, duration: 1.4, peakGain: 0.07 });
  } catch {
    // Graceful no-op
  }
}

/** Gentle soft double chime when a break interval completes. */
export function playBreakDoneBell(): void {
  if (!isSfxEnabled()) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  try {
    playTone(ctx, { startFreq: 587.33, type: 'sine', delay: 0, duration: 0.55, peakGain: 0.1 });
    playTone(ctx, { startFreq: 783.99, type: 'sine', delay: 0.22, duration: 0.75, peakGain: 0.11 });
  } catch {
    // Graceful no-op
  }
}

/** Subtle optional 1Hz tick when tick mode is enabled. */
export function playTick(): void {
  const prefs = readPrefs();
  if (!prefs.enabled || !prefs.tickEnabled) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  try {
    playTone(ctx, {
      startFreq: 950,
      endFreq: 600,
      type: 'sine',
      delay: 0,
      duration: 0.022,
      peakGain: 0.025,
    });
  } catch {
    // Graceful no-op
  }
}
