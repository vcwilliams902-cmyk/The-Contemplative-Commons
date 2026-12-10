import { ARCH } from '../data/blueprintData';

/**
 * 100% Procedural Web Audio API spatial acoustic engine.
 * Models the three acoustic zones described in the architectural blueprint:
 * 1. Resonant Central Dome (gentle harmonic breath under the oculus)
 * 2. Hushed Living Library Perimeter (soft filtered air/wood absorption)
 * 3. Adjacent Commons & Hearth (warm kettle simmer & gentle hearth ambience)
 * Plus an interactive singing bowl chime whose decay responds to the visitor's room zone.
 */
export class AcousticEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private domeGain: GainNode | null = null;
  private libraryGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);
    this.masterGain = master;

    // 1. Central Dome Resonance (warm open fifth contemplative drone, very subtle)
    const domeGain = ctx.createGain();
    domeGain.gain.value = 0.18;
    const domeFilter = ctx.createBiquadFilter();
    domeFilter.type = 'lowpass';
    domeFilter.frequency.value = 340;
    domeFilter.Q.value = 1.4;
    domeFilter.connect(domeGain);
    domeGain.connect(master);
    this.domeGain = domeGain;

    const freqs = [110, 164.81, 220]; // A2, E3, A3 — gentle natural harmonic fifth
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.09 : idx === 1 ? 0.055 : 0.035;

      // Very slow breath modulation (0.08 Hz = ~12.5 s meditative inhale/exhale)
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.075 + idx * 0.014;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = g.gain.value * 0.35;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      lfo.start();

      osc.connect(g);
      g.connect(domeFilter);
      osc.start();
    });

    // Shared brown-noise buffer for organic room tone & hearth kettle simmer
    const sampleRate = ctx.sampleRate;
    const noiseLen = sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, noiseLen, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLen; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    // 2. Living Library Hush (very soft warm acoustic air around the perimeter shelves)
    const libSrc = ctx.createBufferSource();
    libSrc.buffer = noiseBuffer;
    libSrc.loop = true;
    const libFilter = ctx.createBiquadFilter();
    libFilter.type = 'bandpass';
    libFilter.frequency.value = 180;
    libFilter.Q.value = 0.6;
    const libGain = ctx.createGain();
    libGain.gain.value = 0.08;
    libSrc.connect(libFilter);
    libFilter.connect(libGain);
    libGain.connect(master);
    libSrc.start();
    this.libraryGain = libGain;

    // 3. Adjacent Hearth & Tea Kettle Simmer (warmer mid-band texture)
    const hearthSrc = ctx.createBufferSource();
    hearthSrc.buffer = noiseBuffer;
    hearthSrc.loop = true;
    const hearthFilter = ctx.createBiquadFilter();
    hearthFilter.type = 'bandpass';
    hearthFilter.frequency.value = 640;
    hearthFilter.Q.value = 1.1;
    const hearthGain = ctx.createGain();
    hearthGain.gain.value = 0.0;
    hearthSrc.connect(hearthFilter);
    hearthFilter.connect(hearthGain);
    hearthGain.connect(master);
    hearthSrc.start();
    this.hearthGain = hearthGain;

    return ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (next) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      this.masterGain.gain.setTargetAtTime(0.45, ctx.currentTime, 0.35);
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Continuously cross-fade the spatial acoustic mix based on player coordinates.
   */
  public updatePosition(x: number, z: number): void {
    if (!this.enabled || !this.ctx || !this.domeGain || !this.libraryGain || !this.hearthGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const r = Math.hypot(x, z);

    // Hearth presence rises smoothly as visitor walks past the East archway (x > 14)
    const hearthMix = Math.max(0, Math.min(1, (x - (ARCH.hearthStartX - 1.5)) / 5.0));
    // Dome resonance peaks directly beneath the oculus (r < 6m) and attenuates toward shelves
    const domeMix = (1 - hearthMix) * Math.max(0.08, 1 - Math.max(0, r - 2.5) / 13.0);
    // Quiet wood/paper library hush increases near the perimeter bookshelves
    const libMix = (1 - hearthMix) * Math.max(0.06, Math.min(1, (r - 6.0) / 8.5));

    this.domeGain.gain.setTargetAtTime(domeMix * 0.32, now, 0.18);
    this.libraryGain.gain.setTargetAtTime(libMix * 0.14, now, 0.18);
    this.hearthGain.gain.setTargetAtTime(hearthMix * 0.24, now, 0.18);
  }

  /**
   * Triggers a resonant harmonic singing bowl chime whose acoustic tail
   * responds physically to whether the visitor stands under the curved dome,
   * in the hushed library alcoves, or inside the separated Adjacent Hearth.
   */
  public triggerChime(x: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const r = Math.hypot(x, z);
    const inHearth = x > ARCH.hearthStartX - 0.5;
    // Acoustic decay scales from 5.8s under the curved plaster dome down to 2.0s in the Hearth
    const decaySec = inHearth ? 2.1 : Math.max(2.4, 5.8 - r * 0.22);

    const chimeOut = ctx.createGain();
    chimeOut.gain.setValueAtTime(0.0001, now);
    chimeOut.gain.linearRampToValueAtTime(0.24, now + 0.025);
    chimeOut.gain.exponentialRampToValueAtTime(0.0001, now + decaySec);
    chimeOut.connect(ctx.destination);

    // Bronze singing bowl partials with subtle acoustic beating
    const partials: [number, number][] = [
      [256, 0.55],
      [257.4, 0.32],
      [512, 0.28],
      [742, 0.14],
      [1028, 0.08],
    ];

    partials.forEach(([freq, amp]) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decaySec * (freq > 600 ? 0.55 : 1.0));
      osc.connect(g);
      g.connect(chimeOut);
      osc.start(now);
      osc.stop(now + decaySec + 0.1);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
