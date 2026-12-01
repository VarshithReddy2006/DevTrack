export type AmbientPreset = 'rain' | 'white-noise' | 'lo-fi';

export class AmbientEngine {
  // Created on first play, so building the engine never needs Web Audio.
  private graph: { context: AudioContext; output: GainNode } | null = null;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly effects: AudioNode[] = [];
  private active = false;
  private volume = 0;

  async play(preset: AmbientPreset, volume: number, active: boolean) {
    this.clearSources();
    this.ensureGraph();
    this.active = active;
    this.setVolume(volume);
    if (preset === 'lo-fi') {
      this.createChord();
    } else {
      this.createNoise(preset);
    }

    // Unlock the context inside the preset click, even if the timer is idle.
    await this.resume();
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (!this.graph) return;
    const { context, output } = this.graph;
    output.gain.setTargetAtTime(this.active ? volume * 0.18 : 0, context.currentTime, 0.02);
  }

  async setActive(active: boolean) {
    this.active = active;
    this.setVolume(this.volume);
    if (active) {
      await this.resume();
    } else if (this.graph?.context.state === 'running') {
      await this.graph.context.suspend();
    }
  }

  private async resume() {
    const context = this.graph?.context;
    if (!context) return;
    await context.resume();
    if (!this.active && context.state === 'running') {
      await context.suspend();
    }
  }

  stop() {
    this.active = false;
    this.clearSources();
    if (!this.graph) return;
    const { context, output } = this.graph;
    this.graph = null;
    output.disconnect();
    void context.close().catch(() => undefined);
  }

  private ensureGraph() {
    if (this.graph && this.graph.context.state !== 'closed') return this.graph;

    const scope = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
    const Context = scope.AudioContext ?? scope.webkitAudioContext;
    if (!Context) throw new Error('Web Audio is not supported');

    const context = new Context();
    const output = context.createGain();
    output.gain.value = 0;
    output.connect(context.destination);
    this.graph = { context, output };
    return this.graph;
  }

  private start(source: AudioScheduledSourceNode) {
    source.start();
    this.sources.push(source);
  }

  private clearSources() {
    for (const source of this.sources.splice(0)) {
      try {
        source.stop();
      } catch {
        // Already stopped, or never started.
      }
      source.disconnect();
    }
    for (const effect of this.effects.splice(0)) {
      effect.disconnect();
    }
  }

  private createNoise(preset: 'rain' | 'white-noise') {
    const rain = preset === 'rain';
    const { context, output } = this.ensureGraph();
    const { sampleRate } = context;
    const buffer = context.createBuffer(1, sampleRate * 4, sampleRate);
    const samples = buffer.getChannelData(0);
    let brownNoise = 0;
    for (let index = 0; index < samples.length; index++) {
      const whiteNoise = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      if (rain) {
        brownNoise = (brownNoise + whiteNoise * 0.04) / 1.04;
        samples[index] = brownNoise * 4;
      } else {
        samples[index] = whiteNoise;
      }
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = rain ? 'bandpass' : 'lowpass';
    filter.frequency.value = rain ? 950 : 6500;
    source.connect(filter);
    this.effects.push(filter);

    if (rain) {
      const swell = context.createGain();
      swell.gain.value = 0.85;
      filter.connect(swell).connect(output);
      this.effects.push(swell);
      this.modulate(swell.gain, 0.31, 0.15);
    } else {
      filter.connect(output);
    }
    this.start(source);
  }

  private createChord() {
    const { context, output } = this.ensureGraph();
    const mix = context.createGain();
    mix.gain.value = 0.11;
    mix.connect(output);
    this.effects.push(mix);

    for (const frequency of [130.81, 164.81, 196, 246.94]) {
      const tone = context.createOscillator();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      tone.connect(mix);
      this.modulate(tone.detune, frequency / 600, 4);
      this.start(tone);
    }
  }

  private modulate(parameter: AudioParam, frequency: number, depth: number) {
    const { context } = this.ensureGraph();
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = depth;
    oscillator.connect(gain);
    gain.connect(parameter);
    this.effects.push(gain);
    this.start(oscillator);
  }
}
