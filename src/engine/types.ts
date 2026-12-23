// Frozen deterministic engine contracts for Issue Zero.
// PURE TYPES & DATA ONLY: zero imports of DOM, Canvas, WebAudio, or window.

export interface Vec2 {
  x: number;
  y: number;
}

export type MovementStance = 'normal' | 'stealth' | 'crouch';

export type SoundCueId =
  | 'weapon_unarmed'
  | 'weapon_m4a4'
  | 'weapon_espada_longa'
  | 'step_street'
  | 'step_grass'
  | 'step_floor'
  | 'crouch_toggle'
  | 'black_hole_cast'
  | 'boot_on'
  | 'boot_off'
  | 'magic_cloak_equip'
  | 'magic_heal_thorns'
  | 'book_study'
  | 'machine_on'
  | 'machine_off'
  | 'turret_shot'
  | 'zombie_hit'
  | 'zombie_death'
  | 'zombie_spit'
  | 'zombie_attack'
  | 'mine_hit'
  | 'loot_pickup'
  | 'page_flip'
  | 'alert';

export interface SoundEvent {
  id: number;
  cue: SoundCueId;
  pos: Vec2;
  volume?: number;
}

export type TileType =
  | 'street'
  | 'grass'
  | 'floor'
  | 'wall'
  | 'door'
  | 'base'
  | 'ore';

export type OreRarity =
  | 'comum'
  | 'incomum'
  | 'raro'
  | 'super_raro'
  | 'ultra_raro';

export interface BuildingDef {
  id: string;
  name: string;
  bounds: { x: number; y: number; w: number; h: number };
  roofColor: string;
  doorTile: Vec2;
  interiorLootSpawned: boolean;
}

export type ItemId =
  | 'livro_fisica_1'
  | 'manual_engenharia_1'
  | 'capa_mago'
  | 'anel_magia'
  | 'm4a4'
  | 'espada_longa'
  | 'bota_magnetica'
  | 'peca_arma'
  | 'kit_medico'
  | 'adrenalina'
  | 'minerio_comum'
  | 'minerio_incomum'
  | 'minerio_raro'
  | 'minerio_super_raro'
  | 'minerio_ultra_raro';

export type ItemCategory =
  | 'book'
  | 'weapon'
  | 'cloak'
  | 'ring'
  | 'boots'
  | 'material'
  | 'ore'
  | 'consumable';

export type VocationId = 'fisico' | 'engenheiro' | 'arcanista' | 'vanguarda';

export type BackgroundId = 'civil' | 'paramedico' | 'mecanico' | 'cientista' | 'vigia';

export interface SurvivorAppearance {
  skinColor: string;
  hairColor: string;
  jacketColor: string;
  pantsColor: string;
  packColor: string;
}

export type CraftingRecipeId =
  | 'craft_kit_medico'
  | 'craft_adrenalina'
  | 'craft_upgrade_weapon'
  | 'craft_m4a4'
  | 'craft_bota_magnetica'
  | 'craft_nucleo_obra_prima';

export interface CraftingRecipeIngredient {
  itemId: ItemId;
  quantity: number;
}

export interface CraftingRecipe {
  id: CraftingRecipeId;
  name: string;
  description: string;
  ingredients: CraftingRecipeIngredient[];
  moneyCost: number;
  resultItemId?: ItemId;
  resultQuantity?: number;
  upgradesEquippedWeapon?: boolean;
  resultRarity: OreRarity;
}

export interface ItemInstance {
  uid: string;
  id: ItemId;
  name: string;
  quantity: number;
  level: number;
  rarity: OreRarity;
  category: ItemCategory;
  description: string;
}

export type AbilityId =
  | 'black_hole'
  | 'magnetic_boots'
  | 'druid_heal_thorns'
  | 'deploy_turret'
  | 'deploy_extractor';

export interface AbilityState {
  level: number;
  cooldown: number;
  maxCooldown: number;
  active: boolean;
  unlocked: boolean;
}

export interface SurvivorStats {
  strength: number;
  agility: number;
  vitality: number;
  intelligence: number;
}

export interface RoleScore {
  frontline: number;
  meleeDps: number;
  rangedDps: number;
  healCc: number;
}

export type RoleKey = keyof RoleScore;

export interface EquippedSlots {
  weapon?: ItemInstance;
  cloak?: ItemInstance;
  ring?: ItemInstance;
  boots?: ItemInstance;
}

export interface SurvivorState {
  id: string;
  name: string;
  isBot: boolean;
  pos: Vec2;
  vel: Vec2;
  facing: Vec2;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  money: number;
  stats: SurvivorStats;
  inventory: ItemInstance[];
  equipped: EquippedSlots;
  studiedBooks: string[];
  weaponMastery: Record<string, number>;
  abilities: Record<AbilityId, AbilityState>;
  roleScore: RoleScore;
  attackCooldown: number;
  alive: boolean;
  color: string;
  stance: MovementStance;
  noiseRadius: number;
  stepDistanceAcc: number;
  appearance: SurvivorAppearance;
  background: BackgroundId;
  primaryVocation: VocationId | null;
  secondaryVocation: VocationId | null;
  speedBuffTimer: number;
  maxInventorySlots: number;
}

export type ZombieKind =
  | 'walker'
  | 'runner'
  | 'brute'
  | 'anchored_mutant'
  | 'spitter';

export interface ZombieState {
  id: string;
  kind: ZombieKind;
  pos: Vec2;
  vel: Vec2;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  slowTimer: number;
  attackCooldown: number;
  xpValue: number;
  scoreValue: number;
  color: string;
}

export interface WorldLoot {
  id: string;
  pos: Vec2;
  item: ItemInstance;
  buildingId?: string;
  collected: boolean;
}

export interface OreNode {
  id: string;
  tilePos: Vec2;
  pos: Vec2;
  rarity: OreRarity;
  hp: number;
  maxHp: number;
  depleted: boolean;
  value: number;
}

export interface BlackHoleField {
  id: string;
  ownerId: string;
  pos: Vec2;
  level: number;
  radius: number;
  pullStrength: number;
  damagePerSec: number;
  ttl: number;
  maxTtl: number;
}

export interface ThornZone {
  id: string;
  ownerId: string;
  pos: Vec2;
  level: number;
  radius: number;
  slowFactor: number;
  damagePerSec: number;
  healPerSec: number;
  ttl: number;
  maxTtl: number;
}

export interface TurretEntity {
  id: string;
  ownerId: string;
  pos: Vec2;
  level: number;
  hp: number;
  maxHp: number;
  range: number;
  damage: number;
  fireRate: number;
  cooldown: number;
}

export interface ExtractorEntity {
  id: string;
  ownerId: string;
  pos: Vec2;
  level: number;
  hp: number;
  maxHp: number;
  oreRarity: OreRarity;
  cycleTimer: number;
  incomePerCycle: number;
}

export interface Projectile {
  id: string;
  ownerId: string;
  pos: Vec2;
  vel: Vec2;
  damage: number;
  fromTurret: boolean;
  fromZombie: boolean;
  ttl: number;
  color: string;
}

export type FloatingEventKind =
  | 'onomatopoeia'
  | 'damage'
  | 'heal'
  | 'loot'
  | 'levelup'
  | 'black_hole_friendly_pull'
  | 'transfer'
  | 'system';

export interface FloatingEvent {
  id: string;
  kind: FloatingEventKind;
  text: string;
  pos: Vec2;
  color: string;
  ttl: number;
  maxTtl: number;
  scale?: number;
}

export type PhaseType =
  | 'day'
  | 'night'
  | 'intermission'
  | 'extracted'
  | 'gameover';

export type DirectorComposition = Record<ZombieKind, number>;

export interface DirectorPlan {
  waveSize: number;
  spawnInterval: number;
  composition: DirectorComposition;
  alertText: string;
  reasoning: string;
  dominantThreat: string;
}

export interface SurvivorIssueSummary {
  id: string;
  name: string;
  isBot: boolean;
  kills: number;
  damageDealt: number;
  healingDone: number;
  frontlineScore: number;
  roleScore: RoleScore;
  topRole: RoleKey;
  moneyEarned: number;
  alive: boolean;
  buildTags: string[];
}

export interface IssueSummary {
  editionNumber: number;
  riskMultiplier: number;
  mvpId: string;
  mvpName: string;
  mvpRole: RoleKey;
  mvpScore: number;
  survivorsSummary: SurvivorIssueSummary[];
  friendlyPullIncidents: number;
  totalKills: number;
  oresMined: number;
  lootCollected: number;
  extracted: boolean;
  directorThreatNote: string;
}

export interface ComicPanel {
  speaker: string;
  text: string;
  tone: 'action' | 'comedy' | 'drama';
}

export interface ComicCoverData {
  editionNumber: number;
  headline: string;
  subtitle: string;
  mvpHeroTitle: string;
  mvpBadge: string;
  panels: ComicPanel[];
  cliffhanger: string;
  source: 'llm' | 'offline-deterministic';
}

export interface GameMap {
  width: number;
  height: number;
  tileSize: number;
  tiles: TileType[][];
  buildings: BuildingDef[];
  basePos: Vec2;
  baseRadius: number;
}

export interface GameMetrics {
  totalKills: number;
  oresMined: number;
  lootCollected: number;
  friendlyPullIncidents: number;
  blackHoleCasts: number;
  bootAnchorsSaved: number;
  damageDealtBySurvivor: Record<string, number>;
  healingDoneBySurvivor: Record<string, number>;
  killsBySurvivor: Record<string, number>;
  scoreEarnedThisIssue: Record<string, number>;
}

export interface GameState {
  seed: string;
  rngState: number;
  tick: number;
  time: number;
  editionNumber: number;
  riskMultiplier: number;
  phase: PhaseType;
  phaseTimer: number;
  nightSpawnRemaining: number;
  nightSpawnTimer: number;
  map: GameMap;
  survivors: SurvivorState[];
  zombies: ZombieState[];
  loot: WorldLoot[];
  oreNodes: OreNode[];
  blackHoles: BlackHoleField[];
  thornZones: ThornZone[];
  turrets: TurretEntity[];
  extractors: ExtractorEntity[];
  projectiles: Projectile[];
  events: FloatingEvent[];
  soundEvents: SoundEvent[];
  baseHp: number;
  baseMaxHp: number;
  nextEntityId: number;
  lastDirectorPlan: DirectorPlan | null;
  lastIssueSummary: IssueSummary | null;
  bankTotal: number;
  metrics: GameMetrics;
  gameOverReason: string | null;
}

export type GameAction =
  | {
      type: 'useAbility';
      survivorId: string;
      ability: AbilityId;
      targetWorld?: Vec2;
    }
  | { type: 'transferItem'; fromId: string; toId: string; itemUid: string }
  | { type: 'equipOrUseItem'; survivorId: string; itemUid: string }
  | {
      type: 'buyUpgrade';
      survivorId: string;
      target: 'strength' | 'agility' | 'vitality' | 'intelligence' | AbilityId;
    }
  | { type: 'startNight' }
  | { type: 'chooseExtract' }
  | { type: 'chooseNextPage'; multiplier: 2 | 3 | 5 }
  | { type: 'craft_recipe'; survivorId: string; recipeId: CraftingRecipeId }
  | { type: 'use_consumable'; survivorId: string; itemUid?: string }
  | {
      type: 'customize_player';
      name: string;
      appearance: SurvivorAppearance;
      background: BackgroundId;
    }
  | { type: 'restart' };

export interface PlayerInput {
  move: Vec2;
  aimWorld: Vec2;
  primaryAttack: boolean;
  interact: boolean;
  actions: GameAction[];
  stealth?: boolean;
  crouch?: boolean;
}

export const ROLE_LABELS_PT: Record<RoleKey, string> = {
  frontline: 'Linha de Frente',
  meleeDps: 'DPS Corpo a Corpo',
  rangedDps: 'DPS à Distância',
  healCc: 'Cura e Controle',
};

export const ORE_COLORS: Record<OreRarity, string> = {
  comum: '#9aa0a6',
  incomum: '#4caf50',
  raro: '#29b6f6',
  super_raro: '#ab47bc',
  ultra_raro: '#ffca28',
};

export const MAX_INVENTORY_SLOTS = 10;

export const DEFAULT_PLAYER_APPEARANCE: SurvivorAppearance = {
  skinColor: '#c9a282',
  hairColor: '#2d2219',
  jacketColor: '#3b5368',
  pantsColor: '#283038',
  packColor: '#4c5742',
};

export const DEFAULT_ALLY_APPEARANCE: SurvivorAppearance = {
  skinColor: '#b88d6e',
  hairColor: '#1e1915',
  jacketColor: '#6e5638',
  pantsColor: '#2d2822',
  packColor: '#594b3a',
};
