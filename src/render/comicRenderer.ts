import rough from 'roughjs';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import {
  ORE_COLORS,
  type BlackHoleField,
  type BuildingDef,
  type ExtractorEntity,
  type GameState,
  type OreNode,
  type SurvivorState,
  type ThornZone,
  type TurretEntity,
  type Vec2,
  type WorldLoot,
  type ZombieState,
} from '../engine/types';
import { ISO_DEFAULT_ZOOM, isoDepth, tileDiamond, worldToScreen } from './iso';
import { drawOnomatopoeias } from './onomatopoeia';

export interface RenderOptions {
  aimWorld?: Vec2;
  showAimReticle?: boolean;
  isPosInsideBuilding?: (pos: Vec2, building: BuildingDef) => boolean;
}

interface DrawableItem {
  depth: number;
  draw: () => void;
}

const TILE_FILL: Record<string, string> = {
  grass: '#a8c66c',
  grassAlt: '#9ebd61',
  street: '#5f6368',
  floor: '#e7d7b8',
  wall: '#4a4138',
  door: '#a06a3b',
  base: '#3a506b',
  ore: '#8a8275',
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) | 1;
}

function defaultInsideBuilding(pos: Vec2, b: BuildingDef, tileSize: number): boolean {
  const x0 = b.bounds.x * tileSize;
  const y0 = b.bounds.y * tileSize;
  const x1 = (b.bounds.x + b.bounds.w) * tileSize;
  const y1 = (b.bounds.y + b.bounds.h) * tileSize;
  return pos.x >= x0 && pos.x <= x1 && pos.y >= y0 && pos.y <= y1;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  fill?: string,
  stroke?: string,
  lineWidth = 1.5,
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export class ComicRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rc: RoughCanvas;
  private halftonePattern: CanvasPattern | null = null;
  private camera: Vec2 = { x: 0, y: 0 };
  private cameraInit = false;
  private roofAlpha = new Map<string, number>();
  private shakeIntensity = 0;
  private lastShakeTick = -1;
  private zoom = ISO_DEFAULT_ZOOM;
  private viewW = 1280;
  private viewH = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.rc = rough.canvas(canvas);
    this.halftonePattern = this.buildHalftonePattern();
    this.resize();
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(240, rect.height || window.innerHeight);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public getCamera(): Vec2 {
    return { x: this.camera.x, y: this.camera.y };
  }

  public getViewport(): { width: number; height: number; zoom: number } {
    return { width: this.viewW, height: this.viewH, zoom: this.zoom };
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(18, Math.max(this.shakeIntensity, amount));
  }

  private buildHalftonePattern(): CanvasPattern | null {
    if (typeof document === 'undefined') return null;
    const off = document.createElement('canvas');
    off.width = 14;
    off.height = 14;
    const octx = off.getContext('2d');
    if (!octx) return null;
    octx.fillStyle = 'rgba(17, 17, 17, 0.065)';
    octx.beginPath();
    octx.arc(3.5, 3.5, 1.3, 0, Math.PI * 2);
    octx.arc(10.5, 10.5, 1.3, 0, Math.PI * 2);
    octx.fill();
    return this.ctx.createPattern(off, 'repeat');
  }

  public render(state: GameState, dt: number, options: RenderOptions = {}): void {
    const ctx = this.ctx;
    const viewW = this.viewW;
    const viewH = this.viewH;
    const player = state.survivors.find((s) => !s.isBot) ?? state.survivors[0];

    // Smooth camera tracking
    const targetCam = player ? player.pos : state.map.basePos;
    if (!this.cameraInit) {
      this.camera.x = targetCam.x;
      this.camera.y = targetCam.y;
      this.cameraInit = true;
    } else {
      const follow = Math.min(1, dt * 8);
      this.camera.x += (targetCam.x - this.camera.x) * follow;
      this.camera.y += (targetCam.y - this.camera.y) * follow;
    }

    // Trigger subtle shake on new black hole casts
    if (state.metrics.blackHoleCasts > 0 && state.blackHoles.length > 0) {
      const freshest = state.blackHoles[state.blackHoles.length - 1];
      if (freshest && freshest.maxTtl - freshest.ttl < 0.12 && state.tick !== this.lastShakeTick) {
        this.addShake(Math.min(12, 4 + freshest.level * 1.4));
        this.lastShakeTick = state.tick;
      }
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.2) {
      shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
      shakeY = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    } else {
      this.shakeIntensity = 0;
    }

    // 1. Warm comic-paper backdrop with halftone dots
    ctx.fillStyle = state.phase === 'night' ? '#2c2938' : '#efe3c6';
    ctx.fillRect(0, 0, viewW, viewH);
    if (this.halftonePattern) {
      ctx.fillStyle = this.halftonePattern;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 2. Ground tiles
    this.drawTiles(state);

    // 3. Base nucleus glowing ring
    this.drawBaseNucleus(state);

    // 4. Ground fields (Thorn/Heal zones, Black Hole vortexes)
    for (const tz of state.thornZones) {
      this.drawThornZone(tz, state.time);
    }
    for (const bh of state.blackHoles) {
      this.drawBlackHole(bh, state.time);
    }

    // 5. Optional aim reticle on ground plane
    if (options.showAimReticle && options.aimWorld) {
      this.drawAimReticle(options.aimWorld);
    }

    // 6. Depth-sorted world drawables (walls, loot, ore, extractors, turrets, survivors, zombies, projectiles)
    const drawables: DrawableItem[] = [];
    const tileSize = state.map.tileSize;

    // Walls & doors extruded lightly in 2.5D
    for (let ty = 0; ty < state.map.height; ty++) {
      const row = state.map.tiles[ty];
      for (let tx = 0; tx < state.map.width; tx++) {
        const t = row[tx];
        if (t === 'wall' || t === 'door') {
          const wx = tx * tileSize;
          const wy = ty * tileSize;
          drawables.push({
            depth: isoDepth({ x: wx + tileSize * 0.5, y: wy + tileSize * 0.5 }),
            draw: () => this.drawWallTile(wx, wy, tileSize, t === 'door'),
          });
        }
      }
    }

    // Ore nodes
    for (const node of state.oreNodes) {
      if (node.depleted) continue;
      drawables.push({
        depth: isoDepth(node.pos),
        draw: () => this.drawOreNode(node),
      });
    }

    // World loot
    const playerPos = player?.pos;
    const isInsideBuilding = (pos: Vec2, b: BuildingDef) =>
      options.isPosInsideBuilding
        ? options.isPosInsideBuilding(pos, b)
        : defaultInsideBuilding(pos, b, tileSize);

    for (const l of state.loot) {
      if (l.collected) continue;
      let showLabel = true;
      for (const b of state.map.buildings) {
        if (isInsideBuilding(l.pos, b)) {
          const playerInside = playerPos ? isInsideBuilding(playerPos, b) : false;
          if (!playerInside) {
            showLabel = false;
          }
          break;
        }
      }
      drawables.push({
        depth: isoDepth(l.pos),
        draw: () => this.drawLoot(l, state.time, showLabel),
      });
    }

    // Extractors
    for (const ex of state.extractors) {
      drawables.push({
        depth: isoDepth(ex.pos),
        draw: () => this.drawExtractor(ex, state.time),
      });
    }

    // Turrets
    for (const tu of state.turrets) {
      drawables.push({
        depth: isoDepth(tu.pos),
        draw: () => this.drawTurret(tu),
      });
    }

    // Zombies
    for (const z of state.zombies) {
      drawables.push({
        depth: isoDepth(z.pos),
        draw: () => this.drawZombie(z, state.time),
      });
    }

    // Survivors
    for (const s of state.survivors) {
      drawables.push({
        depth: isoDepth(s.pos),
        draw: () => this.drawSurvivor(s, state.time),
      });
    }

    // Projectiles
    for (const p of state.projectiles) {
      drawables.push({
        depth: isoDepth(p.pos) + 12,
        draw: () => {
          const sc = worldToScreen(p.pos, this.camera, viewW, viewH, this.zoom);
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.strokeStyle = '#111111';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y - 16, p.fromZombie ? 5 : 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const item of drawables) {
      item.draw();
    }

    // 7. Project Zomboid-style cutaway building roofs
    this.drawBuildingRoofs(state, dt, player?.pos, options.isPosInsideBuilding);

    // 8. Floating HQ onomatopoeias
    drawOnomatopoeias(ctx, state.events, this.camera, viewW, viewH, this.zoom);

    ctx.restore();

    // 9. Night comic vignette overlay
    if (state.phase === 'night') {
      this.drawNightVignette(state.time);
    }

    // 10. Subtle comic-page outer ink frame
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, viewW - 6, viewH - 6);
  }

  private drawTiles(state: GameState): void {
    const ctx = this.ctx;
    const { width, height, tileSize, tiles } = state.map;

    for (let ty = 0; ty < height; ty++) {
      const row = tiles[ty];
      for (let tx = 0; tx < width; tx++) {
        const tile = row[tx];
        const wx = tx * tileSize;
        const wy = ty * tileSize;
        const pts = tileDiamond(
          wx,
          wy,
          tileSize,
          this.camera,
          this.viewW,
          this.viewH,
          this.zoom,
        );

        // Simple viewport culling
        const minX = Math.min(pts[0].x, pts[1].x, pts[2].x, pts[3].x);
        const maxX = Math.max(pts[0].x, pts[1].x, pts[2].x, pts[3].x);
        const minY = Math.min(pts[0].y, pts[1].y, pts[2].y, pts[3].y);
        const maxY = Math.max(pts[0].y, pts[1].y, pts[2].y, pts[3].y);
        if (maxX < -20 || minX > this.viewW + 20 || maxY < -20 || minY > this.viewH + 20) {
          continue;
        }

        let fill = TILE_FILL[tile] ?? TILE_FILL.grass;
        if (tile === 'grass' && (tx + ty) % 2 === 1) {
          fill = TILE_FILL.grassAlt;
        }
        drawPolygon(ctx, pts, fill, 'rgba(17,17,17,0.18)', 1);

        // Street dashed lane markings
        if (tile === 'street' && (tx % 2 === 0 || ty % 2 === 0)) {
          const midA = {
            x: (pts[0].x + pts[3].x) * 0.5,
            y: (pts[0].y + pts[3].y) * 0.5,
          };
          const midB = {
            x: (pts[1].x + pts[2].x) * 0.5,
            y: (pts[1].y + pts[2].y) * 0.5,
          };
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.38)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(midA.x, midA.y);
          ctx.lineTo(midB.x, midB.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  private drawBaseNucleus(state: GameState): void {
    const ctx = this.ctx;
    const center = worldToScreen(
      state.map.basePos,
      this.camera,
      this.viewW,
      this.viewH,
      this.zoom,
    );
    const rx = state.map.baseRadius * this.zoom * 1.15;
    const ry = rx * 0.5;
    const pulse = 1 + Math.sin(state.time * 3) * 0.04;

    ctx.save();
    // Glowing rim
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 180, 216, 0.16)';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#00b4d8';
    ctx.stroke();

    // Inner nucleus core
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx * 0.35, ry * 0.35, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd43b';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    // Comic label
    ctx.font = '900 11px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.fillText('NÚCLEO DA BASE', center.x, center.y + 4);
    ctx.restore();
  }

  private drawWallTile(wx: number, wy: number, tileSize: number, isDoor: boolean): void {
    const ctx = this.ctx;
    const h = isDoor ? 14 : 26;
    const pts = tileDiamond(
      wx,
      wy,
      tileSize,
      this.camera,
      this.viewW,
      this.viewH,
      this.zoom,
    );
    const topPts = pts.map((p) => ({ x: p.x, y: p.y - h }));

    // Left face
    drawPolygon(
      ctx,
      [pts[3], pts[2], topPts[2], topPts[3]],
      isDoor ? '#8b572a' : '#5e5347',
      '#111111',
      1.8,
    );
    // Right face
    drawPolygon(
      ctx,
      [pts[2], pts[1], topPts[1], topPts[2]],
      isDoor ? '#6b4220' : '#403830',
      '#111111',
      1.8,
    );
    // Top cap
    drawPolygon(
      ctx,
      topPts,
      isDoor ? '#b07d4f' : '#7a6f62',
      '#111111',
      2,
    );
  }

  private drawBuildingRoofs(
    state: GameState,
    dt: number,
    playerPos: Vec2 | undefined,
    isPosInsideBuilding?: (pos: Vec2, building: BuildingDef) => boolean,
  ): void {
    const ctx = this.ctx;
    const tileSize = state.map.tileSize;

    for (const b of state.map.buildings) {
      const inside = playerPos
        ? isPosInsideBuilding
          ? isPosInsideBuilding(playerPos, b)
          : defaultInsideBuilding(playerPos, b, tileSize)
        : false;

      const targetAlpha = inside ? 0.08 : 0.96;
      const current = this.roofAlpha.get(b.id) ?? 0.96;
      const next = current + (targetAlpha - current) * Math.min(1, dt * 10);
      this.roofAlpha.set(b.id, next);

      if (next < 0.05) continue;

      const x0 = b.bounds.x * tileSize;
      const y0 = b.bounds.y * tileSize;
      const x1 = (b.bounds.x + b.bounds.w) * tileSize;
      const y1 = (b.bounds.y + b.bounds.h) * tileSize;
      const roofHeight = 32;

      const c0 = worldToScreen({ x: x0, y: y0 }, this.camera, this.viewW, this.viewH, this.zoom);
      const c1 = worldToScreen({ x: x1, y: y0 }, this.camera, this.viewW, this.viewH, this.zoom);
      const c2 = worldToScreen({ x: x1, y: y1 }, this.camera, this.viewW, this.viewH, this.zoom);
      const c3 = worldToScreen({ x: x0, y: y1 }, this.camera, this.viewW, this.viewH, this.zoom);
      const r0 = { x: c0.x, y: c0.y - roofHeight };
      const r1 = { x: c1.x, y: c1.y - roofHeight };
      const r2 = { x: c2.x, y: c2.y - roofHeight };
      const r3 = { x: c3.x, y: c3.y - roofHeight };
      const ridge = {
        x: (r0.x + r2.x) * 0.5,
        y: (r0.y + r2.y) * 0.5 - 18,
      };

      ctx.save();
      ctx.globalAlpha = next;

      // Subtle sketchy rough.js roof surface with deterministic seed
      this.rc.polygon(
        [
          [r0.x, r0.y],
          [r1.x, r1.y],
          [r2.x, r2.y],
          [r3.x, r3.y],
        ],
        {
          seed: hashString(b.id),
          fill: b.roofColor,
          fillStyle: 'hachure',
          hachureAngle: -32,
          hachureGap: 10,
          stroke: '#111111',
          strokeWidth: 3,
          roughness: 1.2,
        },
      );

      // Pitched comic facets
      drawPolygon(ctx, [r0, r1, ridge], b.roofColor, '#111111', 2.4);
      drawPolygon(ctx, [r1, r2, ridge], 'rgba(0,0,0,0.16)', '#111111', 2.4);
      drawPolygon(ctx, [r2, r3, ridge], 'rgba(0,0,0,0.28)', '#111111', 2.4);
      drawPolygon(ctx, [r3, r0, ridge], 'rgba(255,255,255,0.12)', '#111111', 2.4);

      // Building nameplate on clean high-contrast comic pill
      const bLabel = b.name.toUpperCase();
      ctx.font = '900 12px "Impact", "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pillW = ctx.measureText(bLabel).width + 14;
      const pillH = 20;
      const pillX = ridge.x - pillW * 0.5;
      const pillY = ridge.y - pillH * 0.5;
      ctx.fillStyle = '#fff8dc';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.fillText(bLabel, ridge.x, ridge.y + 0.5);
      ctx.textBaseline = 'alphabetic';

      ctx.restore();
    }
  }

  private drawBlackHole(bh: BlackHoleField, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(bh.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const scaleBoost = 1 + (bh.level - 1) * 0.14;
    const rx = bh.radius * this.zoom * scaleBoost;
    const ry = rx * 0.5;

    ctx.save();
    // Outer gravity aura
    const grad = ctx.createRadialGradient(sc.x, sc.y, rx * 0.08, sc.x, sc.y, rx);
    grad.addColorStop(0, 'rgba(10, 0, 20, 0.92)');
    grad.addColorStop(0.45, 'rgba(108, 60, 179, 0.58)');
    grad.addColorStop(0.8, 'rgba(0, 180, 216, 0.25)');
    grad.addColorStop(1, 'rgba(0, 180, 216, 0)');
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Concentric swirling ink rings
    const rings = Math.min(6, 3 + bh.level);
    for (let i = 1; i <= rings; i++) {
      const f = i / rings;
      const rot = time * (2.6 - f * 1.1) * (i % 2 === 0 ? 1 : -1);
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.scale(1, 0.5);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.arc(0, 0, rx * f, 0, Math.PI * 1.55);
      ctx.lineWidth = i === 1 ? 3.5 : 2.5;
      ctx.strokeStyle = i % 2 === 0 ? '#00f5d4' : '#9b5de5';
      ctx.stroke();
      ctx.restore();
    }

    // Inward pull streaks
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + time * 1.8;
      const p0 = 0.92 - ((time * 1.4 + i * 0.13) % 0.65);
      const p1 = Math.max(0.18, p0 - 0.16);
      ctx.beginPath();
      ctx.moveTo(sc.x + Math.cos(angle) * rx * p0, sc.y + Math.sin(angle) * ry * p0);
      ctx.lineTo(sc.x + Math.cos(angle) * rx * p1, sc.y + Math.sin(angle) * ry * p1);
      ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#00b4d8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Event horizon center
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 13 * scaleBoost * 0.85, 7 * scaleBoost * 0.85, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#09030f';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffd43b';
    ctx.stroke();

    // Level tag
    ctx.font = '900 11px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.strokeText(`BN NV.${bh.level}`, sc.x, sc.y - ry * 0.35 - 10);
    ctx.fillText(`BN NV.${bh.level}`, sc.x, sc.y - ry * 0.35 - 10);
    ctx.restore();
  }

  private drawThornZone(tz: ThornZone, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(tz.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const rx = tz.radius * this.zoom * 1.1;
    const ry = rx * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(42, 157, 143, 0.28)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#1b4332';
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Spiky comic thorns around the rim
    const spikes = 12;
    for (let i = 0; i < spikes; i++) {
      const a = (i * Math.PI * 2) / spikes + time * 0.25;
      const sx = sc.x + Math.cos(a) * rx * 0.92;
      const sy = sc.y + Math.sin(a) * ry * 0.92;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 2);
      ctx.lineTo(sx, sy - 9 - (i % 2) * 3);
      ctx.lineTo(sx + 4, sy + 2);
      ctx.closePath();
      ctx.fillStyle = '#52b788';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#111111';
      ctx.stroke();
    }

    // Drifting healing plus icons
    ctx.font = '900 14px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 4; i++) {
      const t = (time * 0.9 + i * 0.45) % 1;
      const px = sc.x + Math.sin(i * 2.2 + time) * rx * 0.55;
      const py = sc.y + Math.cos(i * 1.7) * ry * 0.45 - t * 26;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 3;
      ctx.strokeText('+', px, py);
      ctx.fillStyle = '#80ed99';
      ctx.fillText('+', px, py);
    }
    ctx.restore();
  }

  private drawOreNode(node: OreNode): void {
    const ctx = this.ctx;
    const sc = worldToScreen(node.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const color = ORE_COLORS[node.rarity] ?? '#9aa0a6';

    ctx.save();
    // Base rock shadow
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 2, 16, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();

    // Rarity crystal diamond
    drawPolygon(
      ctx,
      [
        { x: sc.x, y: sc.y - 26 },
        { x: sc.x + 13, y: sc.y - 10 },
        { x: sc.x + 8, y: sc.y + 2 },
        { x: sc.x - 8, y: sc.y + 2 },
        { x: sc.x - 13, y: sc.y - 10 },
      ],
      color,
      '#111111',
      2.5,
    );

    // Highlight facet
    drawPolygon(
      ctx,
      [
        { x: sc.x, y: sc.y - 26 },
        { x: sc.x + 5, y: sc.y - 10 },
        { x: sc.x - 4, y: sc.y - 8 },
      ],
      'rgba(255,255,255,0.5)',
    );

    // HP bar if damaged
    if (node.hp < node.maxHp) {
      const ratio = Math.max(0, node.hp / node.maxHp);
      ctx.fillStyle = '#111111';
      ctx.fillRect(sc.x - 16, sc.y - 36, 32, 6);
      ctx.fillStyle = color;
      ctx.fillRect(sc.x - 15, sc.y - 35, 30 * ratio, 4);
    }
    ctx.restore();
  }

  private drawLoot(loot: WorldLoot, time: number, showLabel = true): void {
    const ctx = this.ctx;
    const sc = worldToScreen(loot.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const bob = Math.sin(time * 4 + loot.pos.x * 0.1) * 3;
    const color = ORE_COLORS[loot.item.rarity] ?? '#ffd43b';

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 2, 10, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fill();

    ctx.fillStyle = color;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.rect(sc.x - 8, sc.y - 16 + bob, 16, 14);
    ctx.fill();
    ctx.stroke();

    if (showLabel) {
      // Full clean label pill
      const label = loot.item.name;
      ctx.font = '800 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = '#fff8e6';
      ctx.fillRect(sc.x - w * 0.5, sc.y - 32 + bob, w, 13);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sc.x - w * 0.5, sc.y - 32 + bob, w, 13);
      ctx.fillStyle = '#111111';
      ctx.fillText(label, sc.x, sc.y - 22 + bob);
    }
    ctx.restore();
  }

  private drawTurret(t: TurretEntity): void {
    const ctx = this.ctx;
    const sc = worldToScreen(t.pos, this.camera, this.viewW, this.viewH, this.zoom);
    ctx.save();
    // Tripod base
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 14, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#3d405b';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    // Turret body
    ctx.fillStyle = '#e07a5f';
    ctx.fillRect(sc.x - 9, sc.y - 20, 18, 15);
    ctx.strokeRect(sc.x - 9, sc.y - 20, 18, 15);

    // Barrel
    ctx.fillStyle = '#111111';
    ctx.fillRect(sc.x + 6, sc.y - 16, 12, 5);

    // HP bar
    const ratio = Math.max(0, t.hp / t.maxHp);
    ctx.fillStyle = '#111111';
    ctx.fillRect(sc.x - 14, sc.y - 29, 28, 5);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(sc.x - 13, sc.y - 28, 26 * ratio, 3);
    ctx.restore();
  }

  private drawExtractor(ex: ExtractorEntity, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(ex.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const drillBob = Math.sin(time * 18) * 2;
    const oreColor = ORE_COLORS[ex.oreRarity] ?? '#ffca28';

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 1, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2b2d42';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    ctx.fillStyle = oreColor;
    ctx.fillRect(sc.x - 10, sc.y - 24 + drillBob, 20, 20);
    ctx.strokeRect(sc.x - 10, sc.y - 24 + drillBob, 20, 20);

    ctx.font = '900 10px "Impact", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.fillText('$', sc.x, sc.y - 10 + drillBob);
    ctx.restore();
  }

  private drawSurvivor(s: SurvivorState, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(s.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const bootsActive = s.abilities.magnetic_boots.active;

    ctx.save();
    if (!s.alive) {
      ctx.globalAlpha = 0.4;
    }

    // Ground shadow
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 2, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fill();

    // Magnetic boots glowing electric-blue anchor ring
    if (bootsActive && s.alive) {
      const pulse = 1 + Math.sin(time * 10) * 0.1;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 2, 22 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 2, 17, 8.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (s.alive) {
      // Subtle survivor identity ring
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 2, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = s.isBot ? '#ffd43b' : '#00b4d8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Reduced noise radius dotted ring for stealth/crouch
    const isStealth = s.stance === 'stealth';
    const isCrouch = s.stance === 'crouch';
    if (s.alive && (isStealth || isCrouch)) {
      const rx = Math.max(18, s.noiseRadius * this.zoom * 1.15);
      const ry = rx * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = isCrouch
        ? 'rgba(217, 155, 38, 0.08)'
        : 'rgba(0, 180, 216, 0.07)';
      ctx.fill();
      ctx.strokeStyle = isCrouch
        ? 'rgba(217, 155, 38, 0.7)'
        : 'rgba(0, 180, 216, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Torso (slightly lower/more compact when crouched)
    const torsoX = isCrouch ? sc.x - 11 : sc.x - 10;
    const torsoY = isCrouch ? sc.y - 20 : sc.y - 26;
    const torsoW = isCrouch ? 22 : 20;
    const torsoH = isCrouch ? 18 : 24;
    ctx.fillStyle = s.color;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 6);
    ctx.fill();
    ctx.stroke();

    // Head
    const headY = isCrouch ? sc.y - 27 : sc.y - 34;
    ctx.beginPath();
    ctx.arc(sc.x, headY, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe5c4';
    ctx.fill();
    ctx.stroke();

    // Weapon indicator oriented toward facing direction
    const fx = s.facing.x - s.facing.y;
    const fy = (s.facing.x + s.facing.y) * 0.5;
    const flen = Math.hypot(fx, fy) || 1;
    const dx = fx / flen;
    const dy = fy / flen;
    const weaponId = s.equipped.weapon?.id;
    const weaponBaseY = isCrouch ? sc.y - 12 : sc.y - 17;
    ctx.strokeStyle = weaponId === 'espada_longa' ? '#e9ecef' : '#222222';
    ctx.lineWidth = weaponId === 'espada_longa' ? 4 : 5;
    ctx.beginPath();
    ctx.moveTo(sc.x + dx * 6, weaponBaseY + dy * 4);
    ctx.lineTo(
      sc.x + dx * (weaponId === 'espada_longa' ? 28 : 22),
      weaponBaseY + dy * (weaponId === 'espada_longa' ? 22 : 16),
    );
    ctx.stroke();

    // HP bar above head
    const hpBarY = isCrouch ? sc.y - 47 : sc.y - 54;
    const hpRatio = Math.max(0, Math.min(1, s.hp / Math.max(1, s.maxHp)));
    ctx.fillStyle = '#111111';
    ctx.fillRect(sc.x - 18, hpBarY, 36, 7);
    ctx.fillStyle = hpRatio > 0.45 ? '#2a9d8f' : '#e63946';
    ctx.fillRect(sc.x - 17, hpBarY + 1, 34 * hpRatio, 5);

    // Name tag
    const nameY = hpBarY - 5;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111111';
    ctx.strokeText(s.name, sc.x, nameY);
    ctx.fillStyle = s.isBot ? '#ffd43b' : '#ffffff';
    ctx.fillText(s.name, sc.x, nameY);

    // Compact stance pill above nameplate when stealth/crouch is active
    if (s.alive && (isStealth || isCrouch)) {
      const tag = isCrouch ? 'AGACHADO' : 'STEALTH';
      ctx.font = '900 9px "Trebuchet MS", sans-serif';
      const padX = 5;
      const tagW = ctx.measureText(tag).width + padX * 2;
      const tagH = 13;
      const tagX = sc.x - tagW * 0.5;
      const tagY = nameY - 22;
      ctx.fillStyle = isCrouch ? '#ffe08a' : '#caf0f8';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(tagX, tagY, tagW, tagH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, sc.x, tagY + tagH * 0.5 + 0.5);
      ctx.textBaseline = 'alphabetic';
    }

    ctx.restore();
  }

  private drawZombie(z: ZombieState, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(z.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const wobble = Math.sin(time * (z.kind === 'runner' ? 14 : 7) + z.pos.x) * 2;
    const scale =
      z.kind === 'brute'
        ? 1.38
        : z.kind === 'anchored_mutant'
          ? 1.25
          : z.kind === 'runner'
            ? 0.9
            : 1;

    ctx.save();
    // Shadow
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 2, 11 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fill();

    // Anchored mutant metal tether ring
    if (z.kind === 'anchored_mutant') {
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd43b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Body silhouette distinct per zombie kind
    ctx.fillStyle = z.color;
    ctx.strokeStyle = z.slowTimer > 0 ? '#52b788' : '#111111';
    ctx.lineWidth = 2.6;

    if (z.kind === 'brute') {
      ctx.beginPath();
      ctx.roundRect(
        sc.x - 14 * scale * 0.85,
        sc.y - 30 * scale + wobble,
        28 * scale * 0.85,
        28 * scale,
        7,
      );
      ctx.fill();
      ctx.stroke();
    } else if (z.kind === 'spitter') {
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 16 + wobble, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(
        sc.x - 9 * scale,
        sc.y - 24 * scale + wobble,
        18 * scale,
        22 * scale,
        5,
      );
      ctx.fill();
      ctx.stroke();
    }

    // Head
    ctx.beginPath();
    ctx.arc(sc.x, sc.y - 28 * scale + wobble, 7.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = z.kind === 'spitter' ? '#aaff00' : z.color;
    ctx.fill();
    ctx.stroke();

    // Menacing eyes
    ctx.fillStyle = '#ffea00';
    ctx.fillRect(sc.x - 4, sc.y - 30 * scale + wobble, 2.5, 2.5);
    ctx.fillRect(sc.x + 1.5, sc.y - 30 * scale + wobble, 2.5, 2.5);

    // HP bar
    if (z.hp < z.maxHp) {
      const r = Math.max(0, z.hp / z.maxHp);
      ctx.fillStyle = '#111111';
      ctx.fillRect(sc.x - 14, sc.y - 42 * scale, 28, 5);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(sc.x - 13, sc.y - 41 * scale, 26 * r, 3);
    }
    ctx.restore();
  }

  private drawAimReticle(aimWorld: Vec2): void {
    const ctx = this.ctx;
    const sc = worldToScreen(aimWorld, this.camera, this.viewW, this.viewH, this.zoom);
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 57, 70, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sc.x - 16, sc.y);
    ctx.lineTo(sc.x + 16, sc.y);
    ctx.moveTo(sc.x, sc.y - 9);
    ctx.lineTo(sc.x, sc.y + 9);
    ctx.stroke();
    ctx.restore();
  }

  private drawNightVignette(time: number): void {
    const ctx = this.ctx;
    const pulse = 0.42 + Math.sin(time * 1.5) * 0.04;
    const grad = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.min(this.viewW, this.viewH) * 0.25,
      this.viewW * 0.5,
      this.viewH * 0.5,
      Math.max(this.viewW, this.viewH) * 0.72,
    );
    grad.addColorStop(0, 'rgba(15, 10, 32, 0)');
    grad.addColorStop(1, `rgba(15, 10, 32, ${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);
  }
}
