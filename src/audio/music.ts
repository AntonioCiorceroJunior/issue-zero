/**
 * Streaming HTMLAudioElement music engine for Issue Zero.
 * Plays real CC0-1.0 non-vocal instrumental tracks from /assets/music/ with
 * smooth crossfading between Menu/Day and Night themes.
 * No oscillators, no synthesis, no vocal or spoken audio.
 */

export type MusicMode = 'menu' | 'day' | 'night';
type TrackKey = 'day' | 'night';

const TRACK_URLS: Record<TrackKey, string> = {
  day: '/assets/music/theme_day.mp3',
  night: '/assets/music/theme_night.ogg',
};

const CROSSFADE_DURATION_MS = 1200;
const DEFAULT_VOLUME = 0.5;

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export class MusicEngine {
  private tracks: Record<TrackKey, HTMLAudioElement> | null = null;
  private mode: MusicMode = 'menu';
  private activeTrack: TrackKey = 'day';
  private volume = DEFAULT_VOLUME;
  private muted = false;
  private unlocked = false;
  private disposed = false;

  private fadeHandle: number | null = null;
  private fadeUsingTimeout = false;
  private fadeStartMs = 0;
  private fadeFrom: Record<TrackKey, number> = { day: 0, night: 0 };
  private fadeTo: Record<TrackKey, number> = { day: 0, night: 0 };

  private ensureTracks(): Record<TrackKey, HTMLAudioElement> | null {
    if (this.disposed || typeof Audio === 'undefined') return null;
    if (this.tracks) return this.tracks;

    const createTrack = (src: string): HTMLAudioElement => {
      const el = new Audio(src);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      return el;
    };

    this.tracks = {
      day: createTrack(TRACK_URLS.day),
      night: createTrack(TRACK_URLS.night),
    };
    return this.tracks;
  }

  private getTargetTrack(mode: MusicMode): TrackKey {
    return mode === 'night' ? 'night' : 'day';
  }

  private getEffectiveVolume(): number {
    return this.muted ? 0 : this.volume;
  }

  private cancelFade(): void {
    if (this.fadeHandle === null) return;
    if (this.fadeUsingTimeout) {
      clearTimeout(this.fadeHandle);
    } else if (typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.fadeHandle);
    }
    this.fadeHandle = null;
    this.fadeUsingTimeout = false;
  }

  private tryPlay(el: HTMLAudioElement): void {
    try {
      const result = el.play();
      if (result && typeof result.catch === 'function') {
        void result.catch(() => {
          // Ignore autoplay restriction errors until a user gesture unlocks playback.
        });
      }
    } catch {
      // Ignore synchronous playback errors in restricted environments.
    }
  }

  private applyImmediateVolumes(): void {
    const tracks = this.tracks;
    if (!tracks) return;
    const effective = this.getEffectiveVolume();
    tracks.day.volume = this.activeTrack === 'day' ? effective : 0;
    tracks.night.volume = this.activeTrack === 'night' ? effective : 0;
  }

  private startCrossfade(target: TrackKey): void {
    const tracks = this.ensureTracks();
    if (!tracks) return;

    this.cancelFade();
    this.activeTrack = target;

    const effective = this.getEffectiveVolume();
    this.fadeStartMs = nowMs();
    this.fadeFrom = {
      day: tracks.day.volume,
      night: tracks.night.volume,
    };
    this.fadeTo = {
      day: target === 'day' ? effective : 0,
      night: target === 'night' ? effective : 0,
    };

    if (this.unlocked && effective > 0) {
      this.tryPlay(tracks[target]);
    }

    const step = (): void => {
      if (this.disposed || !this.tracks) {
        this.cancelFade();
        return;
      }

      const elapsed = nowMs() - this.fadeStartMs;
      const t = Math.max(0, Math.min(1, elapsed / CROSSFADE_DURATION_MS));

      const dayVol =
        this.fadeFrom.day + (this.fadeTo.day - this.fadeFrom.day) * t;
      const nightVol =
        this.fadeFrom.night + (this.fadeTo.night - this.fadeFrom.night) * t;

      this.tracks.day.volume = clampUnit(dayVol);
      this.tracks.night.volume = clampUnit(nightVol);

      if (t >= 1) {
        this.fadeHandle = null;
        this.fadeUsingTimeout = false;
        const inactive: TrackKey = this.activeTrack === 'day' ? 'night' : 'day';
        if (this.tracks[inactive].volume <= 0.001) {
          this.tracks[inactive].volume = 0;
          try {
            this.tracks[inactive].pause();
          } catch {
            // Ignore pause errors.
          }
        }
        return;
      }

      if (typeof requestAnimationFrame !== 'undefined') {
        this.fadeUsingTimeout = false;
        this.fadeHandle = requestAnimationFrame(step);
      } else {
        this.fadeUsingTimeout = true;
        this.fadeHandle = setTimeout(step, 33) as unknown as number;
      }
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      this.fadeUsingTimeout = false;
      this.fadeHandle = requestAnimationFrame(step);
    } else {
      this.fadeUsingTimeout = true;
      this.fadeHandle = setTimeout(step, 33) as unknown as number;
    }
  }

  public unlock(): void {
    if (this.disposed) return;
    this.unlocked = true;
    const tracks = this.ensureTracks();
    if (!tracks) return;

    const target = this.getTargetTrack(this.mode);
    this.activeTrack = target;

    if (this.muted || this.volume <= 0) {
      this.applyImmediateVolumes();
      return;
    }

    const activeEl = tracks[target];
    if (activeEl.volume < this.getEffectiveVolume()) {
      this.startCrossfade(target);
    } else {
      this.tryPlay(activeEl);
    }
  }

  public setMode(mode: MusicMode): void {
    if (this.disposed) return;
    this.mode = mode;

    const target = this.getTargetTrack(mode);
    if (!this.tracks) {
      this.activeTrack = target;
      return;
    }

    if (target === this.activeTrack && this.fadeHandle === null) {
      if (this.unlocked && !this.muted && this.volume > 0) {
        this.tryPlay(this.tracks[target]);
      }
      return;
    }

    this.startCrossfade(target);
  }

  public setVolume(volume: number): void {
    this.volume = clampUnit(volume);
    if (this.disposed || !this.tracks) return;

    this.cancelFade();
    this.applyImmediateVolumes();

    if (this.unlocked && !this.muted && this.volume > 0) {
      this.tryPlay(this.tracks[this.activeTrack]);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.disposed || !this.tracks) return;

    this.cancelFade();
    this.applyImmediateVolumes();

    if (muted) {
      for (const el of [this.tracks.day, this.tracks.night]) {
        try {
          el.pause();
        } catch {
          // Ignore pause errors.
        }
      }
    } else if (this.unlocked && this.volume > 0) {
      this.tryPlay(this.tracks[this.activeTrack]);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelFade();

    if (this.tracks) {
      for (const el of [this.tracks.day, this.tracks.night]) {
        try {
          el.pause();
          el.currentTime = 0;
          el.src = '';
        } catch {
          // Ignore teardown errors.
        }
      }
      this.tracks = null;
    }
  }
}
