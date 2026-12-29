/**
 * Procedural Web Audio synthesizer for authentic yakiniku grilling cues.
 * Reacts dynamically to moisture evaporation, fat rendering, and flare-ups.
 */
class SizzleAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sizzleGain: GainNode | null = null;
  private sizzleFilter: BiquadFilterNode | null = null;
  private flareGain: GainNode | null = null;
  private flareFilter: BiquadFilterNode | null = null;
  private muted = false;
  private started = false;

  unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        // Subtle crackle peaks over pink-ish base
        const r = Math.random() * 2 - 1;
        data[i] = Math.random() < 0.015 ? r * 1.6 : r * 0.48;
      }

      // Continuous moisture sizzle loop
      const sizzleSrc = this.ctx.createBufferSource();
      sizzleSrc.buffer = this.noiseBuffer;
      sizzleSrc.loop = true;

      this.sizzleFilter = this.ctx.createBiquadFilter();
      this.sizzleFilter.type = 'bandpass';
      this.sizzleFilter.frequency.value = 3400;
      this.sizzleFilter.Q.value = 0.85;

      this.sizzleGain = this.ctx.createGain();
      this.sizzleGain.gain.value = 0;

      sizzleSrc.connect(this.sizzleFilter);
      this.sizzleFilter.connect(this.sizzleGain);
      this.sizzleGain.connect(this.ctx.destination);
      sizzleSrc.start();

      // Low roaring fat flare-up loop
      const flareSrc = this.ctx.createBufferSource();
      flareSrc.buffer = this.noiseBuffer;
      flareSrc.loop = true;

      this.flareFilter = this.ctx.createBiquadFilter();
      this.flareFilter.type = 'lowpass';
      this.flareFilter.frequency.value = 460;

      this.flareGain = this.ctx.createGain();
      this.flareGain.gain.value = 0;

      flareSrc.connect(this.flareFilter);
      this.flareFilter.connect(this.flareGain);
      this.flareGain.connect(this.ctx.destination);
      flareSrc.start();

      this.started = true;
    } catch {
      // Fail gracefully if Web Audio is blocked
    }
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.updateAmbient(0, 0, 0);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  updateAmbient(totalSizzle: number, fatSizzle: number, flareCount: number): void {
    if (!this.ctx || !this.sizzleGain || !this.sizzleFilter || !this.flareGain || !this.flareFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.sizzleGain.gain.setTargetAtTime(0, now, 0.08);
      this.flareGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const targetGain = Math.min(0.16, totalSizzle * 0.14);
    const targetFreq = 2600 + fatSizzle * 2200; // fatty renders crackle higher & crisper
    this.sizzleGain.gain.setTargetAtTime(targetGain, now, 0.09);
    this.sizzleFilter.frequency.setTargetAtTime(targetFreq, now, 0.12);

    const fGain = Math.min(0.14, flareCount * 0.055);
    this.flareGain.gain.setTargetAtTime(fGain, now, 0.1);
  }

  playTongsClack(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1950, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playFlip(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playIceHiss(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(3800, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.68);
  }

  playGrateSwap(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [520, 780, 1140].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.035, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.17);
    });
  }

  playServeChime(quality: 'perfect' | 'good' | 'bad'): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes =
      quality === 'perfect' ? [659, 880, 1175] : quality === 'good' ? [523, 659] : [260, 195];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = quality === 'bad' ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(quality === 'bad' ? 0.06 : 0.075, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.27);
    });
  }

  playWarning(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.setValueAtTime(170, now + 0.09);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }
}

export const sizzleAudio = new SizzleAudioEngine();
