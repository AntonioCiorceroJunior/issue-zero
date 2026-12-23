// Pure, deterministic, server-authoritative game engine simulation for Issue Zero.
// ZERO imports of DOM, window, document, Canvas, or WebAudio.

import { computeAllyInput } from './allyBot';
import {
  addItemToInventory,
  applyPlayerCustomization,
  buyUpgrade,
  canAddItemToInventory,
  craftRecipe,
  createItem,
  equipOrUseItem,
  getUpgradeCost,
  ITEM_CATALOG,
  syncEmergentAbilities,
  transferItem,
  useConsumable,
} from './items';
import { createNeighborhoodMap, tileToWorld, worldToTile } from './map';
import { computeBlackHolePull, resolveMapCollision } from './physics';
import { createRng, hashSeed } from './rng';
import { awardIntermissionMoney, buildIssueSummary } from './scoring';
import {
  DEFAULT_ALLY_APPEARANCE,
  DEFAULT_PLAYER_APPEARANCE,
  MAX_INVENTORY_SLOTS,
  type AbilityId,
  type AbilityState,
  type DirectorPlan,
  type FloatingEvent,
  type FloatingEventKind,
  type GameAction,
  type GameState,
  type ItemId,
  type MovementStance,
  type PlayerInput,
  type SoundCueId,
  type SurvivorAppearance,
  type SurvivorState,
  type Vec2,
  type ZombieKind,
  type ZombieState,
} from './types';

export { getUpgradeCost, buildIssueSummary };

const DAY_DURATION = 240;
const DAY_RESIDENT_SAFE_RADIUS = 320;
const DAY_RESIDENT_VISION_RADIUS = 145;
const SURVIVOR_RADIUS = 14;
const BASE_HP = 300;
const BOOTS_ACTIVE_DURATION = 6;

const ZOMBIE_TEMPLATES: Record<
  ZombieKind,
  { hp: number; speed: number; damage: number; radius: number; xp: number; score: number; color: string }
> = {
  walker: { hp: 42, speed: 56, damage: 9, radius: 13, xp: 10, score: 15, color: '#6b8e4e' },
  runner: { hp: 28, speed: 104, damage: 7, radius: 11, xp: 12, score: 20, color: '#9ab94a' },
  brute: { hp: 125, speed: 42, damage: 18, radius: 19, xp: 28, score: 40, color: '#4c5f3a' },
  anchored_mutant: { hp: 110, speed: 48, damage: 15, radius: 17, xp: 30, score: 45, color: '#5c4b7d' },
  spitter: { hp: 36, speed: 50, damage: 11, radius: 12, xp: 18, score: 26, color: '#70b04f' },
};

function createLockedAbilities(): Record<AbilityId, AbilityState> {
  return {
    black_hole: { level: 0, cooldown: 0, maxCooldown: 10, active: false, unlocked: false },
    magnetic_boots: { level: 0, cooldown: 0, maxCooldown: 11, active: false, unlocked: false },
    druid_heal_thorns: { level: 0, cooldown: 0, maxCooldown: 9, active: false, unlocked: false },
    deploy_turret: { level: 0, cooldown: 0, maxCooldown: 14, active: false, unlocked: false },
    deploy_extractor: { level: 0, cooldown: 0, maxCooldown: 18, active: false, unlocked: false },
  };
}

function createZeroToHeroSurvivor(
  id: string,
  name: string,
  isBot: boolean,
  pos: Vec2,
  color: string,
  appearance: SurvivorAppearance = isBot
    ? DEFAULT_ALLY_APPEARANCE
    : DEFAULT_PLAYER_APPEARANCE,
): SurvivorState {
  return {
    id,
    name,
    isBot,
    pos: { ...pos },
    vel: { x: 0, y: 0 },
    facing: { x: 1, y: 0 },
    hp: 70,
    maxHp: 70,
    baseSpeed: 105,
    money: 60,
    stats: {
      strength: 1,
      agility: 1,
      vitality: 1,
      intelligence: 1,
    },
    inventory: [],
    equipped: {},
    studiedBooks: [],
    weaponMastery: {},
    abilities: createLockedAbilities(),
    roleScore: {
      frontline: 0,
      meleeDps: 0,
      rangedDps: 0,
      healCc: 0,
    },
    attackCooldown: 0,
    alive: true,
    color,
    stance: 'normal',
    noiseRadius: 200,
    stepDistanceAcc: 0,
    appearance: { ...appearance },
    background: 'civil',
    primaryVocation: null,
    secondaryVocation: null,
    speedBuffTimer: 0,
    maxInventorySlots: MAX_INVENTORY_SLOTS,
  };
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    survivors: state.survivors.map((s) => ({
      ...s,
      pos: { ...s.pos },
      vel: { ...s.vel },
      facing: { ...s.facing },
      stats: { ...s.stats },
      appearance: { ...s.appearance },
      inventory: s.inventory.map((it) => ({ ...it })),
      equipped: {
        ...(s.equipped.weapon ? { weapon: { ...s.equipped.weapon } } : {}),
        ...(s.equipped.cloak ? { cloak: { ...s.equipped.cloak } } : {}),
        ...(s.equipped.ring ? { ring: { ...s.equipped.ring } } : {}),
        ...(s.equipped.boots ? { boots: { ...s.equipped.boots } } : {}),
      },
      studiedBooks: [...s.studiedBooks],
      weaponMastery: { ...s.weaponMastery },
      abilities: {
        black_hole: { ...s.abilities.black_hole },
        magnetic_boots: { ...s.abilities.magnetic_boots },
        druid_heal_thorns: { ...s.abilities.druid_heal_thorns },
        deploy_turret: { ...s.abilities.deploy_turret },
        deploy_extractor: { ...s.abilities.deploy_extractor },
      },
      roleScore: { ...s.roleScore },
    })),
    zombies: state.zombies.map((z) => ({ ...z, pos: { ...z.pos }, vel: { ...z.vel } })),
    loot: state.loot.map((l) => ({ ...l, pos: { ...l.pos }, item: { ...l.item } })),
    oreNodes: state.oreNodes.map((o) => ({
      ...o,
      tilePos: { ...o.tilePos },
      pos: { ...o.pos },
    })),
    blackHoles: state.blackHoles.map((bh) => ({ ...bh, pos: { ...bh.pos } })),
    thornZones: state.thornZones.map((tz) => ({ ...tz, pos: { ...tz.pos } })),
    turrets: state.turrets.map((t) => ({ ...t, pos: { ...t.pos } })),
    extractors: state.extractors.map((ex) => ({ ...ex, pos: { ...ex.pos } })),
    projectiles: state.projectiles.map((p) => ({ ...p, pos: { ...p.pos }, vel: { ...p.vel } })),
    events: state.events.map((e) => ({ ...e, pos: { ...e.pos } })),
    soundEvents: state.soundEvents.map((se) => ({ ...se, pos: { ...se.pos } })),
    metrics: {
      ...state.metrics,
      damageDealtBySurvivor: { ...state.metrics.damageDealtBySurvivor },
      healingDoneBySurvivor: { ...state.metrics.healingDoneBySurvivor },
      killsBySurvivor: { ...state.metrics.killsBySurvivor },
      scoreEarnedThisIssue: { ...state.metrics.scoreEarnedThisIssue },
    },
  };
}

function emitSound(
  state: GameState,
  cue: SoundCueId,
  pos: Vec2,
  volume?: number,
): void {
  state.soundEvents.push({
    id: state.nextEntityId++,
    cue,
    pos: { x: pos.x, y: pos.y },
    volume,
  });
  if (state.soundEvents.length > 40) {
    state.soundEvents.splice(0, state.soundEvents.length - 40);
  }
}

function pushEvent(
  state: GameState,
  kind: FloatingEventKind,
  text: string,
  pos: Vec2,
  color: string,
  ttl = 1.6,
  scale = 1,
): void {
  const ev: FloatingEvent = {
    id: `ev_${state.nextEntityId++}`,
    kind,
    text,
    pos: { ...pos },
    color,
    ttl,
    maxTtl: ttl,
    scale,
  };
  state.events.push(ev);
  if (state.events.length > 64) {
    state.events.splice(0, state.events.length - 64);
  }
}

export function createInitialState(
  seed = 'issue-zero-1',
  editionNumber = 1,
): GameState {
  const initialHash = hashSeed(`${seed}#${editionNumber}`);
  const mapResult = createNeighborhoodMap(editionNumber, initialHash);
  const { basePos } = mapResult.map;

  const player = createZeroToHeroSurvivor(
    'player',
    'Você',
    false,
    { x: basePos.x - 42, y: basePos.y + 18 },
    '#29b6f6',
  );
  const ally = createZeroToHeroSurvivor(
    'ally',
    'Parceiro de Campo',
    true,
    { x: basePos.x + 42, y: basePos.y + 18 },
    '#ff9800',
  );

  const state: GameState = {
    seed,
    rngState: mapResult.rngState,
    tick: 0,
    time: 0,
    editionNumber,
    riskMultiplier: 1,
    phase: 'day',
    phaseTimer: DAY_DURATION,
    nightSpawnRemaining: 0,
    nightSpawnTimer: 0,
    map: mapResult.map,
    survivors: [player, ally],
    zombies: [],
    loot: mapResult.loot,
    oreNodes: mapResult.oreNodes,
    blackHoles: [],
    thornZones: [],
    turrets: [],
    extractors: [],
    projectiles: [],
    events: [],
    soundEvents: [],
    baseHp: BASE_HP,
    baseMaxHp: BASE_HP,
    nextEntityId: 1,
    lastDirectorPlan: null,
    lastIssueSummary: null,
    bankTotal: 0,
    metrics: {
      totalKills: 0,
      oresMined: 0,
      lootCollected: 0,
      friendlyPullIncidents: 0,
      blackHoleCasts: 0,
      bootAnchorsSaved: 0,
      damageDealtBySurvivor: { player: 0, ally: 0 },
      healingDoneBySurvivor: { player: 0, ally: 0 },
      killsBySurvivor: { player: 0, ally: 0 },
      scoreEarnedThisIssue: { player: 0, ally: 0 },
    },
    gameOverReason: null,
  };
  spawnDayResidentZombies(state);
  return state;
}

function spawnDayResidentZombies(state: GameState): void {
  const rng = createRng(state.rngState);
  const { map } = state;
  const ts = map.tileSize;
  const basePos = map.basePos;
  const safeSq = DAY_RESIDENT_SAFE_RADIUS * DAY_RESIDENT_SAFE_RADIUS;
  const scale = 1 + (state.editionNumber - 1) * 0.22;

  const totalCount = Math.min(14, 8 + Math.max(0, state.editionNumber - 1));
  const preferredBuildings = ['mansao_bairro', 'oficina_engenheiro', 'lab_fisica'];
  const buildingTargets = map.buildings.filter((b) => preferredBuildings.includes(b.id));

  const pushResident = (kind: ZombieKind, pos: Vec2): void => {
    const tpl = ZOMBIE_TEMPLATES[kind];
    state.zombies.push({
      id: `zom_res_${state.nextEntityId++}`,
      kind,
      pos: { x: pos.x, y: pos.y },
      vel: { x: 0, y: 0 },
      hp: Math.round(tpl.hp * scale),
      maxHp: Math.round(tpl.hp * scale),
      speed: tpl.speed,
      damage: Math.round(tpl.damage * scale),
      radius: tpl.radius,
      slowTimer: 0,
      attackCooldown: 0,
      xpValue: tpl.xp,
      scoreValue: tpl.score,
      color: tpl.color,
    });
  };

  let spawned = 0;
  // 2–3 resident zombies inside key buildings
  for (const b of buildingTargets) {
    if (spawned >= 3) break;
    const minX = b.bounds.x + 2;
    const maxX = Math.max(minX, b.bounds.x + b.bounds.w - 3);
    const minY = b.bounds.y + 2;
    const maxY = Math.max(minY, b.bounds.y + b.bounds.h - 3);
    const candidate = tileToWorld(
      { x: rng.nextInt(minX, maxX), y: rng.nextInt(minY, maxY) },
      ts,
    );
    const dSq = (candidate.x - basePos.x) ** 2 + (candidate.y - basePos.y) ** 2;
    if (dSq >= safeSq) {
      pushResident(b.id === 'lab_fisica' ? 'runner' : 'walker', candidate);
      spawned += 1;
    }
  }

  // Remaining resident zombies on peripheral streets (>= 320px from base)
  const streetCandidates: Vec2[] = [];
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (map.tiles[y][x] !== 'street') continue;
      const wp = tileToWorld({ x, y }, ts);
      const dSq = (wp.x - basePos.x) ** 2 + (wp.y - basePos.y) ** 2;
      if (dSq >= safeSq) {
        streetCandidates.push(wp);
      }
    }
  }

  const remaining = totalCount - spawned;
  for (let i = 0; i < remaining && streetCandidates.length > 0; i++) {
    const idx = rng.nextInt(0, streetCandidates.length - 1);
    const [pos] = streetCandidates.splice(idx, 1);
    const kind: ZombieKind = i === 0 ? 'runner' : 'walker';
    pushResident(kind, pos);
    spawned += 1;
  }

  state.rngState = rng.getState();
}

function defaultDirectorPlan(editionNumber: number): DirectorPlan {
  const waveSize = 6 + editionNumber * 3;
  return {
    waveSize,
    spawnInterval: Math.max(0.65, 1.8 - editionNumber * 0.12),
    composition: {
      walker: Math.max(2, Math.floor(waveSize * 0.5)),
      runner: Math.max(1, Math.floor(waveSize * 0.2)),
      brute: Math.max(0, Math.floor(waveSize * 0.1)),
      anchored_mutant: editionNumber >= 2 ? 1 : 0,
      spitter: Math.max(1, Math.floor(waveSize * 0.2)),
    },
    alertText: 'ALERTA: A noite chegou ao bairro!',
    reasoning: 'Plano determinístico local.',
    dominantThreat: editionNumber >= 2 ? 'Mutantes Ancorados & Runners' : 'Walkers & Spitters',
  };
}

function beginNight(state: GameState, directorPlan?: DirectorPlan | null): void {
  const plan = directorPlan ?? state.lastDirectorPlan ?? defaultDirectorPlan(state.editionNumber);
  state.lastDirectorPlan = plan;
  state.phase = 'night';
  state.phaseTimer = 0;
  state.nightSpawnRemaining = Math.max(1, plan.waveSize);
  state.nightSpawnTimer = 0.25;
  emitSound(state, 'alert', state.map.basePos, 0.9);
  pushEvent(state, 'system', plan.alertText || 'NOITE!', state.map.basePos, '#ff5252', 2.4, 1.25);
}

function recordDamage(state: GameState, survivorId: string, amount: number, role: 'meleeDps' | 'rangedDps' | 'healCc'): void {
  const s = state.survivors.find((sv) => sv.id === survivorId);
  if (!s) return;
  state.metrics.damageDealtBySurvivor[survivorId] =
    (state.metrics.damageDealtBySurvivor[survivorId] ?? 0) + amount;
  s.roleScore[role] += amount * 0.5;
  state.metrics.scoreEarnedThisIssue[survivorId] =
    (state.metrics.scoreEarnedThisIssue[survivorId] ?? 0) + amount * 0.5;
}

function maybeSpawnZombieDrop(state: GameState, zombie: ZombieState): void {
  const rng = createRng(state.rngState);
  const chanceRoll = rng.next();
  let dropId: ItemId | null = null;

  if (zombie.kind === 'walker' || zombie.kind === 'runner') {
    if (chanceRoll < 0.28) {
      const r = rng.next();
      if (r < 0.5) dropId = 'minerio_comum';
      else if (r < 0.8) dropId = 'peca_arma';
      else dropId = 'kit_medico';
    }
  } else if (zombie.kind === 'brute' || zombie.kind === 'spitter') {
    if (chanceRoll < 0.55) {
      const r = rng.next();
      if (r < 0.45) dropId = 'minerio_incomum';
      else if (r < 0.75) dropId = 'minerio_raro';
      else dropId = 'adrenalina';
    }
  } else if (zombie.kind === 'anchored_mutant') {
    if (chanceRoll < 0.85) {
      const r = rng.next();
      if (r < 0.5) dropId = 'minerio_raro';
      else if (r < 0.88) dropId = 'minerio_super_raro';
      else dropId = 'minerio_ultra_raro';
    }
  }

  state.rngState = rng.getState();
  if (!dropId) return;

  const id = `loot_drop_${state.nextEntityId++}`;
  state.loot.push({
    id,
    pos: { x: zombie.pos.x, y: zombie.pos.y },
    item: createItem(dropId, `it_${id}`, 1, 1),
    collected: false,
  });
  pushEvent(state, 'loot', `DROP: ${ITEM_CATALOG[dropId].name}`, zombie.pos, '#ffd54f', 1.4);
}

function recordKill(state: GameState, survivorId: string, zombie: ZombieState, role: 'meleeDps' | 'rangedDps' | 'healCc'): void {
  const s = state.survivors.find((sv) => sv.id === survivorId);
  state.metrics.totalKills += 1;
  state.metrics.killsBySurvivor[survivorId] =
    (state.metrics.killsBySurvivor[survivorId] ?? 0) + 1;
  if (s) {
    s.roleScore[role] += zombie.scoreValue;
    state.metrics.scoreEarnedThisIssue[survivorId] =
      (state.metrics.scoreEarnedThisIssue[survivorId] ?? 0) + zombie.scoreValue;
    s.money += 8 * state.riskMultiplier;
  }
  maybeSpawnZombieDrop(state, zombie);
  emitSound(state, 'zombie_death', zombie.pos, 0.9);
  pushEvent(state, 'onomatopoeia', zombie.kind === 'brute' ? 'KABOOM!' : 'POW!', zombie.pos, '#ffeb3b', 0.9, 1.15);
}

function bumpMastery(survivor: SurvivorState, weaponId: string, amount: number): void {
  survivor.weaponMastery[weaponId] = (survivor.weaponMastery[weaponId] ?? 0) + amount;
}

function handleUseAbility(
  state: GameState,
  survivorId: string,
  ability: AbilityId,
  targetWorld?: Vec2,
): void {
  const s = state.survivors.find((sv) => sv.id === survivorId);
  if (!s || !s.alive) return;
  const ab = s.abilities[ability];
  if (!ab.unlocked || ab.cooldown > 0) return;

  const target = targetWorld ?? {
    x: s.pos.x + s.facing.x * 110,
    y: s.pos.y + s.facing.y * 110,
  };

  if (ability === 'black_hole') {
    const level = Math.max(1, ab.level);
    state.blackHoles.push({
      id: `bh_${state.nextEntityId++}`,
      ownerId: s.id,
      pos: { ...target },
      level,
      radius: 115 + level * 22,
      pullStrength: 68 + level * 26,
      damagePerSec: 12 + level * 7,
      ttl: 4.5 + level * 0.4,
      maxTtl: 4.5 + level * 0.4,
    });
    ab.cooldown = ab.maxCooldown;
    state.metrics.blackHoleCasts += 1;
    emitSound(state, 'black_hole_cast', target, 0.9);
    pushEvent(state, 'onomatopoeia', 'VOOOOSH!', target, '#b388ff', 1.4, 1.3);
    return;
  }

  if (ability === 'magnetic_boots') {
    ab.active = true;
    ab.cooldown = ab.maxCooldown;
    emitSound(state, 'boot_on', s.pos, 0.85);
    pushEvent(state, 'onomatopoeia', 'CLANK!', s.pos, '#80d8ff', 1.1, 1.2);
    return;
  }

  if (ability === 'druid_heal_thorns') {
    const level = Math.max(1, ab.level);
    const hasBoth = s.equipped.cloak?.id === 'capa_mago' && s.equipped.ring?.id === 'anel_magia';
    const amp = hasBoth ? 1.35 : 1;
    state.thornZones.push({
      id: `tz_${state.nextEntityId++}`,
      ownerId: s.id,
      pos: { ...target },
      level,
      radius: (85 + level * 16) * (hasBoth ? 1.15 : 1),
      slowFactor: Math.min(0.65, 0.3 + level * 0.06),
      damagePerSec: (10 + level * 5) * amp,
      healPerSec: (12 + level * 6) * amp,
      ttl: 5 + level * 0.5,
      maxTtl: 5 + level * 0.5,
    });
    ab.cooldown = ab.maxCooldown;
    emitSound(state, 'magic_heal_thorns', target, 0.85);
    pushEvent(state, 'onomatopoeia', 'SPROUT!', target, '#69f0ae', 1.2, 1.2);
    return;
  }

  if (ability === 'deploy_turret') {
    const level = Math.max(1, ab.level);
    state.turrets.push({
      id: `tur_${state.nextEntityId++}`,
      ownerId: s.id,
      pos: { x: s.pos.x + s.facing.x * 26, y: s.pos.y + s.facing.y * 26 },
      level,
      hp: 80 + level * 30,
      maxHp: 80 + level * 30,
      range: 200 + level * 25,
      damage: 14 + level * 6,
      fireRate: 1.4 + level * 0.3,
      cooldown: 0.2,
    });
    ab.cooldown = ab.maxCooldown;
    emitSound(state, 'machine_on', s.pos, 0.85);
    pushEvent(state, 'system', 'TORRETA ATIVA!', s.pos, '#ffd54f', 1.3);
    return;
  }

  if (ability === 'deploy_extractor') {
    const level = Math.max(1, ab.level);
    state.extractors.push({
      id: `ext_${state.nextEntityId++}`,
      ownerId: s.id,
      pos: { x: s.pos.x + s.facing.x * 24, y: s.pos.y + s.facing.y * 24 },
      level,
      hp: 70 + level * 25,
      maxHp: 70 + level * 25,
      oreRarity: level >= 4 ? 'raro' : level >= 2 ? 'incomum' : 'comum',
      cycleTimer: 4,
      incomePerCycle: 18 + level * 12,
    });
    ab.cooldown = ab.maxCooldown;
    emitSound(state, 'machine_on', s.pos, 0.85);
    pushEvent(state, 'system', 'EXTRATOR ATIVO!', s.pos, '#4caf50', 1.3);
  }
}

function applyActionInPlace(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'useAbility':
      handleUseAbility(state, action.survivorId, action.ability, action.targetWorld);
      return state;
    case 'transferItem':
      return transferItem(state, action.fromId, action.toId, action.itemUid);
    case 'equipOrUseItem':
      return equipOrUseItem(state, action.survivorId, action.itemUid);
    case 'craft_recipe':
      return craftRecipe(state, action.survivorId, action.recipeId);
    case 'use_consumable':
      return useConsumable(state, action.survivorId, action.itemUid);
    case 'customize_player':
      return applyPlayerCustomization(state, {
        name: action.name,
        appearance: action.appearance,
        background: action.background,
      });
    case 'buyUpgrade':
      return buyUpgrade(state, action.survivorId, action.target);
    case 'startNight':
      if (state.phase === 'day') {
        beginNight(state);
      }
      return state;
    case 'chooseExtract': {
      if (state.phase === 'intermission' || state.phase === 'day') {
        const totalMoney = state.survivors.reduce((acc, sv) => acc + sv.money, 0);
        state.bankTotal += Math.round(totalMoney * state.riskMultiplier);
        state.phase = 'extracted';
        state.lastIssueSummary = buildIssueSummary(state, true);
      }
      return state;
    }
    case 'chooseNextPage': {
      if (state.phase === 'intermission') {
        const nextEdition = state.editionNumber + 1;
        const mapResult = createNeighborhoodMap(nextEdition, state.rngState);
        state.editionNumber = nextEdition;
        state.riskMultiplier = action.multiplier;
        state.rngState = mapResult.rngState;
        state.map = mapResult.map;
        state.loot = mapResult.loot;
        state.oreNodes = mapResult.oreNodes;
        state.zombies = [];
        state.blackHoles = [];
        state.thornZones = [];
        state.projectiles = [];
        state.turrets = [];
        state.extractors = [];
        state.phase = 'day';
        state.phaseTimer = DAY_DURATION;
        state.lastDirectorPlan = null;
        state.nightSpawnRemaining = 0;
        state.nightSpawnTimer = 0;
        spawnDayResidentZombies(state);
        state.baseHp = Math.min(state.baseMaxHp, state.baseHp + 90);
        for (let i = 0; i < state.survivors.length; i++) {
          const s = state.survivors[i];
          s.alive = true;
          s.hp = Math.min(s.maxHp, Math.round(s.hp + s.maxHp * 0.55));
          s.pos = {
            x: state.map.basePos.x + (i === 0 ? -42 : 42),
            y: state.map.basePos.y + 18,
          };
          s.vel = { x: 0, y: 0 };
          for (const key of Object.keys(s.abilities) as AbilityId[]) {
            s.abilities[key].cooldown = 0;
            s.abilities[key].active = false;
          }
          s.roleScore = { frontline: 0, meleeDps: 0, rangedDps: 0, healCc: 0 };
          state.metrics.damageDealtBySurvivor[s.id] = 0;
          state.metrics.healingDoneBySurvivor[s.id] = 0;
          state.metrics.killsBySurvivor[s.id] = 0;
          state.metrics.scoreEarnedThisIssue[s.id] = 0;
        }
        state.metrics.friendlyPullIncidents = 0;
        emitSound(state, 'page_flip', state.map.basePos, 0.85);
        pushEvent(
          state,
          'system',
          `EDIÇÃO #${nextEdition} (${action.multiplier}x RISCO)!`,
          state.map.basePos,
          '#ffd54f',
          2.6,
          1.25,
        );
      }
      return state;
    }
    case 'restart':
      return createInitialState(state.seed, 1);
    default:
      return state;
  }
}

export function applyAction(state: GameState, action: GameAction): GameState {
  if (action.type === 'restart') {
    return createInitialState(state.seed, 1);
  }
  const next = cloneState(state);
  return applyActionInPlace(next, action);
}

function handleSurvivorAttack(state: GameState, s: SurvivorState, aimWorld: Vec2): void {
  if (!s.alive || s.attackCooldown > 0) return;

  const weapon = s.equipped.weapon;
  const dx = aimWorld.x - s.pos.x;
  const dy = aimWorld.y - s.pos.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const dir = len > 1e-4 ? { x: dx / len, y: dy / len } : s.facing;
  s.facing = dir;

  if (weapon?.id === 'm4a4') {
    const mastery = s.weaponMastery.m4a4 ?? 0;
    const crouchBonus = s.stance === 'crouch' ? 1.15 : 1;
    const dmg = (16 + s.stats.strength * 2 + Math.min(24, mastery * 1.2)) * crouchBonus;
    const speed = 460;
    state.projectiles.push({
      id: `proj_${state.nextEntityId++}`,
      ownerId: s.id,
      pos: { x: s.pos.x + dir.x * 16, y: s.pos.y + dir.y * 16 },
      vel: { x: dir.x * speed, y: dir.y * speed },
      damage: dmg,
      fromTurret: false,
      fromZombie: false,
      ttl: 1.2,
      color: '#ffeb3b',
    });
    s.attackCooldown = Math.max(0.11, 0.24 - Math.min(0.1, mastery * 0.004));
    bumpMastery(s, 'm4a4', 0.25);
    emitSound(state, 'weapon_m4a4', s.pos, 0.9);
    return;
  }

  // Melee (Espada Longa or basic punch)
  const isSword = weapon?.id === 'espada_longa';
  emitSound(state, isSword ? 'weapon_espada_longa' : 'weapon_unarmed', s.pos, 0.85);
  const mastery = isSword ? (s.weaponMastery.espada_longa ?? 0) : 0;
  const range = isSword ? 68 : 44;
  const dmg = isSword
    ? 24 + s.stats.strength * 4 + Math.min(30, mastery * 1.8)
    : 12 + s.stats.strength * 2;
  s.attackCooldown = isSword ? Math.max(0.24, 0.44 - Math.min(0.15, mastery * 0.006)) : 0.48;

  let hitAny = false;
  for (let i = state.zombies.length - 1; i >= 0; i--) {
    const z = state.zombies[i];
    const zdx = z.pos.x - s.pos.x;
    const zdy = z.pos.y - s.pos.y;
    const d = Math.sqrt(zdx * zdx + zdy * zdy);
    if (d <= range + z.radius) {
      z.hp -= dmg;
      hitAny = true;
      recordDamage(state, s.id, dmg, 'meleeDps');
      emitSound(state, 'zombie_hit', z.pos, 0.75);
      pushEvent(state, 'damage', `-${Math.round(dmg)}`, z.pos, '#ff8a65', 0.7);
      if (z.hp <= 0) {
        recordKill(state, s.id, z, 'meleeDps');
        if (isSword) bumpMastery(s, 'espada_longa', 1);
        state.zombies.splice(i, 1);
      } else if (isSword) {
        bumpMastery(s, 'espada_longa', 0.5);
      }
    }
  }
  if (hitAny && isSword) {
    pushEvent(state, 'onomatopoeia', 'SLASH!', { x: s.pos.x + dir.x * 24, y: s.pos.y + dir.y * 24 }, '#e0f7fa', 0.7);
  }
}

function handleSurvivorInteract(state: GameState, s: SurvivorState): void {
  if (!s.alive) return;

  // Pick up nearest uncollected loot
  for (const l of state.loot) {
    if (l.collected) continue;
    const dx = l.pos.x - s.pos.x;
    const dy = l.pos.y - s.pos.y;
    if (dx * dx + dy * dy <= 52 * 52) {
      if (!canAddItemToInventory(s, l.item.id)) {
        emitSound(state, 'alert', s.pos, 0.55);
        pushEvent(
          state,
          'system',
          `MOCHILA CHEIA! (${s.inventory.length}/${s.maxInventorySlots})`,
          s.pos,
          '#ff5252',
          1.4,
        );
        return;
      }
      l.collected = true;
      addItemToInventory(s, { ...l.item });
      state.metrics.lootCollected += 1;
      emitSound(state, 'loot_pickup', l.pos, 0.8);
      pushEvent(state, 'loot', `+ ${l.item.name}`, l.pos, '#ffd54f', 1.4);
      syncEmergentAbilities(s);
      return;
    }
  }

  // Mine nearest ore node
  for (const o of state.oreNodes) {
    if (o.depleted) continue;
    const dx = o.pos.x - s.pos.x;
    const dy = o.pos.y - s.pos.y;
    if (dx * dx + dy * dy <= 58 * 58) {
      const power = 18 + s.stats.strength * 4;
      o.hp -= power;
      emitSound(state, 'mine_hit', o.pos, 0.85);
      pushEvent(state, 'onomatopoeia', 'CLINK!', o.pos, '#cfd8dc', 0.6);
      if (o.hp <= 0) {
        o.hp = 0;
        o.depleted = true;
        state.metrics.oresMined += 1;
        s.money += o.value;
        const oreItemId = `minerio_${o.rarity}` as const;
        const oreItem = {
          uid: `it_${state.nextEntityId++}`,
          id: oreItemId,
          name: ITEM_CATALOG[oreItemId].name,
          quantity: 1,
          level: 1,
          rarity: o.rarity,
          category: 'ore' as const,
          description: ITEM_CATALOG[oreItemId].description,
        };
        if (canAddItemToInventory(s, oreItemId)) {
          addItemToInventory(s, oreItem);
          pushEvent(state, 'loot', `+$${o.value}`, o.pos, '#ffd54f', 1.4);
        } else {
          state.loot.push({
            id: `loot_ore_${state.nextEntityId++}`,
            pos: { ...o.pos },
            item: oreItem,
            collected: false,
          });
          pushEvent(state, 'system', `+$${o.value} (minério no chão)`, o.pos, '#ffb74d', 1.4);
        }
      }
      return;
    }
  }
}

function spawnZombieFromPlan(state: GameState, plan: DirectorPlan): void {
  const rng = createRng(state.rngState);
  const edge = rng.nextInt(0, 3);
  const tileSize = state.map.tileSize;
  const maxPx = state.map.width * tileSize - 64;
  let x = 64;
  let y = 64;
  if (edge === 0) {
    x = rng.nextInt(64, maxPx);
    y = 64;
  } else if (edge === 1) {
    x = maxPx;
    y = rng.nextInt(64, maxPx);
  } else if (edge === 2) {
    x = rng.nextInt(64, maxPx);
    y = maxPx;
  } else {
    x = 64;
    y = rng.nextInt(64, maxPx);
  }

  // Pick kind weighted by director composition
  const pool: ZombieKind[] = [];
  for (const kind of Object.keys(plan.composition) as ZombieKind[]) {
    const count = Math.max(0, Math.round(plan.composition[kind] ?? 0));
    for (let i = 0; i < count; i++) pool.push(kind);
  }
  const kind: ZombieKind = pool.length > 0 ? rng.pick(pool) : 'walker';
  state.rngState = rng.getState();

  const tpl = ZOMBIE_TEMPLATES[kind];
  const scale = 1 + (state.editionNumber - 1) * 0.22;
  state.zombies.push({
    id: `zom_${state.nextEntityId++}`,
    kind,
    pos: { x, y },
    vel: { x: 0, y: 0 },
    hp: Math.round(tpl.hp * scale),
    maxHp: Math.round(tpl.hp * scale),
    speed: tpl.speed,
    damage: Math.round(tpl.damage * scale),
    radius: tpl.radius,
    slowTimer: 0,
    attackCooldown: 0,
    xpValue: tpl.xp,
    scoreValue: tpl.score,
    color: tpl.color,
  });
}

function applySurvivorInput(state: GameState, s: SurvivorState, input: PlayerInput, dt: number): void {
  if (!s.alive) return;

  let speedMult = 1.0;
  if (!s.isBot) {
    const prevStance = s.stance;
    let nextStance: MovementStance = 'normal';
    if (input.crouch) {
      nextStance = 'crouch';
      speedMult = 0.5;
      s.noiseRadius = 65;
    } else if (input.stealth) {
      nextStance = 'stealth';
      speedMult = 0.62;
      s.noiseRadius = 50;
    } else {
      nextStance = 'normal';
      speedMult = 1.0;
      s.noiseRadius = 200;
    }
    s.stance = nextStance;
    if ((prevStance === 'crouch') !== (nextStance === 'crouch')) {
      emitSound(state, 'crouch_toggle', s.pos, 0.5);
    }
  }

  const moveLen = Math.sqrt(input.move.x * input.move.x + input.move.y * input.move.y);
  const mx = moveLen > 1e-4 ? input.move.x / Math.max(1, moveLen) : 0;
  const my = moveLen > 1e-4 ? input.move.y / Math.max(1, moveLen) : 0;

  const adrenalineMult = s.speedBuffTimer > 0 ? 1.35 : 1.0;
  const prevPos = s.pos;
  s.vel = {
    x: mx * s.baseSpeed * speedMult * adrenalineMult,
    y: my * s.baseSpeed * speedMult * adrenalineMult,
  };
  s.pos = resolveMapCollision(
    state.map,
    { x: s.pos.x + s.vel.x * dt, y: s.pos.y + s.vel.y * dt },
    SURVIVOR_RADIUS,
  );

  if (!s.isBot) {
    const movedDist = Math.hypot(s.pos.x - prevPos.x, s.pos.y - prevPos.y);
    if (movedDist > 0) {
      s.stepDistanceAcc += movedDist;
      if (s.stepDistanceAcc >= 44) {
        s.stepDistanceAcc -= 44;
        if (s.stance !== 'stealth') {
          const tileCoord = worldToTile(s.pos, state.map.tileSize);
          const tile = state.map.tiles[tileCoord.y]?.[tileCoord.x];
          const cue: SoundCueId =
            tile === 'street' || tile === 'base'
              ? 'step_street'
              : tile === 'floor' || tile === 'door'
                ? 'step_floor'
                : 'step_grass';
          const volume = s.stance === 'crouch' ? 0.32 : 0.85;
          emitSound(state, cue, s.pos, volume);
        }
      }
    }
  }

  const adx = input.aimWorld.x - s.pos.x;
  const ady = input.aimWorld.y - s.pos.y;
  const alen = Math.sqrt(adx * adx + ady * ady);
  if (alen > 1e-4) {
    s.facing = { x: adx / alen, y: ady / alen };
  } else if (moveLen > 1e-4) {
    s.facing = { x: mx, y: my };
  }

  if (input.interact) {
    handleSurvivorInteract(state, s);
  }
  if (input.primaryAttack) {
    handleSurvivorAttack(state, s, input.aimWorld);
  }
}

export function stepSimulation(
  inputState: GameState,
  input: PlayerInput,
  dt: number,
  directorPlan?: DirectorPlan | null,
): GameState {
  const clampedDt = Math.min(Math.max(dt, 0), 0.1);

  // Fast path if restart action is sent
  if (input.actions.some((a) => a.type === 'restart')) {
    return createInitialState(inputState.seed, 1);
  }

  const state = cloneState(inputState);

  // Process player-queued actions
  for (const action of input.actions) {
    applyActionInPlace(state, action);
  }

  if (state.phase === 'intermission' || state.phase === 'extracted' || state.phase === 'gameover') {
    // Only tick down floating events for polish
    for (let i = state.events.length - 1; i >= 0; i--) {
      state.events[i].ttl -= clampedDt;
      if (state.events[i].ttl <= 0) state.events.splice(i, 1);
    }
    return state;
  }

  state.tick += 1;
  state.time += clampedDt;

  // Cooldowns, speed buffs & magnetic boots active window
  for (const s of state.survivors) {
    s.attackCooldown = Math.max(0, s.attackCooldown - clampedDt);
    s.speedBuffTimer = Math.max(0, s.speedBuffTimer - clampedDt);
    for (const key of Object.keys(s.abilities) as AbilityId[]) {
      const ab = s.abilities[key];
      ab.cooldown = Math.max(0, ab.cooldown - clampedDt);
      if (key === 'magnetic_boots' && ab.active && ab.cooldown <= ab.maxCooldown - BOOTS_ACTIVE_DURATION) {
        ab.active = false;
        emitSound(state, 'boot_off', s.pos, 0.75);
      }
    }
  }

  // Player controls
  const player = state.survivors.find((s) => !s.isBot);
  if (player) {
    applySurvivorInput(state, player, input, clampedDt);
  }

  // Ally AI controls
  for (const bot of state.survivors) {
    if (!bot.isBot) continue;
    const botInput = computeAllyInput(state, bot);
    for (const act of botInput.actions) {
      applyActionInPlace(state, act);
    }
    applySurvivorInput(state, bot, botInput, clampedDt);
  }

  // Day timer -> Night transition
  if (state.phase === 'day') {
    state.phaseTimer -= clampedDt;
    if (state.phaseTimer <= 0) {
      beginNight(state, directorPlan);
    }
  }

  // Night spawning
  if (state.phase === 'night' && state.nightSpawnRemaining > 0) {
    const plan = directorPlan ?? state.lastDirectorPlan ?? defaultDirectorPlan(state.editionNumber);
    state.lastDirectorPlan = plan;
    state.nightSpawnTimer -= clampedDt;
    if (state.nightSpawnTimer <= 0) {
      spawnZombieFromPlan(state, plan);
      state.nightSpawnRemaining -= 1;
      state.nightSpawnTimer = Math.max(0.25, plan.spawnInterval);
    }
  }

  // Black Holes physics (pulls zombies AND survivors!)
  for (let i = state.blackHoles.length - 1; i >= 0; i--) {
    const bh = state.blackHoles[i];
    bh.ttl -= clampedDt;

    for (const z of state.zombies) {
      const pull = computeBlackHolePull(
        z.pos,
        z.radius,
        bh,
        z.kind === 'anchored_mutant',
        z.kind === 'anchored_mutant' ? 2 : 0,
      );
      if (pull.netPull > 0) {
        z.pos = resolveMapCollision(
          state.map,
          { x: z.pos.x + pull.delta.x * clampedDt, y: z.pos.y + pull.delta.y * clampedDt },
          z.radius,
        );
      }
      if (
        (z.pos.x - bh.pos.x) ** 2 + (z.pos.y - bh.pos.y) ** 2 < bh.radius * bh.radius
      ) {
        const dmg = bh.damagePerSec * clampedDt;
        z.hp -= dmg;
        recordDamage(state, bh.ownerId, dmg, 'healCc');
      }
    }

    for (let zi = state.zombies.length - 1; zi >= 0; zi--) {
      if (state.zombies[zi].hp <= 0) {
        emitSound(state, 'zombie_hit', state.zombies[zi].pos, 0.7);
        recordKill(state, bh.ownerId, state.zombies[zi], 'healCc');
        state.zombies.splice(zi, 1);
      }
    }

    for (const s of state.survivors) {
      if (!s.alive) continue;
      const bootsActive = s.abilities.magnetic_boots.active;
      const bootsLevel = Math.max(
        s.abilities.magnetic_boots.level,
        s.equipped.boots?.level ?? 0,
      );
      const pull = computeBlackHolePull(s.pos, SURVIVOR_RADIUS, bh, bootsActive, bootsLevel);
      if (pull.savedByBoots) {
        state.metrics.bootAnchorsSaved += 1;
      } else if (pull.netPull > 0) {
        s.pos = resolveMapCollision(
          state.map,
          { x: s.pos.x + pull.delta.x * clampedDt, y: s.pos.y + pull.delta.y * clampedDt },
          SURVIVOR_RADIUS,
        );
        if (s.id !== bh.ownerId) {
          if (state.tick % 30 === 0) {
            state.metrics.friendlyPullIncidents += 1;
            pushEvent(
              state,
              'black_hole_friendly_pull',
              pull.wasDraggedDespiteBoots ? 'BOTA NÃO SEGUROU!' : 'PUXADO!',
              s.pos,
              '#ea80fc',
              1.1,
              1.1,
            );
          }
        }
      }
    }

    if (bh.ttl <= 0) {
      state.blackHoles.splice(i, 1);
    }
  }

  // Thorn Zones (heal allies + slow/damage zombies)
  for (let i = state.thornZones.length - 1; i >= 0; i--) {
    const tz = state.thornZones[i];
    tz.ttl -= clampedDt;
    const rSq = tz.radius * tz.radius;

    for (const s of state.survivors) {
      if (!s.alive || s.hp >= s.maxHp) continue;
      if ((s.pos.x - tz.pos.x) ** 2 + (s.pos.y - tz.pos.y) ** 2 <= rSq) {
        const heal = Math.min(s.maxHp - s.hp, tz.healPerSec * clampedDt);
        s.hp += heal;
        state.metrics.healingDoneBySurvivor[tz.ownerId] =
          (state.metrics.healingDoneBySurvivor[tz.ownerId] ?? 0) + heal;
        const owner = state.survivors.find((sv) => sv.id === tz.ownerId);
        if (owner) owner.roleScore.healCc += heal * 1.1;
      }
    }

    for (let zi = state.zombies.length - 1; zi >= 0; zi--) {
      const z = state.zombies[zi];
      if ((z.pos.x - tz.pos.x) ** 2 + (z.pos.y - tz.pos.y) ** 2 <= rSq) {
        z.slowTimer = Math.max(z.slowTimer, 0.4);
        const dmg = tz.damagePerSec * clampedDt;
        z.hp -= dmg;
        recordDamage(state, tz.ownerId, dmg, 'healCc');
        if (z.hp <= 0) {
          emitSound(state, 'zombie_hit', z.pos, 0.65);
          recordKill(state, tz.ownerId, z, 'healCc');
          state.zombies.splice(zi, 1);
        }
      }
    }

    if (tz.ttl <= 0) {
      state.thornZones.splice(i, 1);
    }
  }

  // Turrets
  for (let i = state.turrets.length - 1; i >= 0; i--) {
    const t = state.turrets[i];
    if (t.hp <= 0) {
      emitSound(state, 'machine_off', t.pos, 0.85);
      state.turrets.splice(i, 1);
      continue;
    }
    t.cooldown -= clampedDt;
    if (t.cooldown > 0) continue;
    let target: ZombieState | null = null;
    let bestSq = t.range * t.range;
    for (const z of state.zombies) {
      const d = (z.pos.x - t.pos.x) ** 2 + (z.pos.y - t.pos.y) ** 2;
      if (d < bestSq) {
        bestSq = d;
        target = z;
      }
    }
    if (target) {
      const dx = target.pos.x - t.pos.x;
      const dy = target.pos.y - t.pos.y;
      const len = Math.max(1e-4, Math.sqrt(dx * dx + dy * dy));
      state.projectiles.push({
        id: `proj_${state.nextEntityId++}`,
        ownerId: t.ownerId,
        pos: { ...t.pos },
        vel: { x: (dx / len) * 420, y: (dy / len) * 420 },
        damage: t.damage,
        fromTurret: true,
        fromZombie: false,
        ttl: 1.0,
        color: '#ffb74d',
      });
      emitSound(state, 'turret_shot', t.pos, 0.75);
      t.cooldown = 1 / t.fireRate;
    }
  }

  // Extractors generate passive money
  for (let i = state.extractors.length - 1; i >= 0; i--) {
    const ex = state.extractors[i];
    if (ex.hp <= 0) {
      emitSound(state, 'machine_off', ex.pos, 0.85);
      state.extractors.splice(i, 1);
      continue;
    }
    ex.cycleTimer -= clampedDt;
    if (ex.cycleTimer <= 0) {
      ex.cycleTimer = 4;
      const owner = state.survivors.find((sv) => sv.id === ex.ownerId);
      if (owner) {
        owner.money += ex.incomePerCycle;
        pushEvent(state, 'loot', `+$${ex.incomePerCycle}`, ex.pos, '#69f0ae', 1.1);
      }
    }
  }

  // Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.pos.x += p.vel.x * clampedDt;
    p.pos.y += p.vel.y * clampedDt;
    p.ttl -= clampedDt;

    let hit = false;
    if (p.fromZombie) {
      for (const s of state.survivors) {
        if (!s.alive) continue;
        if ((p.pos.x - s.pos.x) ** 2 + (p.pos.y - s.pos.y) ** 2 <= (SURVIVOR_RADIUS + 4) ** 2) {
          s.hp -= p.damage;
          s.roleScore.frontline += p.damage * 0.4;
          hit = true;
          if (s.hp <= 0) {
            s.hp = 0;
            s.alive = false;
          }
          break;
        }
      }
    } else {
      for (let zi = state.zombies.length - 1; zi >= 0; zi--) {
        const z = state.zombies[zi];
        if ((p.pos.x - z.pos.x) ** 2 + (p.pos.y - z.pos.y) ** 2 <= (z.radius + 5) ** 2) {
          z.hp -= p.damage;
          recordDamage(state, p.ownerId, p.damage, 'rangedDps');
          const owner = state.survivors.find((sv) => sv.id === p.ownerId);
          if (owner && !p.fromTurret && owner.equipped.weapon?.id === 'm4a4') {
            bumpMastery(owner, 'm4a4', z.hp <= 0 ? 1 : 0.4);
          }
          emitSound(state, 'zombie_hit', z.pos, 0.7);
          pushEvent(state, 'damage', `-${Math.round(p.damage)}`, z.pos, '#fff176', 0.6);
          if (z.hp <= 0) {
            recordKill(state, p.ownerId, z, 'rangedDps');
            state.zombies.splice(zi, 1);
          }
          hit = true;
          break;
        }
      }
    }

    if (hit || p.ttl <= 0) {
      state.projectiles.splice(i, 1);
    }
  }

  // Zombies AI
  for (const z of state.zombies) {
    z.slowTimer = Math.max(0, z.slowTimer - clampedDt);
    z.attackCooldown = Math.max(0, z.attackCooldown - clampedDt);

    let targetSurvivor: SurvivorState | null = null;
    let bestDistSq = Infinity;
    const isDay = state.phase === 'day';
    for (const s of state.survivors) {
      if (!s.alive) continue;
      const dSq = (s.pos.x - z.pos.x) ** 2 + (s.pos.y - z.pos.y) ** 2;
      const maxDetect = isDay
        ? Math.max(DAY_RESIDENT_VISION_RADIUS, s.noiseRadius)
        : Math.max(s.noiseRadius, 110);
      if (dSq <= maxDetect * maxDetect && dSq < bestDistSq) {
        bestDistSq = dSq;
        targetSurvivor = s;
      }
    }

    if (isDay && !targetSurvivor) {
      continue;
    }

    const baseDistSq = (state.map.basePos.x - z.pos.x) ** 2 + (state.map.basePos.y - z.pos.y) ** 2;
    const attackBase = !isDay && (!targetSurvivor || baseDistSq < bestDistSq * 0.65);
    const targetPos = attackBase ? state.map.basePos : targetSurvivor!.pos;

    const dx = targetPos.x - z.pos.x;
    const dy = targetPos.y - z.pos.y;
    const dist = Math.max(1e-4, Math.sqrt(dx * dx + dy * dy));
    const speed = z.speed * (z.slowTimer > 0 ? 0.52 : 1);

    const stopDist = z.kind === 'spitter' ? 140 : z.radius + (attackBase ? 26 : SURVIVOR_RADIUS + 2);
    if (dist > stopDist) {
      z.pos = resolveMapCollision(
        state.map,
        { x: z.pos.x + (dx / dist) * speed * clampedDt, y: z.pos.y + (dy / dist) * speed * clampedDt },
        z.radius,
      );
    } else if (z.attackCooldown <= 0) {
      if (z.kind === 'spitter' && !attackBase) {
        state.projectiles.push({
          id: `proj_${state.nextEntityId++}`,
          ownerId: z.id,
          pos: { ...z.pos },
          vel: { x: (dx / dist) * 240, y: (dy / dist) * 240 },
          damage: z.damage,
          fromTurret: false,
          fromZombie: true,
          ttl: 1.5,
          color: '#76ff03',
        });
        emitSound(state, 'zombie_spit', z.pos, 0.8);
      } else if (attackBase) {
        state.baseHp = Math.max(0, state.baseHp - z.damage);
        emitSound(state, 'zombie_attack', z.pos, 0.8);
      } else if (targetSurvivor) {
        targetSurvivor.hp -= z.damage;
        targetSurvivor.roleScore.frontline += z.damage * 0.5;
        emitSound(state, 'zombie_attack', z.pos, 0.8);
        if (targetSurvivor.hp <= 0) {
          targetSurvivor.hp = 0;
          targetSurvivor.alive = false;
        }
      }
      z.attackCooldown = 1.0;
    }
  }

  // Check gameover
  const allDead = state.survivors.every((s) => !s.alive);
  if (allDead || state.baseHp <= 0) {
    state.phase = 'gameover';
    state.gameOverReason = state.baseHp <= 0 ? 'A base foi destruída!' : 'Todos os sobreviventes caíram!';
    state.lastIssueSummary = buildIssueSummary(state, false);
    return state;
  }

  // Check night clear -> Intermission
  if (state.phase === 'night' && state.nightSpawnRemaining === 0 && state.zombies.length === 0) {
    const moneyEarned = awardIntermissionMoney(state);
    state.lastIssueSummary = buildIssueSummary(state, false, moneyEarned);
    state.phase = 'intermission';
    emitSound(state, 'page_flip', state.map.basePos, 0.85);
    pushEvent(
      state,
      'system',
      `EDIÇÃO #${state.editionNumber} CONCLUÍDA!`,
      state.map.basePos,
      '#69f0ae',
      3.0,
      1.3,
    );
  }

  // Floating events TTL
  for (let i = state.events.length - 1; i >= 0; i--) {
    state.events[i].ttl -= clampedDt;
    if (state.events[i].ttl <= 0) state.events.splice(i, 1);
  }

  return state;
}
