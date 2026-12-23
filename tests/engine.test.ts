import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  applyAction,
  computeBlackHolePull,
  createInitialState,
  createItem,
  createRng,
  getBuildingAtWorldPos,
  getUpgradeCost,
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

  it('unlocks black_hole, engineering abilities, and druid_heal_thorns via books and gear', () => {
    let state = createInitialState('unlock-test', 1);
    const player = state.survivors[0];

    const physBook = createItem('livro_fisica_1', 'uid_phys');
    const engBook = createItem('manual_engenharia_1', 'uid_eng');
    const cloak = createItem('capa_mago', 'uid_cloak');
    const ring = createItem('anel_magia', 'uid_ring');
    player.inventory.push(physBook, engBook, cloak, ring);

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_phys' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_eng' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_cloak' });
    expect(state.survivors[0].abilities.druid_heal_thorns.unlocked).toBe(false);

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_ring' });
    const updated = state.survivors[0];
    expect(updated.abilities.black_hole.unlocked).toBe(true);
    expect(updated.abilities.magnetic_boots.unlocked).toBe(true);
    expect(updated.abilities.deploy_turret.unlocked).toBe(true);
    expect(updated.abilities.deploy_extractor.unlocked).toBe(true);
    expect(updated.abilities.druid_heal_thorns.unlocked).toBe(true);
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

    // Transfer cloak and boots from player to ally
    state = applyAction(state, {
      type: 'transferItem',
      fromId: 'player',
      toId: 'ally',
      itemUid: 'uid_cloak',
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

    // Stealthy survivor (noiseRadius = 50, dist = 150 > 110) -> zombie moves toward base (left, -x)
    const stealthStart = setup();
    const zStealthBefore = stealthStart.zombies[0].pos.x;
    const stealthAfter = stepSimulation(stealthStart, { ...IDLE_INPUT, stealth: true }, 0.1);
    expect(stealthAfter.zombies[0].pos.x).toBeLessThan(zStealthBefore);

    // Normal loud survivor (noiseRadius = 200, dist = 150 <= 200) -> zombie chases player (right, +x)
    const normalStart = setup();
    const zNormalBefore = normalStart.zombies[0].pos.x;
    const normalAfter = stepSimulation(normalStart, IDLE_INPUT, 0.1);
    expect(normalAfter.zombies[0].pos.x).toBeGreaterThan(zNormalBefore);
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
    p.inventory.push(
      createItem('livro_fisica_1', 'uid_b1'),
      createItem('manual_engenharia_1', 'uid_b2'),
      createItem('capa_mago', 'uid_c1'),
      createItem('anel_magia', 'uid_r1'),
    );

    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_b1' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_b2' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_c1' });
    state = applyAction(state, { type: 'equipOrUseItem', survivorId: 'player', itemUid: 'uid_r1' });

    expect(state.soundEvents.filter((e) => e.cue === 'book_study')).toHaveLength(2);
    expect(state.soundEvents.filter((e) => e.cue === 'magic_cloak_equip')).toHaveLength(2);

    state = applyAction(state, { type: 'useAbility', survivorId: 'player', ability: 'black_hole' });
    expect(state.soundEvents.some((e) => e.cue === 'black_hole_cast')).toBe(true);

    state = applyAction(state, { type: 'useAbility', survivorId: 'player', ability: 'druid_heal_thorns' });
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
