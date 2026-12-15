import { afterEach, expect, it, vi } from 'vitest';
import { AmbientEngine } from './ambientEngine';

function fakeContext() {
  const node = () => ({
    connect: vi.fn((target: unknown) => target),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    gain: { value: 0, setTargetAtTime: vi.fn() },
    frequency: { value: 0 },
    detune: { value: 0 },
  });
  const context = {
    state: 'suspended',
    currentTime: 0,
    destination: {},
    createGain: vi.fn(node),
    createOscillator: vi.fn(node),
    resume: vi.fn(async () => { context.state = 'running'; }),
    suspend: vi.fn(async () => { context.state = 'suspended'; }),
    close: vi.fn(async () => { context.state = 'closed'; }),
  };
  return context;
}

afterEach(() => vi.unstubAllGlobals());

it('can be built and stopped without Web Audio, and rejects play', async () => {
  vi.stubGlobal('AudioContext', undefined);
  const engine = new AmbientEngine();

  expect(() => engine.setVolume(0.5)).not.toThrow();
  await expect(engine.setActive(true)).resolves.toBeUndefined();
  await expect(engine.play('lo-fi', 0.5, true)).rejects.toThrow('not supported');
  expect(() => engine.stop()).not.toThrow();
});

it('opens a new context when played again after stop', async () => {
  const contexts: ReturnType<typeof fakeContext>[] = [];
  vi.stubGlobal('AudioContext', vi.fn(function () {
    contexts.push(fakeContext());
    return contexts[contexts.length - 1];
  }));
  const engine = new AmbientEngine();

  await engine.play('lo-fi', 0.5, true);
  engine.stop();
  await engine.play('lo-fi', 0.5, true);

  expect(contexts.map((context) => context.state)).toEqual(['closed', 'running']);
});

it('keeps releasing sources when one refuses to stop', async () => {
  const context = fakeContext();
  vi.stubGlobal('AudioContext', vi.fn(function () { return context; }));
  const engine = new AmbientEngine();
  await engine.play('lo-fi', 0.5, true);

  const sources = context.createOscillator.mock.results.map((result) => result.value);
  sources[0].stop.mockImplementation(() => { throw new Error('InvalidStateError'); });

  expect(() => engine.stop()).not.toThrow();
  for (const source of sources) expect(source.disconnect).toHaveBeenCalled();
});

function noiseContext() {
  const filters: Array<{ type: string; frequency: { value: number }; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }> = [];
  const bufferSources: Array<{ buffer: unknown; loop: boolean; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
  const oscillators: Array<{ frequency: { value: number }; detune: { value: number }; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];

  const context = {
    state: 'suspended',
    sampleRate: 32,
    currentTime: 0,
    destination: {},
    createGain: vi.fn(() => ({
      connect: vi.fn((target: unknown) => target),
      disconnect: vi.fn(),
      gain: { value: 0, setTargetAtTime: vi.fn() },
    })),
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(128) })),
    createBufferSource: vi.fn(() => {
      const src = {
        buffer: null as unknown,
        loop: false,
        connect: vi.fn((target: unknown) => target),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      bufferSources.push(src);
      return src;
    }),
    createBiquadFilter: vi.fn(() => {
      const f = {
        type: '',
        frequency: { value: 0 },
        connect: vi.fn((target: unknown) => target),
        disconnect: vi.fn(),
      };
      filters.push(f);
      return f;
    }),
    createOscillator: vi.fn(() => {
      const osc = {
        frequency: { value: 0 },
        detune: { value: 0 },
        connect: vi.fn((target: unknown) => target),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(osc);
      return osc;
    }),
    resume: vi.fn(async () => { context.state = 'running'; }),
    suspend: vi.fn(async () => { context.state = 'suspended'; }),
    close: vi.fn(async () => { context.state = 'closed'; }),
  };
  return { context, filters, bufferSources, oscillators };
}

it('synthesizes warm lowpass brown-noise and modulated bandpass forest soundscapes cleanly', async () => {
  const mock = noiseContext();
  vi.stubGlobal('AudioContext', vi.fn(function () { return mock.context; }));
  const engine = new AmbientEngine();

  await engine.play('brown-noise', 0.6, true);
  expect(mock.filters[0].type).toBe('lowpass');
  expect(mock.filters[0].frequency.value).toBe(380);
  expect(mock.oscillators).toHaveLength(0);

  await engine.play('forest', 0.5, true);
  expect(mock.bufferSources[0].stop).toHaveBeenCalledOnce();
  expect(mock.filters[1].type).toBe('bandpass');
  expect(mock.filters[1].frequency.value).toBe(620);
  expect(mock.oscillators).toHaveLength(2);

  engine.stop();
  expect(mock.bufferSources[1].stop).toHaveBeenCalledOnce();
  for (const osc of mock.oscillators) {
    expect(osc.stop).toHaveBeenCalledOnce();
    expect(osc.disconnect).toHaveBeenCalledOnce();
  }
});
