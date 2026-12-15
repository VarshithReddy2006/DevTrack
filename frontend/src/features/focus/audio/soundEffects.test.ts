import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isSfxEnabled,
  isTickEnabled,
  playBreakDoneBell,
  playCompleteBell,
  playPauseClick,
  playStartChime,
  playTick,
  resetSfxContextForTests,
  setSfxEnabled,
  setTickEnabled,
} from './soundEffects';

function mockSfxAudioContext() {
  const oscillators: Array<{
    type: OscillatorType;
    frequency: { setValueAtTime: ReturnType<typeof vi.fn>; exponentialRampToValueAtTime: ReturnType<typeof vi.fn> };
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];

  const context = {
    state: 'running',
    currentTime: 10,
    destination: {},
    createOscillator: vi.fn(() => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }),
    createGain: vi.fn(() => ({
      gain: {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    })),
    resume: vi.fn(async () => undefined),
  };

  const constructor = vi.fn(function () {
    return context;
  });
  vi.stubGlobal('AudioContext', constructor);
  return { context, constructor, oscillators };
}

describe('soundEffects', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetSfxContextForTests();
  });

  afterEach(() => {
    window.localStorage.clear();
    resetSfxContextForTests();
    vi.unstubAllGlobals();
  });

  it('plays ascending start chime, muted pause click, completion bell, and break bell', () => {
    const audio = mockSfxAudioContext();

    playStartChime();
    expect(audio.oscillators).toHaveLength(2);
    expect(audio.oscillators[0].frequency.setValueAtTime).toHaveBeenCalledWith(523.25, 10);
    expect(audio.oscillators[1].frequency.setValueAtTime).toHaveBeenCalledWith(659.25, 10.11);

    playPauseClick();
    expect(audio.oscillators).toHaveLength(3);
    expect(audio.oscillators[2].type).toBe('triangle');

    playCompleteBell();
    expect(audio.oscillators).toHaveLength(6);

    playBreakDoneBell();
    expect(audio.oscillators).toHaveLength(8);
  });

  it('persists sfx and tick preferences in localStorage and respects mute/tick gates', () => {
    const audio = mockSfxAudioContext();

    expect(isSfxEnabled()).toBe(true);
    expect(isTickEnabled()).toBe(false);

    // Tick is disabled by default
    playTick();
    expect(audio.oscillators).toHaveLength(0);

    setTickEnabled(true);
    expect(isTickEnabled()).toBe(true);
    playTick();
    expect(audio.oscillators).toHaveLength(1);

    // Disabling SFX silences both chimes and ticks
    setSfxEnabled(false);
    expect(isSfxEnabled()).toBe(false);
    playStartChime();
    playCompleteBell();
    playTick();
    expect(audio.oscillators).toHaveLength(1);
  });

  it('is a graceful no-op when Web Audio AudioContext is unavailable', () => {
    vi.stubGlobal('AudioContext', undefined);

    expect(() => playStartChime()).not.toThrow();
    expect(() => playPauseClick()).not.toThrow();
    expect(() => playCompleteBell()).not.toThrow();
    expect(() => playBreakDoneBell()).not.toThrow();
    setTickEnabled(true);
    expect(() => playTick()).not.toThrow();
  });
});
