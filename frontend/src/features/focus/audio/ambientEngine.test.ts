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
