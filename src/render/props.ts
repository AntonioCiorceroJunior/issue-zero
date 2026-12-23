// Deterministic Project Zomboid-inspired 2.5D world props for Issue Zero.
// Zero Math.random() calls; uses pure hash-seeded PRNG from map dimensions & IDs.

import type { BuildingDef, GameMap, Vec2 } from '../engine/types';
import { worldToScreen } from './iso';

export type CarKind = 'sedan' | 'van' | 'pickup';
export type CarFacing = 'x' | 'y';

export interface CarProp {
  id: string;
  kind: CarKind;
  pos: Vec2;
  facing: CarFacing;
  color: string;
  roofColor: string;
  damaged: boolean;
  headlightsOn?: boolean;
}

export type StreetDetailKind =
  | 'manhole'
  | 'puddle'
  | 'traffic_cone'
  | 'barricade'
  | 'trash_can'
  | 'mailbox'
  | 'leaf_pile'
  | 'tire_marks';

export interface StreetDetailProp {
  id: string;
  kind: StreetDetailKind;
  pos: Vec2;
  angle: number;
  scale: number;
  variant: number;
}

export type TreeKind = 'pine' | 'autumn_oak' | 'autumn_birch';

export interface TreeProp {
  id: string;
  kind: TreeKind;
  pos: Vec2;
  scale: number;
  swayPhase: number;
  swaySpeed: number;
  tint: string;
}

export interface BushProp {
  id: string;
  pos: Vec2;
  radius: number;
  tint: string;
}

export interface FenceProp {
  id: string;
  start: Vec2;
  end: Vec2;
  worn: boolean;
}

export interface LampPostProp {
  id: string;
  pos: Vec2;
  armDir: Vec2;
}

export interface BasePropItem {
  id: string;
  kind: 'generator' | 'sandbag' | 'crate' | 'floodlight';
  pos: Vec2;
  angle: number;
}

export type FurnitureKind =
  | 'sofa'
  | 'bed'
  | 'dining_table'
  | 'dining_table_long'
  | 'rug_wine'
  | 'bookshelf'
  | 'fridge'
  | 'piano'
  | 'counter'
  | 'med_shelf'
  | 'cool_cabinet'
  | 'workbench_metal'
  | 'monitor_desk'
  | 'chalkboard'
  | 'server_rack'
  | 'workbench_heavy'
  | 'barrels'
  | 'toolbox'
  | 'compressor';

export interface FurnitureProp {
  id: string;
  buildingId: string;
  kind: FurnitureKind;
  pos: Vec2;
  w: number;
  d: number;
  h: number;
  facing: 's' | 'e' | 'n' | 'w';
  glowColor?: string;
  glowRadius?: number;
}

export interface WorldProps {
  sidewalkTiles: Set<string>;
  cars: CarProp[];
  trees: TreeProp[];
  bushes: BushProp[];
  fences: FenceProp[];
  lampPosts: LampPostProp[];
  baseProps: BasePropItem[];
  furniture: FurnitureProp[];
  streetDetails: StreetDetailProp[];
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tileKey(tx: number, ty: number): string {
  return `${tx},${ty}`;
}

function tileCenter(tx: number, ty: number, tileSize: number): Vec2 {
  return { x: (tx + 0.5) * tileSize, y: (ty + 0.5) * tileSize };
}

function isInsideAnyBuilding(tx: number, ty: number, buildings: BuildingDef[]): boolean {
  for (const b of buildings) {
    if (
      tx >= b.bounds.x &&
      tx < b.bounds.x + b.bounds.w &&
      ty >= b.bounds.y &&
      ty < b.bounds.y + b.bounds.h
    ) {
      return true;
    }
  }
  return false;
}

function isNearDoor(tx: number, ty: number, buildings: BuildingDef[], dist = 2): boolean {
  for (const b of buildings) {
    if (Math.abs(tx - b.doorTile.x) <= dist && Math.abs(ty - b.doorTile.y) <= dist) {
      return true;
    }
  }
  return false;
}

function inIntersection(tx: number, ty: number): boolean {
  return tx >= 15 && tx <= 20 && ty >= 15 && ty <= 20;
}

function buildIsoBox(
  cx: number,
  cy: number,
  hw: number,
  hd: number,
  h: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): {
  top: [Vec2, Vec2, Vec2, Vec2];
  west: [Vec2, Vec2, Vec2, Vec2];
  south: [Vec2, Vec2, Vec2, Vec2];
  base: [Vec2, Vec2, Vec2, Vec2];
} {
  const b0 = worldToScreen({ x: cx - hw, y: cy - hd }, camera, viewW, viewH, zoom);
  const b1 = worldToScreen({ x: cx + hw, y: cy - hd }, camera, viewW, viewH, zoom);
  const b2 = worldToScreen({ x: cx + hw, y: cy + hd }, camera, viewW, viewH, zoom);
  const b3 = worldToScreen({ x: cx - hw, y: cy + hd }, camera, viewW, viewH, zoom);
  const lift = h * zoom;
  const t0 = { x: b0.x, y: b0.y - lift };
  const t1 = { x: b1.x, y: b1.y - lift };
  const t2 = { x: b2.x, y: b2.y - lift };
  const t3 = { x: b3.x, y: b3.y - lift };
  return {
    top: [t0, t1, t2, t3],
    west: [t3, t2, b2, b3], // south-facing visible side (west/left in screen is brighter)
    south: [t2, t1, b1, b2], // east-facing visible side (darker shade)
    base: [b0, b1, b2, b3],
  };
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  pts: [Vec2, Vec2, Vec2, Vec2],
  fill: string,
  stroke?: string,
  lineWidth = 0.8,
): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function buildBuildingFurniture(map: GameMap): FurnitureProp[] {
  const ts = map.tileSize;
  const items: FurnitureProp[] = [];
  const add = (
    buildingId: string,
    kind: FurnitureKind,
    tx: number,
    ty: number,
    w: number,
    d: number,
    h: number,
    facing: 's' | 'e' | 'n' | 'w' = 's',
    glowColor?: string,
    glowRadius?: number,
  ) => {
    items.push({
      id: `furn_${buildingId}_${kind}_${items.length + 1}`,
      buildingId,
      kind,
      pos: tileCenter(tx, ty, ts),
      w,
      d,
      h,
      facing,
      glowColor,
      glowRadius,
    });
  };

  for (const b of map.buildings) {
    const x = b.bounds.x;
    const y = b.bounds.y;
    const w = b.bounds.w;
    const h = b.bounds.h;

    if (b.id === 'casa_azul') {
      // bounds (5,6,7,6), door (8,11), loot at (7,8) & (9,8)
      add(b.id, 'sofa', x + 1.15, y + 3.2, 1.35, 0.65, 16, 'e');
      add(b.id, 'bed', x + 5.1, y + 1.25, 1.15, 1.45, 14, 's');
      add(b.id, 'dining_table', x + 4.9, y + 3.5, 1.1, 0.8, 15, 's');
      add(b.id, 'bookshelf', x + 1.2, y + 1.1, 1.2, 0.45, 34, 's');
      add(b.id, 'fridge', x + 3.6, y + 1.1, 0.62, 0.6, 32, 's');
    } else if (b.id === 'mansao_bairro') {
      // bounds (14,5,8,6), door (18,10), loot at (16,7) & (19,7)
      add(b.id, 'rug_wine', x + 3.5, y + 2.8, 3.2, 2.1, 1, 's');
      add(b.id, 'dining_table_long', x + 3.5, y + 2.85, 2.4, 0.9, 16, 's');
      add(b.id, 'bookshelf', x + 1.1, y + 1.1, 1.35, 0.45, 36, 's');
      add(b.id, 'bookshelf', x + 6.0, y + 1.1, 1.35, 0.45, 36, 's');
      add(b.id, 'piano', x + 1.25, y + 3.7, 1.35, 0.72, 26, 'e');
    } else if (b.id === 'farmacia_central') {
      // bounds (24,6,7,6), door (27,11), loot at (26,8) & (28,9)
      add(b.id, 'counter', x + 1.4, y + 3.4, 1.5, 0.58, 22, 'n');
      add(b.id, 'med_shelf', x + 1.35, y + 1.1, 1.4, 0.42, 34, 's');
      add(b.id, 'med_shelf', x + 3.6, y + 1.1, 1.4, 0.42, 34, 's');
      add(b.id, 'cool_cabinet', x + 5.3, y + 1.3, 0.7, 0.65, 34, 's', '#78c9c2', 75);
      add(b.id, 'med_shelf', x + 5.4, y + 3.5, 0.5, 1.3, 30, 'w');
    } else if (b.id === 'lab_fisica') {
      // bounds (6,23,7,6), door (9,23), loot at (8,25) & (10,26)
      add(b.id, 'chalkboard', x + 1.25, y + 4.3, 0.35, 1.6, 36, 'e');
      add(b.id, 'workbench_metal', x + 3.5, y + 4.3, 1.5, 0.65, 22, 'n');
      add(b.id, 'monitor_desk', x + 5.3, y + 1.5, 0.9, 0.65, 28, 'w', '#38d8ff', 110);
      add(b.id, 'monitor_desk', x + 1.4, y + 2.3, 0.85, 0.65, 28, 'e', '#38d8ff', 95);
      add(b.id, 'server_rack', x + 5.3, y + 4.1, 0.72, 0.72, 42, 'w', '#28b4ff', 80);
    } else if (b.id === 'oficina_engenheiro') {
      // bounds (23,23,7,6), door (26,23), loot at (25,25) & (27,26)
      add(b.id, 'workbench_heavy', x + 3.4, y + 4.35, 1.9, 0.68, 22, 'n');
      add(b.id, 'barrels', x + 1.25, y + 4.1, 0.9, 0.9, 24, 's');
      add(b.id, 'toolbox', x + 1.25, y + 2.1, 0.75, 0.5, 16, 'e');
      add(b.id, 'compressor', x + 5.3, y + 1.45, 0.82, 0.62, 22, 'w');
      add(b.id, 'barrels', x + 5.35, y + 4.2, 0.82, 0.82, 24, 's');
    } else {
      add(b.id, 'dining_table', x + w * 0.5, y + h * 0.5, 1.0, 0.7, 16, 's');
    }
  }

  return items;
}

/**
 * Generates all deterministic world props (sidewalks, cars, trees, bushes,
 * fences, lamp posts, base props, and interior furniture) from the map layout.
 */
export function generateWorldProps(map: GameMap): WorldProps {
  const ts = map.tileSize;
  const seedStr = `${map.width}x${map.height}:${map.buildings.map((b) => b.id).join(',')}`;
  const rng = makeRng(hashSeed(seedStr));

  // 1. Sidewalk tiles: grass directly adjacent (4-way) to street and outside buildings
  const sidewalkTiles = new Set<string>();
  const dirs: Vec2[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y][x] !== 'grass') continue;
      if (isInsideAnyBuilding(x, y, map.buildings)) continue;
      const nearStreet = dirs.some((d) => {
        const nx = x + d.x;
        const ny = y + d.y;
        if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) return false;
        return map.tiles[ny][nx] === 'street';
      });
      if (nearStreet) {
        sidewalkTiles.add(tileKey(x, y));
      }
    }
  }

  // 2. Abandoned cars along street segments (never blocking doors, base, or intersection 15..20)
  const carCandidates: Array<{ tx: number; ty: number; facing: CarFacing; kind: CarKind }> = [
    { tx: 9, ty: 3, facing: 'x', kind: 'sedan' },
    { tx: 24, ty: 3, facing: 'x', kind: 'pickup' },
    { tx: 3, ty: 10, facing: 'y', kind: 'van' },
    { tx: 3, ty: 24, facing: 'y', kind: 'sedan' },
    { tx: 32, ty: 11, facing: 'y', kind: 'pickup' },
    { tx: 32, ty: 25, facing: 'y', kind: 'van' },
    { tx: 10, ty: 32, facing: 'x', kind: 'pickup' },
    { tx: 25, ty: 32, facing: 'x', kind: 'sedan' },
    { tx: 8, ty: 17, facing: 'x', kind: 'sedan' },
    { tx: 27, ty: 18, facing: 'x', kind: 'van' },
    { tx: 17, ty: 27, facing: 'y', kind: 'sedan' },
  ];
  const carPalettes: Array<{ body: string; roof: string }> = [
    { body: '#5a3634', roof: '#462927' }, // faded maroon
    { body: '#3b4a56', roof: '#2d3943' }, // dusty navy
    { body: '#63685c', roof: '#4d5247' }, // olive drab
    { body: '#7c766c', roof: '#645f57' }, // weathered beige
    { body: '#3e4246', roof: '#2f3236' }, // charcoal
    { body: '#6e573b', roof: '#56432d' }, // rusted tan
  ];
  const cars: CarProp[] = [];
  for (let i = 0; i < carCandidates.length; i++) {
    const c = carCandidates[i];
    if (c.tx < 0 || c.ty < 0 || c.tx >= map.width || c.ty >= map.height) continue;
    if (map.tiles[c.ty][c.tx] !== 'street') continue;
    if (inIntersection(c.tx, c.ty)) continue;
    if (isNearDoor(c.tx, c.ty, map.buildings, 2)) continue;
    const pos = tileCenter(c.tx, c.ty, ts);
    if (Math.hypot(pos.x - map.basePos.x, pos.y - map.basePos.y) < map.baseRadius + ts * 2.5) {
      continue;
    }
    const pal = carPalettes[i % carPalettes.length];
    const headlightsOn =
      (c.tx === 8 && c.ty === 17) || (c.tx === 27 && c.ty === 18);
    cars.push({
      id: `car_${i + 1}`,
      kind: c.kind,
      pos,
      facing: c.facing,
      color: pal.body,
      roofColor: pal.roof,
      damaged: rng() > 0.45,
      headlightsOn,
    });
  }
  // Ensure at least 2 avenue cars have headlights on if layout differs
  const litCount = cars.filter((car) => car.headlightsOn).length;
  if (litCount < 2) {
    for (let i = 0; i < cars.length && cars.filter((c) => c.headlightsOn).length < 2; i++) {
      if (!cars[i].headlightsOn && cars[i].facing === 'x') {
        cars[i].headlightsOn = true;
      }
    }
  }

  // 3. Dense trees in yards & perimeter borders (away from doors, streets, base, buildings, ores)
  const trees: TreeProp[] = [];
  const treeTints = ['#31442c', '#4b3d28', '#684027', '#2c3d2d', '#5d4a26'];
  const isClearForTree = (tx: number, ty: number): boolean => {
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
    if (map.tiles[ty][tx] !== 'grass') return false;
    if (sidewalkTiles.has(tileKey(tx, ty))) return false;
    if (isInsideAnyBuilding(tx, ty, map.buildings)) return false;
    if (isNearDoor(tx, ty, map.buildings, 2)) return false;
    if (inIntersection(tx, ty)) return false;
    // Keep slight distance from buildings so roofs aren't buried
    for (const b of map.buildings) {
      if (
        tx >= b.bounds.x - 1 &&
        tx <= b.bounds.x + b.bounds.w &&
        ty >= b.bounds.y - 1 &&
        ty <= b.bounds.y + b.bounds.h
      ) {
        return false;
      }
    }
    // Keep minimum spacing between trees
    const p = tileCenter(tx, ty, ts);
    for (const t of trees) {
      if (Math.hypot(t.pos.x - p.x, t.pos.y - p.y) < ts * 1.65) {
        return false;
      }
    }
    return true;
  };

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const onOuterRing = x <= 2 || y <= 2 || x >= map.width - 3 || y >= map.height - 3;
      const prob = onOuterRing ? 0.34 : 0.14;
      if (rng() > prob) continue;
      if (!isClearForTree(x, y)) continue;
      const roll = rng();
      const kind: TreeKind = roll < 0.42 ? 'pine' : roll < 0.78 ? 'autumn_oak' : 'autumn_birch';
      trees.push({
        id: `tree_${trees.length + 1}`,
        kind,
        pos: {
          x: (x + 0.35 + rng() * 0.3) * ts,
          y: (y + 0.35 + rng() * 0.3) * ts,
        },
        scale: 0.86 + rng() * 0.36,
        swayPhase: rng() * Math.PI * 2,
        swaySpeed: 1.05 + rng() * 0.65,
        tint: treeTints[Math.floor(rng() * treeTints.length)],
      });
    }
  }

  // 4. Bushes around yards
  const bushes: BushProp[] = [];
  const bushTints = ['#36482d', '#495433', '#52452a'];
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.tiles[y][x] !== 'grass') continue;
      if (isInsideAnyBuilding(x, y, map.buildings)) continue;
      if (isNearDoor(x, y, map.buildings, 2)) continue;
      if (inIntersection(x, y)) continue;
      if (rng() > 0.08) continue;
      bushes.push({
        id: `bush_${bushes.length + 1}`,
        pos: {
          x: (x + 0.3 + rng() * 0.4) * ts,
          y: (y + 0.3 + rng() * 0.4) * ts,
        },
        radius: 10 + rng() * 6,
        tint: bushTints[Math.floor(rng() * bushTints.length)],
      });
    }
  }

  // 5. Wooden yard fences bordering residential & shop buildings (never closing the door side)
  const fences: FenceProp[] = [];
  const addFence = (x0: number, y0: number, x1: number, y1: number) => {
    fences.push({
      id: `fence_${fences.length + 1}`,
      start: { x: x0 * ts, y: y0 * ts },
      end: { x: x1 * ts, y: y1 * ts },
      worn: rng() > 0.5,
    });
  };
  for (const b of map.buildings) {
    const { x, y, w, h } = b.bounds;
    // Left & right side yard accents
    if (b.id === 'casa_azul' || b.id === 'mansao_bairro') {
      addFence(x - 0.35, y - 0.3, x - 0.35, y + h + 0.15);
      addFence(x + w + 0.35, y - 0.3, x + w + 0.35, y + h + 0.15);
      addFence(x - 0.35, y - 0.3, x + w + 0.35, y - 0.3);
    } else if (b.id === 'lab_fisica' || b.id === 'oficina_engenheiro') {
      addFence(x - 0.35, y + 0.4, x - 0.35, y + h + 0.35);
      addFence(x + w + 0.35, y + 0.4, x + w + 0.35, y + h + 0.35);
      addFence(x - 0.35, y + h + 0.35, x + w + 0.35, y + h + 0.35);
    }
  }

  // 6. Street lamp posts along central avenues & around Base Nucleus
  const lampTiles: Array<{ tx: number; ty: number; armDir: Vec2 }> = [
    { tx: 15, ty: 15, armDir: { x: 1, y: 1 } },
    { tx: 20, ty: 15, armDir: { x: -1, y: 1 } },
    { tx: 15, ty: 20, armDir: { x: 1, y: -1 } },
    { tx: 20, ty: 20, armDir: { x: -1, y: -1 } },
    { tx: 10, ty: 15, armDir: { x: 0, y: 1 } },
    { tx: 25, ty: 15, armDir: { x: 0, y: 1 } },
    { tx: 10, ty: 20, armDir: { x: 0, y: -1 } },
    { tx: 25, ty: 20, armDir: { x: 0, y: -1 } },
    { tx: 15, ty: 10, armDir: { x: 1, y: 0 } },
    { tx: 20, ty: 25, armDir: { x: -1, y: 0 } },
    { tx: 4, ty: 4, armDir: { x: 1, y: 1 } },
    { tx: 31, ty: 4, armDir: { x: -1, y: 1 } },
    { tx: 4, ty: 31, armDir: { x: 1, y: -1 } },
    { tx: 31, ty: 31, armDir: { x: -1, y: -1 } },
  ];
  const lampPosts: LampPostProp[] = lampTiles.map((lt, idx) => ({
    id: `lamp_${idx + 1}`,
    pos: tileCenter(lt.tx, lt.ty, ts),
    armDir: lt.armDir,
  }));

  // 7. Base Nucleus Props (generator, sandbags, crates, 2 tripod floodlights)
  const bp = map.basePos;
  const baseProps: BasePropItem[] = [
    { id: 'base_gen', kind: 'generator', pos: { x: bp.x - 52, y: bp.y - 36 }, angle: 0 },
    { id: 'base_crate_1', kind: 'crate', pos: { x: bp.x + 48, y: bp.y - 42 }, angle: 0.1 },
    { id: 'base_crate_2', kind: 'crate', pos: { x: bp.x + 66, y: bp.y - 26 }, angle: -0.05 },
    { id: 'base_sb_1', kind: 'sandbag', pos: { x: bp.x - 62, y: bp.y + 42 }, angle: 0 },
    { id: 'base_sb_2', kind: 'sandbag', pos: { x: bp.x + 56, y: bp.y + 48 }, angle: 0 },
    { id: 'base_flood_1', kind: 'floodlight', pos: { x: bp.x - 68, y: bp.y - 54 }, angle: 0.7 },
    { id: 'base_flood_2', kind: 'floodlight', pos: { x: bp.x + 68, y: bp.y + 24 }, angle: -2.3 },
  ];

  // 8. Interior furniture
  const furniture = buildBuildingFurniture(map);

  // 9. Deterministic Street Dressing (manholes, puddles, cones, barricades, trash cans, mailboxes, leaf piles, tire marks)
  const streetDetails: StreetDetailProp[] = [];
  const nearBase = (pos: Vec2, pad = ts * 2.2) =>
    Math.hypot(pos.x - map.basePos.x, pos.y - map.basePos.y) < map.baseRadius + pad;
  const nearAnyCar = (pos: Vec2, pad = ts * 1.15) =>
    cars.some((c) => Math.hypot(c.pos.x - pos.x, c.pos.y - pos.y) < pad);
  const addDetail = (
    kind: StreetDetailKind,
    tx: number,
    ty: number,
    angle = 0,
    scale = 1,
    allowIntersection = false,
  ) => {
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return;
    if (!allowIntersection && inIntersection(tx, ty)) return;
    if (isNearDoor(tx, ty, map.buildings, 1)) return;
    const pos = tileCenter(tx, ty, ts);
    if (nearBase(pos)) return;
    if (kind !== 'tire_marks' && kind !== 'puddle' && nearAnyCar(pos, ts * 0.9)) return;
    streetDetails.push({
      id: `sd_${kind}_${streetDetails.length + 1}`,
      kind,
      pos,
      angle,
      scale,
      variant: Math.floor(rng() * 3),
    });
  };

  // Manholes along road lanes
  const manholeCoords: Array<[number, number]> = [
    [7, 16],
    [13, 18],
    [22, 16],
    [29, 18],
    [16, 8],
    [18, 28],
    [12, 3],
    [26, 32],
  ];
  for (const [tx, ty] of manholeCoords) {
    if (map.tiles[ty]?.[tx] === 'street') addDetail('manhole', tx, ty, 0, 1);
  }

  // Reflective puddles on asphalt & edges
  const puddleCoords: Array<[number, number]> = [
    [11, 17],
    [24, 17],
    [17, 12],
    [18, 24],
    [6, 3],
    [29, 3],
    [3, 14],
    [32, 20],
    [14, 32],
    [21, 32],
  ];
  for (const [tx, ty] of puddleCoords) {
    if (map.tiles[ty]?.[tx] === 'street') {
      addDetail('puddle', tx, ty, rng() * Math.PI, 0.85 + rng() * 0.4);
    }
  }

  // Traffic cones & police barricades framing road hazards (away from doors/base/intersection)
  const coneCoords: Array<[number, number]> = [
    [13, 16],
    [13, 19],
    [22, 16],
    [22, 19],
    [16, 13],
    [19, 22],
    [9, 18],
    [26, 17],
  ];
  for (const [tx, ty] of coneCoords) {
    if (map.tiles[ty]?.[tx] === 'street') addDetail('traffic_cone', tx, ty, 0, 0.92 + rng() * 0.16);
  }

  const barricadeCoords: Array<[number, number, number]> = [
    [13, 15, 0],
    [22, 20, 0],
    [15, 13, 1],
    [20, 22, 1],
  ];
  for (const [tx, ty, orient] of barricadeCoords) {
    if (map.tiles[ty]?.[tx] === 'street') addDetail('barricade', tx, ty, orient, 1);
  }

  // Tire skid marks on straight road segments
  const tireMarkCoords: Array<[number, number, number]> = [
    [6, 17, 0],
    [25, 18, 0],
    [17, 9, 1],
    [18, 29, 1],
    [21, 3, 0],
    [18, 32, 0],
  ];
  for (const [tx, ty, orient] of tireMarkCoords) {
    if (map.tiles[ty]?.[tx] === 'street') addDetail('tire_marks', tx, ty, orient, 1);
  }

  // Sidewalk trash cans, mailboxes & autumnal leaf piles
  let sideIdx = 0;
  for (const key of sidewalkTiles) {
    const [txStr, tyStr] = key.split(',');
    const tx = parseInt(txStr, 10);
    const ty = parseInt(tyStr, 10);
    if (isNearDoor(tx, ty, map.buildings, 1) || inIntersection(tx, ty)) continue;
    const pos = tileCenter(tx, ty, ts);
    if (nearBase(pos, ts * 1.8)) continue;
    sideIdx++;
    const roll = rng();
    if (sideIdx % 7 === 0 && roll < 0.72) {
      addDetail('trash_can', tx, ty, 0, 0.95 + rng() * 0.12);
    } else if (sideIdx % 9 === 0 && roll < 0.78) {
      addDetail('mailbox', tx, ty, 0, 1);
    } else if (roll < 0.16) {
      addDetail('leaf_pile', tx, ty, rng() * Math.PI * 2, 0.8 + rng() * 0.45);
    }
  }

  return {
    sidewalkTiles,
    cars,
    trees,
    bushes,
    fences,
    lampPosts,
    baseProps,
    furniture,
    streetDetails,
  };
}

/**
 * Draws an abandoned isometric car (sedan, van, or pickup) with chassis, roof,
 * dark reflective windows, headlights/taillights, wheels, and cast shadow.
 */
export function drawCarProp(
  ctx: CanvasRenderingContext2D,
  car: CarProp,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const isX = car.facing === 'x';
  const length = car.kind === 'van' ? 52 : car.kind === 'pickup' ? 50 : 46;
  const width = car.kind === 'van' ? 24 : 22;
  const hw = (isX ? length : width) * 0.5;
  const hd = (isX ? width : length) * 0.5;
  const bodyH = car.kind === 'van' ? 20 : 14;
  const cabinH = car.kind === 'van' ? 14 : 12;

  // Cast shadow
  const shadow = buildIsoBox(car.pos.x + 6, car.pos.y + 8, hw + 4, hd + 4, 0, camera, viewW, viewH, zoom);
  drawQuad(ctx, shadow.base, 'rgba(6, 9, 12, 0.48)');

  // Wheels peeking out on visible sides
  const wheelPositions: Vec2[] = isX
    ? [
        { x: car.pos.x - hw * 0.62, y: car.pos.y + hd + 1 },
        { x: car.pos.x + hw * 0.62, y: car.pos.y + hd + 1 },
        { x: car.pos.x + hw + 1, y: car.pos.y + hd * 0.55 },
      ]
    : [
        { x: car.pos.x + hw + 1, y: car.pos.y - hd * 0.62 },
        { x: car.pos.x + hw + 1, y: car.pos.y + hd * 0.62 },
        { x: car.pos.x + hw * 0.55, y: car.pos.y + hd + 1 },
      ];
  for (const wp of wheelPositions) {
    const sp = worldToScreen(wp, camera, viewW, viewH, zoom);
    ctx.fillStyle = '#15171a';
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y - 3 * zoom, 5.2 * zoom, 4.2 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6c7278';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y - 3 * zoom, 1.8 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower chassis box
  const body = buildIsoBox(car.pos.x, car.pos.y, hw, hd, bodyH, camera, viewW, viewH, zoom);
  drawQuad(ctx, body.west, car.color, 'rgba(15,17,20,0.65)', 0.9);
  drawQuad(ctx, body.south, darkenHex(car.color, 0.72), 'rgba(15,17,20,0.65)', 0.9);
  drawQuad(ctx, body.top, darkenHex(car.color, 1.06), 'rgba(15,17,20,0.5)', 0.8);

  // Cabin / greenhouse
  const cabOffset = car.kind === 'pickup' ? (isX ? { x: -4, y: 0 } : { x: 0, y: -4 }) : { x: 0, y: 0 };
  const cabHW = isX ? (car.kind === 'van' ? hw * 0.92 : car.kind === 'pickup' ? hw * 0.48 : hw * 0.58) : hw * 0.88;
  const cabHD = isX ? hd * 0.88 : car.kind === 'van' ? hd * 0.92 : car.kind === 'pickup' ? hd * 0.48 : hd * 0.58;
  const cab = buildIsoBox(
    car.pos.x + cabOffset.x,
    car.pos.y + cabOffset.y,
    cabHW,
    cabHD,
    bodyH + cabinH,
    camera,
    viewW,
    viewH,
    zoom,
  );
  // Shift bottom of cabin onto top of body
  const bodyLift = bodyH * zoom;
  const shiftUp = (pts: [Vec2, Vec2, Vec2, Vec2]): [Vec2, Vec2, Vec2, Vec2] => [
    pts[0],
    pts[1],
    { x: pts[2].x, y: pts[2].y - bodyLift },
    { x: pts[3].x, y: pts[3].y - bodyLift },
  ];
  // Dark reflective windshield & side glass
  drawQuad(ctx, shiftUp(cab.west), '#1e2c36', 'rgba(12,16,20,0.8)', 0.9);
  drawQuad(ctx, shiftUp(cab.south), '#162129', 'rgba(12,16,20,0.8)', 0.9);
  drawQuad(ctx, cab.top, car.roofColor, 'rgba(15,17,20,0.65)', 0.9);

  // Subtle window specular streak
  const wPts = shiftUp(cab.west);
  ctx.strokeStyle = 'rgba(180, 210, 230, 0.28)';
  ctx.lineWidth = Math.max(1, 1.5 * zoom);
  ctx.beginPath();
  ctx.moveTo(
    wPts[0].x + (wPts[1].x - wPts[0].x) * 0.22,
    wPts[0].y + (wPts[3].y - wPts[0].y) * 0.2,
  );
  ctx.lineTo(
    wPts[0].x + (wPts[1].x - wPts[0].x) * 0.42,
    wPts[0].y + (wPts[3].y - wPts[0].y) * 0.78,
  );
  ctx.stroke();

  // Pickup truck cargo bed recess
  if (car.kind === 'pickup') {
    const bedCenter = isX
      ? { x: car.pos.x + hw * 0.48, y: car.pos.y }
      : { x: car.pos.x, y: car.pos.y + hd * 0.48 };
    const bed = buildIsoBox(
      bedCenter.x,
      bedCenter.y,
      isX ? hw * 0.42 : hw * 0.72,
      isX ? hd * 0.72 : hd * 0.42,
      bodyH + 1,
      camera,
      viewW,
      viewH,
      zoom,
    );
    drawQuad(ctx, bed.top, '#232629', 'rgba(10,12,14,0.8)', 0.8);
  }

  // Headlights / taillights
  const frontPt = worldToScreen(
    isX ? { x: car.pos.x + hw, y: car.pos.y + hd * 0.35 } : { x: car.pos.x + hw * 0.35, y: car.pos.y + hd },
    camera,
    viewW,
    viewH,
    zoom,
  );
  if (car.headlightsOn) {
    const hlGlow = ctx.createRadialGradient(
      frontPt.x,
      frontPt.y - bodyH * 0.42 * zoom,
      0.5,
      frontPt.x,
      frontPt.y - bodyH * 0.42 * zoom,
      11 * zoom,
    );
    hlGlow.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
    hlGlow.addColorStop(0.45, 'rgba(255, 224, 150, 0.45)');
    hlGlow.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = hlGlow;
    ctx.beginPath();
    ctx.arc(frontPt.x, frontPt.y - bodyH * 0.42 * zoom, 11 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = car.headlightsOn ? '#fff4c8' : '#c8c092';
  ctx.beginPath();
  ctx.arc(frontPt.x, frontPt.y - bodyH * 0.42 * zoom, (car.headlightsOn ? 2.5 : 2.1) * zoom, 0, Math.PI * 2);
  ctx.fill();

  const tailPt = worldToScreen(
    isX ? { x: car.pos.x - hw + 3, y: car.pos.y + hd } : { x: car.pos.x + hw, y: car.pos.y - hd + 3 },
    camera,
    viewW,
    viewH,
    zoom,
  );
  ctx.fillStyle = '#992b28';
  ctx.beginPath();
  ctx.arc(tailPt.x, tailPt.y - bodyH * 0.45 * zoom, 1.9 * zoom, 0, Math.PI * 2);
  ctx.fill();

  // Optional rust patch
  if (car.damaged) {
    ctx.fillStyle = 'rgba(110, 62, 34, 0.38)';
    const rp = worldToScreen(car.pos, camera, viewW, viewH, zoom);
    ctx.beginPath();
    ctx.ellipse(rp.x - 4 * zoom, rp.y - (bodyH + 2) * zoom, 5 * zoom, 2.6 * zoom, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws a multi-layered autumnal deciduous tree or pine with cast shadow,
 * rough trunk, and subtle wind sway.
 */
export function drawTreeProp(
  ctx: CanvasRenderingContext2D,
  tree: TreeProp,
  time: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const base = worldToScreen(tree.pos, camera, viewW, viewH, zoom);
  const s = tree.scale * zoom;
  const sway = Math.sin(time * tree.swaySpeed + tree.swayPhase) * 2.8 * s;

  // Long autumnal cast shadow
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 10, 0.34)';
  ctx.beginPath();
  ctx.ellipse(base.x + 26 * s, base.y + 8 * s, 30 * s, 12 * s, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  const trunkH = tree.kind === 'pine' ? 30 * s : 24 * s;
  ctx.fillStyle = tree.kind === 'autumn_birch' ? '#8c8376' : '#3d2c1e';
  ctx.beginPath();
  ctx.moveTo(base.x - 4.5 * s, base.y + 2 * s);
  ctx.lineTo(base.x + 4.5 * s, base.y + 2 * s);
  ctx.lineTo(base.x + 2.8 * s + sway * 0.2, base.y - trunkH);
  ctx.lineTo(base.x - 2.8 * s + sway * 0.2, base.y - trunkH);
  ctx.closePath();
  ctx.fill();

  if (tree.kind === 'pine') {
    const layers = 4;
    for (let i = 0; i < layers; i++) {
      const ly = base.y - (18 + i * 15) * s;
      const w = (26 - i * 4.5) * s;
      const h = (26 - i * 2) * s;
      const layerSway = sway * (0.4 + i * 0.25);
      ctx.fillStyle = i % 2 === 0 ? '#243624' : '#2f452d';
      ctx.beginPath();
      ctx.moveTo(base.x + layerSway, ly - h);
      ctx.lineTo(base.x + w + layerSway * 0.5, ly);
      ctx.lineTo(base.x - w + layerSway * 0.5, ly);
      ctx.closePath();
      ctx.fill();
      // Subtle highlight edge on sun side (west)
      ctx.fillStyle = 'rgba(130, 155, 110, 0.14)';
      ctx.beginPath();
      ctx.moveTo(base.x + layerSway, ly - h);
      ctx.lineTo(base.x + layerSway * 0.5, ly);
      ctx.lineTo(base.x - w + layerSway * 0.5, ly);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Layered deciduous autumnal crown (4 overlapping leaf puffs)
    const cx = base.x + sway;
    const cy = base.y - 34 * s;
    const darkTint = darkenHex(tree.tint, 0.72);
    const lightTint = darkenHex(tree.tint, 1.18);

    ctx.fillStyle = darkTint;
    ctx.beginPath();
    ctx.ellipse(cx + 8 * s, cy + 5 * s, 21 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = tree.tint;
    ctx.beginPath();
    ctx.ellipse(cx - 10 * s, cy + 3 * s, 19 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx + 2 * s, cy - 8 * s, 22 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = lightTint;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(cx - 7 * s, cy - 11 * s, 12 * s, 9 * s, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBushProp(
  ctx: CanvasRenderingContext2D,
  bush: BushProp,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const sp = worldToScreen(bush.pos, camera, viewW, viewH, zoom);
  const r = bush.radius * zoom;
  ctx.fillStyle = 'rgba(8, 12, 8, 0.34)';
  ctx.beginPath();
  ctx.ellipse(sp.x + 3 * zoom, sp.y + 3 * zoom, r * 1.1, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = darkenHex(bush.tint, 0.75);
  ctx.beginPath();
  ctx.ellipse(sp.x + r * 0.3, sp.y - r * 0.25, r * 0.85, r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bush.tint;
  ctx.beginPath();
  ctx.ellipse(sp.x - r * 0.15, sp.y - r * 0.4, r * 0.8, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawFenceProp(
  ctx: CanvasRenderingContext2D,
  fence: FenceProp,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const s = worldToScreen(fence.start, camera, viewW, viewH, zoom);
  const e = worldToScreen(fence.end, camera, viewW, viewH, zoom);
  const h = 15 * zoom;
  ctx.save();
  ctx.strokeStyle = fence.worn ? '#574635' : '#63503d';
  ctx.lineWidth = Math.max(1.2, 2.2 * zoom);

  // Horizontal rails
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - h * 0.42);
  ctx.lineTo(e.x, e.y - h * 0.42);
  ctx.moveTo(s.x, s.y - h * 0.85);
  ctx.lineTo(e.x, e.y - h * 0.85);
  ctx.stroke();

  // Vertical posts
  const dist = Math.hypot(e.x - s.x, e.y - s.y);
  const posts = Math.max(2, Math.floor(dist / (22 * zoom)));
  ctx.strokeStyle = '#3f3226';
  ctx.lineWidth = Math.max(1.5, 2.6 * zoom);
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const px = s.x + (e.x - s.x) * t;
    const py = s.y + (e.y - s.y) * t;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - h);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws an isometric street lamp post. When `isLit` is true, renders a warm
 * amber bulb glow and ground light pool.
 */
export function drawLampPost(
  ctx: CanvasRenderingContext2D,
  post: LampPostProp,
  isLit: boolean,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const base = worldToScreen(post.pos, camera, viewW, viewH, zoom);
  const poleH = 68 * zoom;
  const armEndWorld = {
    x: post.pos.x + post.armDir.x * 16,
    y: post.pos.y + post.armDir.y * 16,
  };
  const armBaseScreen = worldToScreen(armEndWorld, camera, viewW, viewH, zoom);
  const bulb = { x: armBaseScreen.x, y: armBaseScreen.y - poleH + 6 * zoom };

  ctx.save();
  // Ground shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = 3 * zoom;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(base.x + 28 * zoom, base.y + 10 * zoom);
  ctx.stroke();

  // Optional ground light pool
  if (isLit) {
    const pool = ctx.createRadialGradient(
      armBaseScreen.x,
      armBaseScreen.y,
      2 * zoom,
      armBaseScreen.x,
      armBaseScreen.y,
      62 * zoom,
    );
    pool.addColorStop(0, 'rgba(255, 200, 110, 0.24)');
    pool.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(armBaseScreen.x, armBaseScreen.y, 62 * zoom, 32 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Metal pole & bolted base
  ctx.fillStyle = '#2c3035';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 5 * zoom, 2.8 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#383e45';
  ctx.lineWidth = Math.max(2, 3.4 * zoom);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(base.x, base.y - poleH);
  ctx.lineTo(bulb.x, bulb.y - 3 * zoom);
  ctx.stroke();

  // Luminaire hood
  ctx.fillStyle = '#22262b';
  ctx.beginPath();
  ctx.ellipse(bulb.x, bulb.y - 2 * zoom, 6.5 * zoom, 3.5 * zoom, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bulb
  ctx.fillStyle = isLit ? '#ffd88a' : '#70767c';
  ctx.beginPath();
  ctx.arc(bulb.x, bulb.y + 0.5 * zoom, 3 * zoom, 0, Math.PI * 2);
  ctx.fill();

  if (isLit) {
    const glow = ctx.createRadialGradient(bulb.x, bulb.y, 1, bulb.x, bulb.y, 18 * zoom);
    glow.addColorStop(0, 'rgba(255, 224, 145, 0.72)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bulb.x, bulb.y, 18 * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws the Base Nucleus survival props: diesel generator, sandbag stacks,
 * supply crates, and 2 tripod floodlights.
 */
export function drawBaseProps(
  ctx: CanvasRenderingContext2D,
  basePos: Vec2,
  isNight: boolean,
  time: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const pulse = isNight ? 0.92 + Math.sin(time * 6) * 0.08 : 0.3;

  // Diesel generator
  const gen = buildIsoBox(basePos.x - 52, basePos.y - 36, 16, 11, 18, camera, viewW, viewH, zoom);
  drawQuad(ctx, gen.west, '#9c6e2e', '#1e1912', 0.9);
  drawQuad(ctx, gen.south, '#704f20', '#1e1912', 0.9);
  drawQuad(ctx, gen.top, '#b38239', '#1e1912', 0.9);
  const gTop = worldToScreen({ x: basePos.x - 52, y: basePos.y - 36 }, camera, viewW, viewH, zoom);
  ctx.fillStyle = isNight ? '#52e078' : '#3a6e48';
  ctx.beginPath();
  ctx.arc(gTop.x + 5 * zoom, gTop.y - 11 * zoom, 2 * zoom, 0, Math.PI * 2);
  ctx.fill();

  // Supply crates
  for (const offset of [
    { x: 48, y: -42, s: 11 },
    { x: 66, y: -26, s: 10 },
  ]) {
    const cr = buildIsoBox(
      basePos.x + offset.x,
      basePos.y + offset.y,
      offset.s,
      offset.s,
      14,
      camera,
      viewW,
      viewH,
      zoom,
    );
    drawQuad(ctx, cr.west, '#6b5336', '#211910', 0.85);
    drawQuad(ctx, cr.south, '#4f3c26', '#211910', 0.85);
    drawQuad(ctx, cr.top, '#7d6241', '#211910', 0.85);
  }

  // Sandbag barricades
  for (const sbPos of [
    { x: basePos.x - 62, y: basePos.y + 42 },
    { x: basePos.x + 56, y: basePos.y + 48 },
  ]) {
    const sp = worldToScreen(sbPos, camera, viewW, viewH, zoom);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(sp.x + 3 * zoom, sp.y + 3 * zoom, 18 * zoom, 8 * zoom, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = i === 0 ? '#968768' : '#85775b';
      ctx.strokeStyle = '#3d3629';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(sp.x + i * 8 * zoom, sp.y - (i === 0 ? 6 : 2) * zoom, 8 * zoom, 4.5 * zoom, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 2 Tripod floodlights
  for (const fl of [
    { x: basePos.x - 68, y: basePos.y - 54 },
    { x: basePos.x + 68, y: basePos.y + 24 },
  ]) {
    const p = worldToScreen(fl, camera, viewW, viewH, zoom);
    ctx.strokeStyle = '#2d3238';
    ctx.lineWidth = Math.max(1.5, 2.2 * zoom);
    ctx.beginPath();
    ctx.moveTo(p.x - 7 * zoom, p.y + 3 * zoom);
    ctx.lineTo(p.x, p.y - 26 * zoom);
    ctx.lineTo(p.x + 7 * zoom, p.y + 3 * zoom);
    ctx.moveTo(p.x, p.y - 26 * zoom);
    ctx.lineTo(p.x, p.y + 5 * zoom);
    ctx.stroke();

    // Lamp head
    ctx.fillStyle = '#363b42';
    ctx.fillRect(p.x - 6 * zoom, p.y - 31 * zoom, 12 * zoom, 6 * zoom);
    ctx.fillStyle = isNight ? `rgba(220, 240, 255, ${pulse})` : '#b8c4cc';
    ctx.fillRect(p.x - 4.5 * zoom, p.y - 29.5 * zoom, 9 * zoom, 3 * zoom);

    if (isNight) {
      const g = ctx.createRadialGradient(p.x, p.y - 28 * zoom, 1, p.x, p.y - 28 * zoom, 22 * zoom);
      g.addColorStop(0, `rgba(215, 238, 255, ${0.55 * pulse})`);
      g.addColorStop(1, 'rgba(180, 220, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 28 * zoom, 22 * zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Draws a detailed 2.5D interior furniture prop inside a building.
 */
export function drawFurnitureProp(
  ctx: CanvasRenderingContext2D,
  item: FurnitureProp,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
  alpha = 1,
): void {
  if (alpha <= 0.02) return;
  const hw = item.w * 24;
  const hd = item.d * 24;
  ctx.save();
  ctx.globalAlpha = alpha;

  const box = buildIsoBox(item.pos.x, item.pos.y, hw, hd, item.h, camera, viewW, viewH, zoom);

  switch (item.kind) {
    case 'rug_wine':
      drawQuad(ctx, box.base, '#5e2329', '#3a1418', 1.2);
      break;
    case 'sofa':
      drawQuad(ctx, box.west, '#5b4036', '#261a15', 0.85);
      drawQuad(ctx, box.south, '#453028', '#261a15', 0.85);
      drawQuad(ctx, box.top, '#6e4e42', '#261a15', 0.85);
      break;
    case 'bed':
      drawQuad(ctx, box.west, '#4f3a29', '#241a12', 0.85);
      drawQuad(ctx, box.south, '#3b2b1e', '#241a12', 0.85);
      drawQuad(ctx, box.top, '#9c9689', '#241a12', 0.85);
      break;
    case 'dining_table':
    case 'dining_table_long':
      drawQuad(ctx, box.west, '#4f3422', '#21150d', 0.85);
      drawQuad(ctx, box.south, '#3b2618', '#21150d', 0.85);
      drawQuad(ctx, box.top, '#6b472f', '#21150d', 0.85);
      break;
    case 'bookshelf':
      drawQuad(ctx, box.west, '#593d28', '#21160e', 0.9);
      drawQuad(ctx, box.south, '#3f2b1c', '#21160e', 0.9);
      drawQuad(ctx, box.top, '#6e4c32', '#21160e', 0.9);
      break;
    case 'fridge':
      drawQuad(ctx, box.west, '#b2bab6', '#4a524e', 0.9);
      drawQuad(ctx, box.south, '#8c9490', '#4a524e', 0.9);
      drawQuad(ctx, box.top, '#ccd4d0', '#4a524e', 0.9);
      break;
    case 'piano':
      drawQuad(ctx, box.west, '#222024', '#0f0e11', 0.9);
      drawQuad(ctx, box.south, '#171519', '#0f0e11', 0.9);
      drawQuad(ctx, box.top, '#2d2a30', '#0f0e11', 0.9);
      break;
    case 'counter':
      drawQuad(ctx, box.west, '#858d88', '#3d423f', 0.85);
      drawQuad(ctx, box.south, '#676e6a', '#3d423f', 0.85);
      drawQuad(ctx, box.top, '#a4aca7', '#3d423f', 0.85);
      break;
    case 'med_shelf':
      drawQuad(ctx, box.west, '#7e8f88', '#36403c', 0.85);
      drawQuad(ctx, box.south, '#606f69', '#36403c', 0.85);
      drawQuad(ctx, box.top, '#99aba3', '#36403c', 0.85);
      break;
    case 'cool_cabinet':
      drawQuad(ctx, box.west, '#8ec2bd', '#334d4a', 0.9);
      drawQuad(ctx, box.south, '#669490', '#334d4a', 0.9);
      drawQuad(ctx, box.top, '#b2deda', '#334d4a', 0.9);
      break;
    case 'workbench_metal':
      drawQuad(ctx, box.west, '#58626b', '#22282e', 0.9);
      drawQuad(ctx, box.south, '#414950', '#22282e', 0.9);
      drawQuad(ctx, box.top, '#717d87', '#22282e', 0.9);
      break;
    case 'monitor_desk': {
      drawQuad(ctx, box.west, '#485059', '#1e2226', 0.9);
      drawQuad(ctx, box.south, '#363c42', '#1e2226', 0.9);
      drawQuad(ctx, box.top, '#5b6570', '#1e2226', 0.9);
      // Glowing cyan screen indicator
      const sp = worldToScreen(item.pos, camera, viewW, viewH, zoom);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(sp.x - 6 * zoom, sp.y - (item.h + 4) * zoom, 12 * zoom, 7 * zoom);
      break;
    }
    case 'chalkboard':
      drawQuad(ctx, box.west, '#294034', '#4d3a27', 1.2);
      drawQuad(ctx, box.south, '#1e3026', '#4d3a27', 1.2);
      drawQuad(ctx, box.top, '#3b2c1d', '#1c150e', 0.8);
      break;
    case 'server_rack': {
      drawQuad(ctx, box.west, '#262d36', '#101418', 0.9);
      drawQuad(ctx, box.south, '#1b2027', '#101418', 0.9);
      drawQuad(ctx, box.top, '#333c47', '#101418', 0.9);
      const sp = worldToScreen(item.pos, camera, viewW, viewH, zoom);
      ctx.fillStyle = '#28d0ff';
      ctx.fillRect(sp.x - 3 * zoom, sp.y - 26 * zoom, 2.5 * zoom, 2.5 * zoom);
      ctx.fillStyle = '#48e878';
      ctx.fillRect(sp.x + 2 * zoom, sp.y - 22 * zoom, 2.5 * zoom, 2.5 * zoom);
      break;
    }
    case 'workbench_heavy':
      drawQuad(ctx, box.west, '#5e4c3a', '#241c15', 0.9);
      drawQuad(ctx, box.south, '#45372a', '#241c15', 0.9);
      drawQuad(ctx, box.top, '#735f4a', '#241c15', 0.9);
      break;
    case 'barrels': {
      const sp = worldToScreen(item.pos, camera, viewW, viewH, zoom);
      for (const off of [
        { x: -7, y: 2 },
        { x: 6, y: -3 },
      ]) {
        const bx = sp.x + off.x * zoom;
        const by = sp.y + off.y * zoom;
        ctx.fillStyle = off.x < 0 ? '#6e3428' : '#354c61';
        ctx.fillRect(bx - 6 * zoom, by - 18 * zoom, 12 * zoom, 18 * zoom);
        ctx.beginPath();
        ctx.ellipse(bx, by - 18 * zoom, 6 * zoom, 3 * zoom, 0, 0, Math.PI * 2);
        ctx.fillStyle = off.x < 0 ? '#874234' : '#46617a';
        ctx.fill();
        ctx.strokeStyle = '#1b1d20';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      break;
    }
    case 'toolbox':
      drawQuad(ctx, box.west, '#9c322c', '#29100e', 0.85);
      drawQuad(ctx, box.south, '#732420', '#29100e', 0.85);
      drawQuad(ctx, box.top, '#b83d36', '#29100e', 0.85);
      break;
    case 'compressor':
      drawQuad(ctx, box.west, '#3b5970', '#1a2630', 0.85);
      drawQuad(ctx, box.south, '#2a4152', '#1a2630', 0.85);
      drawQuad(ctx, box.top, '#4d728f', '#1a2630', 0.85);
      break;
  }

  ctx.restore();
}

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Computes world-space headlight beam origin and direction for cars with active headlights.
 */
export function getCarHeadlightWorldParams(
  car: CarProp,
): { pos: Vec2; dir: Vec2; range: number; color: string } | null {
  if (!car.headlightsOn) return null;
  const isX = car.facing === 'x';
  const halfLen = (car.kind === 'van' ? 52 : car.kind === 'pickup' ? 50 : 46) * 0.5;
  return {
    pos: isX
      ? { x: car.pos.x + halfLen + 2, y: car.pos.y }
      : { x: car.pos.x, y: car.pos.y + halfLen + 2 },
    dir: isX ? { x: 1, y: 0 } : { x: 0, y: 1 },
    range: 260,
    color: '#ffe6ad',
  };
}

/**
 * Draws rich Project Zomboid-style street dressing details on roads and sidewalks.
 */
export function drawStreetDetail(
  ctx: CanvasRenderingContext2D,
  detail: StreetDetailProp,
  time: number,
  isNight: boolean,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const sp = worldToScreen(detail.pos, camera, viewW, viewH, zoom);
  const s = detail.scale * zoom;
  ctx.save();

  switch (detail.kind) {
    case 'manhole': {
      // Recessed cast-iron manhole cover with subtle rust rim & crosshatch
      ctx.fillStyle = '#202428';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 13 * s, 6.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#383d42';
      ctx.strokeStyle = '#534538';
      ctx.lineWidth = Math.max(0.8, 1.3 * s);
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 10.6 * s, 5.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#202327';
      ctx.lineWidth = Math.max(0.7, 0.9 * s);
      ctx.beginPath();
      ctx.moveTo(sp.x - 7 * s, sp.y);
      ctx.lineTo(sp.x + 7 * s, sp.y);
      ctx.moveTo(sp.x, sp.y - 3.6 * s);
      ctx.lineTo(sp.x, sp.y + 3.6 * s);
      ctx.stroke();
      break;
    }

    case 'puddle': {
      const shimmer = 0.5 + 0.5 * Math.sin(time * 1.4 + detail.variant * 2.1);
      // Dark wet asphalt rim
      ctx.fillStyle = 'rgba(18, 22, 26, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 20 * s, 10.5 * s, 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Reflective sky/light water body
      const grad = ctx.createRadialGradient(
        sp.x - 4 * s,
        sp.y - 2 * s,
        1,
        sp.x,
        sp.y,
        18 * s,
      );
      if (isNight) {
        grad.addColorStop(0, `rgba(115, 148, 185, ${(0.3 + shimmer * 0.08).toFixed(3)})`);
        grad.addColorStop(0.55, 'rgba(34, 48, 66, 0.42)');
        grad.addColorStop(1, 'rgba(18, 24, 34, 0.12)');
      } else {
        grad.addColorStop(0, `rgba(148, 168, 182, ${(0.28 + shimmer * 0.06).toFixed(3)})`);
        grad.addColorStop(0.6, 'rgba(66, 78, 88, 0.34)');
        grad.addColorStop(1, 'rgba(32, 38, 44, 0.1)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 17 * s, 8.6 * s, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(sp.x + 11 * s, sp.y + 3 * s, 8 * s, 4 * s, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'traffic_cone': {
      // Cast shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(sp.x + 4 * s, sp.y + 2 * s, 8.5 * s, 4 * s, 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Rubber base
      ctx.fillStyle = '#24272b';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, 6.8 * s, 3.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // Orange worn cone body
      ctx.fillStyle = '#c85a1e';
      ctx.beginPath();
      ctx.moveTo(sp.x - 4.8 * s, sp.y - 0.5 * s);
      ctx.lineTo(sp.x + 4.8 * s, sp.y - 0.5 * s);
      ctx.lineTo(sp.x + 1.4 * s, sp.y - 14 * s);
      ctx.lineTo(sp.x - 1.4 * s, sp.y - 14 * s);
      ctx.closePath();
      ctx.fill();
      // Reflective white collar
      ctx.fillStyle = isNight ? '#f4f0dc' : '#d2cec0';
      ctx.beginPath();
      ctx.moveTo(sp.x - 3.4 * s, sp.y - 5.2 * s);
      ctx.lineTo(sp.x + 3.4 * s, sp.y - 5.2 * s);
      ctx.lineTo(sp.x + 2.4 * s, sp.y - 9.2 * s);
      ctx.lineTo(sp.x - 2.4 * s, sp.y - 9.2 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'barricade': {
      const horiz = detail.angle === 0;
      const len = 18 * s;
      const dx = horiz ? len : -len * 0.5;
      const dy = horiz ? len * 0.5 : len * 0.5;
      // Shadow
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.lineWidth = Math.max(2, 4 * s);
      ctx.beginPath();
      ctx.moveTo(sp.x - dx + 4 * s, sp.y - dy + 3 * s);
      ctx.lineTo(sp.x + dx + 4 * s, sp.y + dy + 3 * s);
      ctx.stroke();
      // Legs
      ctx.strokeStyle = '#3b3d40';
      ctx.lineWidth = Math.max(1.4, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(sp.x - dx * 0.72, sp.y - dy * 0.72);
      ctx.lineTo(sp.x - dx * 0.72, sp.y - dy * 0.72 - 15 * s);
      ctx.moveTo(sp.x + dx * 0.72, sp.y + dy * 0.72);
      ctx.lineTo(sp.x + dx * 0.72, sp.y + dy * 0.72 - 15 * s);
      ctx.stroke();
      // Plank rail
      ctx.strokeStyle = isNight ? '#e6d8b5' : '#cfc5ad';
      ctx.lineWidth = Math.max(3, 5.8 * s);
      ctx.beginPath();
      ctx.moveTo(sp.x - dx * 0.85, sp.y - dy * 0.85 - 12 * s);
      ctx.lineTo(sp.x + dx * 0.85, sp.y + dy * 0.85 - 12 * s);
      ctx.stroke();
      // Hazard orange reflective diagonal stripes
      ctx.strokeStyle = isNight ? '#f06e28' : '#b84b1a';
      ctx.lineWidth = Math.max(2, 3.2 * s);
      for (const f of [-0.55, -0.1, 0.35]) {
        const px = sp.x + dx * f;
        const py = sp.y + dy * f - 12 * s;
        ctx.beginPath();
        ctx.moveTo(px - 2.5 * s, py - 2.2 * s);
        ctx.lineTo(px + 2.5 * s, py + 2.2 * s);
        ctx.stroke();
      }
      break;
    }

    case 'trash_can': {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(sp.x + 4 * s, sp.y + 2 * s, 8.5 * s, 4.2 * s, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = detail.variant === 0 ? '#4d575d' : '#3a4a3c';
      ctx.fillRect(sp.x - 5.5 * s, sp.y - 16 * s, 11 * s, 16 * s);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(sp.x, sp.y - 16 * s, 5.5 * s, 16 * s);
      ctx.fillStyle = detail.variant === 0 ? '#657077' : '#4a5c4c';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y - 16 * s, 6.2 * s, 3.1 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f2326';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      break;
    }

    case 'mailbox': {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(sp.x + 4 * s, sp.y + 2 * s, 7 * s, 3 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wooden post
      ctx.fillStyle = '#5a4532';
      ctx.fillRect(sp.x - 1.6 * s, sp.y - 18 * s, 3.2 * s, 18 * s);
      // Blue/steel box
      ctx.fillStyle = detail.variant === 0 ? '#3a546d' : '#4d565e';
      ctx.fillRect(sp.x - 5.5 * s, sp.y - 23 * s, 11 * s, 6.5 * s);
      ctx.fillStyle = '#992d28'; // tiny red flag
      ctx.fillRect(sp.x + 3.8 * s, sp.y - 25.5 * s, 1.8 * s, 4 * s);
      break;
    }

    case 'leaf_pile': {
      const colors = ['#7d542d', '#8e4824', '#694526', '#9a6e32', '#5f3b22'];
      for (let i = 0; i < 9; i++) {
        const ox = Math.cos(detail.angle + i * 2.1) * (4 + (i % 3) * 4.5) * s;
        const oy = Math.sin(detail.angle + i * 1.9) * (2.5 + (i % 2) * 2.8) * s;
        ctx.fillStyle = colors[(i + detail.variant) % colors.length];
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(sp.x + ox, sp.y + oy, 3.5 * s, 1.7 * s, detail.angle + i, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'tire_marks': {
      const isX = detail.angle === 0;
      const dx = isX ? 28 : 0;
      const dy = isX ? 0 : 28;
      const offX = isX ? 0 : 6;
      const offY = isX ? 6 : 0;
      ctx.strokeStyle = 'rgba(14, 15, 18, 0.34)';
      ctx.lineWidth = Math.max(1.6, 3.2 * s);
      for (const side of [-1, 1]) {
        const p1 = worldToScreen(
          { x: detail.pos.x - dx + side * offX, y: detail.pos.y - dy + side * offY },
          camera,
          viewW,
          viewH,
          zoom,
        );
        const p2 = worldToScreen(
          { x: detail.pos.x + dx + side * offX, y: detail.pos.y + dy + side * offY },
          camera,
          viewW,
          viewH,
          zoom,
        );
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      break;
    }
  }

  ctx.restore();
}

/**
 * Projects a soft directional cast shadow to the southeast/east from a building footprint.
 */
export function drawBuildingCastShadow(
  ctx: CanvasRenderingContext2D,
  building: BuildingDef,
  tileSize: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const x0 = building.bounds.x * tileSize;
  const y0 = building.bounds.y * tileSize;
  const x1 = (building.bounds.x + building.bounds.w) * tileSize;
  const y1 = (building.bounds.y + building.bounds.h) * tileSize;
  const shiftX = tileSize * 0.95;
  const shiftY = tileSize * 0.58;

  const drawShadowPoly = (ox: number, oy: number, alpha: number) => {
    const p1 = worldToScreen({ x: x1, y: y0 }, camera, viewW, viewH, zoom);
    const p2 = worldToScreen({ x: x1 + ox, y: y0 + oy }, camera, viewW, viewH, zoom);
    const p3 = worldToScreen({ x: x1 + ox, y: y1 + oy }, camera, viewW, viewH, zoom);
    const p4 = worldToScreen({ x: x0 + ox, y: y1 + oy }, camera, viewW, viewH, zoom);
    const p5 = worldToScreen({ x: x0, y: y1 }, camera, viewW, viewH, zoom);
    const p6 = worldToScreen({ x: x1, y: y1 }, camera, viewW, viewH, zoom);

    ctx.fillStyle = `rgba(6, 10, 14, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.lineTo(p5.x, p5.y);
    ctx.lineTo(p6.x, p6.y);
    ctx.closePath();
    ctx.fill();
  };

  ctx.save();
  // Soft outer penumbra + sharper core contact shadow
  drawShadowPoly(shiftX * 1.25, shiftY * 1.25, 0.14);
  drawShadowPoly(shiftX * 0.72, shiftY * 0.72, 0.24);
  ctx.restore();
}

/**
 * Draws signature exterior facade storytelling details per building ID.
 */
export function drawBuildingFacadeDetails(
  ctx: CanvasRenderingContext2D,
  building: BuildingDef,
  tileSize: number,
  isNight: boolean,
  time: number,
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const doorWorld = {
    x: (building.doorTile.x + 0.5) * tileSize,
    y: (building.doorTile.y + 0.5) * tileSize,
  };
  const dp = worldToScreen(doorWorld, camera, viewW, viewH, zoom);
  const { x, y, w, h } = building.bounds;
  ctx.save();

  switch (building.id) {
    case 'farmacia_central': {
      // Teal awning over the entrance
      const aLeft = worldToScreen(
        { x: (building.doorTile.x - 0.6) * tileSize, y: (building.doorTile.y + 1.05) * tileSize },
        camera,
        viewW,
        viewH,
        zoom,
      );
      const aRight = worldToScreen(
        { x: (building.doorTile.x + 1.6) * tileSize, y: (building.doorTile.y + 1.05) * tileSize },
        camera,
        viewW,
        viewH,
        zoom,
      );
      const lift = 36 * zoom;
      ctx.fillStyle = '#1f6e66';
      ctx.strokeStyle = '#103c38';
      ctx.lineWidth = Math.max(1, 1.2 * zoom);
      ctx.beginPath();
      ctx.moveTo(aLeft.x, aLeft.y - lift - 8 * zoom);
      ctx.lineTo(aRight.x, aRight.y - lift - 8 * zoom);
      ctx.lineTo(aRight.x + 4 * zoom, aRight.y - lift + 6 * zoom);
      ctx.lineTo(aLeft.x + 4 * zoom, aLeft.y - lift + 6 * zoom);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Luminous green pharmacy cross sign (glows warmly at night!)
      const signX = dp.x + 16 * zoom;
      const signY = dp.y - 68 * zoom;
      const pulse = 0.88 + Math.sin(time * 2.8) * 0.12;
      if (isNight) {
        const glow = ctx.createRadialGradient(signX, signY, 2, signX, signY, 34 * zoom);
        glow.addColorStop(0, `rgba(74, 240, 152, ${(0.62 * pulse).toFixed(3)})`);
        glow.addColorStop(0.5, `rgba(42, 196, 120, ${(0.22 * pulse).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(42, 196, 120, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(signX, signY, 34 * zoom, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#183328';
      ctx.fillRect(signX - 8 * zoom, signY - 8 * zoom, 16 * zoom, 16 * zoom);
      ctx.fillStyle = isNight ? '#58ff9c' : '#32ba72';
      ctx.fillRect(signX - 2.4 * zoom, signY - 6 * zoom, 4.8 * zoom, 12 * zoom);
      ctx.fillRect(signX - 6 * zoom, signY - 2.4 * zoom, 12 * zoom, 4.8 * zoom);
      break;
    }

    case 'oficina_engenheiro': {
      // Stacked worn tires beside entrance
      const tirePos = worldToScreen(
        { x: (building.doorTile.x - 1.2) * tileSize, y: (building.doorTile.y - 0.15) * tileSize },
        camera,
        viewW,
        viewH,
        zoom,
      );
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#1b1d20' : '#25282c';
        ctx.strokeStyle = '#0e0f11';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(tirePos.x, tirePos.y - i * 4.5 * zoom, 8.5 * zoom, 4.2 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Oil barrel cluster near entrance
      const barrelPos = worldToScreen(
        { x: (building.doorTile.x + 2.1) * tileSize, y: (building.doorTile.y - 0.1) * tileSize },
        camera,
        viewW,
        viewH,
        zoom,
      );
      ctx.fillStyle = '#733828';
      ctx.fillRect(barrelPos.x - 6 * zoom, barrelPos.y - 18 * zoom, 12 * zoom, 18 * zoom);
      ctx.fillStyle = '#8c4835';
      ctx.beginPath();
      ctx.ellipse(barrelPos.x, barrelPos.y - 18 * zoom, 6 * zoom, 3 * zoom, 0, 0, Math.PI * 2);
      ctx.fill();
      // Weathered metal garage plaque above door
      ctx.fillStyle = '#4e5459';
      ctx.strokeStyle = '#222629';
      ctx.lineWidth = 1;
      ctx.fillRect(dp.x - 18 * zoom, dp.y - 54 * zoom, 36 * zoom, 10 * zoom);
      ctx.strokeRect(dp.x - 18 * zoom, dp.y - 54 * zoom, 36 * zoom, 10 * zoom);
      ctx.fillStyle = '#c88c42';
      ctx.fillRect(dp.x - 14 * zoom, dp.y - 50.5 * zoom, 28 * zoom, 3 * zoom);
      break;
    }

    case 'lab_fisica': {
      // Metallic rooftop/facade antenna with pulsing cyan LED
      const antPos = worldToScreen(
        { x: (x + w * 0.72) * tileSize, y: (y + 0.35) * tileSize },
        camera,
        viewW,
        viewH,
        zoom,
      );
      const baseY = antPos.y - 46 * zoom;
      const topY = baseY - 38 * zoom;
      ctx.strokeStyle = '#8e9aa6';
      ctx.lineWidth = Math.max(1.2, 1.8 * zoom);
      ctx.beginPath();
      ctx.moveTo(antPos.x, baseY);
      ctx.lineTo(antPos.x, topY);
      ctx.moveTo(antPos.x - 7 * zoom, topY + 12 * zoom);
      ctx.lineTo(antPos.x + 7 * zoom, topY + 12 * zoom);
      ctx.stroke();

      const blink = 0.55 + 0.45 * Math.sin(time * 3.6);
      const ledColor = `rgba(64, 224, 255, ${(isNight ? 0.95 : 0.6) * blink})`;
      const glow = ctx.createRadialGradient(antPos.x, topY, 0.5, antPos.x, topY, (isNight ? 18 : 10) * zoom);
      glow.addColorStop(0, ledColor);
      glow.addColorStop(1, 'rgba(40, 200, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(antPos.x, topY, (isNight ? 18 : 10) * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8cf2ff';
      ctx.beginPath();
      ctx.arc(antPos.x, topY, 2.2 * zoom, 0, Math.PI * 2);
      ctx.fill();

      // Exterior metallic air duct near north wall
      const duct = buildIsoBox(
        (x + w * 0.25) * tileSize,
        (y + 0.2) * tileSize,
        14,
        10,
        24,
        camera,
        viewW,
        viewH,
        zoom,
      );
      drawQuad(ctx, duct.west, '#7e8994', '#2c343d', 0.85);
      drawQuad(ctx, duct.south, '#5d6770', '#2c343d', 0.85);
      drawQuad(ctx, duct.top, '#94a0ab', '#2c343d', 0.85);
      break;
    }

    case 'casa_azul':
    case 'mansao_bairro': {
      // Concrete/wooden front porch step right in front of the door
      const stepBox = buildIsoBox(
        (building.doorTile.x + 0.5) * tileSize,
        (building.doorTile.y + 0.95) * tileSize,
        22,
        11,
        5,
        camera,
        viewW,
        viewH,
        zoom,
      );
      drawQuad(ctx, stepBox.west, '#827b70', '#38342e', 0.8);
      drawQuad(ctx, stepBox.south, '#645e55', '#38342e', 0.8);
      drawQuad(ctx, stepBox.top, '#968f83', '#38342e', 0.8);

      // Discreet flanking planter boxes (jardineiras)
      const isMansao = building.id === 'mansao_bairro';
      for (const side of [-1, 1]) {
        const px = (building.doorTile.x + 0.5 + side * (isMansao ? 1.3 : 1.05)) * tileSize;
        const py = (building.doorTile.y + 0.92) * tileSize;
        const planter = buildIsoBox(px, py, 9, 6, 8, camera, viewW, viewH, zoom);
        drawQuad(ctx, planter.west, '#6b4f3a', '#2b1e16', 0.8);
        drawQuad(ctx, planter.south, '#4f3a2a', '#2b1e16', 0.8);
        drawQuad(ctx, planter.top, '#3d5235', '#24301f', 0.7);
        const pp = worldToScreen({ x: px, y: py }, camera, viewW, viewH, zoom);
        ctx.fillStyle = isMansao ? '#7a4b52' : '#4a6440';
        ctx.beginPath();
        ctx.ellipse(pp.x, pp.y - 10 * zoom, 6 * zoom, 4 * zoom, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Avoid unused var warning if bounds height is referenced later
      void h;
      break;
    }
  }

  ctx.restore();
}
