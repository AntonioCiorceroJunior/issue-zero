/**
 * Sample-based non-vocal Web Audio SFX engine for Issue Zero.
 * Loads and plays all 24 real CC0 1.0 recorded sound effects from /assets/sfx/.
 * Pure AudioBuffer playback: no oscillators, no filters, no vocal or spoken audio.
 */

import type { SoundCueId } from '../engine/types';

const SFX_FILES: Record<SoundCueId, string> = {
  weapon_unarmed: '/assets/sfx/weapon_unarmed.ogg',
  weapon_m4a4: '/assets/sfx/weapon_m4a4.ogg',
  weapon_espada_longa: '/assets/sfx/weapon_espada_longa.ogg',
  step_street: '/assets/sfx/step_street.ogg',
  step_grass: '/assets/sfx/step_grass.ogg',
  step_floor: '/assets/sfx/step_floor.ogg',
  crouch_toggle: '/assets/sfx/crouch_toggle.ogg',
  black_hole_cast: '/assets/sfx/black_hole_cast.ogg',
  boot_on: '/assets/sfx/boot_on.ogg',
  boot_off: '/assets/sfx/boot_off.ogg',
  magic_cloak_equip: '/assets/sfx/magic_cloak_equip.ogg',
  magic_heal_thorns: '/assets/sfx/magic_heal_thorns.ogg',
  book_study: '/assets/sfx/book_study.ogg',
  machine_on: '/assets/sfx/machine_on.ogg',
  machine_off: '/assets/sfx/machine_off.ogg',
  turret_shot: '/assets/sfx/turret_shot.ogg',
  zombie_hit: '/assets/sfx/zombie_hit.ogg',
  zombie_death: '/assets/sfx/zombie_death.ogg',
  zombie_spit: '/assets/sfx/zombie_spit.ogg',
  zombie_attack: '/assets/sfx/zombie_attack.ogg',
  mine_hit: '/assets/sfx/mine_hit.ogg',
  loot_pickup: '/assets/sfx/loot_pickup.ogg',
  page_flip: '/assets/sfx/page_flip.ogg',
  alert: '/assets/sfx/alert.ogg',
};

const SFX_GAINS: Record<SoundCueId, number> = {
  weapon_unarmed: 0.68,
  weapon_m4a4: 0.68,
  weapon_espada_longa: 0.74,
  step_street: 0.34,
  step_grass: 0.32,
  step_floor: 0.34,
  crouch_toggle: 0.48,
  black_hole_cast: 0.8,
  boot_on: 0.7,
  boot_off: 0.62,
  magic_cloak_equip: 0.62,
  magic_heal_thorns: 0.58,
  book_study: 0.66,
  machine_on: 0.66,
  machine_off: 0.6,
  turret_shot: 0.46,
  zombie_hit: 0.66,
  zombie_death: 0.72,
  zombie_spit: 0.62,
  zombie_attack: 0.62,
  mine_hit: 0.68,
  loot_pickup: 0.66,
  page_flip: 0.8,
  alert: 0.7,
};

/**
 * Per-cue minimum cooldown in milliseconds so rapid horde events
 * and multi-turret volleys never stack and clip the master bus.
 */
const SFX_COOLDOWNS_MS: Partial<Record<SoundCueId, number>> = {
  weapon_unarmed: 55,
  weapon_m4a4: 55,
  weapon_espada_longa: 55,
  step_street: 70,
  step_grass: 70,
  step_floor: 70,
  turret_shot: 55,
  zombie_hit: 48,
  zombie_death: 60,
  zombie_spit: 65,
  zombie_attack: 60,
  mine_hit: 55,
  loot_pickup: 45,
};

const DEFAULT_COOLDOWN_MS = 25;
const MASTER_GAIN = 0.72;

export class SfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private volume = 1;
  private buffers = new Map<SoundCueId, AudioBuffer>();
  private loading = new Map<SoundCueId, Promise<AudioBuffer | null>>();
  private lastPlayedMs = new Map<SoundCueId, number>();
  private preloaded = false;

  private getEffectiveMasterGain(): number {
    return this.muted ? 0 : MASTER_GAIN * this.volume;
  }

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
        this.masterGain.gain.value = this.getEffectiveMasterGain();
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
      for (const cue of Object.keys(SFX_FILES) as SoundCueId[]) {
        void this.loadBuffer(cue);
      }
    }
  }

  public setVolume(volume: number): void {
    this.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 0;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        this.getEffectiveMasterGain(),
        this.ctx.currentTime,
      );
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        this.getEffectiveMasterGain(),
        this.ctx.currentTime,
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private async loadBuffer(cue: SoundCueId): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(cue);
    if (cached) return cached;

    const existing = this.loading.get(cue);
    if (existing) return existing;

    const ctx = this.ctx;
    if (!ctx || typeof fetch === 'undefined') return null;

    const promise = fetch(SFX_FILES[cue])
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
          this.buffers.set(cue, decoded);
        }
        this.loading.delete(cue);
        return decoded;
      })
      .catch(() => {
        this.loading.delete(cue);
        return null;
      });

    this.loading.set(cue, promise);
    return promise;
  }

  private playBuffer(
    cue: SoundCueId,
    buffer: AudioBuffer,
    volumeMultiplier: number,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') return;

    const clampedMultiplier = Math.max(0, Math.min(1.5, volumeMultiplier));
    if (clampedMultiplier <= 0) return;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.94 + Math.random() * 0.12;

    const gain = this.ctx.createGain();
    gain.gain.value = Math.min(1, SFX_GAINS[cue] * clampedMultiplier);

    source.connect(gain);
    gain.connect(this.masterGain);
    source.start(0);
  }

  public playCue(cue: SoundCueId, volumeMultiplier = 1): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') return;

    const now =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cooldown = SFX_COOLDOWNS_MS[cue] ?? DEFAULT_COOLDOWN_MS;
    const prev = this.lastPlayedMs.get(cue) ?? -Infinity;
    if (now - prev < cooldown) return;
    this.lastPlayedMs.set(cue, now);

    const cached = this.buffers.get(cue);
    if (cached) {
      this.playBuffer(cue, cached, volumeMultiplier);
      return;
    }

    void this.loadBuffer(cue).then((decoded) => {
      if (decoded) {
        this.playBuffer(cue, decoded, volumeMultiplier);
      }
    });
  }

  public playGunshot(): void {
    this.playCue('weapon_m4a4');
  }

  public playSwordSlash(): void {
    this.playCue('weapon_espada_longa');
  }

  public playBlackHolePulse(): void {
    this.playCue('black_hole_cast');
  }

  public playMagneticBootToggle(active: boolean): void {
    this.playCue(active ? 'boot_on' : 'boot_off');
  }

  public playHealThorns(): void {
    this.playCue('magic_heal_thorns');
  }

  public playMineHit(): void {
    this.playCue('mine_hit');
  }

  public playLootPickup(): void {
    this.playCue('loot_pickup');
  }

  public playZombieHit(): void {
    this.playCue('zombie_hit');
  }

  public playPageFlip(): void {
    this.playCue('page_flip');
  }

  public playAlert(): void {
    this.playCue('alert');
  }
}
