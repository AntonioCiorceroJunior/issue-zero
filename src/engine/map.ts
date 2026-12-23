// 36x36 isometric neighborhood map generator (*Edição #1: Bairro Residencial*).
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

import { createItem } from './items';
import { createRng } from './rng';
import type {
  BuildingDef,
  GameMap,
  ItemId,
  OreNode,
  OreRarity,
  TileType,
  Vec2,
  WorldLoot,
} from './types';

export const MAP_WIDTH = 36;
export const MAP_HEIGHT = 36;
export const TILE_SIZE = 48;

export interface NeighborhoodMapResult {
  map: GameMap;
  oreNodes: OreNode[];
  loot: WorldLoot[];
  rngState: number;
}

export function tileToWorld(tile: Vec2, tileSize: number = TILE_SIZE): Vec2 {
  return {
    x: (tile.x + 0.5) * tileSize,
    y: (tile.y + 0.5) * tileSize,
  };
}

export function worldToTile(pos: Vec2, tileSize: number = TILE_SIZE): Vec2 {
  return {
    x: Math.floor(pos.x / tileSize),
    y: Math.floor(pos.y / tileSize),
  };
}

export function isWalkableTile(tile: TileType): boolean {
  return tile !== 'wall';
}

export function getBuildingAtWorldPos(map: GameMap, pos: Vec2): BuildingDef | null {
  const tile = worldToTile(pos, map.tileSize);
  for (const b of map.buildings) {
    if (
      tile.x >= b.bounds.x &&
      tile.x < b.bounds.x + b.bounds.w &&
      tile.y >= b.bounds.y &&
      tile.y < b.bounds.y + b.bounds.h
    ) {
      return b;
    }
  }
  return null;
}

export function isWorldPosInsideBuilding(map: GameMap, pos: Vec2): BuildingDef | null {
  const tile = worldToTile(pos, map.tileSize);
  for (const b of map.buildings) {
    if (
      tile.x > b.bounds.x &&
      tile.x < b.bounds.x + b.bounds.w - 1 &&
      tile.y > b.bounds.y &&
      tile.y < b.bounds.y + b.bounds.h - 1
    ) {
      return b;
    }
    if (tile.x === b.doorTile.x && tile.y === b.doorTile.y) {
      return b;
    }
  }
  return null;
}

const ORE_VALUES: Record<OreRarity, { hp: number; value: number }> = {
  comum: { hp: 35, value: 30 },
  incomum: { hp: 50, value: 55 },
  raro: { hp: 70, value: 95 },
  super_raro: { hp: 95, value: 155 },
  ultra_raro: { hp: 130, value: 260 },
};

function carveBuilding(tiles: TileType[][], def: BuildingDef): void {
  const { x, y, w, h } = def.bounds;
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) {
      const isBorder = tx === x || tx === x + w - 1 || ty === y || ty === y + h - 1;
      tiles[ty][tx] = isBorder ? 'wall' : 'floor';
    }
  }
  tiles[def.doorTile.y][def.doorTile.x] = 'door';
}

export function createNeighborhoodMap(
  editionNumber: number,
  initialRngState: number,
): NeighborhoodMapResult {
  const rng = createRng(initialRngState);
  const tiles: TileType[][] = Array.from({ length: MAP_HEIGHT }, () =>
    Array.from({ length: MAP_WIDTH }, () => 'grass' as TileType),
  );

  // Outer perimeter streets + central cross avenue
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const onOuter = x === 3 || x === MAP_WIDTH - 4 || y === 3 || y === MAP_HEIGHT - 4;
      const onCross = (x >= 16 && x <= 19) || (y >= 16 && y <= 19);
      if (onOuter || onCross) {
        tiles[y][x] = 'street';
      }
    }
  }

  // Central Base Nucleus
  const baseTile: Vec2 = { x: 18, y: 18 };
  for (let y = 16; y <= 19; y++) {
    for (let x = 16; x <= 19; x++) {
      tiles[y][x] = 'base';
    }
  }

  // 5 enterable houses/establishments
  const buildings: BuildingDef[] = [
    {
      id: 'casa_azul',
      name: 'Casa Azul',
      bounds: { x: 5, y: 6, w: 7, h: 6 },
      roofColor: '#3b6ea5',
      doorTile: { x: 8, y: 11 },
      interiorLootSpawned: true,
    },
    {
      id: 'mansao_bairro',
      name: 'Mansão do Bairro',
      bounds: { x: 14, y: 5, w: 8, h: 6 },
      roofColor: '#8d4c4c',
      doorTile: { x: 18, y: 10 },
      interiorLootSpawned: true,
    },
    {
      id: 'farmacia_central',
      name: 'Farmácia Central',
      bounds: { x: 24, y: 6, w: 7, h: 6 },
      roofColor: '#3f8f6b',
      doorTile: { x: 27, y: 11 },
      interiorLootSpawned: true,
    },
    {
      id: 'lab_fisica',
      name: 'Laboratório de Física',
      bounds: { x: 6, y: 23, w: 7, h: 6 },
      roofColor: '#5c4d8a',
      doorTile: { x: 9, y: 23 },
      interiorLootSpawned: true,
    },
    {
      id: 'oficina_engenheiro',
      name: 'Oficina do Engenheiro',
      bounds: { x: 23, y: 23, w: 7, h: 6 },
      roofColor: '#a66b32',
      doorTile: { x: 26, y: 23 },
      interiorLootSpawned: true,
    },
  ];

  for (const b of buildings) {
    carveBuilding(tiles, b);
  }

  const basePos = tileToWorld(baseTile, TILE_SIZE);
  const map: GameMap = {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    tileSize: TILE_SIZE,
    tiles,
    buildings,
    basePos,
    baseRadius: TILE_SIZE * 2.5,
  };

  // Guaranteed WorldLoot spawns (including Zero-to-Hero items near spawn/base + inside all 5 buildings)
  const loot: WorldLoot[] = [];
  let lootCounter = 1;
  const pushLoot = (itemId: ItemId, tilePos: Vec2, buildingId?: string, level = 1) => {
    const id = `loot_ed${editionNumber}_${lootCounter++}`;
    loot.push({
      id,
      pos: tileToWorld(tilePos, TILE_SIZE),
      item: createItem(itemId, `it_${id}`, 1, level),
      buildingId,
      collected: false,
    });
  };

  // Starter neighborhood discovery ring right around the base
  pushLoot('livro_fisica_1', { x: 15, y: 17 });
  pushLoot('manual_engenharia_1', { x: 20, y: 17 });
  pushLoot('m4a4', { x: 17, y: 14 });
  pushLoot('espada_longa', { x: 19, y: 21 });
  pushLoot('capa_mago', { x: 14, y: 19 });
  pushLoot('anel_magia', { x: 21, y: 19 });
  pushLoot('bota_magnetica', { x: 16, y: 21 });
  pushLoot('peca_arma', { x: 20, y: 15 });

  // Building interiors guaranteed loot
  pushLoot('capa_mago', { x: 7, y: 8 }, 'casa_azul');
  pushLoot('peca_arma', { x: 9, y: 8 }, 'casa_azul');

  pushLoot('anel_magia', { x: 26, y: 8 }, 'farmacia_central');
  pushLoot('peca_arma', { x: 28, y: 9 }, 'farmacia_central');

  pushLoot('livro_fisica_1', { x: 8, y: 25 }, 'lab_fisica');
  pushLoot('bota_magnetica', { x: 10, y: 26 }, 'lab_fisica');

  pushLoot('manual_engenharia_1', { x: 25, y: 25 }, 'oficina_engenheiro');
  pushLoot('m4a4', { x: 27, y: 26 }, 'oficina_engenheiro');

  pushLoot('espada_longa', { x: 16, y: 7 }, 'mansao_bairro');
  pushLoot('bota_magnetica', { x: 19, y: 7 }, 'mansao_bairro', Math.min(5, 1 + Math.floor(editionNumber / 2)));

  // Tiered OreNodes scattered around yards & outer streets
  const orePlacements: Array<{ tile: Vec2; rarity: OreRarity }> = [
    { tile: { x: 12, y: 15 }, rarity: 'comum' },
    { tile: { x: 22, y: 15 }, rarity: 'comum' },
    { tile: { x: 12, y: 21 }, rarity: 'incomum' },
    { tile: { x: 22, y: 21 }, rarity: 'incomum' },
    { tile: { x: 4, y: 13 }, rarity: 'raro' },
    { tile: { x: 31, y: 13 }, rarity: 'raro' },
    { tile: { x: 4, y: 28 }, rarity: 'super_raro' },
    { tile: { x: 31, y: 28 }, rarity: 'super_raro' },
    { tile: { x: 14, y: 31 }, rarity: 'ultra_raro' },
    { tile: { x: 21, y: 31 }, rarity: 'comum' },
  ];

  // Add a couple extra randomized ores per edition using deterministic RNG
  const extraRarities: OreRarity[] = ['comum', 'incomum', 'raro', 'super_raro', 'ultra_raro'];
  for (let i = 0; i < 4; i++) {
    const tx = rng.nextInt(2, MAP_WIDTH - 3);
    const ty = rng.nextInt(2, MAP_HEIGHT - 3);
    if (tiles[ty][tx] === 'grass') {
      const rarity = extraRarities[Math.min(extraRarities.length - 1, rng.nextInt(0, Math.min(4, 1 + editionNumber)))];
      orePlacements.push({ tile: { x: tx, y: ty }, rarity });
    }
  }

  const oreNodes: OreNode[] = orePlacements.map((entry, idx) => {
    const stats = ORE_VALUES[entry.rarity];
    tiles[entry.tile.y][entry.tile.x] = 'ore';
    return {
      id: `ore_ed${editionNumber}_${idx + 1}`,
      tilePos: { ...entry.tile },
      pos: tileToWorld(entry.tile, TILE_SIZE),
      rarity: entry.rarity,
      hp: stats.hp,
      maxHp: stats.hp,
      depleted: false,
      value: stats.value,
    };
  });

  return {
    map,
    oreNodes,
    loot,
    rngState: rng.getState(),
  };
}
