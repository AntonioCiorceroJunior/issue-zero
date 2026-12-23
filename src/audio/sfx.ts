/**
 * Sample-based non-vocal Web Audio SFX engine for Issue Zero.
 * Loads and plays real CC0 1.0 recorded sound effects from /assets/sfx/.
 * Zero synthetic oscillator beeps, zero spoken/vocal audio, zero TTS.
 */

type SfxKey =
  | 'gunshot'
  | 'sword_slash'
  | 'black_hole'
  | 'boot_on'
  | 'boot_off'
  | 'heal_thorns'
  | 'mine_hit'
  | 'loot_pickup'
  | 'zombie_hit'
  | 'page_flip'
  | 'alert';

const SFX_FILES: Record<SfxKey, string> = {
  gunshot: '/assets/sfx/gunshot.ogg',
  sword_slash: '/assets/sfx/sword_slash.ogg',
  black_hole: '/assets/sfx/black_hole.ogg',
  boot_on: '/assets/sfx/boot_on.ogg',
  boot_off: '/assets/sfx/boot_off.ogg',
  heal_thorns: '/assets/sfx/heal_thorns.ogg',
  mine_hit: '/assets/sfx/mine_hit.ogg',
  loot_pickup: '/assets/sfx/loot_pickup.ogg',
  zombie_hit: '/assets/sfx/zombie_hit.ogg',
  page_flip: '/assets/sfx/page_flip.ogg',
  alert: '/assets/sfx/alert.ogg',
};

const SFX_GAINS: Record<SfxKey, number> = {
  gunshot: 0.72,
  sword_slash: 0.75,
  black_hole: 0.8,
  boot_on: 0.7,
  boot_off: 0.62,
  heal_thorns: 0.58,
  mine_hit: 0.68,
  loot_pickup: 0.66,
  zombie_hit: 0.74,
  page_flip: 0.82,
  alert: 0.7,
};

export class SfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loading = new Map<SfxKey, Promise<AudioBuffer | null>>();
  private preloaded = false;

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
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.masterGain = null;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (this.ctx && !this.preloaded) {
      this.preloaded = true;
      for (const key of Object.keys(SFX_FILES) as SfxKey[]) {
        void this.loadBuffer(key);
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        muted ? 0 : 0.72,
        this.ctx.currentTime,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private async loadBuffer(key: SfxKey): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const existing = this.loading.get(key);
    if (existing) return existing;

    const ctx = this.ctx;
    if (!ctx || typeof fetch === 'undefined') return null;

    const promise = fetch(SFX_FILES[key])
      .then((res) => {
        if (!res.ok) return null;
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (!arr) return null;
        return ctx.decodeAudioData(arr);
      })
      .then((decoded) => {
        if (decoded) {
          this.buffers.set(key, decoded);
        }
        this.loading.delete(key);
        return decoded;
      })
      .catch(() => {
        this.loading.delete(key);
        return null;
      });

    this.loading.set(key, promise);
    return promise;
  }

  private playBuffer(key: SfxKey, buffer: AudioBuffer): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') return;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.94 + Math.random() * 0.12;

    const gain = this.ctx.createGain();
    gain.gain.value = SFX_GAINS[key];

    source.connect(gain);
    gain.connect(this.masterGain);
    source.start(0);
  }

  private playSample(key: SfxKey): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') return;

    const cached = this.buffers.get(key);
    if (cached) {
      this.playBuffer(key, cached);
      return;
    }

    void this.loadBuffer(key).then((decoded) => {
      if (decoded) {
        this.playBuffer(key, decoded);
      }
    });
  }

  public playGunshot(): void {
    this.playSample('gunshot');
  }

  public playSwordSlash(): void {
    this.playSample('sword_slash');
  }

  public playBlackHolePulse(): void {
    this.playSample('black_hole');
  }

  public playMagneticBootToggle(active: boolean): void {
    this.playSample(active ? 'boot_on' : 'boot_off');
  }

  public playHealThorns(): void {
    this.playSample('heal_thorns');
  }

  public playMineHit(): void {
    this.playSample('mine_hit');
  }

  public playLootPickup(): void {
    this.playSample('loot_pickup');
  }

  public playZombieHit(): void {
    this.playSample('zombie_hit');
  }

  public playPageFlip(): void {
    this.playSample('page_flip');
  }

  public playAlert(): void {
    this.playSample('alert');
  }
}
