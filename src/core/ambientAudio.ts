/**
 * Procedural ambient space audio synthesizer built solely with the Web Audio API.
 * Zero external files, zero copyrighted music, and never starts until explicitly enabled.
 */
export interface AmbientAudioController {
  start(volume: number): void;
  setVolume(volume: number): void;
  playTravelWhoosh(volume: number): void;
  stop(): void;
  dispose(): void;
  isRunning(): boolean;
}

export function createAmbientAudioController(): AmbientAudioController {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let droneOscA: OscillatorNode | null = null;
  let droneOscB: OscillatorNode | null = null;
  let subOsc: OscillatorNode | null = null;
  let lfoOsc: OscillatorNode | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let running = false;

  const ensureGraph = (volume: number) => {
    if (ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // Warm deep-space harmonic drone pad.
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(220, ctx.currentTime);
    droneFilter.Q.setValueAtTime(0.8, ctx.currentTime);
    droneFilter.connect(masterGain);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.24, ctx.currentTime);
    droneGain.connect(droneFilter);

    droneOscA = ctx.createOscillator();
    droneOscA.type = 'sine';
    droneOscA.frequency.setValueAtTime(55, ctx.currentTime); // A1
    droneOscA.connect(droneGain);
    droneOscA.start();

    droneOscB = ctx.createOscillator();
    droneOscB.type = 'triangle';
    droneOscB.frequency.setValueAtTime(82.41, ctx.currentTime); // E2 fifth
    droneOscB.detune.setValueAtTime(4, ctx.currentTime);
    const oscBGain = ctx.createGain();
    oscBGain.gain.setValueAtTime(0.09, ctx.currentTime);
    droneOscB.connect(oscBGain);
    oscBGain.connect(droneFilter);
    droneOscB.start();

    subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(27.5, ctx.currentTime); // Sub A0
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18, ctx.currentTime);
    subOsc.connect(subGain);
    subGain.connect(masterGain);
    subOsc.start();

    // Soft filtered cosmic wind noise buffer (2 seconds looped).
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      // Gentle brown-ish noise smoothing.
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 1.8;
    }

    noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(185, ctx.currentTime);
    windFilter.Q.setValueAtTime(0.9, ctx.currentTime);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.16, ctx.currentTime);

    // Slow LFO sweeping filter cutoff for organic breathing space ambience.
    lfoOsc = ctx.createOscillator();
    lfoOsc.type = 'sine';
    lfoOsc.frequency.setValueAtTime(0.075, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(75, ctx.currentTime);
    lfoOsc.connect(lfoGain);
    lfoGain.connect(windFilter.frequency);
    lfoOsc.start();

    noiseSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    noiseSource.start();

    const safeVol = Math.max(0, Math.min(1, volume)) * 0.45;
    masterGain.gain.linearRampToValueAtTime(safeVol, ctx.currentTime + 0.8);
  };

  return {
    start(volume: number) {
      if (typeof window === 'undefined') return;
      ensureGraph(volume);
      if (ctx && masterGain) {
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const safeVol = Math.max(0, Math.min(1, volume)) * 0.45;
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.linearRampToValueAtTime(safeVol, ctx.currentTime + 0.45);
        running = true;
      }
    },

    setVolume(volume: number) {
      if (!ctx || !masterGain || !running) return;
      const safeVol = Math.max(0, Math.min(1, volume)) * 0.45;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(safeVol, ctx.currentTime + 0.12);
    },

    playTravelWhoosh(volume: number) {
      if (!ctx || !masterGain || !running) return;
      try {
        const now = ctx.currentTime;
        const duration = 1.35;
        const sampleRate = ctx.sampleRate;
        const len = Math.floor(sampleRate * duration);
        const buf = ctx.createBuffer(1, len, sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.4, now);
        filter.frequency.setValueAtTime(120, now);
        filter.frequency.exponentialRampToValueAtTime(980, now + duration * 0.42);
        filter.frequency.exponentialRampToValueAtTime(140, now + duration);

        const gain = ctx.createGain();
        const peak = Math.max(0, Math.min(1, volume)) * 0.28;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + duration * 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        src.start(now);
        src.stop(now + duration + 0.05);
      } catch {
        // Ignore audio scheduling errors safely.
      }
    },

    stop() {
      if (!ctx || !masterGain) return;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      running = false;
    },

    dispose() {
      running = false;
      try {
        droneOscA?.stop();
        droneOscB?.stop();
        subOsc?.stop();
        lfoOsc?.stop();
        noiseSource?.stop();
      } catch {
        // Ignore already-stopped nodes.
      }
      droneOscA = null;
      droneOscB = null;
      subOsc = null;
      lfoOsc = null;
      noiseSource = null;
      masterGain = null;
      if (ctx) {
        void ctx.close();
        ctx = null;
      }
    },

    isRunning() {
      return running;
    },
  };
}
