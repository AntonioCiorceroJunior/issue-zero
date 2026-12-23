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

export interface HeadlightSpec {
  pos: Vec2;
  dir: Vec2;
  range?: number;
  color?: string;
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
  headlights?: HeadlightSpec[];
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
      headlights,
    } = params;
    const basePos = params.basePos ?? state.map.basePos;
    const { darkness, duskTint } = this.computeDarknessFactor(state);

    // 1. Cinematic color grading wash (cool overcast autumnal day; warm dusk shift)
    if (darkness < 0.85) {
      mainCtx.save();
      mainCtx.fillStyle =
        duskTint > 0.01
          ? `rgba(74, 42, 24, ${0.15 * duskTint})`
          : 'rgba(34, 46, 54, 0.1)';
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

      // Punch dynamic car headlight cones out of darkness
      if (headlights) {
        const hlHalfAngle = (28 * Math.PI) / 180;
        for (const hl of headlights) {
          const origin = worldToScreen(hl.pos, camera, viewW, viewH, zoom);
          const target = worldToScreen(
            { x: hl.pos.x + hl.dir.x * 100, y: hl.pos.y + hl.dir.y * 100 },
            camera,
            viewW,
            viewH,
            zoom,
          );
          const hAngle = Math.atan2(target.y - origin.y, target.x - origin.x);
          const hLen = (hl.range ?? 260) * zoom * s;
          const hx = origin.x * s;
          const hy = origin.y * s;
          const hGrad = lctx.createRadialGradient(hx, hy, hLen * 0.04, hx, hy, hLen);
          hGrad.addColorStop(0, 'rgba(0,0,0,0.92)');
          hGrad.addColorStop(0.6, 'rgba(0,0,0,0.68)');
          hGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = hGrad;
          lctx.beginPath();
          lctx.moveTo(hx, hy);
          lctx.arc(hx, hy, hLen, hAngle - hlHalfAngle, hAngle + hlHalfAngle);
          lctx.closePath();
          lctx.fill();
        }
      }

      lctx.restore();

      // Composite half-res lightmap onto main canvas smoothly
      mainCtx.save();
      mainCtx.imageSmoothingEnabled = true;
      mainCtx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);
      mainCtx.restore();

      // Subtle deep steel-blue cinematic grading at night
      mainCtx.save();
      mainCtx.fillStyle = `rgba(12, 24, 42, ${(0.09 * darkness).toFixed(3)})`;
      mainCtx.fillRect(0, 0, viewW, viewH);
      mainCtx.restore();

      // 3. Subtle warm additive flashlight cone beam, headlights & multi-layer bloom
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

      // Dual-layer realistic car headlight cones + soft lens bloom
      if (headlights) {
        for (const hl of headlights) {
          const origin = worldToScreen(hl.pos, camera, viewW, viewH, zoom);
          const target = worldToScreen(
            { x: hl.pos.x + hl.dir.x * 100, y: hl.pos.y + hl.dir.y * 100 },
            camera,
            viewW,
            viewH,
            zoom,
          );
          const hAngle = Math.atan2(target.y - origin.y, target.x - origin.x);
          const rangePx = (hl.range ?? 260) * zoom;
          const color = hl.color ?? '#ffe6ad';

          // Outer soft wide cone
          const outerGrad = mainCtx.createRadialGradient(
            origin.x,
            origin.y,
            rangePx * 0.03,
            origin.x,
            origin.y,
            rangePx,
          );
          outerGrad.addColorStop(0, colorWithAlpha(color, 0.2 * darkness));
          outerGrad.addColorStop(0.55, colorWithAlpha(color, 0.08 * darkness));
          outerGrad.addColorStop(1, colorWithAlpha(color, 0));
          mainCtx.fillStyle = outerGrad;
          mainCtx.beginPath();
          mainCtx.moveTo(origin.x, origin.y);
          mainCtx.arc(origin.x, origin.y, rangePx, hAngle - 0.46, hAngle + 0.46);
          mainCtx.closePath();
          mainCtx.fill();

          // Inner bright core cone
          const innerLen = rangePx * 0.72;
          const innerGrad = mainCtx.createRadialGradient(
            origin.x,
            origin.y,
            innerLen * 0.02,
            origin.x,
            origin.y,
            innerLen,
          );
          innerGrad.addColorStop(0, colorWithAlpha('#fff5d6', 0.24 * darkness));
          innerGrad.addColorStop(0.6, colorWithAlpha(color, 0.09 * darkness));
          innerGrad.addColorStop(1, colorWithAlpha(color, 0));
          mainCtx.fillStyle = innerGrad;
          mainCtx.beginPath();
          mainCtx.moveTo(origin.x, origin.y);
          mainCtx.arc(origin.x, origin.y, innerLen, hAngle - 0.2, hAngle + 0.2);
          mainCtx.closePath();
          mainCtx.fill();

          // Soft lamp lens bloom
          const lensR = 28 * zoom;
          const lensGrad = mainCtx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, lensR);
          lensGrad.addColorStop(0, colorWithAlpha('#fff9e4', 0.42 * darkness));
          lensGrad.addColorStop(1, colorWithAlpha(color, 0));
          mainCtx.fillStyle = lensGrad;
          mainCtx.beginPath();
          mainCtx.arc(origin.x, origin.y, lensR, 0, Math.PI * 2);
          mainCtx.fill();
        }
      }

      // Multi-layer warm amber bloom for visible street lamps
      for (let i = 0; i < lampPosts.length; i++) {
        const sp = worldToScreen(lampPosts[i].pos, camera, viewW, viewH, zoom);
        const rad = 132 * zoom;
        if (sp.x + rad < 0 || sp.y + rad < 0 || sp.x - rad > viewW || sp.y - rad > viewH) continue;
        // Wide outer atmospheric amber halo
        const outer = mainCtx.createRadialGradient(sp.x, sp.y - 45 * zoom, 2, sp.x, sp.y - 10 * zoom, rad);
        outer.addColorStop(0, `rgba(255, 192, 95, ${(0.16 * darkness).toFixed(3)})`);
        outer.addColorStop(0.55, `rgba(255, 162, 62, ${(0.06 * darkness).toFixed(3)})`);
        outer.addColorStop(1, 'rgba(255, 148, 50, 0)');
        mainCtx.fillStyle = outer;
        mainCtx.beginPath();
        mainCtx.arc(sp.x, sp.y - 10 * zoom, rad, 0, Math.PI * 2);
        mainCtx.fill();
        // Tighter bright bulb core bloom
        const coreR = 38 * zoom;
        const core = mainCtx.createRadialGradient(sp.x, sp.y - 54 * zoom, 1, sp.x, sp.y - 54 * zoom, coreR);
        core.addColorStop(0, `rgba(255, 236, 178, ${(0.34 * darkness).toFixed(3)})`);
        core.addColorStop(1, 'rgba(255, 196, 102, 0)');
        mainCtx.fillStyle = core;
        mainCtx.beginPath();
        mainCtx.arc(sp.x, sp.y - 54 * zoom, coreR, 0, Math.PI * 2);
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

    // 5. Drifting low atmospheric fog, screen-space vignette & drifting dust/ash particles
    this.drawDriftingFog(mainCtx, viewW, viewH, time, darkness);
    this.drawVignette(mainCtx, viewW, viewH, 0.22 + darkness * 0.24);
    this.drawAmbientMotes(mainCtx, viewW, viewH, time, darkness > 0.3 ? 'rgba(220, 225, 210, 0.22)' : 'rgba(235, 220, 190, 0.2)');
  }

  private drawDriftingFog(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    time: number,
    darkness: number,
  ): void {
    ctx.save();
    const baseAlpha = darkness > 0.3 ? 0.045 : 0.035;
    const rgb = darkness > 0.3 ? '138, 164, 190' : '198, 206, 202';
    const bands = 4;
    for (let i = 0; i < bands; i++) {
      const speed = 10 + i * 5.5;
      const bw = viewW * (0.55 + (i % 2) * 0.22);
      const bh = 95 + (i % 3) * 38;
      const span = viewW + bw * 1.4;
      const x = ((time * speed + i * span * 0.31) % span) - bw * 0.7;
      const y = viewH * (0.24 + i * 0.19) + Math.sin(time * 0.32 + i * 1.7) * 26;
      const grad = ctx.createRadialGradient(x, y, 10, x, y, bw * 0.5);
      grad.addColorStop(0, `rgba(${rgb}, ${(baseAlpha * (0.85 + (i % 2) * 0.25)).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, bw * 0.5, bh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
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
