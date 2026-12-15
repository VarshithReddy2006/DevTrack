export type AmbientPreset = 'rain' | 'white-noise' | 'lo-fi' | 'brown-noise' | 'forest';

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

  private createNoise(preset: 'rain' | 'white-noise' | 'brown-noise' | 'forest') {
    const isRain = preset === 'rain';
    const isBrown = preset === 'brown-noise';
    const isForest = preset === 'forest';
    const { context, output } = this.ensureGraph();
    const { sampleRate } = context;
    const buffer = context.createBuffer(1, sampleRate * 4, sampleRate);
    const samples = buffer.getChannelData(0);
    let brownNoise = 0;
    let pinkB0 = 0;
    let pinkB1 = 0;
    for (let index = 0; index < samples.length; index++) {
      const whiteNoise = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      if (isRain) {
        brownNoise = (brownNoise + whiteNoise * 0.04) / 1.04;
        samples[index] = brownNoise * 4;
      } else if (isBrown) {
        brownNoise = (brownNoise + whiteNoise * 0.025) / 1.025;
        samples[index] = Math.max(-1, Math.min(1, brownNoise * 5.2));
      } else if (isForest) {
        // Gentle pink-tinted breeze spectrum for woodland ambience
        pinkB0 = 0.997 * pinkB0 + whiteNoise * 0.03;
        pinkB1 = 0.985 * pinkB1 + whiteNoise * 0.04;
        samples[index] = Math.max(-1, Math.min(1, (pinkB0 + pinkB1) * 1.9));
      } else {
        samples[index] = whiteNoise;
      }
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = isRain || isForest ? 'bandpass' : 'lowpass';
    filter.frequency.value = isRain ? 950 : isForest ? 620 : isBrown ? 380 : 6500;
    source.connect(filter);
    this.effects.push(filter);

    if (isRain) {
      const swell = context.createGain();
      swell.gain.value = 0.85;
      filter.connect(swell).connect(output);
      this.effects.push(swell);
      this.modulate(swell.gain, 0.31, 0.15);
    } else if (isForest) {
      const breeze = context.createGain();
      breeze.gain.value = 0.72;
      filter.connect(breeze).connect(output);
      this.effects.push(breeze);
      this.modulate(filter.frequency, 0.11, 140);
      this.modulate(breeze.gain, 0.18, 0.22);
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
