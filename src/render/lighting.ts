// Atmospheric 2.5D lighting system for Issue Zero (half-res offscreen lightmap).
// Provides overcast autumnal day mood, smooth dusk transition, and deep night
// darkness punched out by a dynamic player flashlight cone, halos, street lamps,
// base floodlights, and additive ability/muzzle glows.

import type { GameState, Vec2 } from '../engine/types';
import { worldToScreen } from './iso';
import type { LampPostProp } from './props';

export interface ExtraLight {
  pos: Vec2;
  radius: number;
  color: string;
  intensity?: number;
  kind?: 'radial' | 'muzzle' | 'portal' | 'heal' | 'monitor';
}

export interface MuzzleFlashLight {
  pos: Vec2;
  color?: string;
  radius?: number;
  intensity?: number;
}

export interface LightingParams {
  camera: Vec2;
  viewW: number;
  viewH: number;
  zoom: number;
  aimWorld: Vec2;
  lampPosts: LampPostProp[];
  playerPos: Vec2;
  allyPos?: Vec2;
  time: number;
  extraLights?: ExtraLight[];
  muzzleFlashes?: MuzzleFlashLight[];
  basePos?: Vec2;
}

const LIGHTMAP_SCALE = 0.5;
const DUSK_DURATION_SEC = 12;
const NIGHT_DARKNESS_ALPHA = 0.85;
const FLASHLIGHT_RANGE_WORLD = 380;
const FLASHLIGHT_HALF_ANGLE = (54 * Math.PI) / 360; // 54° total spread

/**
 * Renders Project Zomboid-style atmospheric lighting & dynamic flashlight cones
 * using an internal half-resolution canvas for smooth penumbras at 60 FPS.
 */
export class AtmosphericLighting {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    const ctx = this.lightCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create offscreen 2D context for AtmosphericLighting');
    }
    this.lightCtx = ctx;
  }

  private ensureSize(viewW: number, viewH: number): void {
    const w = Math.max(64, Math.round(viewW * LIGHTMAP_SCALE));
    const h = Math.max(64, Math.round(viewH * LIGHTMAP_SCALE));
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.lightCanvas.width = w;
      this.lightCanvas.height = h;
    }
  }

  /**
   * Computes `[0..1]` darkness factor:
   * - `0` during overcast day
   * - smooth ease from `0 -> 0.55` during the final 12s dusk window
   * - `1` at full night
   */
  private computeDarknessFactor(state: GameState): { darkness: number; duskTint: number } {
    if (state.phase === 'night') {
      return { darkness: 1, duskTint: 0 };
    }
    if (state.phase === 'day' && state.phaseTimer <= DUSK_DURATION_SEC) {
      const t = Math.max(0, Math.min(1, 1 - state.phaseTimer / DUSK_DURATION_SEC));
      const eased = t * t * (3 - 2 * t);
      return { darkness: eased * 0.62, duskTint: eased };
    }
    if (state.phase === 'intermission') {
      return { darkness: 0.42, duskTint: 0.4 };
    }
    if (state.phase === 'gameover') {
      return { darkness: 0.55, duskTint: 0.25 };
    }
    return { darkness: 0, duskTint: 0 };
  }

  public renderLighting(
    mainCtx: CanvasRenderingContext2D,
    state: GameState,
    params: LightingParams,
  ): void {
    const {
      camera,
      viewW,
      viewH,
      zoom,
      aimWorld,
      lampPosts,
      playerPos,
      allyPos,
      time,
      extraLights,
      muzzleFlashes,
    } = params;
    const basePos = params.basePos ?? state.map.basePos;
    const { darkness, duskTint } = this.computeDarknessFactor(state);

    // 1. Subtle overcast autumnal color wash (always present during day/dusk)
    if (darkness < 0.8) {
      mainCtx.save();
      mainCtx.fillStyle =
        duskTint > 0.01
          ? `rgba(72, 42, 24, ${0.14 * duskTint})`
          : 'rgba(38, 46, 54, 0.09)';
      mainCtx.fillRect(0, 0, viewW, viewH);
      mainCtx.restore();
    }

    // 2. Dynamic half-res lightmap during dusk / night / intermission / gameover
    if (darkness > 0.02) {
      this.ensureSize(viewW, viewH);
      const lctx = this.lightCtx;
      const s = LIGHTMAP_SCALE;

      lctx.save();
      lctx.globalCompositeOperation = 'source-over';
      lctx.clearRect(0, 0, this.width, this.height);

      // Base ambient darkness tint (shifts from warm twilight amber to cold night navy)
      const r = Math.round(28 - 23 * darkness);
      const g = Math.round(22 - 13 * darkness);
      const b = Math.round(26 - 10 * darkness);
      const alpha = NIGHT_DARKNESS_ALPHA * darkness;
      lctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      lctx.fillRect(0, 0, this.width, this.height);

      // Punch holes with destination-out
      lctx.globalCompositeOperation = 'destination-out';

      const punchRadial = (wx: number, wy: number, radiusWorld: number, strength = 1) => {
        const sp = worldToScreen({ x: wx, y: wy }, camera, viewW, viewH, zoom);
        const rx = radiusWorld * zoom * s;
        if (
          sp.x * s + rx < 0 ||
          sp.y * s + rx < 0 ||
          sp.x * s - rx > this.width ||
          sp.y * s - rx > this.height
        ) {
          return;
        }
        const grad = lctx.createRadialGradient(sp.x * s, sp.y * s, rx * 0.08, sp.x * s, sp.y * s, rx);
        grad.addColorStop(0, `rgba(0,0,0,${strength})`);
        grad.addColorStop(0.55, `rgba(0,0,0,${strength * 0.58})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(sp.x * s, sp.y * s, rx, 0, Math.PI * 2);
        lctx.fill();
      };

      // Player peripheral halo (~95px world) & Ally halo (~70px world)
      punchRadial(playerPos.x, playerPos.y, 95, 0.96);
      if (allyPos) {
        punchRadial(allyPos.x, allyPos.y, 70, 0.85);
      }

      // Base Nucleus floodlight halos
      const floodFlicker = 0.94 + Math.sin(time * 5.2) * 0.06;
      punchRadial(basePos.x, basePos.y, 210, 0.82 * floodFlicker);

      // Street lamp halos
      for (let i = 0; i < lampPosts.length; i++) {
        const lamp = lampPosts[i];
        const flicker = 0.93 + Math.sin(time * 3.8 + i * 2.1) * 0.07;
        punchRadial(lamp.pos.x, lamp.pos.y, 138, 0.78 * flicker);
      }

      // Punch holes for dynamic abilities & extra lights
      for (const bh of state.blackHoles) {
        punchRadial(bh.pos.x, bh.pos.y, bh.radius * 1.45, 0.7);
      }
      for (const tz of state.thornZones) {
        punchRadial(tz.pos.x, tz.pos.y, tz.radius * 1.35, 0.65);
      }
      if (extraLights) {
        for (const el of extraLights) {
          punchRadial(el.pos.x, el.pos.y, el.radius, el.intensity ?? 0.75);
        }
      }
      if (muzzleFlashes) {
        for (const mf of muzzleFlashes) {
          punchRadial(mf.pos.x, mf.pos.y, mf.radius ?? 140, mf.intensity ?? 0.92);
        }
      }

      // Player dynamic flashlight cone (aimed toward aimWorld in screen-space for exact iso angle)
      const pScreen = worldToScreen(playerPos, camera, viewW, viewH, zoom);
      const aScreen = worldToScreen(aimWorld, camera, viewW, viewH, zoom);
      const angle = Math.atan2(aScreen.y - pScreen.y, aScreen.x - pScreen.x);
      const coneLen = FLASHLIGHT_RANGE_WORLD * zoom * s;
      const ox = pScreen.x * s;
      const oy = pScreen.y * s;

      const coneGrad = lctx.createRadialGradient(ox, oy, coneLen * 0.04, ox, oy, coneLen);
      coneGrad.addColorStop(0, 'rgba(0,0,0,0.98)');
      coneGrad.addColorStop(0.55, 'rgba(0,0,0,0.85)');
      coneGrad.addColorStop(0.85, 'rgba(0,0,0,0.35)');
      coneGrad.addColorStop(1, 'rgba(0,0,0,0)');

      lctx.fillStyle = coneGrad;
      lctx.beginPath();
      lctx.moveTo(ox, oy);
      lctx.arc(ox, oy, coneLen, angle - FLASHLIGHT_HALF_ANGLE, angle + FLASHLIGHT_HALF_ANGLE);
      lctx.closePath();
      lctx.fill();

      lctx.restore();

      // Composite half-res lightmap onto main canvas smoothly
      mainCtx.save();
      mainCtx.imageSmoothingEnabled = true;
      mainCtx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);
      mainCtx.restore();

      // 3. Subtle warm additive flashlight cone beam & atmospheric glow overlays
      mainCtx.save();
      mainCtx.globalCompositeOperation = 'lighter';

      const beamLen = FLASHLIGHT_RANGE_WORLD * zoom;
      const beamGrad = mainCtx.createRadialGradient(
        pScreen.x,
        pScreen.y,
        beamLen * 0.04,
        pScreen.x,
        pScreen.y,
        beamLen,
      );
      const beamAlpha = 0.14 * darkness;
      beamGrad.addColorStop(0, `rgba(255, 240, 190, ${beamAlpha})`);
      beamGrad.addColorStop(0.65, `rgba(255, 224, 150, ${beamAlpha * 0.45})`);
      beamGrad.addColorStop(1, 'rgba(255, 210, 130, 0)');
      mainCtx.fillStyle = beamGrad;
      mainCtx.beginPath();
      mainCtx.moveTo(pScreen.x, pScreen.y);
      mainCtx.arc(pScreen.x, pScreen.y, beamLen, angle - FLASHLIGHT_HALF_ANGLE * 0.9, angle + FLASHLIGHT_HALF_ANGLE * 0.9);
      mainCtx.closePath();
      mainCtx.fill();

      // Additive warm amber halos for visible street lamps
      for (let i = 0; i < lampPosts.length; i++) {
        const sp = worldToScreen(lampPosts[i].pos, camera, viewW, viewH, zoom);
        const rad = 110 * zoom;
        if (sp.x + rad < 0 || sp.y + rad < 0 || sp.x - rad > viewW || sp.y - rad > viewH) continue;
        const g = mainCtx.createRadialGradient(sp.x, sp.y - 45 * zoom, 2, sp.x, sp.y - 10 * zoom, rad);
        g.addColorStop(0, `rgba(255, 192, 95, ${(0.15 * darkness).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 160, 60, 0)');
        mainCtx.fillStyle = g;
        mainCtx.beginPath();
        mainCtx.arc(sp.x, sp.y - 10 * zoom, rad, 0, Math.PI * 2);
        mainCtx.fill();
      }

      // Cool white additive floodlight aura at Base
      const bScreen = worldToScreen(basePos, camera, viewW, viewH, zoom);
      const bRad = 180 * zoom;
      const bGrad = mainCtx.createRadialGradient(bScreen.x, bScreen.y, 4, bScreen.x, bScreen.y, bRad);
      bGrad.addColorStop(0, `rgba(200, 228, 255, ${(0.12 * darkness).toFixed(3)})`);
      bGrad.addColorStop(1, 'rgba(150, 200, 255, 0)');
      mainCtx.fillStyle = bGrad;
      mainCtx.beginPath();
      mainCtx.arc(bScreen.x, bScreen.y, bRad, 0, Math.PI * 2);
      mainCtx.fill();

      mainCtx.restore();
    }

    // 4. Additive effect lights (active during both day and night for visual punch)
    mainCtx.save();
    mainCtx.globalCompositeOperation = 'lighter';
    const drawAdditive = (wx: number, wy: number, radiusWorld: number, color: string, alpha: number) => {
      const sp = worldToScreen({ x: wx, y: wy }, camera, viewW, viewH, zoom);
      const r = radiusWorld * zoom;
      if (sp.x + r < 0 || sp.y + r < 0 || sp.x - r > viewW || sp.y - r > viewH) return;
      const grad = mainCtx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, r);
      grad.addColorStop(0, colorWithAlpha(color, alpha));
      grad.addColorStop(1, colorWithAlpha(color, 0));
      mainCtx.fillStyle = grad;
      mainCtx.beginPath();
      mainCtx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      mainCtx.fill();
    };

    for (const bh of state.blackHoles) {
      drawAdditive(bh.pos.x, bh.pos.y, bh.radius * 1.25, '#9d4edd', 0.28 + darkness * 0.22);
    }
    for (const tz of state.thornZones) {
      drawAdditive(tz.pos.x, tz.pos.y, tz.radius * 1.15, '#2ec47b', 0.2 + darkness * 0.2);
    }
    for (const proj of state.projectiles) {
      drawAdditive(proj.pos.x, proj.pos.y, 26, proj.color, 0.22 + darkness * 0.25);
    }
    if (extraLights) {
      for (const el of extraLights) {
        const baseA = el.kind === 'monitor' ? 0.14 : el.kind === 'muzzle' ? 0.45 : 0.2;
        drawAdditive(el.pos.x, el.pos.y, el.radius * 0.85, el.color, baseA + darkness * 0.15);
      }
    }
    if (muzzleFlashes) {
      for (const mf of muzzleFlashes) {
        drawAdditive(
          mf.pos.x,
          mf.pos.y,
          mf.radius ?? 90,
          mf.color ?? '#ffd27d',
          (mf.intensity ?? 0.8) * 0.55,
        );
      }
    }
    mainCtx.restore();

    // 5. Subtle screen-space vignette & drifting dust/ash particles
    this.drawVignette(mainCtx, viewW, viewH, 0.22 + darkness * 0.24);
    this.drawAmbientMotes(mainCtx, viewW, viewH, time, darkness > 0.3 ? 'rgba(220, 225, 210, 0.22)' : 'rgba(235, 220, 190, 0.2)');
  }

  private drawVignette(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    strength: number,
  ): void {
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;
    const outer = Math.hypot(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, outer * 0.45, cx, cy, outer);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(6, 9, 12, ${strength.toFixed(3)})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.restore();
  }

  private drawAmbientMotes(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    time: number,
    color: string,
  ): void {
    ctx.save();
    ctx.fillStyle = color;
    const count = 24;
    for (let i = 0; i < count; i++) {
      const seed = (i + 1) * 197.31;
      const speedX = 9 + (i % 5) * 4;
      const speedY = 4 + (i % 4) * 3;
      const x = ((seed * 13.7 + time * speedX) % (viewW + 40)) - 20;
      const y = ((seed * 29.3 + time * speedY + Math.sin(time * 0.9 + i) * 14) % (viewH + 40)) - 20;
      const size = 1.2 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function colorWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return hex;
  }
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}
