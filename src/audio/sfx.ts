/**
 * Procedural non-vocal Web Audio API sound effects engine for Issue Zero.
 * Pure synthesized foley & musical accents — zero spoken or recorded voice.
 */
export class SfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.32;
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      } catch {
        this.ctx = null;
        this.masterGain = null;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        muted ? 0 : 0.32,
        this.ctx.currentTime,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private ready(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || !this.ctx || !this.masterGain) return null;
    if (this.ctx.state === 'suspended') return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number,
    delay = 0,
  ): void {
    const r = this.ready();
    if (!r) return;
    const { ctx, out } = r;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), t0);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFreq),
      t0 + duration,
    );
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private playNoise(
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    peakGain: number,
    q = 1.2,
    delay = 0,
  ): void {
    const r = this.ready();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(60, freqStart), t0);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(60, freqEnd),
      t0 + duration,
    );

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  public playGunshot(): void {
    this.playNoise('bandpass', 2200, 320, 0.09, 0.45, 0.9);
    this.playTone('square', 240, 62, 0.07, 0.18);
  }

  public playSwordSlash(): void {
    this.playNoise('highpass', 1800, 600, 0.11, 0.3, 1.5);
    this.playTone('sawtooth', 620, 140, 0.09, 0.1);
  }

  public playBlackHolePulse(): void {
    this.playTone('sine', 190, 42, 0.42, 0.36);
    this.playTone('triangle', 95, 280, 0.36, 0.14);
    this.playNoise('lowpass', 700, 160, 0.4, 0.25, 2.2);
  }

  public playMagneticBootToggle(active: boolean): void {
    if (active) {
      this.playTone('square', 260, 110, 0.11, 0.22);
      this.playTone('sine', 520, 880, 0.09, 0.14, 0.04);
    } else {
      this.playTone('sine', 560, 220, 0.1, 0.16);
    }
  }

  public playHealThorns(): void {
    this.playTone('triangle', 440, 660, 0.16, 0.16, 0);
    this.playTone('triangle', 554, 880, 0.18, 0.14, 0.06);
    this.playNoise('bandpass', 1600, 2800, 0.18, 0.1, 1.8, 0.04);
  }

  public playMineHit(): void {
    this.playTone('square', 980, 320, 0.06, 0.14);
    this.playNoise('highpass', 2400, 900, 0.06, 0.22, 2.4);
  }

  public playLootPickup(): void {
    this.playTone('triangle', 587, 784, 0.08, 0.16, 0);
    this.playTone('triangle', 880, 1175, 0.12, 0.18, 0.07);
  }

  public playZombieHit(): void {
    this.playTone('sawtooth', 150, 58, 0.08, 0.18);
    this.playNoise('lowpass', 900, 240, 0.07, 0.16);
  }

  public playPageFlip(): void {
    this.playNoise('bandpass', 900, 2800, 0.22, 0.28, 1.1);
    this.playNoise('bandpass', 2600, 800, 0.16, 0.18, 1.2, 0.12);
  }

  public playAlert(): void {
    this.playTone('sawtooth', 520, 520, 0.11, 0.16, 0);
    this.playTone('sawtooth', 392, 392, 0.14, 0.16, 0.14);
  }
}
