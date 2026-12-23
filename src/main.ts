import './ui/styles.css';
import {
  applyAction,
  createInitialState,
  getUpgradeCost,
  isWorldPosInsideBuilding,
  stepSimulation,
} from './engine/index';
import {
  evaluateDirectorPlan,
  generateComicCover,
  generateOfflineComicCover,
} from './ai/index';
import type {
  AbilityId,
  BuildingDef,
  GameAction,
  GameState,
  IssueSummary,
  PhaseType,
  Vec2,
} from './engine/types';
import { SfxEngine } from './audio/sfx';
import { ComicRenderer } from './render/comicRenderer';
import { screenToWorld } from './render/iso';
import { ComicCoverModal } from './ui/comicCoverModal';
import { HudView } from './ui/hud';
import { InventoryModal } from './ui/inventoryModal';

function buildFallbackSummary(state: GameState): IssueSummary {
  const survivorsSummary = state.survivors.map((s) => {
    const entries = Object.entries(s.roleScore) as Array<
      [keyof typeof s.roleScore, number]
    >;
    entries.sort((a, b) => b[1] - a[1]);
    return {
      id: s.id,
      name: s.name,
      isBot: s.isBot,
      kills: state.metrics.killsBySurvivor[s.id] ?? 0,
      damageDealt: state.metrics.damageDealtBySurvivor[s.id] ?? 0,
      healingDone: state.metrics.healingDoneBySurvivor[s.id] ?? 0,
      frontlineScore: s.roleScore.frontline,
      roleScore: { ...s.roleScore },
      topRole: entries[0]?.[0] ?? 'frontline',
      moneyEarned: state.metrics.scoreEarnedThisIssue[s.id] ?? 0,
      alive: s.alive,
      buildTags: s.studiedBooks.slice(0, 3),
    };
  });
  const mvp =
    [...survivorsSummary].sort(
      (a, b) =>
        b.roleScore[b.topRole] - a.roleScore[a.topRole],
    )[0] ?? survivorsSummary[0];

  return {
    editionNumber: state.editionNumber,
    riskMultiplier: state.riskMultiplier,
    mvpId: mvp?.id ?? 'player',
    mvpName: mvp?.name ?? 'Sobrevivente',
    mvpRole: mvp?.topRole ?? 'frontline',
    mvpScore: mvp ? mvp.roleScore[mvp.topRole] : 0,
    survivorsSummary,
    friendlyPullIncidents: state.metrics.friendlyPullIncidents,
    totalKills: state.metrics.totalKills,
    oresMined: state.metrics.oresMined,
    lootCollected: state.metrics.lootCollected,
    extracted: state.phase === 'extracted',
    directorThreatNote:
      state.lastDirectorPlan?.dominantThreat ?? 'Horda residencial mista',
  };
}

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) {
    throw new Error('Root element #app not found');
  }

  const root = document.createElement('div');
  root.className = 'iz-root';

  const canvas = document.createElement('canvas');
  canvas.className = 'iz-canvas';
  root.appendChild(canvas);

  const sfx = new SfxEngine();
  const renderer = new ComicRenderer(canvas);

  let state: GameState = createInitialState('issue-zero-d1');
  let prevPhase: PhaseType = state.phase;
  let lastSoundEventId = 0;
  const seenSoundEventIds = new Set<number>();
  const MAX_SEEN_SOUND_EVENTS = 256;
  const pendingActions: GameAction[] = [];

  const keys = new Set<string>();
  let shiftHeld = false;
  let ctrlHeld = false;
  let crouchToggled = false;
  let mouseScreen: Vec2 = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
  let mouseDown = false;
  let interactQueued = false;
  let coverRequestToken = 0;

  const getPlayer = () =>
    state.survivors.find((s) => !s.isBot) ?? state.survivors[0];

  const getAimWorld = (): Vec2 => {
    const vp = renderer.getViewport();
    return screenToWorld(mouseScreen, renderer.getCamera(), vp.width, vp.height, vp.zoom);
  };

  const queueAction = (action: GameAction) => {
    sfx.unlock();
    pendingActions.push(action);
  };

  const snapshotForAction = (s: GameState): string =>
    s.survivors
      .map((sv) => {
        const eq = `${sv.equipped.weapon?.uid ?? ''}:${sv.equipped.cloak?.uid ?? ''}:${sv.equipped.ring?.uid ?? ''}:${sv.equipped.boots?.uid ?? ''}`;
        const inv = sv.inventory.map((it) => `${it.uid}:${it.quantity}:${it.level}`).join(',');
        const stats = `${sv.stats.strength}:${sv.stats.agility}:${sv.stats.vitality}:${sv.stats.intelligence}`;
        const abs = Object.entries(sv.abilities)
          .map(([k, a]) => `${k}:${a.unlocked ? 1 : 0}:${a.level}`)
          .join(',');
        return `${sv.id}|${Math.floor(sv.money)}|${Math.ceil(sv.hp)}|${stats}|${eq}|${inv}|${abs}|${sv.studiedBooks.join(',')}`;
      })
      .join('||') + `||${Math.floor(s.bankTotal)}||${s.phase}`;

  const applyImmediate = (action: GameAction): boolean => {
    sfx.unlock();
    const before = state;
    const beforeSnap = snapshotForAction(before);
    state = applyAction(state, action);
    invModal.refresh(state);
    return state !== before && snapshotForAction(state) !== beforeSnap;
  };

  const triggerAbility = (ability: AbilityId) => {
    if (state.phase !== 'day' && state.phase !== 'night') return;
    const player = getPlayer();
    if (!player || !player.alive) return;
    const ab = player.abilities[ability];
    if (!ab || !ab.unlocked || ab.cooldown > 0) return;
    if (ability === 'magnetic_boots') {
      const nextActive = !ab.active;
      sfx.playMagneticBootToggle(nextActive);
    } else if (ability === 'black_hole') {
      sfx.playBlackHolePulse();
    } else if (ability === 'druid_heal_thorns') {
      sfx.playHealThorns();
    }
    queueAction({
      type: 'useAbility',
      survivorId: player.id,
      ability,
      targetWorld: getAimWorld(),
    });
  };

  const hud = new HudView({
    onStartNight: () => {
      sfx.unlock();
      state.lastDirectorPlan = evaluateDirectorPlan(state);
      sfx.playAlert();
      queueAction({ type: 'startNight' });
    },
    onToggleMute: () => {
      sfx.unlock();
      sfx.setMuted(!sfx.isMuted());
    },
    onUseAbility: triggerAbility,
    onOpenInventory: () => {
      sfx.unlock();
      invModal.toggle('inventory', state);
    },
    onOpenShop: () => {
      sfx.unlock();
      invModal.toggle('shop', state);
    },
  });

  const invModal = new InventoryModal({
    getUpgradeCost: (s, survivorId, target) => {
      const survivor = s.survivors.find((sv) => sv.id === survivorId);
      return survivor ? getUpgradeCost(survivor, target) : 0;
    },
    onEquipOrUse: (survivorId, itemUid) => {
      if (applyImmediate({ type: 'equipOrUseItem', survivorId, itemUid })) {
        sfx.playLootPickup();
      }
    },
    onTransfer: (fromId, toId, itemUid) => {
      if (applyImmediate({ type: 'transferItem', fromId, toId, itemUid })) {
        sfx.playPageFlip();
      }
    },
    onBuyUpgrade: (survivorId, target) => {
      if (applyImmediate({ type: 'buyUpgrade', survivorId, target })) {
        sfx.playLootPickup();
      }
    },
  });

  const coverModal = new ComicCoverModal({
    onExtract: () => {
      sfx.playPageFlip();
      coverModal.hide();
      applyImmediate({ type: 'chooseExtract' });
    },
    onNextPage: (multiplier) => {
      sfx.playPageFlip();
      coverModal.hide();
      applyImmediate({ type: 'chooseNextPage', multiplier });
    },
    onRestart: () => {
      sfx.playPageFlip();
      coverModal.hide();
      lastSoundEventId = 0;
      seenSoundEventIds.clear();
      crouchToggled = false;
      pendingActions.length = 0;
      applyImmediate({ type: 'restart' });
    },
  });

  root.append(hud.element, invModal.element, coverModal.element);
  app.replaceChildren(root);

  const handleSoundEvents = (s: GameState) => {
    const events = s.soundEvents;
    if (!events || events.length === 0) return;
    for (const ev of events) {
      if (ev.id <= lastSoundEventId && seenSoundEventIds.has(ev.id)) continue;
      if (seenSoundEventIds.has(ev.id)) continue;
      if (ev.id > lastSoundEventId) lastSoundEventId = ev.id;
      seenSoundEventIds.add(ev.id);
      if (seenSoundEventIds.size > MAX_SEEN_SOUND_EVENTS) {
        const oldest = seenSoundEventIds.values().next().value;
        if (oldest !== undefined) seenSoundEventIds.delete(oldest);
      }

      sfx.playCue(ev.cue, ev.volume);
      if (ev.cue === 'black_hole_cast') {
        renderer.addShake(5);
      } else if (ev.cue === 'weapon_m4a4') {
        renderer.addShake(3);
      }
    }
  };

  const openCoverForCurrentPhase = () => {
    const summary = state.lastIssueSummary ?? buildFallbackSummary(state);
    const offlineCover = generateOfflineComicCover(summary);
    coverModal.show(state, summary, offlineCover);

    const token = ++coverRequestToken;
    void Promise.resolve(generateComicCover(summary))
      .then((asyncCover) => {
        if (token !== coverRequestToken) return;
        if (
          state.phase === 'intermission' ||
          state.phase === 'extracted' ||
          state.phase === 'gameover'
        ) {
          coverModal.show(state, summary, asyncCover);
        }
      })
      .catch(() => {
        // Keep offline deterministic cover on any async failure.
      });
  };

  // ===== Input Listeners =====
  window.addEventListener('resize', () => renderer.resize());

  window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseScreen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      sfx.unlock();
      mouseDown = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
  });

  window.addEventListener('blur', () => {
    keys.clear();
    shiftHeld = false;
    ctrlHeld = false;
    mouseDown = false;
  });

  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    const k = e.key.toLowerCase();
    const isPlaying = state.phase === 'day' || state.phase === 'night';

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.key === 'Shift') {
      shiftHeld = true;
    } else {
      shiftHeld = e.shiftKey;
    }
    if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.key === 'Control') {
      ctrlHeld = true;
    } else {
      ctrlHeld = e.ctrlKey;
    }

    if (k === 'tab') {
      e.preventDefault();
      invModal.toggle('inventory', state);
      return;
    }
    if (
      k === 'arrowup' ||
      k === 'arrowdown' ||
      k === 'arrowleft' ||
      k === 'arrowright'
    ) {
      e.preventDefault();
    }
    if (
      isPlaying &&
      !invModal.open &&
      e.ctrlKey &&
      (k === 'a' || k === 's' || k === 'd')
    ) {
      e.preventDefault();
    }
    if (k === 'escape') {
      invModal.close();
      return;
    }
    if (k === 'i' && !e.ctrlKey && !e.metaKey) {
      invModal.toggle('inventory', state);
      return;
    }
    if (k === 'b' && !e.ctrlKey && !e.metaKey) {
      invModal.toggle('shop', state);
      return;
    }
    if (k === 'm' && !e.ctrlKey && !e.metaKey) {
      sfx.setMuted(!sfx.isMuted());
      return;
    }
    if (k === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (invModal.open || !isPlaying) return;
      crouchToggled = !crouchToggled;
      return;
    }
    if (
      k === 'n' ||
      k === 'e' ||
      k === '1' ||
      k === '2' ||
      k === '3' ||
      k === '4' ||
      e.code === 'Digit4'
    ) {
      if (invModal.open || !isPlaying) return;
    }
    if (k === 'n' && state.phase === 'day') {
      state.lastDirectorPlan = evaluateDirectorPlan(state);
      sfx.playAlert();
      queueAction({ type: 'startNight' });
      return;
    }
    if (k === 'e') {
      interactQueued = true;
    }
    if (k === '1') {
      triggerAbility('black_hole');
      return;
    }
    if (k === '2') {
      triggerAbility('magnetic_boots');
      return;
    }
    if (k === '3') {
      triggerAbility('druid_heal_thorns');
      return;
    }
    if (k === '4' || e.code === 'Digit4') {
      triggerAbility(e.shiftKey || shiftHeld ? 'deploy_extractor' : 'deploy_turret');
      return;
    }

    keys.add(k);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    shiftHeld = e.shiftKey;
    ctrlHeld = e.ctrlKey;
  });

  // ===== Main Loop =====
  let lastTime = performance.now();

  const frame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const modalBlocking = invModal.open;
    const isPlaying = state.phase === 'day' || state.phase === 'night';

    let mx = 0;
    let my = 0;
    if (isPlaying && !modalBlocking) {
      if (keys.has('w') || keys.has('arrowup')) {
        mx -= 1;
        my -= 1;
      }
      if (keys.has('s') || keys.has('arrowdown')) {
        mx += 1;
        my += 1;
      }
      if (keys.has('a') || keys.has('arrowleft')) {
        mx -= 1;
        my += 1;
      }
      if (keys.has('d') || keys.has('arrowright')) {
        mx += 1;
        my -= 1;
      }
    }

    const mlen = Math.hypot(mx, my);
    const move: Vec2 = mlen > 0 ? { x: mx / mlen, y: my / mlen } : { x: 0, y: 0 };

    const actionsToSend = pendingActions.splice(0, pendingActions.length);
    const aimWorld = getAimWorld();
    const directorPlan =
      state.phase === 'day' && state.phaseTimer <= dt + 0.05
        ? evaluateDirectorPlan(state)
        : undefined;

    const crouchActive = isPlaying && !modalBlocking && (ctrlHeld || crouchToggled);
    const stealthActive = isPlaying && !modalBlocking && shiftHeld && !crouchActive;

    state = stepSimulation(
      state,
      {
        move,
        aimWorld,
        primaryAttack: isPlaying && !modalBlocking && mouseDown,
        interact: isPlaying && !modalBlocking && interactQueued,
        stealth: stealthActive,
        crouch: crouchActive,
        actions: actionsToSend,
      },
      dt,
      directorPlan,
    );
    interactQueued = false;

    handleSoundEvents(state);

    if (state.phase !== prevPhase) {
      if (
        state.phase === 'intermission' ||
        state.phase === 'extracted' ||
        state.phase === 'gameover'
      ) {
        invModal.close();
        sfx.playPageFlip();
        openCoverForCurrentPhase();
      } else {
        coverModal.hide();
        if (state.phase === 'night') {
          sfx.playAlert();
        }
      }
      prevPhase = state.phase;
    }

    renderer.render(state, dt, {
      aimWorld,
      showAimReticle: isPlaying && !modalBlocking,
      isPosInsideBuilding: (pos: Vec2, building: BuildingDef) => {
        const hit = isWorldPosInsideBuilding(state.map, pos) as unknown;
        if (!hit) return false;
        if (typeof hit === 'string') return hit === building.id;
        if (typeof hit === 'object' && hit !== null && 'id' in hit) {
          return (hit as BuildingDef).id === building.id;
        }
        const ts = state.map.tileSize;
        return (
          pos.x >= building.bounds.x * ts &&
          pos.x <= (building.bounds.x + building.bounds.w) * ts &&
          pos.y >= building.bounds.y * ts &&
          pos.y <= (building.bounds.y + building.bounds.h) * ts
        );
      },
    });

    hud.update(state, sfx.isMuted());
    if (invModal.open) {
      invModal.refresh(state);
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
