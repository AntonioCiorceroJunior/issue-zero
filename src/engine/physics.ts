// Deterministic vector physics and map collision resolution.
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

import type { BlackHoleField, GameMap, Vec2 } from './types';

export interface BlackHolePullResult {
  delta: Vec2;
  pullMagnitude: number;
  anchorMagnitude: number;
  netPull: number;
  wasDraggedDespiteBoots: boolean;
  savedByBoots: boolean;
}

export function computeBlackHolePull(
  entityPos: Vec2,
  entityRadius: number,
  blackHole: BlackHoleField,
  bootsActive: boolean,
  bootsLevel: number,
): BlackHolePullResult {
  const dx = blackHole.pos.x - entityPos.x;
  const dy = blackHole.pos.y - entityPos.y;
  const distSq = dx * dx + dy * dy;
  const maxR = blackHole.radius;

  if (distSq >= maxR * maxR || distSq < 1e-6) {
    return {
      delta: { x: 0, y: 0 },
      pullMagnitude: 0,
      anchorMagnitude: 0,
      netPull: 0,
      wasDraggedDespiteBoots: false,
      savedByBoots: false,
    };
  }

  const dist = Math.sqrt(distSq);
  const norm = Math.max(0, Math.min(1, 1 - dist / maxR));
  const falloff = 0.45 + 0.55 * norm;

  const pullMagnitude =
    blackHole.pullStrength * (1 + (Math.max(1, blackHole.level) - 1) * 0.45) * falloff;

  const effectiveBootsLevel = Math.max(0, bootsLevel);
  const anchorMagnitude =
    bootsActive && effectiveBootsLevel > 0
      ? blackHole.pullStrength * (1 + (effectiveBootsLevel - 1) * 0.45) * falloff
      : 0;

  if (bootsActive && effectiveBootsLevel >= blackHole.level) {
    return {
      delta: { x: 0, y: 0 },
      pullMagnitude,
      anchorMagnitude: Math.max(anchorMagnitude, pullMagnitude),
      netPull: 0,
      wasDraggedDespiteBoots: false,
      savedByBoots: true,
    };
  }

  const netPull = Math.max(0, pullMagnitude - anchorMagnitude);
  const wasDraggedDespiteBoots = bootsActive && effectiveBootsLevel < blackHole.level && netPull > 0;
  const safeDist = Math.max(0, dist - entityRadius * 0.25);
  const step = Math.min(netPull, safeDist > 0 ? safeDist : netPull);

  return {
    delta: {
      x: (dx / dist) * step,
      y: (dy / dist) * step,
    },
    pullMagnitude,
    anchorMagnitude,
    netPull,
    wasDraggedDespiteBoots,
    savedByBoots: false,
  };
}

export function resolveMapCollision(map: GameMap, pos: Vec2, radius: number): Vec2 {
  const tileSize = map.tileSize;
  const maxW = map.width * tileSize;
  const maxH = map.height * tileSize;

  let x = Math.max(radius, Math.min(maxW - radius, pos.x));
  let y = Math.max(radius, Math.min(maxH - radius, pos.y));

  const minTx = Math.max(0, Math.floor((x - radius) / tileSize) - 1);
  const maxTx = Math.min(map.width - 1, Math.floor((x + radius) / tileSize) + 1);
  const minTy = Math.max(0, Math.floor((y - radius) / tileSize) - 1);
  const maxTy = Math.min(map.height - 1, Math.floor((y + radius) / tileSize) + 1);

  for (let ty = minTy; ty <= maxTy; ty++) {
    const row = map.tiles[ty];
    if (!row) continue;
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (row[tx] !== 'wall') continue;

      const rx = tx * tileSize;
      const ry = ty * tileSize;
      const closestX = Math.max(rx, Math.min(x, rx + tileSize));
      const closestY = Math.max(ry, Math.min(y, ry + tileSize));

      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          y += (dy / dist) * overlap;
        } else {
          // Inside tile: push out along nearest edge
          const left = x - rx;
          const right = rx + tileSize - x;
          const top = y - ry;
          const bottom = ry + tileSize - y;
          const minEdge = Math.min(left, right, top, bottom);
          if (minEdge === left) x = rx - radius;
          else if (minEdge === right) x = rx + tileSize + radius;
          else if (minEdge === top) y = ry - radius;
          else y = ry + tileSize + radius;
        }
      }
    }
  }

  x = Math.max(radius, Math.min(maxW - radius, x));
  y = Math.max(radius, Math.min(maxH - radius, y));
  return { x, y };
}
