// Offscreen-cached procedural textures for Issue Zero's 2.5D Project Zomboid aesthetic.
// Textures are generated once onto offscreen canvases — never per-frame pixel noise.

import type { Vec2 } from '../engine/types';
import { worldToScreen } from './iso';

export type FloorStyle =
  | 'wood_worn'
  | 'parquet_dark'
  | 'clinical_tile'
  | 'industrial_concrete'
  | 'oil_concrete';

export type WallMaterial = 'reboco' | 'tijolo' | 'madeira' | 'concreto';

export interface WallTextureSet {
  west: CanvasPattern | null;
  south: CanvasPattern | null;
  westColor: string;
  southColor: string;
}

export interface WallPalette {
  material: WallMaterial;
  west: string;
  south: string;
  top: string;
  trim: string;
  accent: string;
}

export interface WorldTextures {
  grass: [CanvasPattern | null, CanvasPattern | null, CanvasPattern | null];
  grassCanvases: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  asphalt: CanvasPattern | null;
  asphaltCanvas: HTMLCanvasElement;
  sidewalk: CanvasPattern | null;
  sidewalkCanvas: HTMLCanvasElement;
  floors: Record<FloorStyle, CanvasPattern | null>;
  floorCanvases: Record<FloorStyle, HTMLCanvasElement>;
  walls: Record<WallMaterial, WallTextureSet>;
  baseFloor: CanvasPattern | null;
}

export const GRASS_FALLBACK_COLORS: [string, string, string] = [
  '#3e4d34',
  '#48573b',
  '#34422c',
];

export const ASPHALT_FALLBACK_COLOR = '#2f3338';
export const ASPHALT_STRIPE_COLOR = '#a88f46';
export const SIDEWALK_FALLBACK_COLOR = '#666a6e';
export const BASE_FALLBACK_COLOR = '#3a424c';

export const FLOOR_FALLBACK_COLORS: Record<FloorStyle, string> = {
  wood_worn: '#6b4f35',
  parquet_dark: '#523928',
  clinical_tile: '#8a9690',
  industrial_concrete: '#4a5259',
  oil_concrete: '#4b4946',
};

const BUILDING_FLOOR_MAP: Record<string, FloorStyle> = {
  casa_azul: 'wood_worn',
  mansao_bairro: 'parquet_dark',
  farmacia_central: 'clinical_tile',
  lab_fisica: 'industrial_concrete',
  oficina_engenheiro: 'oil_concrete',
};

const BUILDING_WALL_MAP: Record<string, WallPalette> = {
  casa_azul: {
    material: 'madeira',
    west: '#5f7282',
    south: '#455463',
    top: '#34404d',
    trim: '#c9c0ae',
    accent: '#3d5a73',
  },
  mansao_bairro: {
    material: 'tijolo',
    west: '#7c4c43',
    south: '#5e3730',
    top: '#442823',
    trim: '#b8a68e',
    accent: '#8f5f4e',
  },
  farmacia_central: {
    material: 'reboco',
    west: '#8f9c95',
    south: '#6e7a74',
    top: '#4f5954',
    trim: '#d0d8d4',
    accent: '#3f7c61',
  },
  lab_fisica: {
    material: 'concreto',
    west: '#68717a',
    south: '#4e555e',
    top: '#383e45',
    trim: '#9aa4ad',
    accent: '#4a7f96',
  },
  oficina_engenheiro: {
    material: 'tijolo',
    west: '#746358',
    south: '#564940',
    top: '#3e342e',
    trim: '#9c8c7e',
    accent: '#9a6835',
  },
};

const DEFAULT_WALL_PALETTE: WallPalette = {
  material: 'reboco',
  west: '#7a756c',
  south: '#5e5952',
  top: '#423f3a',
  trim: '#b5afa4',
  accent: '#635c52',
};

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createOffscreen(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create offscreen 2D context for textures');
  }
  return { canvas, ctx };
}

function toPattern(
  targetCtx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
): CanvasPattern | null {
  return targetCtx.createPattern(source, 'repeat');
}

function buildGrassCanvas(variant: 0 | 1 | 2): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(1007 + variant * 919);

  const basePalette = ['#3e4d34', '#48573b', '#34422c'];
  const darkPalette = ['#2f3b27', '#38452d', '#283321'];
  const lightPalette = ['#4d5e3f', '#576747', '#425137'];

  ctx.fillStyle = basePalette[variant];
  ctx.fillRect(0, 0, size, size);

  // Subtle organic earth / damp moss patches
  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 5 + rand() * 15;
    const ry = 4 + rand() * 11;
    const patchRoll = rand();
    ctx.fillStyle =
      patchRoll > 0.55
        ? darkPalette[variant]
        : patchRoll > 0.25
          ? '#4a4332'
          : '#314231';
    ctx.globalAlpha = 0.2 + rand() * 0.22;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny damp soil flecks for organic Zomboid texture
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#2b261c' : '#3d3426';
    ctx.globalAlpha = 0.16 + rand() * 0.18;
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.2);
  }

  // Lighter dry grass patches
  for (let i = 0; i < 15; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 11;
    ctx.fillStyle = lightPalette[variant];
    ctx.globalAlpha = 0.16 + rand() * 0.18;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grass tufts & blade clusters
  ctx.lineWidth = 1;
  for (let i = 0; i < 52; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 2.5 + rand() * 4.5;
    ctx.globalAlpha = 0.32 + rand() * 0.28;
    ctx.strokeStyle = rand() > 0.45 ? lightPalette[variant] : darkPalette[variant];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 3.2, y - h);
    ctx.moveTo(x + 1.5, y);
    ctx.lineTo(x + 2 + (rand() - 0.5) * 3, y - h * 0.85);
    ctx.stroke();
  }

  // Scattered autumnal dry leaves (more prominent on variant 1 & 2)
  const leafCount = variant === 0 ? 10 : variant === 1 ? 18 : 14;
  const leafColors = ['#7c5832', '#8f4f2b', '#6b472a', '#946d34', '#7a3f26'];
  for (let i = 0; i < leafCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const lw = 2.1 + rand() * 1.8;
    const lh = 0.95 + rand() * 0.85;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rand() * Math.PI * 2);
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = '#181410';
    ctx.beginPath();
    ctx.ellipse(0.6, 0.7, lw, lh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.58 + rand() * 0.28;
    ctx.fillStyle = leafColors[Math.floor(rand() * leafColors.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, lw, lh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  return canvas;
}

function buildAsphaltCanvas(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(3011);

  ctx.fillStyle = '#2f3338';
  ctx.fillRect(0, 0, size, size);

  // Darker worn tire-track patches & edge wear
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#262a2f' : '#363b42';
    ctx.globalAlpha = 0.28 + rand() * 0.26;
    ctx.beginPath();
    ctx.ellipse(
      rand() * size,
      rand() * size,
      6 + rand() * 15,
      3.5 + rand() * 10,
      rand() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Subtle curb/wear dust band near top and bottom edges
  const wearTop = ctx.createLinearGradient(0, 0, 0, 12);
  wearTop.addColorStop(0, 'rgba(68, 66, 60, 0.22)');
  wearTop.addColorStop(1, 'rgba(68, 66, 60, 0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = wearTop;
  ctx.fillRect(0, 0, size, 12);

  // Subtle oil stains
  for (let i = 0; i < 3; i++) {
    const ox = 16 + rand() * (size - 32);
    const oy = 16 + rand() * (size - 32);
    const r = 7 + rand() * 10;
    const oil = ctx.createRadialGradient(ox, oy, 1, ox, oy, r);
    oil.addColorStop(0, 'rgba(16, 17, 20, 0.42)');
    oil.addColorStop(0.65, 'rgba(28, 34, 38, 0.16)');
    oil.addColorStop(1, 'rgba(16, 17, 20, 0)');
    ctx.fillStyle = oil;
    ctx.beginPath();
    ctx.ellipse(ox, oy, r, r * 0.72, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine mineral aggregate grain (multi-toned quartz/basalt)
  for (let i = 0; i < 540; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = rand();
    ctx.fillStyle =
      bright > 0.78
        ? '#555b63'
        : bright > 0.55
          ? '#464b52'
          : bright > 0.28
            ? '#23262a'
            : '#393d43';
    ctx.globalAlpha = 0.24 + rand() * 0.36;
    ctx.fillRect(x, y, 1.1 + (bright > 0.85 ? 0.5 : 0), 1.1);
  }

  // Hairline asphalt cracks & sealed tar seam
  ctx.strokeStyle = '#191b1f';
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.62;
  for (let c = 0; c < 5; c++) {
    let x = rand() * size;
    let y = rand() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rand() - 0.5) * 14;
      y += (rand() - 0.5) * 12;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#202327';
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.moveTo(0, 62);
  ctx.lineTo(size * 0.52, 60);
  ctx.lineTo(size, 63);
  ctx.stroke();

  ctx.globalAlpha = 1;
  return canvas;
}

function buildSidewalkCanvas(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(4127);

  ctx.fillStyle = '#666a6e';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete slab tone variance
  const slab = 48;
  for (let sy = 0; sy < size; sy += slab) {
    for (let sx = 0; sx < size; sx += slab) {
      ctx.fillStyle = (sx + sy) % 96 === 0 ? '#696d71' : '#5f6367';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(sx, sy, slab, slab);
    }
  }

  // Organic dampness / scuff stains along concrete slabs
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rand() > 0.45 ? '#4e5256' : '#575c4f';
    ctx.globalAlpha = 0.14 + rand() * 0.14;
    ctx.beginPath();
    ctx.ellipse(
      rand() * size,
      rand() * size,
      5 + rand() * 10,
      4 + rand() * 8,
      rand() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Pitting and weathering speckles
  for (let i = 0; i < 290; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#4f5357' : '#7d8287';
    ctx.globalAlpha = 0.18 + rand() * 0.24;
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.4);
  }

  // Soft recessed shadow beside expansion joints
  ctx.strokeStyle = 'rgba(26, 30, 34, 0.34)';
  ctx.lineWidth = 2.6;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(slab - 0.8, 0);
  ctx.lineTo(slab - 0.8, size);
  ctx.moveTo(0, slab - 0.8);
  ctx.lineTo(size, slab - 0.8);
  ctx.stroke();

  // Expansion joints
  ctx.strokeStyle = '#383c40';
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(slab, 0);
  ctx.lineTo(slab, size);
  ctx.moveTo(0, slab);
  ctx.lineTo(size, slab);
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, size);
  ctx.stroke();

  // Subtle moss specks trapped in joints
  for (let i = 0; i < 14; i++) {
    const alongX = rand() > 0.5;
    const pos = rand() * size;
    ctx.fillStyle = '#4a573e';
    ctx.globalAlpha = 0.28 + rand() * 0.22;
    ctx.fillRect(alongX ? pos : slab - 1.5, alongX ? slab - 1.5 : pos, 2.2, 2.2);
  }

  // Light chamfer highlight next to joint
  ctx.strokeStyle = '#84898f';
  ctx.lineWidth = 0.85;
  ctx.globalAlpha = 0.38;
  ctx.beginPath();
  ctx.moveTo(slab + 1.2, 0);
  ctx.lineTo(slab + 1.2, size);
  ctx.moveTo(0, slab + 1.2);
  ctx.lineTo(size, slab + 1.2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  return canvas;
}

function buildWoodWornFloor(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(5209);

  ctx.fillStyle = '#6b4f35';
  ctx.fillRect(0, 0, size, size);

  const plankH = 12;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const tones = ['#6b4f35', '#634830', '#5a4029', '#705338'];
    ctx.fillStyle = tones[row % tones.length];
    ctx.fillRect(0, y, size, plankH);

    // Subtle wood grain lines
    ctx.strokeStyle = '#47321f';
    ctx.lineWidth = 0.7;
    for (let g = 0; g < 3; g++) {
      ctx.globalAlpha = 0.22 + rand() * 0.16;
      const gy = y + 2 + rand() * (plankH - 4);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(size, gy + (rand() - 0.5) * 1.4);
      ctx.stroke();
    }

    // Staggered plank butt joint + nail heads
    ctx.globalAlpha = 0.6;
    const jointX = ((row * 37) % (size - 16)) + 8;
    ctx.strokeStyle = '#3b2818';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(jointX, y);
    ctx.lineTo(jointX, y + plankH);
    ctx.stroke();

    ctx.fillStyle = '#2d1e12';
    ctx.fillRect(jointX - 3, y + 2.5, 1.4, 1.4);
    ctx.fillRect(jointX - 3, y + plankH - 4, 1.4, 1.4);
    ctx.fillRect(jointX + 2, y + 2.5, 1.4, 1.4);
    ctx.fillRect(jointX + 2, y + plankH - 4, 1.4, 1.4);

    // Plank seam
    ctx.strokeStyle = '#3d2a19';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  return canvas;
}

function buildParquetDarkFloor(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(6113);

  ctx.fillStyle = '#523928';
  ctx.fillRect(0, 0, size, size);

  const cell = 24;
  for (let cy = 0; cy < size; cy += cell) {
    for (let cx = 0; cx < size; cx += cell) {
      const horiz = ((cx / cell) + (cy / cell)) % 2 === 0;
      const stripCount = 4;
      const stripSize = cell / stripCount;
      for (let i = 0; i < stripCount; i++) {
        ctx.fillStyle = rand() > 0.5 ? '#523928' : '#412c1f';
        if (horiz) {
          ctx.fillRect(cx, cy + i * stripSize, cell, stripSize);
          ctx.strokeStyle = '#2d1d14';
          ctx.lineWidth = 0.6;
          ctx.strokeRect(cx, cy + i * stripSize, cell, stripSize);
        } else {
          ctx.fillRect(cx + i * stripSize, cy, stripSize, cell);
          ctx.strokeStyle = '#2d1d14';
          ctx.lineWidth = 0.6;
          ctx.strokeRect(cx + i * stripSize, cy, stripSize, cell);
        }
      }
      // Subtle satin sheen
      ctx.fillStyle = 'rgba(210, 175, 130, 0.05)';
      ctx.fillRect(cx + 1, cy + 1, cell - 2, 4);
    }
  }

  return canvas;
}

function buildClinicalTileFloor(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(7001);

  const tile = 24;
  for (let ty = 0; ty < size; ty += tile) {
    for (let tx = 0; tx < size; tx += tile) {
      const isLight = ((tx / tile) + (ty / tile)) % 2 === 0;
      ctx.fillStyle = isLight ? '#8a9690' : '#727e78';
      ctx.fillRect(tx, ty, tile, tile);

      // Subtle wear / scuff marks
      if (rand() > 0.45) {
        ctx.fillStyle = '#5f6964';
        ctx.globalAlpha = 0.16;
        ctx.beginPath();
        ctx.ellipse(
          tx + rand() * tile,
          ty + rand() * tile,
          4 + rand() * 5,
          2 + rand() * 4,
          rand() * Math.PI,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Grout border
      ctx.strokeStyle = '#4e5753';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 0.5, ty + 0.5, tile - 1, tile - 1);
    }
  }

  // One tiny diagonal crack
  ctx.strokeStyle = '#47504c';
  ctx.lineWidth = 0.8;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(28, 30);
  ctx.lineTo(35, 38);
  ctx.lineTo(39, 44);
  ctx.stroke();
  ctx.globalAlpha = 1;

  return canvas;
}

function buildIndustrialConcreteFloor(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(8219);

  ctx.fillStyle = '#4a5259';
  ctx.fillRect(0, 0, size, size);

  const slab = 48;
  for (let sy = 0; sy < size; sy += slab) {
    for (let sx = 0; sx < size; sx += slab) {
      ctx.fillStyle = (sx + sy) % 96 === 0 ? '#4d565d' : '#434b52';
      ctx.fillRect(sx, sy, slab, slab);
      ctx.strokeStyle = '#31373d';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx + 0.5, sy + 0.5, slab - 1, slab - 1);

      // Corner anchor bolts
      ctx.fillStyle = '#2d3338';
      ctx.fillRect(sx + 4, sy + 4, 2, 2);
      ctx.fillRect(sx + slab - 6, sy + 4, 2, 2);
      ctx.fillRect(sx + 4, sy + slab - 6, 2, 2);
      ctx.fillRect(sx + slab - 6, sy + slab - 6, 2, 2);
    }
  }

  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#5c666e' : '#353c42';
    ctx.globalAlpha = 0.16 + rand() * 0.16;
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;

  return canvas;
}

function buildOilConcreteFloor(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(9127);

  ctx.fillStyle = '#4b4946';
  ctx.fillRect(0, 0, size, size);

  // Scratched concrete grain
  for (let i = 0; i < 210; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#5b5854' : '#3a3835';
    ctx.globalAlpha = 0.2 + rand() * 0.22;
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }

  // Dark oil / grease puddles
  const stains = [
    { x: 24, y: 34, rx: 14, ry: 9 },
    { x: 70, y: 62, rx: 18, ry: 11 },
    { x: 64, y: 18, rx: 9, ry: 7 },
  ];
  for (const s of stains) {
    const grad = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, s.rx);
    grad.addColorStop(0, 'rgba(18, 17, 15, 0.62)');
    grad.addColorStop(0.65, 'rgba(30, 27, 23, 0.35)');
    grad.addColorStop(1, 'rgba(30, 27, 23, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.rx, s.ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Joint line
  ctx.strokeStyle = '#33312e';
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(0, 48);
  ctx.lineTo(size, 48);
  ctx.moveTo(48, 0);
  ctx.lineTo(48, size);
  ctx.stroke();

  ctx.globalAlpha = 1;
  return canvas;
}

function buildBaseFloorCanvas(): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = createOffscreen(size, size);
  ctx.fillStyle = '#3a424c';
  ctx.fillRect(0, 0, size, size);

  // Reinforced concrete pad with subtle hazard corner framing
  ctx.strokeStyle = '#282f37';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1, 1, 46, 46);
  ctx.strokeRect(49, 1, 46, 46);
  ctx.strokeRect(1, 49, 46, 46);
  ctx.strokeRect(49, 49, 46, 46);

  // Subtle steel tread marks
  ctx.fillStyle = '#4c5662';
  ctx.globalAlpha = 0.25;
  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.fillRect(x, y, 5, 1.5);
    }
  }
  ctx.globalAlpha = 1;
  return canvas;
}

function buildWallCanvas(
  material: WallMaterial,
  baseColor: string,
  shade: 'west' | 'south',
): HTMLCanvasElement {
  const size = 64;
  const { canvas, ctx } = createOffscreen(size, size);
  const rand = makeSeededRng(
    material.charCodeAt(0) * 131 + material.charCodeAt(1) * 37 + (shade === 'west' ? 11 : 73),
  );

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (material === 'tijolo') {
    const bw = 16;
    const bh = 8;
    for (let row = 0; row < size / bh; row++) {
      const offset = row % 2 === 0 ? 0 : bw / 2;
      for (let x = -bw; x < size + bw; x += bw) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,210,180,0.06)';
        ctx.fillRect(x + offset, row * bh, bw - 1, bh - 1);
        ctx.strokeStyle = 'rgba(30, 22, 18, 0.36)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + offset + 0.5, row * bh + 0.5, bw - 1, bh - 1);
      }
    }
  } else if (material === 'madeira') {
    const plankH = 8;
    for (let y = 0; y < size; y += plankH) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, y, size, plankH);
      ctx.strokeStyle = 'rgba(18, 22, 26, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + plankH - 0.5);
      ctx.lineTo(size, y + plankH - 0.5);
      ctx.stroke();
    }
  } else if (material === 'concreto') {
    // Vertical concrete seam panels & subtle dampness streaks
    ctx.strokeStyle = 'rgba(15, 20, 24, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(32, size);
    ctx.moveTo(0, 32);
    ctx.lineTo(size, 32);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const x = rand() * size;
      ctx.fillStyle = 'rgba(18, 22, 26, 0.14)';
      ctx.fillRect(x, 0, 2 + rand() * 3, 18 + rand() * 36);
    }
  } else {
    // reboco: fine weathered plaster speckles
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
  }

  // Directional face shading overlay (south face consistently darker)
  if (shade === 'south') {
    ctx.fillStyle = 'rgba(6, 10, 14, 0.22)';
    ctx.fillRect(0, 0, size, size);
  }

  // Bottom dampness gradient (ground contact grime)
  const damp = ctx.createLinearGradient(0, size * 0.55, 0, size);
  damp.addColorStop(0, 'rgba(0,0,0,0)');
  damp.addColorStop(1, 'rgba(12, 16, 12, 0.3)');
  ctx.fillStyle = damp;
  ctx.fillRect(0, size * 0.55, size, size * 0.45);

  return canvas;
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
 * Generates and caches all procedural world textures onto offscreen canvases.
 * Call once during renderer initialization.
 */
export function createWorldTextures(ctx: CanvasRenderingContext2D): WorldTextures {
  const g0 = buildGrassCanvas(0);
  const g1 = buildGrassCanvas(1);
  const g2 = buildGrassCanvas(2);
  const asphaltCanvas = buildAsphaltCanvas();
  const sidewalkCanvas = buildSidewalkCanvas();
  const baseCanvas = buildBaseFloorCanvas();

  const floorCanvases: Record<FloorStyle, HTMLCanvasElement> = {
    wood_worn: buildWoodWornFloor(),
    parquet_dark: buildParquetDarkFloor(),
    clinical_tile: buildClinicalTileFloor(),
    industrial_concrete: buildIndustrialConcreteFloor(),
    oil_concrete: buildOilConcreteFloor(),
  };

  const wallBases: Record<WallMaterial, string> = {
    reboco: '#858a84',
    tijolo: '#784e43',
    madeira: '#627380',
    concreto: '#667079',
  };

  const walls = {} as Record<WallMaterial, WallTextureSet>;
  for (const material of ['reboco', 'tijolo', 'madeira', 'concreto'] as WallMaterial[]) {
    const westColor = wallBases[material];
    const southColor = darkenHex(westColor, 0.74);
    walls[material] = {
      west: toPattern(ctx, buildWallCanvas(material, westColor, 'west')),
      south: toPattern(ctx, buildWallCanvas(material, southColor, 'south')),
      westColor,
      southColor,
    };
  }

  return {
    grass: [toPattern(ctx, g0), toPattern(ctx, g1), toPattern(ctx, g2)],
    grassCanvases: [g0, g1, g2],
    asphalt: toPattern(ctx, asphaltCanvas),
    asphaltCanvas,
    sidewalk: toPattern(ctx, sidewalkCanvas),
    sidewalkCanvas,
    floors: {
      wood_worn: toPattern(ctx, floorCanvases.wood_worn),
      parquet_dark: toPattern(ctx, floorCanvases.parquet_dark),
      clinical_tile: toPattern(ctx, floorCanvases.clinical_tile),
      industrial_concrete: toPattern(ctx, floorCanvases.industrial_concrete),
      oil_concrete: toPattern(ctx, floorCanvases.oil_concrete),
    },
    floorCanvases,
    walls,
    baseFloor: toPattern(ctx, baseCanvas),
  };
}

export function getFloorStyleForBuilding(buildingId: string): FloorStyle {
  return BUILDING_FLOOR_MAP[buildingId] ?? 'industrial_concrete';
}

export function getWallPaletteForBuilding(buildingId: string): WallPalette {
  return BUILDING_WALL_MAP[buildingId] ?? DEFAULT_WALL_PALETTE;
}

export interface DiamondFillOptions {
  stroke?: string;
  lineWidth?: number;
  offsetX?: number;
  offsetY?: number;
  overlayColor?: string;
  bevel?: boolean;
}

/**
 * Fills a 4-corner isometric diamond polygon with a cached `CanvasPattern`
 * (or fallback solid color). Supports subtle edge bevels and tint overlays.
 */
export function fillIsoDiamondTextured(
  ctx: CanvasRenderingContext2D,
  corners: [Vec2, Vec2, Vec2, Vec2],
  pattern: CanvasPattern | null,
  fallbackColor: string,
  options?: DiamondFillOptions,
): void {
  const [top, right, bottom, left] = corners;

  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(right.x, right.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.lineTo(left.x, left.y);
  ctx.closePath();

  if (pattern && (options?.offsetX || options?.offsetY)) {
    ctx.save();
    ctx.translate(options.offsetX ?? 0, options.offsetY ?? 0);
    ctx.fillStyle = pattern;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = pattern ?? fallbackColor;
    ctx.fill();
  }

  if (options?.overlayColor) {
    ctx.fillStyle = options.overlayColor;
    ctx.fill();
  }

  if (options?.bevel) {
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.moveTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.stroke();
  }

  if (options?.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 0.8;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    ctx.stroke();
  }
}

/**
 * Fills a vertical isometric wall face (4 points) with a cached pattern
 * and optional directional shading overlay.
 */
export function fillIsoWallFaceTextured(
  ctx: CanvasRenderingContext2D,
  corners: [Vec2, Vec2, Vec2, Vec2],
  pattern: CanvasPattern | null,
  fallbackColor: string,
  shadeColor?: string,
  stroke?: string,
): void {
  const [p0, p1, p2, p3] = corners;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = pattern ?? fallbackColor;
  ctx.fill();

  if (shadeColor) {
    ctx.fillStyle = shadeColor;
    ctx.fill();
  }

  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
}

/**
 * Draws a faded yellow asphalt dash aligned with isometric road orientation.
 */
export function drawAsphaltRoadStripe(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tileSize: number,
  orientation: 'h' | 'v',
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const p1 =
    orientation === 'h'
      ? worldToScreen({ x: wx + tileSize * 0.16, y: wy + tileSize * 0.5 }, camera, viewW, viewH, zoom)
      : worldToScreen({ x: wx + tileSize * 0.5, y: wy + tileSize * 0.16 }, camera, viewW, viewH, zoom);
  const p2 =
    orientation === 'h'
      ? worldToScreen({ x: wx + tileSize * 0.84, y: wy + tileSize * 0.5 }, camera, viewW, viewH, zoom)
      : worldToScreen({ x: wx + tileSize * 0.5, y: wy + tileSize * 0.84 }, camera, viewW, viewH, zoom);

  ctx.save();
  ctx.strokeStyle = ASPHALT_STRIPE_COLOR;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = Math.max(1.5, 3.2 * zoom);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws clean yet weathered isometric zebra crosswalk stripes across a road tile.
 */
export function drawCrosswalkStripe(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  tileSize: number,
  orientation: 'h' | 'v',
  camera: Vec2,
  viewW: number,
  viewH: number,
  zoom: number,
): void {
  const stripeCount = 4;
  const barThickness = 0.11;
  const barStart = 0.14;
  const barEnd = 0.86;
  const spacing = 1 / stripeCount;

  ctx.save();
  for (let i = 0; i < stripeCount; i++) {
    const center = (i + 0.5) * spacing;
    const t0 = center - barThickness * 0.5;
    const t1 = center + barThickness * 0.5;

    const c0 =
      orientation === 'h'
        ? worldToScreen({ x: wx + tileSize * barStart, y: wy + tileSize * t0 }, camera, viewW, viewH, zoom)
        : worldToScreen({ x: wx + tileSize * t0, y: wy + tileSize * barStart }, camera, viewW, viewH, zoom);
    const c1 =
      orientation === 'h'
        ? worldToScreen({ x: wx + tileSize * barEnd, y: wy + tileSize * t0 }, camera, viewW, viewH, zoom)
        : worldToScreen({ x: wx + tileSize * t1, y: wy + tileSize * barStart }, camera, viewW, viewH, zoom);
    const c2 =
      orientation === 'h'
        ? worldToScreen({ x: wx + tileSize * barEnd, y: wy + tileSize * t1 }, camera, viewW, viewH, zoom)
        : worldToScreen({ x: wx + tileSize * t1, y: wy + tileSize * barEnd }, camera, viewW, viewH, zoom);
    const c3 =
      orientation === 'h'
        ? worldToScreen({ x: wx + tileSize * barStart, y: wy + tileSize * t1 }, camera, viewW, viewH, zoom)
        : worldToScreen({ x: wx + tileSize * t0, y: wy + tileSize * barEnd }, camera, viewW, viewH, zoom);

    // Subtle dark edge shadow for painted thermoplastic depth
    ctx.fillStyle = 'rgba(18, 20, 24, 0.28)';
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y + 1);
    ctx.lineTo(c1.x, c1.y + 1);
    ctx.lineTo(c2.x, c2.y + 1);
    ctx.lineTo(c3.x, c3.y + 1);
    ctx.closePath();
    ctx.fill();

    // Faded weathered white stripe
    const wearAlpha = i % 2 === 0 ? 0.6 : 0.52;
    ctx.fillStyle = `rgba(216, 214, 202, ${wearAlpha})`;
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y);
    ctx.lineTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.lineTo(c3.x, c3.y);
    ctx.closePath();
    ctx.fill();

    // Faint worn tire scuff gap cutting softly across the middle of the bar
    const scuffA =
      orientation === 'h'
        ? worldToScreen({ x: wx + tileSize * 0.45, y: wy + tileSize * t0 }, camera, viewW, viewH, zoom)
        : worldToScreen({ x: wx + tileSize * t0, y: wy + tileSize * 0.45 }, camera, viewW, viewH, zoom);
    const scuffB =
      orientation === 'h'
        ? worldToScreen({ x: wx + tileSize * 0.54, y: wy + tileSize * t1 }, camera, viewW, viewH, zoom)
        : worldToScreen({ x: wx + tileSize * t1, y: wy + tileSize * 0.54 }, camera, viewW, viewH, zoom);
    ctx.strokeStyle = 'rgba(42, 46, 51, 0.28)';
    ctx.lineWidth = Math.max(1.2, 2.2 * zoom);
    ctx.beginPath();
    ctx.moveTo(scuffA.x, scuffA.y);
    ctx.lineTo(scuffB.x, scuffB.y);
    ctx.stroke();
  }
  ctx.restore();
}
