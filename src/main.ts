import './ui/styles.css';
import {
  CRAFTING_RECIPES,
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
  CraftingRecipeId,
  GameAction,
  GameState,
  IssueSummary,
  PhaseType,
  Vec2,
} from './engine/types';
import { MusicEngine } from './audio/music';
import { SfxEngine } from './audio/sfx';
import { ComicRenderer } from './render/comicRenderer';
import { screenToWorld } from './render/iso';
import { CharacterCreatorModal } from './ui/characterCreator';
import { ComicCoverModal } from './ui/comicCoverModal';
import { HudView } from './ui/hud';
import { IntroModal } from './ui/introModal';
import { InventoryModal } from './ui/inventoryModal';
import { PauseModal } from './ui/pauseModal';
import { StartMenuModal } from './ui/startMenu';

type ScreenMode = 'menu' | 'creator' | 'intro' | 'playing' | 'paused';

const SAVE_STORAGE_KEY = 'issue_zero_save_v1';

const BUILDING_FIELD_LOGS: Record<string, string> = {
  casa_azul:
    'Casa Azul — Abrigo residencial evacuado às pressas. Bons suprimentos de sobrevivência e vestígios de ressonância.',
  mansao_bairro:
    'Mansão do Bairro — Antiga residência de segurança privada. Armas táticas e ligas raras guardadas antes do blecaute.',
  farmacia_central:
    'Farmácia Central — Ponto de triagem abandonado. Kits médicos e compostos alterados pela Fissura.',
  lab_fisica:
    'Laboratório de Física — Epicentro do Reator de Singularidade Zero. Registros gravitacionais e equipamento experimental.',
  oficina_engenheiro:
    'Oficina do Engenheiro — Garagem de contenção do Setor 7. Peças militares, manuais e protótipos magnéticos.',
};

function hasValidSave(): boolean {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<GameState> | null;
    return (
      typeof parsed === 'object' &&
      parsed !== null &&
      Array.isArray(parsed.survivors) &&
      parsed.survivors.length > 0 &&
      typeof parsed.editionNumber === 'number'
    );
  } catch {
    return false;
  }
}

function saveGameState(state: GameState): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or restricted environment errors.
  }
}

function loadGameState(): GameState | null {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState> | null;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !Array.isArray(parsed.survivors) ||
      parsed.survivors.length === 0 ||
      typeof parsed.editionNumber !== 'number'
    ) {
      return null;
    }
    return parsed as GameState;
  } catch {
    return null;
  }
}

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
      (a, b) => b.roleScore[b.topRole] - a.roleScore[a.topRole],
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
  const music = new MusicEngine();
  sfx.setVolume(0.75);
  music.setVolume(0.45);

  const renderer = new ComicRenderer(canvas);

  let state: GameState = createInitialState('issue-zero-d1');
  let screenMode: ScreenMode = 'menu';
  let prevPhase: PhaseType = state.phase;
  let lastSoundEventId = 0;
  const seenSoundEventIds = new Set<number>();
  const MAX_SEEN_SOUND_EVENTS = 256;
  const discoveredBuildings = new Set<string>();
  let fieldLogTimer: number | null = null;
  let fieldLogFadeTimer: number | null = null;
  const pendingActions: GameAction[] = [];

  const fieldLogEl = document.createElement('div');
  fieldLogEl.className = 'iz-field-log';
  fieldLogEl.style.position = 'fixed';
  fieldLogEl.style.top = '72px';
  fieldLogEl.style.left = '50%';
  fieldLogEl.style.transform = 'translateX(-50%) translateY(-8px)';
  fieldLogEl.style.maxWidth = '560px';
  fieldLogEl.style.padding = '10px 16px';
  fieldLogEl.style.background = 'rgba(18, 20, 26, 0.92)';
  fieldLogEl.style.border = '2px solid #ffd54f';
  fieldLogEl.style.borderRadius = '6px';
  fieldLogEl.style.boxShadow = '0 6px 20px rgba(0, 0, 0, 0.45)';
  fieldLogEl.style.color = '#f5f2e6';
  fieldLogEl.style.fontFamily = 'inherit';
  fieldLogEl.style.fontSize = '13px';
  fieldLogEl.style.lineHeight = '1.35';
  fieldLogEl.style.letterSpacing = '0.2px';
  fieldLogEl.style.textAlign = 'center';
  fieldLogEl.style.pointerEvents = 'none';
  fieldLogEl.style.zIndex = '40';
  fieldLogEl.style.opacity = '0';
  fieldLogEl.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
  fieldLogEl.setAttribute('aria-live', 'polite');

  const hideFieldLogImmediately = () => {
    if (fieldLogTimer !== null) {
      window.clearTimeout(fieldLogTimer);
      fieldLogTimer = null;
    }
    if (fieldLogFadeTimer !== null) {
      window.clearTimeout(fieldLogFadeTimer);
      fieldLogFadeTimer = null;
    }
    fieldLogEl.style.opacity = '0';
    fieldLogEl.style.transform = 'translateX(-50%) translateY(-8px)';
  };

  const showFieldLog = (text: string) => {
    hideFieldLogImmediately();
    fieldLogEl.textContent = text;
    fieldLogEl.style.opacity = '1';
    fieldLogEl.style.transform = 'translateX(-50%) translateY(0)';
    fieldLogTimer = window.setTimeout(() => {
      fieldLogEl.style.opacity = '0';
      fieldLogEl.style.transform = 'translateX(-50%) translateY(-8px)';
      fieldLogFadeTimer = window.setTimeout(() => {
        fieldLogFadeTimer = null;
      }, 400);
      fieldLogTimer = null;
    }, 5500);
  };

  const keys = new Set<string>();
  let shiftHeld = false;
  let ctrlHeld = false;
  let crouchToggled = false;
  let mouseScreen: Vec2 = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
  let mouseDown = false;
  let interactQueued = false;
  let coverRequestToken = 0;
  let ambientTime = 0;

  const unlockAudio = () => {
    sfx.unlock();
    music.unlock();
  };

  const syncMusicMode = () => {
    if (screenMode === 'menu' || screenMode === 'creator' || screenMode === 'intro') {
      music.setMode('menu');
    } else if (state.phase === 'night') {
      music.setMode('night');
    } else {
      music.setMode('day');
    }
  };

  const syncVolumeControls = () => {
    startMenu.setVolumes(music.getVolume(), sfx.getVolume());
    pauseModal.setVolumes(music.getVolume(), sfx.getVolume());
  };

  const setMusicVolume = (volume: number) => {
    unlockAudio();
    music.setVolume(volume);
    syncVolumeControls();
  };

  const setSfxVolume = (volume: number) => {
    unlockAudio();
    sfx.setVolume(volume);
    syncVolumeControls();
  };

  const toggleMute = () => {
    unlockAudio();
    const nextMuted = !sfx.isMuted();
    sfx.setMuted(nextMuted);
    music.setMuted(nextMuted);
  };

  const getPlayer = () =>
    state.survivors.find((s) => !s.isBot) ?? state.survivors[0];

  const getAimWorld = (): Vec2 => {
    const vp = renderer.getViewport();
    return screenToWorld(mouseScreen, renderer.getCamera(), vp.width, vp.height, vp.zoom);
  };

  const clearTransientInputs = () => {
    keys.clear();
    shiftHeld = false;
    ctrlHeld = false;
    mouseDown = false;
    interactQueued = false;
  };

  const queueAction = (action: GameAction) => {
    unlockAudio();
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
    unlockAudio();
    const before = state;
    const beforeSnap = snapshotForAction(before);
    state = applyAction(state, action);
    invModal.refresh(state);
    return state !== before && snapshotForAction(state) !== beforeSnap;
  };

  const triggerAbility = (ability: AbilityId) => {
    if (screenMode !== 'playing') return;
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

  const triggerUseConsumable = (itemUid?: string) => {
    if (screenMode !== 'playing') return;
    if (state.phase !== 'day' && state.phase !== 'night') return;
    const player = getPlayer();
    if (!player || !player.alive) return;
    queueAction({
      type: 'use_consumable',
      survivorId: player.id,
      ...(itemUid ? { itemUid } : {}),
    });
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

  const setScreenMode = (next: ScreenMode) => {
    screenMode = next;
    clearTransientInputs();

    const showHud = next === 'playing' || next === 'paused';
    hud.element.classList.toggle('hidden', !showHud);
    hud.element.style.display = showHud ? '' : 'none';

    if (next === 'menu') {
      startMenu.show(hasValidSave());
      creatorModal.hide();
      introModal.hide();
      pauseModal.hide();
      invModal.close();
      coverModal.hide();
    } else if (next === 'creator') {
      startMenu.hide();
      creatorModal.show();
      introModal.hide();
      pauseModal.hide();
      invModal.close();
      coverModal.hide();
    } else if (next === 'intro') {
      startMenu.hide();
      creatorModal.hide();
      introModal.show();
      pauseModal.hide();
      invModal.close();
      coverModal.hide();
    } else if (next === 'playing') {
      startMenu.hide();
      creatorModal.hide();
      introModal.hide();
      pauseModal.hide();
    } else if (next === 'paused') {
      startMenu.hide();
      creatorModal.hide();
      introModal.hide();
      invModal.close();
      pauseModal.show(music.getVolume(), sfx.getVolume());
    }

    syncMusicMode();
  };

  const hud = new HudView({
    onStartNight: () => {
      if (screenMode !== 'playing') return;
      unlockAudio();
      state.lastDirectorPlan = evaluateDirectorPlan(state);
      sfx.playAlert();
      queueAction({ type: 'startNight' });
    },
    onToggleMute: toggleMute,
    onUseAbility: triggerAbility,
    onOpenInventory: () => {
      if (screenMode !== 'playing') return;
      unlockAudio();
      invModal.toggle('inventory', state);
    },
    onOpenShop: () => {
      if (screenMode !== 'playing') return;
      unlockAudio();
      invModal.toggle('shop', state);
    },
    onUseConsumable: () => {
      triggerUseConsumable();
    },
    onPause: () => {
      if (screenMode === 'playing') {
        setScreenMode('paused');
      } else if (screenMode === 'paused') {
        setScreenMode('playing');
      }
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
    recipes: CRAFTING_RECIPES,
    onCraftRecipe: (recipeId: CraftingRecipeId) => {
      const player = getPlayer();
      if (!player) return;
      if (applyImmediate({ type: 'craft_recipe', survivorId: player.id, recipeId })) {
        sfx.playLootPickup();
      }
    },
    onUseConsumable: (itemUid: string) => {
      const player = getPlayer();
      if (!player) return;
      if (applyImmediate({ type: 'use_consumable', survivorId: player.id, itemUid })) {
        sfx.playLootPickup();
      }
    },
  });

  const coverModal = new ComicCoverModal({
    onExtract: () => {
      sfx.playPageFlip();
      coverModal.hide();
      applyImmediate({ type: 'chooseExtract' });
      saveGameState(state);
    },
    onNextPage: (multiplier) => {
      sfx.playPageFlip();
      coverModal.hide();
      applyImmediate({ type: 'chooseNextPage', multiplier });
      saveGameState(state);
      syncMusicMode();
    },
    onRestart: () => {
      sfx.playPageFlip();
      coverModal.hide();
      lastSoundEventId = 0;
      seenSoundEventIds.clear();
      discoveredBuildings.clear();
      hideFieldLogImmediately();
      crouchToggled = false;
      pendingActions.length = 0;
      applyImmediate({ type: 'restart' });
      prevPhase = state.phase;
      saveGameState(state);
      setScreenMode('playing');
    },
  });

  const startMenu = new StartMenuModal(
    {
      onNewCampaign: () => {
        unlockAudio();
        sfx.playPageFlip();
        state = createInitialState('issue-zero-d1');
        prevPhase = state.phase;
        lastSoundEventId = 0;
        seenSoundEventIds.clear();
        discoveredBuildings.clear();
        hideFieldLogImmediately();
        crouchToggled = false;
        pendingActions.length = 0;
        setScreenMode('creator');
      },
      onContinueCampaign: () => {
        unlockAudio();
        const loaded = loadGameState();
        if (!loaded) {
          startMenu.setHasSave(false);
          return;
        }
        sfx.playPageFlip();
        state = loaded;
        prevPhase = state.phase;
        lastSoundEventId = 0;
        seenSoundEventIds.clear();
        crouchToggled = false;
        pendingActions.length = 0;
        setScreenMode('playing');
        if (
          state.phase === 'intermission' ||
          state.phase === 'extracted' ||
          state.phase === 'gameover'
        ) {
          openCoverForCurrentPhase();
        }
      },
      onMusicVolumeChange: setMusicVolume,
      onSfxVolumeChange: setSfxVolume,
    },
    {
      hasSave: hasValidSave(),
      musicVolume: music.getVolume(),
      sfxVolume: sfx.getVolume(),
    },
  );

  const creatorModal = new CharacterCreatorModal({
    onBack: () => {
      unlockAudio();
      sfx.playPageFlip();
      setScreenMode('menu');
    },
    onConfirm: (result) => {
      unlockAudio();
      sfx.playPageFlip();
      applyImmediate({
        type: 'customize_player',
        name: result.name,
        appearance: result.appearance,
        background: result.background,
      });
      setScreenMode('intro');
    },
  });

  const introModal = new IntroModal({
    onFinish: () => {
      unlockAudio();
      sfx.playPageFlip();
      prevPhase = state.phase;
      saveGameState(state);
      setScreenMode('playing');
    },
  });

  const pauseModal = new PauseModal(
    {
      onResume: () => {
        unlockAudio();
        setScreenMode('playing');
      },
      onSaveAndQuitToMenu: () => {
        unlockAudio();
        saveGameState(state);
        sfx.playPageFlip();
        setScreenMode('menu');
      },
      onMusicVolumeChange: setMusicVolume,
      onSfxVolumeChange: setSfxVolume,
    },
    {
      musicVolume: music.getVolume(),
      sfxVolume: sfx.getVolume(),
    },
  );

  root.append(
    hud.element,
    fieldLogEl,
    invModal.element,
    coverModal.element,
    startMenu.element,
    creatorModal.element,
    introModal.element,
    pauseModal.element,
  );
  app.replaceChildren(root);

  // Start in Main Menu with HUD hidden and living neighborhood canvas behind it
  setScreenMode('menu');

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

  // ===== Input Listeners =====
  window.addEventListener('resize', () => renderer.resize());

  window.addEventListener('pointerdown', () => unlockAudio(), { once: true });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseScreen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      unlockAudio();
      if (screenMode === 'playing') {
        mouseDown = true;
      }
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
  });

  window.addEventListener('blur', () => {
    clearTransientInputs();
  });

  window.addEventListener('keydown', (e) => {
    unlockAudio();
    const k = e.key.toLowerCase();

    if (k === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (screenMode !== 'creator') {
        toggleMute();
        return;
      }
    }

    if (k === 'escape') {
      if (screenMode === 'paused') {
        setScreenMode('playing');
        return;
      }
      if (screenMode === 'playing') {
        if (invModal.open) {
          invModal.close();
          return;
        }
        if (
          state.phase === 'intermission' ||
          state.phase === 'extracted' ||
          state.phase === 'gameover'
        ) {
          return;
        }
        setScreenMode('paused');
        return;
      }
      return;
    }

    if (screenMode !== 'playing') {
      return;
    }

    const isPlayingPhase = state.phase === 'day' || state.phase === 'night';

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
      isPlayingPhase &&
      !invModal.open &&
      e.ctrlKey &&
      (k === 'a' || k === 's' || k === 'd')
    ) {
      e.preventDefault();
    }
    if (k === 'i' && !e.ctrlKey && !e.metaKey) {
      invModal.toggle('inventory', state);
      return;
    }
    if (k === 'b' && !e.ctrlKey && !e.metaKey) {
      invModal.toggle('shop', state);
      return;
    }
    if (k === 'c' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (invModal.open || !isPlayingPhase) return;
      crouchToggled = !crouchToggled;
      return;
    }
    if (
      k === 'q' ||
      k === 'n' ||
      k === 'e' ||
      k === '1' ||
      k === '2' ||
      k === '3' ||
      k === '4' ||
      e.code === 'Digit4'
    ) {
      if (invModal.open || !isPlayingPhase) return;
    }
    if (k === 'q' && !e.repeat) {
      triggerUseConsumable();
      return;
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
    ambientTime += dt;

    const modalBlocking = invModal.open;
    const simRunning = screenMode === 'playing';
    const isPlayingPhase = state.phase === 'day' || state.phase === 'night';
    const aimWorld = getAimWorld();

    if (simRunning) {
      let mx = 0;
      let my = 0;
      if (isPlayingPhase && !modalBlocking) {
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
      const directorPlan =
        state.phase === 'day' && state.phaseTimer <= dt + 0.05
          ? evaluateDirectorPlan(state)
          : undefined;

      const crouchActive = isPlayingPhase && !modalBlocking && (ctrlHeld || crouchToggled);
      const stealthActive = isPlayingPhase && !modalBlocking && shiftHeld && !crouchActive;

      state = stepSimulation(
        state,
        {
          move,
          aimWorld,
          primaryAttack: isPlayingPhase && !modalBlocking && mouseDown,
          interact: isPlayingPhase && !modalBlocking && interactQueued,
          stealth: stealthActive,
          crouch: crouchActive,
          actions: actionsToSend,
        },
        dt,
        directorPlan,
      );
      interactQueued = false;

      handleSoundEvents(state);

      if (isPlayingPhase) {
        const player = getPlayer();
        if (player && player.alive) {
          const enteredBuilding = isWorldPosInsideBuilding(state.map, player.pos);
          if (enteredBuilding && !discoveredBuildings.has(enteredBuilding.id)) {
            discoveredBuildings.add(enteredBuilding.id);
            const logMsg = BUILDING_FIELD_LOGS[enteredBuilding.id];
            if (logMsg) {
              showFieldLog(logMsg);
            }
          }
        }
      }

      if (state.phase !== prevPhase) {
        if (
          state.phase === 'intermission' ||
          state.phase === 'extracted' ||
          state.phase === 'gameover'
        ) {
          invModal.close();
          sfx.playPageFlip();
          if (state.phase === 'extracted') {
            saveGameState(state);
          }
          openCoverForCurrentPhase();
        } else {
          coverModal.hide();
          if (state.phase === 'night') {
            sfx.playAlert();
          }
        }
        prevPhase = state.phase;
        syncMusicMode();
      }
    }

    const useCinematic =
      screenMode === 'menu' || screenMode === 'creator' || screenMode === 'intro';
    const cinematicCamera: Vec2 | undefined = useCinematic
      ? {
          x: state.map.basePos.x + Math.cos(ambientTime * 0.14) * 190,
          y: state.map.basePos.y + Math.sin(ambientTime * 0.11) * 130,
        }
      : undefined;

    const renderState: GameState =
      screenMode === 'playing' ? state : { ...state, time: ambientTime };

    renderer.render(renderState, dt, {
      aimWorld,
      cinematicCamera,
      showAimReticle: simRunning && isPlayingPhase && !modalBlocking,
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

    if (screenMode === 'playing' || screenMode === 'paused') {
      hud.update(state, sfx.isMuted());
    }
    if (screenMode === 'playing' && invModal.open) {
      invModal.refresh(state);
    }

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
