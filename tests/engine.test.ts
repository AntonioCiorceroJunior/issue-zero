import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  addItemToInventory,
  applyAction,
  BACKGROUNDS,
  canAddItemToInventory,
  computeBlackHolePull,
  CRAFTING_RECIPES,
  createInitialState,
  createItem,
  createRng,
  getAbilityMaxLevel,
  getBuildingAtWorldPos,
  getUpgradeCost,
  getVocationForAbility,
  getVocationForItem,
  hashSeed,
  isWorldPosInsideBuilding,
  stepSimulation,
  tileToWorld,
  worldToTile,
  type BlackHoleField,
  type PlayerInput,
} from '../src/engine';

const IDLE_INPUT: PlayerInput = {
  move: { x: 0, y: 0 },
  aimWorld: { x: 0, y: 0 },
  primaryAttack: false,
  interact: false,
  actions: [],
};

describe('engine deterministic RNG', () => {
  it('produces identical sequences for identical seeds', () => {
    const h1 = hashSeed('issue-zero-seed');
    const h2 = hashSeed('issue-zero-seed');
    const h3 = hashSeed('other-seed');

    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);

    const a = createRng(h1);
    const b = createRng(h2);
    expect([a.next(), a.nextInt(1, 100), a.pick(['x', 'y', 'z'])]).toEqual([
      b.next(),
      b.nextInt(1, 100),
      b.pick(['x', 'y', 'z']),
    ]);
    expect(a.getState()).toBe(b.getState());
  });
});

describe('map & buildings', () => {
  it('creates 36x36 neighborhood with 5 enterable buildings and starter loot', () => {
    const state = createInitialState('map-test', 1);
    expect(state.map.width).toBe(36);
    expect(state.map.height).toBe(36);
    expect(state.map.tileSize).toBe(48);
    expect(state.map.buildings.length).toBe(5);

    const casaAzul = state.map.buildings.find((b) => b.id === 'casa_azul')!;
    const interiorPos = tileToWorld(
      { x: casaAzul.bounds.x + 2, y: casaAzul.bounds.y + 2 },
      state.map.tileSize,
    );
    expect(worldToTile(interiorPos, state.map.tileSize)).toEqual({
      x: casaAzul.bounds.x + 2,
      y: casaAzul.bounds.y + 2,
    });
    expect(getBuildingAtWorldPos(state.map, interiorPos)?.id).toBe('casa_azul');
    expect(isWorldPosInsideBuilding(state.map, interiorPos)?.id).toBe('casa_azul');

    const streetPos = tileToWorld({ x: 18, y: 18 }, state.map.tileSize);
    expect(isWorldPosInsideBuilding(state.map, streetPos)).toBeNull();
  });
});

describe('Zero-to-Hero parity & emergent progression', () => {
  it('starts both survivors equal, slow, fragile, with all abilities locked', () => {
    const state = createInitialState('parity-test', 1);
    const [player, ally] = state.survivors;

    expect(player.hp).toBe(ally.hp);
    expect(player.maxHp).toBe(ally.maxHp);
    expect(player.baseSpeed).toBe(ally.baseSpeed);
    expect(player.stats).toEqual(ally.stats);
    expect(player.money).toBe(ally.money);
    expect(Object.values(player.abilities).every((a) => !a.unlocked)).toBe(true);
    expect(Object.values(ally.abilities).every((a) => !a.unlocked)).toBe(true);
  });

  it('unlocks black_hole and engineering on player, and druid_heal_thorns on ally respecting 2-vocation limit', () => {
    let state = createInitialState('unlock-test', 1);
    const player = state.survivors[0];
    const ally = state.survivors[1];

    const physBook = createItem('livro_fisica_1', 'uid_phys');
    const engBook = createItem('manual_engenharia_1', 'uid_eng');
    const cloak = createItem('capa_mago', 'uid_cloak');
    const ring = createItem('anel_magia', 'uid_ring');
    player.inventory.push(physBook, engBook);
    ally.inventory.push(cloak, ring);

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_phys' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_eng' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'ally', itemUid: 'uid_cloak' });
    expect(state.survivors[1].abilities.druid_heal_thorns.unlocked).toBe(false);

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'ally', itemUid: 'uid_ring' });
    const updatedPlayer = state.survivors[0];
    const updatedAlly = state.survivors[1];
    expect(updatedPlayer.primaryVocation).toBe('fisico');
    expect(updatedPlayer.secondaryVocation).toBe('engenheiro');
    expect(updatedPlayer.abilities.black_hole.unlocked).toBe(true);
    expect(updatedPlayer.abilities.magnetic_boots.unlocked).toBe(true);
    expect(updatedPlayer.abilities.deploy_turret.unlocked).toBe(true);
    expect(updatedPlayer.abilities.deploy_extractor.unlocked).toBe(true);
    expect(updatedAlly.abilities.druid_heal_thorns.unlocked).toBe(true);
  });
});

describe('weapon mastery', () => {
  it('increases mastery for m4a4 and espada_longa during combat', () => {
    let state = createInitialState('mastery-test', 1);
    state = applyAction(state, { type: 'startNight' });

    // Place a zombie right next to player
    const player = state.survivors[0];
    player.equipped.weapon = createItem('espada_longa', 'uid_sword');
    state.zombies.push({
      id: 'z_test_1',
      kind: 'walker',
      pos: { x: player.pos.x + 28, y: player.pos.y },
      vel: { x: 0, y: 0 },
      hp: 60,
      maxHp: 60,
      speed: 0,
      damage: 0,
      radius: 13,
      slowTimer: 0,
      attackCooldown: 10,
      xpValue: 10,
      scoreValue: 15,
      color: '#6b8e4e',
    });

    state = stepSimulation(
      state,
      {
        move: { x: 0, y: 0 },
        aimWorld: { x: player.pos.x + 28, y: player.pos.y },
        primaryAttack: true,
        interact: false,
        actions: [],
      },
      0.016,
    );
    expect((state.survivors[0].weaponMastery.espada_longa ?? 0)).toBeGreaterThan(0);

    // Switch to M4A4 and fire
    state.survivors[0].equipped.weapon = createItem('m4a4', 'uid_m4');
    state.survivors[0].attackCooldown = 0;
    state = stepSimulation(
      state,
      {
        move: { x: 0, y: 0 },
        aimWorld: { x: player.pos.x + 100, y: player.pos.y },
        primaryAttack: true,
        interact: false,
        actions: [],
      },
      0.016,
    );
    expect((state.survivors[0].weaponMastery.m4a4 ?? 0)).toBeGreaterThan(0);
  });
});

describe('Black Hole vs. Magnetic Boots vector physics', () => {
  const baseHole: BlackHoleField = {
    id: 'bh_1',
    ownerId: 'player',
    pos: { x: 500, y: 500 },
    level: 2,
    radius: 200,
    pullStrength: 100,
    damagePerSec: 15,
    ttl: 5,
    maxTtl: 5,
  };

  it('pulls unanchored entity toward center', () => {
    const res = computeBlackHolePull({ x: 580, y: 500 }, 14, baseHole, false, 0);
    expect(res.netPull).toBeGreaterThan(0);
    expect(res.delta.x).toBeLessThan(0);
    expect(res.savedByBoots).toBe(false);
    expect(res.wasDraggedDespiteBoots).toBe(false);
  });

  it('anchors safely when bootsActive && bootsLevel >= blackHole.level', () => {
    const equal = computeBlackHolePull({ x: 580, y: 500 }, 14, baseHole, true, 2);
    expect(equal.netPull).toBe(0);
    expect(equal.savedByBoots).toBe(true);
    expect(equal.wasDraggedDespiteBoots).toBe(false);
    expect(equal.anchorMagnitude).toBeGreaterThanOrEqual(equal.pullMagnitude);

    const higher = computeBlackHolePull({ x: 580, y: 500 }, 14, baseHole, true, 4);
    expect(higher.netPull).toBe(0);
    expect(higher.savedByBoots).toBe(true);
  });

  it('drags despite boots when blackHole.level > bootsLevel', () => {
    const outleveled = computeBlackHolePull({ x: 580, y: 500 }, 14, baseHole, true, 1);
    expect(outleveled.netPull).toBeGreaterThan(0);
    expect(outleveled.savedByBoots).toBe(false);
    expect(outleveled.wasDraggedDespiteBoots).toBe(true);
    expect(outleveled.delta.x).toBeLessThan(0);
  });
});

describe('real-time item transfer & upgrades', () => {
  it('transfers an item from player to ally in real time', () => {
    let state = createInitialState('transfer-test', 1);
    state.survivors[0].inventory.push(createItem('bota_magnetica', 'uid_boots'));

    state = applyAction(state, {
      type: 'transferItem',
      fromId: 'player',
      toId: 'ally',
      itemUid: 'uid_boots',
    });

    expect(state.survivors[0].inventory.find((i) => i.uid === 'uid_boots')).toBeUndefined();
    expect(state.survivors[1].inventory.find((i) => i.uid === 'uid_boots')).toBeDefined();
  });

  it('calculates upgrade costs and upgrades stats and unlocked abilities', () => {
    let state = createInitialState('upgrade-test', 1);
    state.survivors[0].money = 500;
    state.survivors[0].primaryVocation = 'fisico';
    state.survivors[0].abilities.black_hole.unlocked = true;
    state.survivors[0].abilities.black_hole.level = 1;

    const strCost = getUpgradeCost(state.survivors[0], 'strength');
    state = applyAction(state, { type: 'buyUpgrade', survivorId: 'player', target: 'strength' });
    expect(state.survivors[0].stats.strength).toBe(2);
    expect(state.survivors[0].money).toBe(500 - strCost);

    const bhCost = getUpgradeCost(state.survivors[0], 'black_hole');
    state = applyAction(state, { type: 'buyUpgrade', survivorId: 'player', target: 'black_hole' });
    expect(state.survivors[0].abilities.black_hole.level).toBe(2);
    expect(state.survivors[0].money).toBe(500 - strCost - bhCost);
  });
});

describe('edition loop: Day -> Night -> Intermission -> NextPage / Extract', () => {
  it('awards money & computes MVP on night clear, then advances edition or extracts', () => {
    let state = createInitialState('loop-test', 1);
    state = applyAction(state, { type: 'startNight' });
    expect(state.phase).toBe('night');

    // Clear the wave deterministically
    state.nightSpawnRemaining = 0;
    state.zombies = [];
    state.survivors[0].roleScore.rangedDps = 120;
    const preMoney = state.survivors[0].money;

    state = stepSimulation(state, IDLE_INPUT, 0.016);
    expect(state.phase).toBe('intermission');
    expect(state.lastIssueSummary).not.toBeNull();
    expect(state.lastIssueSummary?.mvpId).toBe('player');
    expect(state.survivors[0].money).toBeGreaterThan(preMoney);

    const nextPageState = applyAction(state, { type: 'chooseNextPage', multiplier: 2 });
    expect(nextPageState.editionNumber).toBe(2);
    expect(nextPageState.riskMultiplier).toBe(2);
    expect(nextPageState.phase).toBe('day');

    const extractedState = applyAction(state, { type: 'chooseExtract' });
    expect(extractedState.phase).toBe('extracted');
    expect(extractedState.bankTotal).toBeGreaterThan(0);
    expect(extractedState.lastIssueSummary?.extracted).toBe(true);
  });
});

describe('engine purity (zero DOM / Canvas / WebAudio)', () => {
  it('contains no browser API references inside src/engine/', () => {
    const engineDir = path.join(process.cwd(), 'src', 'engine');
    const files = fs.readdirSync(engineDir).filter((f) => f.endsWith('.ts'));
    const forbidden = [
      /\bwindow\b/,
      /\bdocument\b/,
      /\bHTMLCanvasElement\b/,
      /\bCanvasRenderingContext2D\b/,
      /\bAudioContext\b/,
      /\brequestAnimationFrame\b/,
    ];
    const violations: string[] = [];

    for (const file of files) {
      const raw = fs.readFileSync(path.join(engineDir, file), 'utf8');
      const content = raw
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      for (const re of forbidden) {
        if (re.test(content)) {
          violations.push(`${file}: matched ${re}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

describe('regression tests (BUG-03, BUG-04, BUG-10, BUG-12)', () => {
  it('BUG-03: rate-limits friendlyPullIncidents to once every 30 ticks', () => {
    let state = createInitialState('bug03-test', 1);
    const ally = state.survivors[1];
    state.blackHoles.push({
      id: 'bh_reg',
      ownerId: 'player',
      pos: { x: ally.pos.x + 60, y: ally.pos.y },
      level: 1,
      radius: 200,
      pullStrength: 80,
      damagePerSec: 0,
      ttl: 10,
      maxTtl: 10,
    });

    for (let i = 0; i < 120; i++) {
      state = stepSimulation(state, IDLE_INPUT, 0.016);
    }

    expect(state.metrics.friendlyPullIncidents).toBeGreaterThanOrEqual(1);
    expect(state.metrics.friendlyPullIncidents).toBeLessThanOrEqual(4);
  });

  it('BUG-04: chooseNextPage resets lastDirectorPlan, night spawn timers, and ability cooldowns/active flags', () => {
    let state = createInitialState('bug04-test', 1);
    state = applyAction(state, { type: 'startNight' });
    state.phase = 'intermission';
    state.nightSpawnRemaining = 5;
    state.nightSpawnTimer = 1.7;
    state.survivors[0].abilities.magnetic_boots.unlocked = true;
    state.survivors[0].abilities.magnetic_boots.level = 1;
    state.survivors[0].abilities.magnetic_boots.cooldown = 9;
    state.survivors[0].abilities.magnetic_boots.active = true;
    state.survivors[1].abilities.black_hole.unlocked = true;
    state.survivors[1].abilities.black_hole.level = 1;
    state.survivors[1].abilities.black_hole.cooldown = 7;

    state = applyAction(state, { type: 'chooseNextPage', multiplier: 2 });

    expect(state.lastDirectorPlan).toBeNull();
    expect(state.nightSpawnRemaining).toBe(0);
    expect(state.nightSpawnTimer).toBe(0);
    for (const s of state.survivors) {
      for (const ab of Object.values(s.abilities)) {
        expect(ab.cooldown).toBe(0);
        expect(ab.active).toBe(false);
      }
    }
  });

  it('BUG-10: transferring equipment re-syncs unlocks on both survivors without duplicating abilities', () => {
    let state = createInitialState('bug10-test', 1);
    const player = state.survivors[0];
    player.inventory.push(
      createItem('capa_mago', 'uid_cloak'),
      createItem('anel_magia', 'uid_ring'),
      createItem('bota_magnetica', 'uid_boots'),
    );

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_cloak' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_ring' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_boots' });
    state.survivors[0].abilities.magnetic_boots.active = true;

    expect(state.survivors[0].abilities.druid_heal_thorns.unlocked).toBe(true);
    expect(state.survivors[0].abilities.magnetic_boots.unlocked).toBe(true);

    // Transfer ring and boots from player to ally (ring alone unlocks druid_heal_thorns)
    state = applyAction(state, {
      type: 'transferItem',
      fromId: 'player',
      toId: 'ally',
      itemUid: 'uid_ring',
    });
    state = applyAction(state, {
      type: 'transferItem',
      fromId: 'player',
      toId: 'ally',
      itemUid: 'uid_boots',
    });

    expect(state.survivors[0].abilities.druid_heal_thorns.unlocked).toBe(false);
    expect(state.survivors[0].abilities.magnetic_boots.unlocked).toBe(false);
    expect(state.survivors[0].abilities.magnetic_boots.active).toBe(false);

    // Re-equipping on ally unlocks for ally while preserving level >= 1
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'ally', itemUid: 'uid_boots' });
    expect(state.survivors[1].abilities.magnetic_boots.unlocked).toBe(true);
    expect(state.survivors[1].abilities.magnetic_boots.level).toBeGreaterThanOrEqual(1);
    expect(state.survivors[0].abilities.magnetic_boots.unlocked).toBe(false);
  });

  it('BUG-12: entering gameover populates lastIssueSummary with extracted=false', () => {
    let state = createInitialState('bug12-test', 1);
    state.baseHp = 0;
    state.survivors[0].roleScore.rangedDps = 95;

    state = stepSimulation(state, IDLE_INPUT, 0.016);

    expect(state.phase).toBe('gameover');
    expect(state.lastIssueSummary).not.toBeNull();
    expect(state.lastIssueSummary?.extracted).toBe(false);
    expect(state.lastIssueSummary?.mvpId).toBe('player');
  });
});

describe('stealth, crouch stances, noise aggro & sound events', () => {
  it('applies speed multipliers, noiseRadius, and emits crouch_toggle on entering/exiting crouch', () => {
    let state = createInitialState('stance-test', 1);
    const moveRight: PlayerInput = {
      move: { x: 1, y: 0 },
      aimWorld: { x: 9999, y: 500 },
      primaryAttack: false,
      interact: false,
      actions: [],
    };

    const normalState = stepSimulation(state, moveRight, 0.05);
    const normalPlayer = normalState.survivors[0];
    expect(normalPlayer.stance).toBe('normal');
    expect(normalPlayer.noiseRadius).toBe(200);
    expect(normalPlayer.vel.x).toBeCloseTo(normalPlayer.baseSpeed);

    const stealthState = stepSimulation(state, { ...moveRight, stealth: true }, 0.05);
    const stealthPlayer = stealthState.survivors[0];
    expect(stealthPlayer.stance).toBe('stealth');
    expect(stealthPlayer.noiseRadius).toBe(50);
    expect(stealthPlayer.vel.x).toBeCloseTo(stealthPlayer.baseSpeed * 0.62);
    expect(stealthState.soundEvents.some((e) => e.cue === 'crouch_toggle')).toBe(false);

    const crouchState = stepSimulation(state, { ...moveRight, crouch: true }, 0.05);
    const crouchPlayer = crouchState.survivors[0];
    expect(crouchPlayer.stance).toBe('crouch');
    expect(crouchPlayer.noiseRadius).toBe(65);
    expect(crouchPlayer.vel.x).toBeCloseTo(crouchPlayer.baseSpeed * 0.5);
    expect(crouchState.soundEvents.some((e) => e.cue === 'crouch_toggle' && e.volume === 0.5)).toBe(true);

    // Toggle back out of crouch
    const standState = stepSimulation(crouchState, moveRight, 0.05);
    const toggleCount = standState.soundEvents.filter((e) => e.cue === 'crouch_toggle').length;
    expect(toggleCount).toBe(2);
  });

  it('zombie aggro respects noiseRadius (ignores stealthy survivor at dist=150, chases normal survivor at dist=150)', () => {
    const setup = () => {
      const s = createInitialState('aggro-test', 1);
      // Place player far from base on the right, kill ally so only player matters
      s.survivors[1].alive = false;
      s.survivors[0].pos = { x: s.map.basePos.x + 400, y: s.map.basePos.y };
      const player = s.survivors[0];
      // Place zombie 150px to the left of player (250px from base)
      s.zombies.push({
        id: 'z_aggro',
        kind: 'walker',
        pos: { x: player.pos.x - 150, y: player.pos.y },
        vel: { x: 0, y: 0 },
        hp: 100,
        maxHp: 100,
        speed: 60,
        damage: 10,
        radius: 13,
        slowTimer: 0,
        attackCooldown: 10,
        xpValue: 10,
        scoreValue: 15,
        color: '#6b8e4e',
      });
      return s;
    };

    // Stealthy survivor (noiseRadius = 50, dist = 150 > 145) -> daytime resident zombie stays idle/guarding
    const stealthStart = setup();
    const zStealth = stealthStart.zombies.find((z) => z.id === 'z_aggro')!;
    const zStealthBefore = zStealth.pos.x;
    const stealthAfter = stepSimulation(stealthStart, { ...IDLE_INPUT, stealth: true }, 0.1);
    expect(stealthAfter.zombies.find((z) => z.id === 'z_aggro')!.pos.x).toBe(zStealthBefore);

    // Normal loud survivor (noiseRadius = 200, dist = 150 <= 200) -> zombie chases player (right, +x)
    const normalStart = setup();
    const zNormalBefore = normalStart.zombies.find((z) => z.id === 'z_aggro')!.pos.x;
    const normalAfter = stepSimulation(normalStart, IDLE_INPUT, 0.1);
    expect(normalAfter.zombies.find((z) => z.id === 'z_aggro')!.pos.x).toBeGreaterThan(zNormalBefore);
  });

  it('emits footsteps by tile surface and stays silent in stealth', () => {
    let state = createInitialState('footstep-test', 1);
    const ts = state.map.tileSize;
    const findTilePos = (target: string) => {
      for (let y = 1; y < state.map.height - 1; y++) {
        for (let x = 1; x < state.map.width - 1; x++) {
          if (state.map.tiles[y][x] === target) {
            return tileToWorld({ x, y }, ts);
          }
        }
      }
      throw new Error(`No tile found for ${target}`);
    };

    const moveRight: PlayerInput = {
      move: { x: 1, y: 0 },
      aimWorld: { x: 9999, y: 0 },
      primaryAttack: false,
      interact: false,
      actions: [],
    };

    // Street -> step_street
    state.survivors[0].pos = findTilePos('street');
    state.survivors[0].stepDistanceAcc = 43.5;
    state = stepSimulation(state, moveRight, 0.05);
    expect(state.soundEvents.at(-1)?.cue).toBe('step_street');
    expect(state.soundEvents.at(-1)?.volume).toBe(0.85);

    // Grass -> step_grass
    state.soundEvents = [];
    state.survivors[0].pos = findTilePos('grass');
    state.survivors[0].stepDistanceAcc = 43.5;
    state = stepSimulation(state, moveRight, 0.05);
    expect(state.soundEvents.at(-1)?.cue).toBe('step_grass');

    // Floor -> step_floor
    state.soundEvents = [];
    state.survivors[0].pos = findTilePos('floor');
    state.survivors[0].stepDistanceAcc = 43.5;
    state = stepSimulation(state, moveRight, 0.05);
    expect(state.soundEvents.at(-1)?.cue).toBe('step_floor');

    // Crouch emits quieter footstep (0.32)
    state.soundEvents = [];
    state.survivors[0].pos = findTilePos('street');
    state.survivors[0].stance = 'crouch';
    state.survivors[0].stepDistanceAcc = 43.5;
    state = stepSimulation(state, { ...moveRight, crouch: true }, 0.05);
    expect(state.soundEvents.at(-1)?.cue).toBe('step_street');
    expect(state.soundEvents.at(-1)?.volume).toBe(0.32);

    // Stealth emits NO footstep
    state.soundEvents = [];
    state.survivors[0].pos = findTilePos('street');
    state.survivors[0].stepDistanceAcc = 43.5;
    state = stepSimulation(state, { ...moveRight, stealth: true }, 0.05);
    expect(state.soundEvents.filter((e) => e.cue.startsWith('step_'))).toHaveLength(0);
  });

  it('emits distinct weapon cues and applies 1.15x crouch bonus to m4a4', () => {
    let state = createInitialState('weapon-cue-test', 1);
    const attack: PlayerInput = {
      move: { x: 0, y: 0 },
      aimWorld: { x: 999, y: 999 },
      primaryAttack: true,
      interact: false,
      actions: [],
    };

    // Unarmed
    state = stepSimulation(state, attack, 0.016);
    expect(state.soundEvents.some((e) => e.cue === 'weapon_unarmed')).toBe(true);

    // Sword
    state.soundEvents = [];
    state.survivors[0].equipped.weapon = createItem('espada_longa', 'w_sw');
    state.survivors[0].attackCooldown = 0;
    state = stepSimulation(state, attack, 0.016);
    expect(state.soundEvents.some((e) => e.cue === 'weapon_espada_longa')).toBe(true);

    // M4A4 normal vs crouched damage
    state.soundEvents = [];
    state.survivors[0].equipped.weapon = createItem('m4a4', 'w_m4');
    state.survivors[0].attackCooldown = 0;
    state = stepSimulation(state, attack, 0.016);
    expect(state.soundEvents.some((e) => e.cue === 'weapon_m4a4')).toBe(true);
    const normalDmg = state.projectiles.at(-1)!.damage;

    state.survivors[0].attackCooldown = 0;
    state.survivors[0].weaponMastery.m4a4 = 0;
    state = stepSimulation(state, { ...attack, crouch: true }, 0.016);
    const crouchDmg = state.projectiles.at(-1)!.damage;
    expect(crouchDmg).toBeCloseTo(normalDmg * 1.15, 2);
  });

  it('emits machine cues (machine_on, turret_shot, machine_off)', () => {
    let state = createInitialState('machine-cue-test', 1);
    state.survivors[0].abilities.deploy_turret.unlocked = true;
    state.survivors[0].abilities.deploy_turret.level = 1;

    state = applyAction(state, {
      type: 'useAbility',
      survivorId: 'player',
      ability: 'deploy_turret',
    });
    expect(state.soundEvents.some((e) => e.cue === 'machine_on')).toBe(true);
    expect(state.turrets).toHaveLength(1);

    // Place a zombie inside turret range so turret fires
    const tPos = state.turrets[0].pos;
    state.turrets[0].cooldown = 0;
    state.zombies.push({
      id: 'z_tur',
      kind: 'walker',
      pos: { x: tPos.x + 60, y: tPos.y },
      vel: { x: 0, y: 0 },
      hp: 100,
      maxHp: 100,
      speed: 0,
      damage: 0,
      radius: 13,
      slowTimer: 0,
      attackCooldown: 10,
      xpValue: 10,
      scoreValue: 15,
      color: '#6b8e4e',
    });
    state = stepSimulation(state, IDLE_INPUT, 0.016);
    expect(state.soundEvents.some((e) => e.cue === 'turret_shot')).toBe(true);

    // Destroy turret -> machine_off
    state.turrets[0].hp = 0;
    state = stepSimulation(state, IDLE_INPUT, 0.016);
    expect(state.soundEvents.some((e) => e.cue === 'machine_off')).toBe(true);
    expect(state.turrets).toHaveLength(0);
  });

  it('emits magic, book, and power cues (book_study, magic_cloak_equip, black_hole_cast, boot_on, boot_off, magic_heal_thorns)', () => {
    let state = createInitialState('magic-cue-test', 1);
    const p = state.survivors[0];
    const ally = state.survivors[1];
    p.inventory.push(
      createItem('livro_fisica_1', 'uid_b1'),
      createItem('manual_engenharia_1', 'uid_b2'),
    );
    ally.inventory.push(
      createItem('capa_mago', 'uid_c1'),
      createItem('anel_magia', 'uid_r1'),
    );

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_b1' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_b2' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'ally', itemUid: 'uid_c1' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'ally', itemUid: 'uid_r1' });

    expect(state.soundEvents.filter((e) => e.cue === 'book_study')).toHaveLength(2);
    expect(state.soundEvents.filter((e) => e.cue === 'magic_cloak_equip')).toHaveLength(2);

    state = applyAction(state, { type: 'useAbility', survivorId: 'player', ability: 'black_hole' });
    expect(state.soundEvents.some((e) => e.cue === 'black_hole_cast')).toBe(true);

    state = applyAction(state, { type: 'useAbility', survivorId: 'ally', ability: 'druid_heal_thorns' });
    expect(state.soundEvents.some((e) => e.cue === 'magic_heal_thorns')).toBe(true);

    state = applyAction(state, { type: 'useAbility', survivorId: 'player', ability: 'magnetic_boots' });
    expect(state.soundEvents.some((e) => e.cue === 'boot_on')).toBe(true);

    // Advance cooldown past BOOTS_ACTIVE_DURATION (6s) to trigger boot_off
    const boots = state.survivors[0].abilities.magnetic_boots;
    boots.cooldown = boots.maxCooldown - 5.99;
    state = stepSimulation(state, IDLE_INPUT, 0.05);
    expect(state.soundEvents.some((e) => e.cue === 'boot_off')).toBe(true);
  });
});

describe('vocation exclusivity & level caps', () => {
  it('blocks a 3rd vocation without consuming the book or equipping the item', () => {
    let state = createInitialState('vocation-block-test', 1);
    const p = state.survivors[0];
    p.inventory.push(
      createItem('livro_fisica_1', 'v_phys'),
      createItem('manual_engenharia_1', 'v_eng'),
      createItem('capa_mago', 'v_cloak'),
      createItem('m4a4', 'v_m4'),
    );

    expect(getVocationForItem('livro_fisica_1')).toBe('fisico');
    expect(getVocationForItem('manual_engenharia_1')).toBe('engenheiro');
    expect(getVocationForItem('capa_mago')).toBe('arcanista');
    expect(getVocationForItem('m4a4')).toBe('vanguarda');
    expect(getVocationForAbility('black_hole')).toBe('fisico');
    expect(getVocationForAbility('deploy_turret')).toBe('engenheiro');
    expect(getVocationForAbility('druid_heal_thorns')).toBe('arcanista');

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'v_phys' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'v_eng' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'v_cloak' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'v_m4' });

    const updated = state.survivors[0];
    expect(updated.primaryVocation).toBe('fisico');
    expect(updated.secondaryVocation).toBe('engenheiro');
    expect(updated.equipped.cloak).toBeUndefined();
    expect(updated.equipped.weapon).toBeUndefined();
    expect(updated.inventory.some((i) => i.uid === 'v_cloak')).toBe(true);
    expect(updated.inventory.some((i) => i.uid === 'v_m4')).toBe(true);
    expect(state.events.some((e) => e.text.includes('Limite de 2 vocações'))).toBe(true);
  });

  it('caps primary vocation abilities at Lv 5 and secondary at Lv 2', () => {
    let state = createInitialState('vocation-cap-test', 1);
    const p = state.survivors[0];
    p.money = 5000;
    p.inventory.push(
      createItem('livro_fisica_1', 'c_phys'),
      createItem('manual_engenharia_1', 'c_eng'),
    );

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'c_phys' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'c_eng' });

    expect(getAbilityMaxLevel(state.survivors[0], 'black_hole')).toBe(5);
    expect(getAbilityMaxLevel(state.survivors[0], 'deploy_turret')).toBe(2);
    expect(getAbilityMaxLevel(state.survivors[0], 'druid_heal_thorns')).toBe(0);

    for (let i = 0; i < 6; i++) {
      state = applyAction(state, { type: 'buyUpgrade', survivorId: 'player', target: 'black_hole' });
      state = applyAction(state, { type: 'buyUpgrade', survivorId: 'player', target: 'deploy_turret' });
    }

    expect(state.survivors[0].abilities.black_hole.level).toBe(5);
    expect(state.survivors[0].abilities.deploy_turret.level).toBe(2);
  });
});

describe('inventory limits & stacking', () => {
  it('enforces max 10 slots while allowing stackable ore/material/consumable items', () => {
    const state = createInitialState('inv-limit-test', 1);
    const p = state.survivors[0];

    for (let i = 0; i < 9; i++) {
      expect(addItemToInventory(p, createItem('espada_longa', `sw_${i}`))).toBe(true);
    }
    expect(addItemToInventory(p, createItem('minerio_comum', 'ore_1', 1))).toBe(true);
    expect(p.inventory.length).toBe(10);

    // Non-stackable should be rejected when full
    expect(canAddItemToInventory(p, 'capa_mago')).toBe(false);
    expect(addItemToInventory(p, createItem('capa_mago', 'c_full'))).toBe(false);

    // Stackable already in inventory should still fit and increment quantity
    expect(canAddItemToInventory(p, 'minerio_comum')).toBe(true);
    expect(addItemToInventory(p, createItem('minerio_comum', 'ore_2', 3))).toBe(true);
    expect(p.inventory.length).toBe(10);
    expect(p.inventory.find((i) => i.id === 'minerio_comum')?.quantity).toBe(4);
  });
});

describe('crafting recipes', () => {
  it('defines 6 crafting recipes and crafts medkit, weapon upgrade, and masterpiece', () => {
    expect(CRAFTING_RECIPES).toHaveLength(6);

    let state = createInitialState('craft-test', 1);
    const p = state.survivors[0];
    p.money = 500;
    p.inventory.push(
      createItem('minerio_comum', 'm_c', 2),
      createItem('minerio_incomum', 'm_i', 2),
      createItem('minerio_super_raro', 'm_sr', 2),
      createItem('minerio_ultra_raro', 'm_ur', 1),
      createItem('peca_arma', 'pa', 4),
    );
    p.equipped.weapon = createItem('espada_longa', 'w_sw', 1, 1);

    state = applyAction(state, { type: 'craft_recipe', survivorId: 'player', recipeId: 'craft_kit_medico' });
    expect(state.survivors[0].inventory.find((i) => i.id === 'kit_medico')?.quantity).toBe(1);
    expect(state.soundEvents.some((e) => e.cue === 'machine_on')).toBe(true);

    state = applyAction(state, { type: 'craft_recipe', survivorId: 'player', recipeId: 'craft_upgrade_weapon' });
    expect(state.survivors[0].equipped.weapon?.level).toBe(2);

    state = applyAction(state, { type: 'craft_recipe', survivorId: 'player', recipeId: 'craft_nucleo_obra_prima' });
    expect(state.survivors[0].equipped.weapon?.level).toBe(5);
  });
});

describe('consumables (kit_medico & adrenalina)', () => {
  it('heals +35 HP capped at maxHp with kit_medico and grants +35% speed for 8s with adrenalina', () => {
    let state = createInitialState('consumable-test', 1);
    const p = state.survivors[0];
    p.hp = 20;
    p.inventory.push(
      createItem('kit_medico', 'km_1', 1),
      createItem('adrenalina', 'ad_1', 1),
    );

    // Without itemUid, should prioritize kit_medico when HP < 85%
    state = applyAction(state, { type: 'use_consumable', survivorId: 'player' });
    expect(state.survivors[0].hp).toBe(55);
    expect(state.survivors[0].inventory.some((i) => i.id === 'kit_medico')).toBe(false);

    // Next call uses adrenalina
    state = applyAction(state, { type: 'use_consumable', survivorId: 'player' });
    expect(state.survivors[0].speedBuffTimer).toBe(8);

    const moveRight: PlayerInput = {
      move: { x: 1, y: 0 },
      aimWorld: { x: 9999, y: 500 },
      primaryAttack: false,
      interact: false,
      actions: [],
    };
    state = stepSimulation(state, moveRight, 0.1);
    expect(state.survivors[0].vel.x).toBeCloseTo(state.survivors[0].baseSpeed * 1.35);
    expect(state.survivors[0].speedBuffTimer).toBeLessThan(8);
  });
});

describe('player customization & backgrounds', () => {
  it('sanitizes name, applies appearance, and grants balanced background bonuses', () => {
    expect(Object.keys(BACKGROUNDS)).toHaveLength(5);

    let state = createInitialState('custom-test', 1);
    const baseMoney = state.survivors[0].money;
    const baseMaxHp = state.survivors[0].maxHp;

    state = applyAction(state, {
      type: 'customize_player',
      name: '  Dra. Clara  ',
      background: 'paramedico',
      appearance: {
        skinColor: '#d0a888',
        hairColor: '#111111',
        jacketColor: '#225588',
        pantsColor: '#222222',
        packColor: '#446644',
      },
    });
    expect(state.survivors[0].name).toBe('Dra. Clara');
    expect(state.survivors[0].background).toBe('paramedico');
    expect(state.survivors[0].maxHp).toBe(baseMaxHp + 10);
    expect(state.survivors[0].inventory.some((i) => i.id === 'kit_medico')).toBe(true);
    expect(state.survivors[0].appearance.jacketColor).toBe('#225588');

    let civilState = createInitialState('custom-civil', 1);
    civilState = applyAction(civilState, {
      type: 'customize_player',
      name: 'X',
      background: 'civil',
      appearance: civilState.survivors[0].appearance,
    });
    expect(civilState.survivors[0].name).toBe('Sobrevivente');
    expect(civilState.survivors[0].money).toBe(baseMoney + 35);
  });
});

describe('real rarity pyramid, no starter ring & zombie drops', () => {
  it('spawns only 2 starter items near base and at most 1 ultra_raro ore on Edition #1', () => {
    const state = createInitialState('rarity-test', 1);
    const nonBuildingLoot = state.loot.filter((l) => !l.buildingId);
    expect(nonBuildingLoot).toHaveLength(2);
    expect(nonBuildingLoot.map((l) => l.item.id).sort()).toEqual(['kit_medico', 'peca_arma']);

    const ultraRares = state.oreNodes.filter((o) => o.rarity === 'ultra_raro');
    expect(ultraRares.length).toBeLessThanOrEqual(1);
    const commons = state.oreNodes.filter((o) => o.rarity === 'comum');
    expect(commons.length).toBeGreaterThan(state.oreNodes.length * 0.45);
  });

  it('spawns deterministic loot drops from defeated zombies', () => {
    let state = createInitialState('drops-test', 1);
    const initialLootCount = state.loot.length;
    const p = state.survivors[0];
    p.equipped.weapon = createItem('espada_longa', 'drop_sw');

    // Kill several anchored_mutant zombies (85% drop rate)
    for (let i = 0; i < 8; i++) {
      state.zombies.push({
        id: `z_drop_${i}`,
        kind: 'anchored_mutant',
        pos: { x: p.pos.x + 20, y: p.pos.y },
        vel: { x: 0, y: 0 },
        hp: 1,
        maxHp: 1,
        speed: 0,
        damage: 0,
        radius: 17,
        slowTimer: 0,
        attackCooldown: 10,
        xpValue: 30,
        scoreValue: 45,
        color: '#5c4b7d',
      });
    }

    state = stepSimulation(
      state,
      {
        move: { x: 0, y: 0 },
        aimWorld: { x: p.pos.x + 20, y: p.pos.y },
        primaryAttack: true,
        interact: false,
        actions: [],
      },
      0.016,
    );

    expect(state.metrics.totalKills).toBe(8);
    expect(state.loot.length).toBeGreaterThan(initialLootCount);
  });
});

describe('4-min day, daytime resident zombies & solo magic ring', () => {
  it('starts day at 240s and spawns safe-distance resident zombies', () => {
    const state = createInitialState('day-residents-test', 1);
    expect(state.phase).toBe('day');
    expect(state.phaseTimer).toBe(240);
    expect(state.zombies.length).toBeGreaterThanOrEqual(6);
    expect(state.zombies.length).toBeLessThanOrEqual(14);

    for (const z of state.zombies) {
      const dist = Math.hypot(z.pos.x - state.map.basePos.x, z.pos.y - state.map.basePos.y);
      expect(dist).toBeGreaterThanOrEqual(320);
    }

    // Crouch/stealth survivors far from residents do not cause residents to march toward base
    const beforePositions = state.zombies.map((z) => ({ x: z.pos.x, y: z.pos.y }));
    const after = stepSimulation(state, { ...IDLE_INPUT, crouch: true }, 0.2);
    after.zombies.forEach((z, idx) => {
      expect(z.pos.x).toBe(beforePositions[idx].x);
      expect(z.pos.y).toBe(beforePositions[idx].y);
    });
  });

  it('unlocks druid_heal_thorns with anel_magia alone and amplifies with capa_mago', () => {
    let state = createInitialState('solo-ring-test', 1);
    state.survivors[0].inventory.push(
      createItem('anel_magia', 'r_solo'),
      createItem('capa_mago', 'c_synergy'),
    );

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'r_solo' });
    expect(state.survivors[0].abilities.druid_heal_thorns.unlocked).toBe(true);

    state = applyAction(state, { type: 'useAbility', survivorId: 'player', ability: 'druid_heal_thorns' });
    const soloZone = state.thornZones.at(-1)!;
    expect(soloZone).toBeDefined();

    // Equip cloak and cast again to confirm 1.35x synergy bonus
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'c_synergy' });
    state.survivors[0].abilities.druid_heal_thorns.cooldown = 0;
    state = applyAction(state, { type: 'useAbility', survivorId: 'player', ability: 'druid_heal_thorns' });
    const duoZone = state.thornZones.at(-1)!;
    expect(duoZone.healPerSec).toBeCloseTo(soloZone.healPerSec * 1.35, 2);
    expect(duoZone.damagePerSec).toBeCloseTo(soloZone.damagePerSec * 1.35, 2);
  });
});
