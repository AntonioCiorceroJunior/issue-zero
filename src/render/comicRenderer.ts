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
import {
  drawBloodDecal,
  drawDetailedSurvivor,
  drawDetailedZombie,
} from './characters';
import { ISO_DEFAULT_ZOOM, isoDepth, tileDiamond, worldToScreen } from './iso';
import {
  AtmosphericLighting,
  type ExtraLight,
  type HeadlightSpec,
  type MuzzleFlashLight,
} from './lighting';
import { drawOnomatopoeias } from './onomatopoeia';
import {
  drawBaseProps,
  drawBuildingCastShadow,
  drawBuildingFacadeDetails,
  drawBushProp,
  drawCarProp,
  drawFenceProp,
  drawFurnitureProp,
  drawLampPost,
  drawStreetDetail,
  drawTreeProp,
  generateWorldProps,
  getCarHeadlightWorldParams,
  type WorldProps,
} from './props';
import {
  BASE_FALLBACK_COLOR,
  FLOOR_FALLBACK_COLORS,
  GRASS_FALLBACK_COLORS,
  ASPHALT_FALLBACK_COLOR,
  SIDEWALK_FALLBACK_COLOR,
  createWorldTextures,
  drawAsphaltRoadStripe,
  drawCrosswalkStripe,
  fillIsoDiamondTextured,
  fillIsoWallFaceTextured,
  getFloorStyleForBuilding,
  getWallPaletteForBuilding,
  type WallPalette,
  type WorldTextures,
} from './textures';

export interface RenderOptions {
  aimWorld?: Vec2;
  showAimReticle?: boolean;
  cinematicCamera?: Vec2;
  isPosInsideBuilding?: (pos: Vec2, building: BuildingDef) => boolean;
}

interface DrawableItem {
  depth: number;
  draw: () => void;
}

interface BloodDecal {
  pos: Vec2;
  seed: string;
  scale: number;
  alpha: number;
}

interface ActiveMuzzleFlash {
  pos: Vec2;
  color: string;
  ttl: number;
  maxTtl: number;
  radius: number;
}

interface WallTileInfo {
  building: BuildingDef | null;
  isFrontWall: boolean;
  hasWindow: boolean;
  isOuterNorth: boolean;
  isOuterWest: boolean;
  isOuterSouth: boolean;
  isOuterEast: boolean;
}

const MAX_BLOOD_DECALS = 60;
const WALL_HEIGHT_FULL = 52;
const WALL_HEIGHT_CUTAWAY = 12;
const DOOR_HEIGHT_FULL = 42;
const ROOF_EAVE_OVERHANG = 6;

function hashInt(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function defaultInsideBuilding(pos: Vec2, b: BuildingDef, tileSize: number): boolean {
  const x0 = b.bounds.x * tileSize;
  const y0 = b.bounds.y * tileSize;
  const x1 = (b.bounds.x + b.bounds.w) * tileSize;
  const y1 = (b.bounds.y + b.bounds.h) * tileSize;
  return pos.x >= x0 && pos.x <= x1 && pos.y >= y0 && pos.y <= y1;
}

function findBuildingAtTile(
  tx: number,
  ty: number,
  buildings: BuildingDef[],
): BuildingDef | null {
  for (const b of buildings) {
    if (
      tx >= b.bounds.x &&
      tx < b.bounds.x + b.bounds.w &&
      ty >= b.bounds.y &&
      ty < b.bounds.y + b.bounds.h
    ) {
      return b;
    }
  }
  return null;
}

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const n = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  fill?: string,
  stroke?: string,
  lineWidth = 1,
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
  private textures: WorldTextures;
  private lighting: AtmosphericLighting;
  private props: WorldProps | null = null;
  private cachedEdition = -1;
  private roofAlpha = new Map<string, number>();
  private bloodDecals: BloodDecal[] = [];
  private prevZombies = new Map<string, { pos: Vec2; hp: number }>();
  private prevProjectileIds = new Set<string>();
  private muzzleFlashes: ActiveMuzzleFlash[] = [];
  private camera: Vec2 = { x: 0, y: 0 };
  private cameraInit = false;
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
    this.textures = createWorldTextures(ctx);
    this.lighting = new AtmosphericLighting();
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

  private ensureWorldCache(state: GameState): WorldProps {
    if (!this.props || this.cachedEdition !== state.editionNumber) {
      this.props = generateWorldProps(state.map);
      this.cachedEdition = state.editionNumber;
      this.bloodDecals = [];
      this.prevZombies.clear();
      this.prevProjectileIds.clear();
      this.muzzleFlashes = [];
      this.roofAlpha.clear();
    }
    return this.props;
  }

  private updateCombatEffects(state: GameState, dt: number): void {
    // 1. Track zombie deaths and damage for persistent blood decals
    const aliveIds = new Set<string>();
    for (const z of state.zombies) {
      aliveIds.add(z.id);
      const prev = this.prevZombies.get(z.id);
      if (prev && z.hp < prev.hp && this.bloodDecals.length < MAX_BLOOD_DECALS) {
        if (hashInt(Math.round(z.pos.x), Math.round(z.pos.y), state.tick) % 3 === 0) {
          this.pushBloodDecal(z.pos, `hit_${z.id}_${state.tick}`, 0.62, 0.58);
        }
      }
      this.prevZombies.set(z.id, { pos: { x: z.pos.x, y: z.pos.y }, hp: z.hp });
    }
    for (const [id, prev] of this.prevZombies.entries()) {
      if (!aliveIds.has(id)) {
        this.pushBloodDecal(prev.pos, `kill_${id}`, 0.95 + (hashInt(Math.round(prev.pos.x), Math.round(prev.pos.y)) % 35) / 100, 0.82);
        this.prevZombies.delete(id);
      }
    }

    // 2. Spawn brief muzzle flashes for newly fired non-zombie projectiles
    const nextProjIds = new Set<string>();
    for (const p of state.projectiles) {
      nextProjIds.add(p.id);
      if (!this.prevProjectileIds.has(p.id) && !p.fromZombie) {
        this.muzzleFlashes.push({
          pos: { x: p.pos.x, y: p.pos.y },
          color: p.color === '#ffea00' ? '#ffd27d' : '#ffcf86',
          ttl: 0.085,
          maxTtl: 0.085,
          radius: 135,
        });
      }
    }
    this.prevProjectileIds = nextProjIds;

    // 3. Decay active muzzle flashes
    if (this.muzzleFlashes.length > 0) {
      for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
        this.muzzleFlashes[i].ttl -= dt;
        if (this.muzzleFlashes[i].ttl <= 0) {
          this.muzzleFlashes.splice(i, 1);
        }
      }
    }
  }

  private pushBloodDecal(pos: Vec2, seed: string, scale: number, alpha: number): void {
    this.bloodDecals.push({
      pos: { x: pos.x, y: pos.y },
      seed,
      scale,
      alpha,
    });
    if (this.bloodDecals.length > MAX_BLOOD_DECALS) {
      this.bloodDecals.shift();
    }
  }

  private updateRoofAlphas(
    state: GameState,
    dt: number,
    playerPos: Vec2 | undefined,
    isPosInsideBuilding?: (pos: Vec2, building: BuildingDef) => boolean,
  ): void {
    const tileSize = state.map.tileSize;
    for (const b of state.map.buildings) {
      const inside = playerPos
        ? isPosInsideBuilding
          ? isPosInsideBuilding(playerPos, b)
          : defaultInsideBuilding(playerPos, b, tileSize)
        : false;
      const target = inside ? 0 : 1;
      const current = this.roofAlpha.get(b.id) ?? 1;
      const next = current + (target - current) * Math.min(1, dt * 9.5);
      this.roofAlpha.set(b.id, Math.abs(next - target) < 0.005 ? target : next);
    }
  }

  private computeAimWorld(
    options: RenderOptions,
    player: SurvivorState | undefined,
  ): Vec2 {
    if (options.aimWorld) {
      return options.aimWorld;
    }
    if (player) {
      const fx = player.facing.x || 1;
      const fy = player.facing.y || 0;
      const len = Math.hypot(fx, fy) || 1;
      return {
        x: player.pos.x + (fx / len) * 220,
        y: player.pos.y + (fy / len) * 220,
      };
    }
    return { x: this.camera.x + 120, y: this.camera.y };
  }

  public render(state: GameState, dt: number, options: RenderOptions = {}): void {
    const ctx = this.ctx;
    const viewW = this.viewW;
    const viewH = this.viewH;
    const props = this.ensureWorldCache(state);
    const player = state.survivors.find((s) => !s.isBot) ?? state.survivors[0];
    const ally = state.survivors.find((s) => s.isBot && s.alive);
    const tileSize = state.map.tileSize;
    const isNight = state.phase === 'night';

    // Smooth camera tracking (supports cinematicCamera override for live menu backdrop)
    const targetCam = options.cinematicCamera ?? (player ? player.pos : state.map.basePos);
    if (!this.cameraInit) {
      this.camera.x = targetCam.x;
      this.camera.y = targetCam.y;
      this.cameraInit = true;
    } else {
      const follow = options.cinematicCamera ? Math.min(1, dt * 2.2) : Math.min(1, dt * 8.5);
      this.camera.x += (targetCam.x - this.camera.x) * follow;
      this.camera.y += (targetCam.y - this.camera.y) * follow;
    }

    // Subtle shake on fresh black hole casts
    if (state.metrics.blackHoleCasts > 0 && state.blackHoles.length > 0) {
      const freshest = state.blackHoles[state.blackHoles.length - 1];
      if (
        freshest &&
        freshest.maxTtl - freshest.ttl < 0.12 &&
        state.tick !== this.lastShakeTick
      ) {
        this.addShake(Math.min(11, 4 + freshest.level * 1.2));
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

    this.updateCombatEffects(state, dt);
    this.updateRoofAlphas(state, dt, player?.pos, options.isPosInsideBuilding);

    const isInsideBuilding = (pos: Vec2, b: BuildingDef) =>
      options.isPosInsideBuilding
        ? options.isPosInsideBuilding(pos, b)
        : defaultInsideBuilding(pos, b, tileSize);

    // 1. Dark atmospheric out-of-bounds background (zero light beige!)
    ctx.fillStyle = isNight ? '#06090e' : '#0c110e';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // 2. Textured ground tiles (grass, sidewalks, asphalt + stripes + crosswalks, floors, base pad)
    this.drawGroundTiles(state, props);

    // 2b. Soft directional building cast shadows on the ground plane
    for (const b of state.map.buildings) {
      drawBuildingCastShadow(
        ctx,
        b,
        tileSize,
        this.camera,
        viewW,
        viewH,
        this.zoom,
      );
    }

    // 2c. Deterministic street dressing (manholes, puddles, tire marks, leaf piles, cones, barricades, trash cans, mailboxes)
    for (const detail of props.streetDetails) {
      if (!this.isVisibleOnScreen(detail.pos, 64)) continue;
      drawStreetDetail(
        ctx,
        detail,
        state.time,
        isNight,
        this.camera,
        viewW,
        viewH,
        this.zoom,
      );
    }

    // 3. Tactical Base Nucleus ground demarcation
    this.drawBaseNucleus(state);

    // 4. Persistent blood decals on the ground plane
    for (const decal of this.bloodDecals) {
      if (!this.isVisibleOnScreen(decal.pos, 48)) continue;
      drawBloodDecal(
        ctx,
        decal.pos,
        decal.seed,
        decal.scale,
        decal.alpha,
        this.camera,
        viewW,
        viewH,
        this.zoom,
      );
    }

    // 5. Ground ability fields (dark organic thorn zones, gravitational black holes)
    for (const tz of state.thornZones) {
      this.drawThornZone(tz, state.time);
    }
    for (const bh of state.blackHoles) {
      this.drawBlackHole(bh, state.time);
    }

    // 6. Optional subtle tactical aim reticle on ground plane
    if (options.showAimReticle && options.aimWorld) {
      this.drawAimReticle(options.aimWorld);
    }

    // 7. Depth-sorted world drawables
    const drawables: DrawableItem[] = [];

    // 7a. Walls & doors with PZ cutaway
    for (let ty = 0; ty < state.map.height; ty++) {
      const row = state.map.tiles[ty];
      for (let tx = 0; tx < state.map.width; tx++) {
        const t = row[tx];
        if (t !== 'wall' && t !== 'door') continue;
        const wx = tx * tileSize;
        const wy = ty * tileSize;
        const center = { x: wx + tileSize * 0.5, y: wy + tileSize * 0.5 };
        if (!this.isVisibleOnScreen(center, tileSize * 2.2)) continue;

        const info = this.classifyWallTile(tx, ty, state.map.buildings);
        drawables.push({
          depth: isoDepth(center),
          draw: () => this.drawWallOrDoor(wx, wy, tileSize, t === 'door', info),
        });
      }
    }

    // 7b. Interior furniture (only shown when roof is fading/open)
    for (const furn of props.furniture) {
      if (!this.isVisibleOnScreen(furn.pos, 96)) continue;
      const rAlpha = this.roofAlpha.get(furn.buildingId) ?? 1;
      if (rAlpha >= 0.92) continue;
      const furnAlpha = Math.max(0, Math.min(1, (0.95 - rAlpha) * 1.35));
      drawables.push({
        depth: isoDepth(furn.pos),
        draw: () =>
          drawFurnitureProp(
            ctx,
            furn,
            this.camera,
            viewW,
            viewH,
            this.zoom,
            furnAlpha,
          ),
      });
    }

    // 7c. Base survival props (generator, crates, sandbags, floodlights)
    drawables.push({
      depth: isoDepth({ x: state.map.basePos.x, y: state.map.basePos.y + 8 }),
      draw: () =>
        drawBaseProps(
          ctx,
          state.map.basePos,
          isNight || (state.phase === 'day' && state.phaseTimer <= 12),
          state.time,
          this.camera,
          viewW,
          viewH,
          this.zoom,
        ),
    });

    // 7d. Abandoned vehicles
    for (const car of props.cars) {
      if (!this.isVisibleOnScreen(car.pos, 110)) continue;
      drawables.push({
        depth: isoDepth(car.pos),
        draw: () => drawCarProp(ctx, car, this.camera, viewW, viewH, this.zoom),
      });
    }

    // 7e. Trees, bushes, fences, street lamp posts
    for (const tree of props.trees) {
      if (!this.isVisibleOnScreen(tree.pos, 130)) continue;
      drawables.push({
        depth: isoDepth(tree.pos),
        draw: () =>
          drawTreeProp(
            ctx,
            tree,
            state.time,
            this.camera,
            viewW,
            viewH,
            this.zoom,
          ),
      });
    }

    for (const bush of props.bushes) {
      if (!this.isVisibleOnScreen(bush.pos, 48)) continue;
      drawables.push({
        depth: isoDepth(bush.pos),
        draw: () => drawBushProp(ctx, bush, this.camera, viewW, viewH, this.zoom),
      });
    }

    for (const fence of props.fences) {
      const mid = {
        x: (fence.start.x + fence.end.x) * 0.5,
        y: (fence.start.y + fence.end.y) * 0.5,
      };
      if (!this.isVisibleOnScreen(mid, 280)) continue;
      drawables.push({
        depth: isoDepth(mid) - 1,
        draw: () => drawFenceProp(ctx, fence, this.camera, viewW, viewH, this.zoom),
      });
    }

    const lampsLit = isNight || (state.phase === 'day' && state.phaseTimer <= 12);
    for (const lamp of props.lampPosts) {
      if (!this.isVisibleOnScreen(lamp.pos, 130)) continue;
      drawables.push({
        depth: isoDepth(lamp.pos),
        draw: () =>
          drawLampPost(ctx, lamp, lampsLit, this.camera, viewW, viewH, this.zoom),
      });
    }

    // 7f. Ore nodes (realistic dark mineral rock with colored veins)
    for (const node of state.oreNodes) {
      if (node.depleted) continue;
      if (!this.isVisibleOnScreen(node.pos, 64)) continue;
      drawables.push({
        depth: isoDepth(node.pos),
        draw: () => this.drawOreNode(node),
      });
    }

    // 7g. World loot (subtle halo + label only when nearby or inside open building)
    const playerPos = player?.pos;
    for (const l of state.loot) {
      if (l.collected) continue;
      if (!this.isVisibleOnScreen(l.pos, 64)) continue;
      let insideClosedBuilding = false;
      let showLabel = false;
      const distToPlayer = playerPos
        ? Math.hypot(l.pos.x - playerPos.x, l.pos.y - playerPos.y)
        : Infinity;

      for (const b of state.map.buildings) {
        if (isInsideBuilding(l.pos, b)) {
          const rAlpha = this.roofAlpha.get(b.id) ?? 1;
          if (rAlpha > 0.72) {
            insideClosedBuilding = true;
          } else {
            showLabel = distToPlayer < 240;
          }
          break;
        }
      }
      if (insideClosedBuilding) continue;
      if (!showLabel && distToPlayer < 165) {
        showLabel = true;
      }

      drawables.push({
        depth: isoDepth(l.pos),
        draw: () => this.drawLoot(l, state.time, showLabel),
      });
    }

    // 7h. Extractors & turrets (industrial dark style)
    for (const ex of state.extractors) {
      if (!this.isVisibleOnScreen(ex.pos, 64)) continue;
      drawables.push({
        depth: isoDepth(ex.pos),
        draw: () => this.drawExtractor(ex, state.time),
      });
    }

    for (const tu of state.turrets) {
      if (!this.isVisibleOnScreen(tu.pos, 64)) continue;
      drawables.push({
        depth: isoDepth(tu.pos),
        draw: () => this.drawTurret(tu),
      });
    }

    // 7i. Zombies
    for (const z of state.zombies) {
      if (!this.isVisibleOnScreen(z.pos, 72)) continue;
      drawables.push({
        depth: isoDepth(z.pos),
        draw: () =>
          drawDetailedZombie(ctx, z, state.time, this.camera, viewW, viewH, this.zoom),
      });
    }

    // 7j. Survivors
    const aimWorld = this.computeAimWorld(options, player);
    for (const s of state.survivors) {
      drawables.push({
        depth: isoDepth(s.pos),
        draw: () =>
          drawDetailedSurvivor(
            ctx,
            s,
            state.time,
            !s.isBot ? aimWorld : null,
            this.camera,
            viewW,
            viewH,
            this.zoom,
            !s.isBot,
          ),
      });
    }

    // 7k. Projectiles with thin tracer & warm glow
    for (const p of state.projectiles) {
      if (!this.isVisibleOnScreen(p.pos, 48)) continue;
      drawables.push({
        depth: isoDepth(p.pos) + 12,
        draw: () => this.drawProjectile(p),
      });
    }

    drawables.sort((a, b) => a.depth - b.depth);
    for (const item of drawables) {
      item.draw();
    }

    // 8. Real flat/gable Project Zomboid roofs with eaves & rooftop details
    this.drawBuildingRoofs(state);

    // 8b. Signature exterior facade storytelling details per building
    for (const b of state.map.buildings) {
      drawBuildingFacadeDetails(
        ctx,
        b,
        tileSize,
        isNight,
        state.time,
        this.camera,
        viewW,
        viewH,
        this.zoom,
      );
    }

    // 9. Atmospheric lighting + dynamic flashlight cone + car headlights
    const extraLights = this.collectExtraLights(state, props, playerPos);
    const activeFlashes: MuzzleFlashLight[] = this.muzzleFlashes.map((mf) => {
      const k = Math.max(0, mf.ttl / mf.maxTtl);
      return {
        pos: mf.pos,
        color: mf.color,
        radius: mf.radius * (0.7 + k * 0.4),
        intensity: k * 0.92,
      };
    });
    const headlights: HeadlightSpec[] = props.cars
      .filter((c) => c.headlightsOn)
      .map((c) => getCarHeadlightWorldParams(c))
      .filter((h): h is NonNullable<typeof h> => h !== null);

    this.lighting.renderLighting(ctx, state, {
      camera: this.camera,
      viewW,
      viewH,
      zoom: this.zoom,
      aimWorld,
      lampPosts: props.lampPosts,
      playerPos: player ? player.pos : state.map.basePos,
      allyPos: ally?.pos,
      time: state.time,
      extraLights,
      muzzleFlashes: activeFlashes,
      headlights,
      basePos: state.map.basePos,
    });

    // 10. Restrained dark comic onomatopoeias on top
    drawOnomatopoeias(ctx, state.events, this.camera, viewW, viewH, this.zoom);

    ctx.restore();
  }

  private collectExtraLights(
    state: GameState,
    props: WorldProps,
    playerPos: Vec2 | undefined,
  ): ExtraLight[] {
    const lights: ExtraLight[] = [];
    // Add cyan monitor glow inside Lab de Física when player is near or inside
    const lab = state.map.buildings.find((b) => b.id === 'lab_fisica');
    const labAlpha = lab ? (this.roofAlpha.get(lab.id) ?? 1) : 1;
    const nearLab =
      playerPos && lab
        ? Math.hypot(
            playerPos.x - (lab.bounds.x + lab.bounds.w * 0.5) * state.map.tileSize,
            playerPos.y - (lab.bounds.y + lab.bounds.h * 0.5) * state.map.tileSize,
          ) < 340
        : false;

    if (labAlpha < 0.85 || nearLab) {
      for (const furn of props.furniture) {
        if (furn.glowColor && furn.glowRadius) {
          if (furn.buildingId === 'lab_fisica' || (this.roofAlpha.get(furn.buildingId) ?? 1) < 0.7) {
            lights.push({
              pos: furn.pos,
              radius: furn.glowRadius,
              color: furn.glowColor,
              intensity: 0.65,
              kind: 'monitor',
            });
          }
        }
      }
    }
    return lights;
  }

  private isVisibleOnScreen(worldPos: Vec2, marginPx: number): boolean {
    const sp = worldToScreen(worldPos, this.camera, this.viewW, this.viewH, this.zoom);
    return (
      sp.x + marginPx >= 0 &&
      sp.x - marginPx <= this.viewW &&
      sp.y + marginPx >= 0 &&
      sp.y - marginPx <= this.viewH
    );
  }

  private classifyWallTile(
    tx: number,
    ty: number,
    buildings: BuildingDef[],
  ): WallTileInfo {
    const building = findBuildingAtTile(tx, ty, buildings);
    if (!building) {
      return {
        building: null,
        isFrontWall: false,
        hasWindow: false,
        isOuterNorth: false,
        isOuterWest: false,
        isOuterSouth: false,
        isOuterEast: false,
      };
    }

    const { x, y, w, h } = building.bounds;
    const isOuterNorth = ty === y;
    const isOuterWest = tx === x;
    const isOuterSouth = ty === y + h - 1;
    const isOuterEast = tx === x + w - 1;
    const isFrontWall = isOuterSouth || isOuterEast;

    // Place dark reflective windows symmetrically along outer walls (never at corners or doors)
    const isCorner =
      (isOuterNorth || isOuterSouth) && (isOuterWest || isOuterEast);
    const isDoor = tx === building.doorTile.x && ty === building.doorTile.y;
    const onSpan =
      ((isOuterNorth || isOuterSouth) && Math.abs(tx - (x + 2)) % 2 === 0) ||
      ((isOuterWest || isOuterEast) && Math.abs(ty - (y + 2)) % 2 === 0);
    const hasWindow = !isCorner && !isDoor && onSpan;

    return {
      building,
      isFrontWall,
      hasWindow,
      isOuterNorth,
      isOuterWest,
      isOuterSouth,
      isOuterEast,
    };
  }

  private drawGroundTiles(state: GameState, props: WorldProps): void {
    const ctx = this.ctx;
    const { width, height, tileSize, tiles, buildings } = state.map;

    for (let ty = 0; ty < height; ty++) {
      const row = tiles[ty];
      for (let tx = 0; tx < width; tx++) {
        const tile = row[tx];
        const wx = tx * tileSize;
        const wy = ty * tileSize;
        const corners = tileDiamond(
          wx,
          wy,
          tileSize,
          this.camera,
          this.viewW,
          this.viewH,
          this.zoom,
        );

        const minX = Math.min(corners[0].x, corners[1].x, corners[2].x, corners[3].x);
        const maxX = Math.max(corners[0].x, corners[1].x, corners[2].x, corners[3].x);
        const minY = Math.min(corners[0].y, corners[1].y, corners[2].y, corners[3].y);
        const maxY = Math.max(corners[0].y, corners[1].y, corners[2].y, corners[3].y);
        if (maxX < -24 || minX > this.viewW + 24 || maxY < -24 || minY > this.viewH + 24) {
          continue;
        }

        if (tile === 'street') {
          fillIsoDiamondTextured(
            ctx,
            corners,
            this.textures.asphalt,
            ASPHALT_FALLBACK_COLOR,
            { stroke: 'rgba(18, 20, 24, 0.35)', lineWidth: 0.6 },
          );
          // Single faded yellow center line along central avenues (x=17, y=17) and outer ring
          const isHorizAvenue = ty === 17 && tx % 2 === 0 && (tx < 16 || tx > 19);
          const isVertAvenue = tx === 17 && ty % 2 === 0 && (ty < 16 || ty > 19);
          const isOuterRingH = (ty === 3 || ty === height - 4) && tx % 3 === 1 && tx > 4 && tx < width - 5;
          const isOuterRingV = (tx === 3 || tx === width - 4) && ty % 3 === 1 && ty > 4 && ty < height - 5;
          if (isHorizAvenue || isOuterRingH) {
            drawAsphaltRoadStripe(
              ctx,
              wx,
              wy,
              tileSize,
              'h',
              this.camera,
              this.viewW,
              this.viewH,
              this.zoom,
            );
          } else if (isVertAvenue || isOuterRingV) {
            drawAsphaltRoadStripe(
              ctx,
              wx,
              wy,
              tileSize,
              'v',
              this.camera,
              this.viewW,
              this.viewH,
              this.zoom,
            );
          }
          // Zebra crosswalks on the 4 approaches bordering the central intersection (16..19 x 16..19)
          const isCrosswalkH = (tx === 15 || tx === 20) && ty >= 16 && ty <= 19;
          const isCrosswalkV = (ty === 15 || ty === 20) && tx >= 16 && tx <= 19;
          if (isCrosswalkH) {
            drawCrosswalkStripe(
              ctx,
              wx,
              wy,
              tileSize,
              'h',
              this.camera,
              this.viewW,
              this.viewH,
              this.zoom,
            );
          } else if (isCrosswalkV) {
            drawCrosswalkStripe(
              ctx,
              wx,
              wy,
              tileSize,
              'v',
              this.camera,
              this.viewW,
              this.viewH,
              this.zoom,
            );
          }
          continue;
        }

        if (tile === 'base') {
          fillIsoDiamondTextured(
            ctx,
            corners,
            this.textures.baseFloor,
            BASE_FALLBACK_COLOR,
            { stroke: 'rgba(20, 26, 32, 0.55)', lineWidth: 0.8 },
          );
          continue;
        }

        if (tile === 'floor' || tile === 'door' || tile === 'wall') {
          const b = findBuildingAtTile(tx, ty, buildings);
          const style = b ? getFloorStyleForBuilding(b.id) : 'industrial_concrete';
          fillIsoDiamondTextured(
            ctx,
            corners,
            this.textures.floors[style],
            FLOOR_FALLBACK_COLORS[style],
            { stroke: 'rgba(18, 20, 22, 0.28)', lineWidth: 0.5 },
          );
          continue;
        }

        if (props.sidewalkTiles.has(`${tx},${ty}`)) {
          fillIsoDiamondTextured(
            ctx,
            corners,
            this.textures.sidewalk,
            SIDEWALK_FALLBACK_COLOR,
            { stroke: 'rgba(32, 36, 40, 0.48)', lineWidth: 0.8, bevel: true },
          );
          continue;
        }

        // Autumnal grass with 3 deterministic variants
        const variant = hashInt(tx, ty, 7) % 3;
        fillIsoDiamondTextured(
          ctx,
          corners,
          this.textures.grass[variant],
          GRASS_FALLBACK_COLORS[variant],
          { stroke: 'rgba(24, 32, 20, 0.16)', lineWidth: 0.4 },
        );
      }
    }
  }

  private drawWallOrDoor(
    wx: number,
    wy: number,
    tileSize: number,
    isDoor: boolean,
    info: WallTileInfo,
  ): void {
    const ctx = this.ctx;
    const palette: WallPalette = info.building
      ? getWallPaletteForBuilding(info.building.id)
      : getWallPaletteForBuilding('default');
    const rAlpha = info.building ? (this.roofAlpha.get(info.building.id) ?? 1) : 1;
    const isCutaway = info.isFrontWall && rAlpha < 0.85;
    const cutT = info.isFrontWall ? Math.max(0, Math.min(1, (0.85 - rAlpha) / 0.65)) : 0;

    const fullH = isDoor ? DOOR_HEIGHT_FULL : WALL_HEIGHT_FULL;
    const hWorld = fullH + (WALL_HEIGHT_CUTAWAY - fullH) * cutT;
    const hPx = hWorld * this.zoom;

    const base = tileDiamond(
      wx,
      wy,
      tileSize,
      this.camera,
      this.viewW,
      this.viewH,
      this.zoom,
    );
    const top = base.map((p) => ({ x: p.x, y: p.y - hPx })) as [Vec2, Vec2, Vec2, Vec2];
    const wallTex = this.textures.walls[palette.material];

    if (isDoor && !isCutaway) {
      this.drawDoorTile(base, top, palette, info);
      return;
    }

    // West/left visible face (lighter)
    const leftFace: [Vec2, Vec2, Vec2, Vec2] = [base[3], base[2], top[2], top[3]];
    fillIsoWallFaceTextured(
      ctx,
      leftFace,
      wallTex.west,
      palette.west,
      'rgba(255,255,255,0.03)',
      'rgba(12, 16, 18, 0.72)',
    );

    // East/south-right visible face (darker)
    const rightFace: [Vec2, Vec2, Vec2, Vec2] = [base[2], base[1], top[1], top[2]];
    fillIsoWallFaceTextured(
      ctx,
      rightFace,
      wallTex.south,
      palette.south,
      'rgba(4, 8, 12, 0.22)',
      'rgba(12, 16, 18, 0.72)',
    );

    // Subtle colored building trim line along full walls
    if (!isCutaway && hPx > 28 * this.zoom) {
      const trimYOff = 5 * this.zoom;
      ctx.strokeStyle = palette.trim;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = Math.max(1, 1.8 * this.zoom);
      ctx.beginPath();
      ctx.moveTo(top[3].x, top[3].y + trimYOff);
      ctx.lineTo(top[2].x, top[2].y + trimYOff);
      ctx.lineTo(top[1].x, top[1].y + trimYOff);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Windows on full-height outer walls
    if (info.hasWindow && !isCutaway && hPx > 34 * this.zoom) {
      if (info.isOuterSouth || info.isOuterNorth) {
        this.drawWallWindow(base[3], base[2], hPx, palette.trim, false);
      }
      if (info.isOuterEast || info.isOuterWest) {
        this.drawWallWindow(base[2], base[1], hPx, palette.trim, true);
      }
    }

    // Top cap (clean dark gray cross-section when cut away)
    drawQuad(
      ctx,
      top,
      isCutaway ? '#23282e' : palette.top,
      isCutaway ? '#111418' : 'rgba(12, 16, 18, 0.78)',
      isCutaway ? 1.1 : 0.9,
    );
  }

  private drawWallWindow(
    pLeft: Vec2,
    pRight: Vec2,
    wallHPx: number,
    trimColor: string,
    darkerFace: boolean,
  ): void {
    const ctx = this.ctx;
    const t0 = 0.24;
    const t1 = 0.76;
    const yBotOff = wallHPx * 0.28;
    const yTopOff = wallHPx * 0.72;

    const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });

    const b0 = lerp(pLeft, pRight, t0);
    const b1 = lerp(pLeft, pRight, t1);
    const glass: [Vec2, Vec2, Vec2, Vec2] = [
      { x: b0.x, y: b0.y - yTopOff },
      { x: b1.x, y: b1.y - yTopOff },
      { x: b1.x, y: b1.y - yBotOff },
      { x: b0.x, y: b0.y - yBotOff },
    ];

    // Dark reflective window glass
    drawQuad(
      ctx,
      glass,
      darkerFace ? '#131f28' : '#1b2b36',
      trimColor,
      Math.max(1, 1.8 * this.zoom),
    );

    // Subtle glass reflection diagonal
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 205, 228, 0.26)';
    ctx.lineWidth = Math.max(1, 1.4 * this.zoom);
    ctx.beginPath();
    ctx.moveTo(
      glass[0].x + (glass[1].x - glass[0].x) * 0.22,
      glass[0].y + (glass[3].y - glass[0].y) * 0.16,
    );
    ctx.lineTo(
      glass[0].x + (glass[1].x - glass[0].x) * 0.45,
      glass[0].y + (glass[3].y - glass[0].y) * 0.85,
    );
    ctx.stroke();

    // Cross mullion
    const midTop = lerp(glass[0], glass[1], 0.5);
    const midBot = lerp(glass[3], glass[2], 0.5);
    const midLeft = lerp(glass[0], glass[3], 0.5);
    const midRight = lerp(glass[1], glass[2], 0.5);
    ctx.strokeStyle = darkerFace ? '#363c42' : '#50565c';
    ctx.lineWidth = Math.max(0.8, 1.1 * this.zoom);
    ctx.beginPath();
    ctx.moveTo(midTop.x, midTop.y);
    ctx.lineTo(midBot.x, midBot.y);
    ctx.moveTo(midLeft.x, midLeft.y);
    ctx.lineTo(midRight.x, midRight.y);
    ctx.stroke();
    ctx.restore();
  }

  private drawDoorTile(
    base: [Vec2, Vec2, Vec2, Vec2],
    top: [Vec2, Vec2, Vec2, Vec2],
    palette: WallPalette,
    info: WallTileInfo,
  ): void {
    const ctx = this.ctx;
    const isMetal =
      info.building?.id === 'lab_fisica' ||
      info.building?.id === 'oficina_engenheiro';
    const frameColor = isMetal ? '#3e464e' : palette.trim;
    const leafColor = isMetal ? '#535e69' : '#5c3e26';

    // Threshold plate on floor
    drawQuad(ctx, base, '#32363b', '#1a1d20', 0.9);

    // Side jamb posts
    const postW = 3.5 * this.zoom;
    ctx.save();
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = postW;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(base[3].x, base[3].y);
    ctx.lineTo(top[3].x, top[3].y);
    ctx.moveTo(base[1].x, base[1].y);
    ctx.lineTo(top[1].x, top[1].y);
    ctx.moveTo(top[3].x, top[3].y);
    ctx.lineTo(top[2].x, top[2].y);
    ctx.lineTo(top[1].x, top[1].y);
    ctx.stroke();

    // Ajar door leaf swung inward slightly
    const hinge = base[3];
    const openEnd = {
      x: hinge.x + (base[2].x - hinge.x) * 0.48 + (base[0].x - hinge.x) * 0.35,
      y: hinge.y + (base[2].y - hinge.y) * 0.48 + (base[0].y - hinge.y) * 0.35,
    };
    const liftY = top[3].y - base[3].y;
    drawQuad(
      ctx,
      [
        hinge,
        openEnd,
        { x: openEnd.x, y: openEnd.y + liftY },
        { x: hinge.x, y: hinge.y + liftY },
      ],
      leafColor,
      '#1a1512',
      1.1,
    );

    // Brass / steel handle dot
    ctx.fillStyle = isMetal ? '#aeb8c2' : '#b8944a';
    ctx.beginPath();
    ctx.arc(
      hinge.x + (openEnd.x - hinge.x) * 0.78,
      hinge.y + (openEnd.y - hinge.y) * 0.78 + liftY * 0.44,
      Math.max(1.2, 1.8 * this.zoom),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  private drawBuildingRoofs(state: GameState): void {
    const ctx = this.ctx;
    const tileSize = state.map.tileSize;

    for (const b of state.map.buildings) {
      const alpha = this.roofAlpha.get(b.id) ?? 1;
      if (alpha < 0.03) continue;

      const x0 = b.bounds.x * tileSize - ROOF_EAVE_OVERHANG;
      const y0 = b.bounds.y * tileSize - ROOF_EAVE_OVERHANG;
      const x1 = (b.bounds.x + b.bounds.w) * tileSize + ROOF_EAVE_OVERHANG;
      const y1 = (b.bounds.y + b.bounds.h) * tileSize + ROOF_EAVE_OVERHANG;
      const wallLift = WALL_HEIGHT_FULL * this.zoom;

      const r0 = worldToScreen({ x: x0, y: y0 }, this.camera, this.viewW, this.viewH, this.zoom);
      const r1 = worldToScreen({ x: x1, y: y0 }, this.camera, this.viewW, this.viewH, this.zoom);
      const r2 = worldToScreen({ x: x1, y: y1 }, this.camera, this.viewW, this.viewH, this.zoom);
      const r3 = worldToScreen({ x: x0, y: y1 }, this.camera, this.viewW, this.viewH, this.zoom);
      r0.y -= wallLift;
      r1.y -= wallLift;
      r2.y -= wallLift;
      r3.y -= wallLift;

      // Muted dark shingle/tar roof palette (never cartoonish bright!)
      const isFlatIndustrial =
        b.id === 'lab_fisica' ||
        b.id === 'oficina_engenheiro' ||
        b.id === 'farmacia_central';
      const baseRoof = darkenHex(b.roofColor, 0.54);
      const darkSlope = darkenHex(b.roofColor, 0.36);
      const lightSlope = darkenHex(b.roofColor, 0.62);

      ctx.save();
      ctx.globalAlpha = alpha;

      // Subtle eave shadow along top edge of walls
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.lineWidth = Math.max(2, 5 * this.zoom);
      ctx.beginPath();
      ctx.moveTo(r3.x, r3.y + 3 * this.zoom);
      ctx.lineTo(r2.x, r2.y + 3 * this.zoom);
      ctx.lineTo(r1.x, r1.y + 3 * this.zoom);
      ctx.stroke();

      let labelPos: Vec2;
      if (isFlatIndustrial) {
        // Flat tar/gravel commercial roof with raised parapet border
        drawQuad(ctx, [r0, r1, r2, r3], '#2d3136', '#16191d', 1.4);
        const inset = 0.08;
        const lerp = (p: Vec2, c: Vec2) => ({
          x: p.x + (c.x - p.x) * inset,
          y: p.y + (c.y - p.y) * inset,
        });
        const center = {
          x: (r0.x + r2.x) * 0.5,
          y: (r0.y + r2.y) * 0.5,
        };
        drawQuad(
          ctx,
          [lerp(r0, center), lerp(r1, center), lerp(r2, center), lerp(r3, center)],
          '#383d44',
          '#23272c',
          1.2,
        );
        // Subtle tar seam lines
        ctx.strokeStyle = 'rgba(18, 20, 24, 0.42)';
        ctx.lineWidth = 1;
        for (let i = 1; i <= 3; i++) {
          const t = i / 4;
          ctx.beginPath();
          ctx.moveTo(r0.x + (r1.x - r0.x) * t, r0.y + (r1.y - r0.y) * t);
          ctx.lineTo(r3.x + (r2.x - r3.x) * t, r3.y + (r2.y - r3.y) * t);
          ctx.stroke();
        }
        // Rooftop AC unit / vent box
        const acPos = {
          x: center.x - 28 * this.zoom,
          y: center.y - 6 * this.zoom,
        };
        ctx.fillStyle = '#4f565e';
        ctx.strokeStyle = '#181c20';
        ctx.lineWidth = 1;
        ctx.fillRect(acPos.x - 14 * this.zoom, acPos.y - 12 * this.zoom, 28 * this.zoom, 16 * this.zoom);
        ctx.strokeRect(acPos.x - 14 * this.zoom, acPos.y - 12 * this.zoom, 28 * this.zoom, 16 * this.zoom);
        ctx.fillStyle = '#252a30';
        ctx.beginPath();
        ctx.arc(acPos.x, acPos.y - 4 * this.zoom, 5 * this.zoom, 0, Math.PI * 2);
        ctx.fill();

        labelPos = { x: center.x, y: center.y + 8 * this.zoom };
      } else {
        // Real two-slope gable roof aligned to longest building axis (NOT a pyramid!)
        const ridgeLift = 26 * this.zoom;
        const alongX = b.bounds.w >= b.bounds.h;
        const ridgeA = alongX
          ? { x: (r0.x + r3.x) * 0.5, y: (r0.y + r3.y) * 0.5 - ridgeLift }
          : { x: (r0.x + r1.x) * 0.5, y: (r0.y + r1.y) * 0.5 - ridgeLift };
        const ridgeB = alongX
          ? { x: (r1.x + r2.x) * 0.5, y: (r1.y + r2.y) * 0.5 - ridgeLift }
          : { x: (r3.x + r2.x) * 0.5, y: (r3.y + r2.y) * 0.5 - ridgeLift };

        if (alongX) {
          drawQuad(ctx, [r0, r1, ridgeB, ridgeA], lightSlope, '#15181c', 1.2);
          drawQuad(ctx, [ridgeA, ridgeB, r2, r3], darkSlope, '#15181c', 1.2);
          drawQuad(ctx, [r1, r2, ridgeB], darkenHex(baseRoof, 0.72), '#15181c', 1.1);
          drawQuad(ctx, [r3, r0, ridgeA], darkenHex(baseRoof, 0.85), '#15181c', 1.1);
        } else {
          drawQuad(ctx, [r0, ridgeA, ridgeB, r3], lightSlope, '#15181c', 1.2);
          drawQuad(ctx, [ridgeA, r1, r2, ridgeB], darkSlope, '#15181c', 1.2);
          drawQuad(ctx, [r0, r1, ridgeA], darkenHex(baseRoof, 0.82), '#15181c', 1.1);
          drawQuad(ctx, [r3, ridgeB, r2], darkenHex(baseRoof, 0.68), '#15181c', 1.1);
        }

        // Subtle shingle course lines along the front slope
        ctx.strokeStyle = 'rgba(10, 12, 16, 0.34)';
        ctx.lineWidth = 0.9;
        for (let i = 1; i <= 4; i++) {
          const t = i / 5;
          if (alongX) {
            ctx.beginPath();
            ctx.moveTo(ridgeA.x + (r3.x - ridgeA.x) * t, ridgeA.y + (r3.y - ridgeA.y) * t);
            ctx.lineTo(ridgeB.x + (r2.x - ridgeB.x) * t, ridgeB.y + (r2.y - ridgeB.y) * t);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.moveTo(ridgeA.x + (r1.x - ridgeA.x) * t, ridgeA.y + (r1.y - ridgeA.y) * t);
            ctx.lineTo(ridgeB.x + (r2.x - ridgeB.x) * t, ridgeB.y + (r2.y - ridgeB.y) * t);
            ctx.stroke();
          }
        }

        // Ridge cap beam
        ctx.strokeStyle = '#1b1f24';
        ctx.lineWidth = Math.max(2, 3.2 * this.zoom);
        ctx.beginPath();
        ctx.moveTo(ridgeA.x, ridgeA.y);
        ctx.lineTo(ridgeB.x, ridgeB.y);
        ctx.stroke();

        // Small brick chimney near ridge
        const ch = {
          x: ridgeA.x + (ridgeB.x - ridgeA.x) * 0.25,
          y: ridgeA.y + (ridgeB.y - ridgeA.y) * 0.25,
        };
        ctx.fillStyle = '#4f3832';
        ctx.strokeStyle = '#1a1412';
        ctx.lineWidth = 1;
        ctx.fillRect(ch.x - 6 * this.zoom, ch.y - 14 * this.zoom, 12 * this.zoom, 15 * this.zoom);
        ctx.strokeRect(ch.x - 6 * this.zoom, ch.y - 14 * this.zoom, 12 * this.zoom, 15 * this.zoom);
        ctx.fillStyle = '#26201e';
        ctx.fillRect(ch.x - 7 * this.zoom, ch.y - 16 * this.zoom, 14 * this.zoom, 3 * this.zoom);

        labelPos = {
          x: (ridgeA.x + ridgeB.x) * 0.5,
          y: (ridgeA.y + ridgeB.y) * 0.5 + 16 * this.zoom,
        };
      }

      // Discrete nameplate only while roof is visible (alpha > 0.25)
      if (alpha > 0.25) {
        const label = b.name.toUpperCase();
        ctx.font = `700 ${Math.max(9, Math.round(10 * this.zoom))}px "Segoe UI", "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const pillW = ctx.measureText(label).width + 14;
        const pillH = 18;
        ctx.fillStyle = 'rgba(12, 16, 20, 0.78)';
        ctx.strokeStyle = 'rgba(180, 190, 200, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(labelPos.x - pillW * 0.5, labelPos.y - pillH * 0.5, pillW, pillH, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d4dbe0';
        ctx.fillText(label, labelPos.x, labelPos.y + 0.5);
        ctx.textBaseline = 'alphabetic';
      }

      ctx.restore();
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
    const pulse = 0.85 + Math.sin(state.time * 2.4) * 0.15;

    ctx.save();
    // Subtle tactical perimeter line
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 82, 102, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(110, 158, 186, ${(0.38 * pulse).toFixed(3)})`;
    ctx.setLineDash([8 * this.zoom, 6 * this.zoom]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compact industrial beacon pad at exact center
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx * 0.24, ry * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2c3640';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#6c879c';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx * 0.09, ry * 0.09, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(168, 212, 240, ${(0.62 * pulse).toFixed(3)})`;
    ctx.fill();

    ctx.font = `700 ${Math.max(8, Math.round(9 * this.zoom))}px "Segoe UI", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(205, 218, 228, 0.72)';
    ctx.fillText('BASE', center.x, center.y + ry * 0.42);
    ctx.restore();
  }

  private drawBlackHole(bh: BlackHoleField, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(bh.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const scaleBoost = 1 + (bh.level - 1) * 0.12;
    const rx = bh.radius * this.zoom * scaleBoost;
    const ry = rx * 0.5;

    ctx.save();
    // Deep gravitational well shadow
    const grad = ctx.createRadialGradient(sc.x, sc.y, rx * 0.06, sc.x, sc.y, rx);
    grad.addColorStop(0, 'rgba(4, 2, 10, 0.96)');
    grad.addColorStop(0.38, 'rgba(58, 24, 96, 0.62)');
    grad.addColorStop(0.75, 'rgba(34, 22, 62, 0.28)');
    grad.addColorStop(1, 'rgba(20, 12, 40, 0)');
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Accretion swirl rings
    const rings = Math.min(5, 3 + Math.floor(bh.level * 0.6));
    for (let i = 1; i <= rings; i++) {
      const f = i / rings;
      const rot = time * (2.2 - f * 0.9) * (i % 2 === 0 ? 1 : -1);
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.scale(1, 0.5);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.arc(0, 0, rx * f, 0, Math.PI * 1.4);
      ctx.lineWidth = i === 1 ? 2.6 : 1.6;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 88, 214, 0.72)' : 'rgba(92, 178, 206, 0.52)';
      ctx.stroke();
      ctx.restore();
    }

    // Event horizon distortion lines pulled inward
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + time * 1.3;
      const p0 = 0.9 - ((time * 1.2 + i * 0.14) % 0.62);
      const p1 = Math.max(0.18, p0 - 0.18);
      ctx.beginPath();
      ctx.moveTo(sc.x + Math.cos(a) * rx * p0, sc.y + Math.sin(a) * ry * p0);
      ctx.lineTo(sc.x + Math.cos(a) * rx * p1, sc.y + Math.sin(a) * ry * p1);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(195, 165, 255, 0.5)' : 'rgba(110, 210, 235, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Dark core singularity
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 12 * scaleBoost * this.zoom, 6 * scaleBoost * this.zoom, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#050208';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(162, 118, 240, 0.78)';
    ctx.stroke();
    ctx.restore();
  }

  private drawThornZone(tz: ThornZone, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(tz.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const rx = tz.radius * this.zoom * 1.05;
    const ry = rx * 0.5;

    ctx.save();
    // Soft mossy healing mist
    const mist = ctx.createRadialGradient(sc.x, sc.y, rx * 0.12, sc.x, sc.y, rx);
    mist.addColorStop(0, 'rgba(34, 92, 68, 0.34)');
    mist.addColorStop(0.7, 'rgba(26, 72, 52, 0.2)');
    mist.addColorStop(1, 'rgba(20, 56, 42, 0)');
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = mist;
    ctx.fill();

    // Organic dark root/thorn rim
    ctx.strokeStyle = 'rgba(42, 86, 56, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const wobble = 0.94 + Math.sin(a * 5 + time * 1.2) * 0.05;
      const px = sc.x + Math.cos(a) * rx * wobble;
      const py = sc.y + Math.sin(a) * ry * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Subtle dark thorns emerging along the perimeter
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12 + time * 0.15;
      const bx = sc.x + Math.cos(a) * rx * 0.92;
      const by = sc.y + Math.sin(a) * ry * 0.92;
      ctx.beginPath();
      ctx.moveTo(bx - 3 * this.zoom, by + 1 * this.zoom);
      ctx.lineTo(bx, by - (8 + (i % 2) * 4) * this.zoom);
      ctx.lineTo(bx + 3 * this.zoom, by + 1 * this.zoom);
      ctx.closePath();
      ctx.fillStyle = '#315e40';
      ctx.fill();
    }
    ctx.restore();
  }

  private drawOreNode(node: OreNode): void {
    const ctx = this.ctx;
    const sc = worldToScreen(node.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const veinColor = ORE_COLORS[node.rarity] ?? '#9aa0a6';
    const s = this.zoom;

    ctx.save();
    // Ground contact shadow
    ctx.beginPath();
    ctx.ellipse(sc.x + 3 * s, sc.y + 3 * s, 17 * s, 8.5 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 8, 10, 0.44)';
    ctx.fill();

    // Realistic dark mineral boulder facets
    drawQuad(
      ctx,
      [
        { x: sc.x - 14 * s, y: sc.y + 2 * s },
        { x: sc.x - 12 * s, y: sc.y - 12 * s },
        { x: sc.x - 2 * s, y: sc.y - 19 * s },
        { x: sc.x + 2 * s, y: sc.y - 4 * s },
      ],
      '#464a4f',
      '#1d2024',
      1,
    );
    drawQuad(
      ctx,
      [
        { x: sc.x + 2 * s, y: sc.y - 4 * s },
        { x: sc.x - 2 * s, y: sc.y - 19 * s },
        { x: sc.x + 11 * s, y: sc.y - 14 * s },
        { x: sc.x + 14 * s, y: sc.y + 1 * s },
      ],
      '#32363b',
      '#1d2024',
      1,
    );
    drawQuad(
      ctx,
      [
        { x: sc.x - 14 * s, y: sc.y + 2 * s },
        { x: sc.x + 2 * s, y: sc.y - 4 * s },
        { x: sc.x + 14 * s, y: sc.y + 1 * s },
        { x: sc.x + 1 * s, y: sc.y + 6 * s },
      ],
      '#282b2f',
      '#181a1e',
      0.9,
    );

    // Metallic/crystalline ore veins colored by rarity
    ctx.fillStyle = veinColor;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(sc.x - 7 * s, sc.y - 9 * s);
    ctx.lineTo(sc.x - 1 * s, sc.y - 15 * s);
    ctx.lineTo(sc.x + 3 * s, sc.y - 8 * s);
    ctx.lineTo(sc.x - 3 * s, sc.y - 4 * s);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(sc.x + 4 * s, sc.y - 5 * s);
    ctx.lineTo(sc.x + 9 * s, sc.y - 10 * s);
    ctx.lineTo(sc.x + 10 * s, sc.y - 3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Discreet HP bar when mined/damaged
    if (node.hp < node.maxHp) {
      const ratio = Math.max(0, node.hp / node.maxHp);
      ctx.fillStyle = 'rgba(10, 12, 16, 0.82)';
      ctx.fillRect(sc.x - 14 * s, sc.y - 26 * s, 28 * s, 4 * s);
      ctx.fillStyle = veinColor;
      ctx.fillRect(sc.x - 13 * s, sc.y - 25 * s, 26 * ratio * s, 2 * s);
    }
    ctx.restore();
  }

  private drawLoot(loot: WorldLoot, time: number, showLabel: boolean): void {
    const ctx = this.ctx;
    const sc = worldToScreen(loot.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const s = this.zoom;
    const pulse = 0.72 + Math.sin(time * 3.5 + loot.pos.x * 0.08) * 0.28;
    const rarityColor = ORE_COLORS[loot.item.rarity] ?? '#c9b458';

    ctx.save();
    // Subtle ground highlight halo
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 1 * s, 11 * s, 5.5 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 10, 12, 0.45)';
    ctx.fill();
    ctx.strokeStyle = rarityColor;
    ctx.globalAlpha = 0.35 * pulse;
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Compact tactical supply crate / gear icon
    ctx.fillStyle = '#383d42';
    ctx.strokeStyle = '#15181c';
    ctx.lineWidth = 1;
    ctx.fillRect(sc.x - 7 * s, sc.y - 9 * s, 14 * s, 9 * s);
    ctx.strokeRect(sc.x - 7 * s, sc.y - 9 * s, 14 * s, 9 * s);

    // Lid highlight colored subtly by rarity
    ctx.fillStyle = rarityColor;
    ctx.fillRect(sc.x - 7 * s, sc.y - 11 * s, 14 * s, 3 * s);
    ctx.strokeRect(sc.x - 7 * s, sc.y - 11 * s, 14 * s, 3 * s);

    if (showLabel) {
      const label = loot.item.name;
      ctx.font = `600 ${Math.max(8, Math.round(9.5 * s))}px "Segoe UI", "Inter", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(label).width + 10;
      const ly = sc.y - 22 * s;
      ctx.fillStyle = 'rgba(12, 16, 20, 0.84)';
      ctx.strokeStyle = 'rgba(180, 190, 200, 0.32)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.roundRect(sc.x - w * 0.5, ly - 7, w, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dce4eb';
      ctx.fillText(label, sc.x, ly + 0.5);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
  }

  private drawTurret(t: TurretEntity): void {
    const ctx = this.ctx;
    const sc = worldToScreen(t.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const s = this.zoom;

    ctx.save();
    // Contact shadow
    ctx.beginPath();
    ctx.ellipse(sc.x + 2 * s, sc.y + 2 * s, 13 * s, 6.5 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 8, 10, 0.48)';
    ctx.fill();

    // Steel tripod legs
    ctx.strokeStyle = '#2c3238';
    ctx.lineWidth = Math.max(1.5, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(sc.x - 9 * s, sc.y + 2 * s);
    ctx.lineTo(sc.x, sc.y - 12 * s);
    ctx.lineTo(sc.x + 9 * s, sc.y + 2 * s);
    ctx.stroke();

    // Armored gun housing (olive-steel)
    ctx.fillStyle = '#48524a';
    ctx.strokeStyle = '#181c1a';
    ctx.lineWidth = 1;
    ctx.fillRect(sc.x - 8 * s, sc.y - 21 * s, 16 * s, 11 * s);
    ctx.strokeRect(sc.x - 8 * s, sc.y - 21 * s, 16 * s, 11 * s);

    // Barrel
    ctx.fillStyle = '#23272b';
    ctx.fillRect(sc.x + 6 * s, sc.y - 17 * s, 11 * s, 3.5 * s);

    // Subtle targeting LED
    ctx.fillStyle = '#cc523b';
    ctx.beginPath();
    ctx.arc(sc.x - 4 * s, sc.y - 17 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();

    if (t.hp < t.maxHp) {
      const ratio = Math.max(0, t.hp / t.maxHp);
      ctx.fillStyle = 'rgba(10, 12, 16, 0.8)';
      ctx.fillRect(sc.x - 12 * s, sc.y - 27 * s, 24 * s, 3.5 * s);
      ctx.fillStyle = '#b8862d';
      ctx.fillRect(sc.x - 11 * s, sc.y - 26 * s, 22 * ratio * s, 1.5 * s);
    }
    ctx.restore();
  }

  private drawExtractor(ex: ExtractorEntity, time: number): void {
    const ctx = this.ctx;
    const sc = worldToScreen(ex.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const s = this.zoom;
    const drillBob = Math.sin(time * 22) * 1.6 * s;
    const oreColor = ORE_COLORS[ex.oreRarity] ?? '#b8944a';

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + 1 * s, 14 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#252a30';
    ctx.fill();
    ctx.strokeStyle = '#12161a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Industrial steel rig frame
    ctx.fillStyle = '#4e555c';
    ctx.fillRect(sc.x - 9 * s, sc.y - 22 * s + drillBob, 18 * s, 18 * s);
    ctx.strokeRect(sc.x - 9 * s, sc.y - 22 * s + drillBob, 18 * s, 18 * s);

    // Rarity stripe indicator
    ctx.fillStyle = oreColor;
    ctx.fillRect(sc.x - 8 * s, sc.y - 16 * s + drillBob, 16 * s, 4 * s);

    // Drill shaft
    ctx.fillStyle = '#2c3036';
    ctx.fillRect(sc.x - 2.5 * s, sc.y - 4 * s, 5 * s, 5 * s);
    ctx.restore();
  }

  private drawProjectile(p: GameState['projectiles'][number]): void {
    const ctx = this.ctx;
    const sc = worldToScreen(p.pos, this.camera, this.viewW, this.viewH, this.zoom);
    const s = this.zoom;
    const vx = p.vel.x - p.vel.y;
    const vy = (p.vel.x + p.vel.y) * 0.5;
    const len = Math.hypot(vx, vy) || 1;
    const dx = vx / len;
    const dy = vy / len;
    const tracerLen = p.fromZombie ? 8 * s : 16 * s;

    ctx.save();
    ctx.strokeStyle = p.fromZombie ? '#7ec850' : '#ffcf7a';
    ctx.lineWidth = p.fromZombie ? 2.4 * s : 1.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sc.x - dx * tracerLen, sc.y - 16 * s - dy * tracerLen);
    ctx.lineTo(sc.x, sc.y - 16 * s);
    ctx.stroke();

    ctx.fillStyle = p.fromZombie ? '#b8f26a' : '#fff3d4';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y - 16 * s, (p.fromZombie ? 2.8 : 2.1) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAimReticle(aimWorld: Vec2): void {
    const ctx = this.ctx;
    const sc = worldToScreen(aimWorld, this.camera, this.viewW, this.viewH, this.zoom);
    const s = this.zoom;
    ctx.save();
    ctx.strokeStyle = 'rgba(205, 84, 72, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y, 10 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sc.x - 14 * s, sc.y);
    ctx.lineTo(sc.x + 14 * s, sc.y);
    ctx.moveTo(sc.x, sc.y - 7 * s);
    ctx.lineTo(sc.x, sc.y + 7 * s);
    ctx.stroke();
    ctx.restore();
  }
}
