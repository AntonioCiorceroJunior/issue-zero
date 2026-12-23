// AI Ally Survivor ("Parceiro de Campo") decision-making.
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

import { canAddItemToInventory, getVocationForItem } from './items';
import type { GameAction, GameState, PlayerInput, SurvivorState, Vec2 } from './types';

function distSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function normalize(dx: number, dy: number): Vec2 {
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1e-5) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

export function computeAllyInput(state: GameState, bot: SurvivorState): PlayerInput {
  const actions: GameAction[] = [];
  let move: Vec2 = { x: 0, y: 0 };
  let aimWorld: Vec2 = { x: bot.pos.x + bot.facing.x * 80, y: bot.pos.y + bot.facing.y * 80 };
  let primaryAttack = false;
  let interact = false;

  if (!bot.alive) {
    return { move, aimWorld, primaryAttack, interact, actions };
  }

  // If the bot has unstudied books in inventory, study them automatically!
  const book = bot.inventory.find((it) => it.category === 'book');
  if (book) {
    actions.push({ type: 'equipOrUseItem', survivorId: bot.id, itemUid: book.uid });
  }

  // If the bot has unequipped weapon/boots/cloak/ring and slot is empty, equip it
  for (const it of bot.inventory) {
    if (it.category === 'weapon' && !bot.equipped.weapon) {
      actions.push({ type: 'equipOrUseItem', survivorId: bot.id, itemUid: it.uid });
      break;
    }
    if (it.category === 'boots' && !bot.equipped.boots) {
      actions.push({ type: 'equipOrUseItem', survivorId: bot.id, itemUid: it.uid });
      break;
    }
    if (it.category === 'cloak' && !bot.equipped.cloak) {
      actions.push({ type: 'equipOrUseItem', survivorId: bot.id, itemUid: it.uid });
      break;
    }
    if (it.category === 'ring' && !bot.equipped.ring) {
      actions.push({ type: 'equipOrUseItem', survivorId: bot.id, itemUid: it.uid });
      break;
    }
  }

  if (state.phase === 'day') {
    // Find nearest uncollected loot near base (within 380 world units) respecting backpack limit
    // and avoiding books of the player's primary vocation when possible.
    const player = state.survivors.find((s) => !s.isBot);
    let nearestLoot = null;
    let bestLootDist = 380 * 380;
    for (const l of state.loot) {
      if (l.collected) continue;
      if (!canAddItemToInventory(bot, l.item.id)) continue;
      if (l.item.category === 'book') {
        const bookVoc = getVocationForItem(l.item.id);
        if (bookVoc && player?.primaryVocation === bookVoc) continue;
        if (
          bookVoc &&
          bot.primaryVocation !== null &&
          bot.secondaryVocation !== null &&
          bot.primaryVocation !== bookVoc &&
          bot.secondaryVocation !== bookVoc
        ) {
          continue;
        }
      }
      const d = distSq(bot.pos, l.pos);
      if (d < bestLootDist) {
        bestLootDist = d;
        nearestLoot = l;
      }
    }

    if (nearestLoot) {
      const dx = nearestLoot.pos.x - bot.pos.x;
      const dy = nearestLoot.pos.y - bot.pos.y;
      if (bestLootDist < 42 * 42) {
        interact = true;
      } else {
        move = normalize(dx, dy);
      }
      aimWorld = { ...nearestLoot.pos };
      return { move, aimWorld, primaryAttack, interact, actions };
    }

    // Otherwise orbit/mine nearest ore node near base
    let nearestOre = null;
    let bestOreDist = 420 * 420;
    for (const o of state.oreNodes) {
      if (o.depleted) continue;
      const d = distSq(bot.pos, o.pos);
      if (d < bestOreDist) {
        bestOreDist = d;
        nearestOre = o;
      }
    }

    if (nearestOre) {
      const dx = nearestOre.pos.x - bot.pos.x;
      const dy = nearestOre.pos.y - bot.pos.y;
      if (bestOreDist < 52 * 52) {
        interact = true;
      } else {
        move = normalize(dx, dy);
      }
      aimWorld = { ...nearestOre.pos };
    }
    return { move, aimWorld, primaryAttack, interact, actions };
  }

  if (state.phase === 'night') {
    // Reactive magnetic boots if inside an active Black Hole
    const inBlackHole = state.blackHoles.some((bh) => distSq(bot.pos, bh.pos) < bh.radius * bh.radius);
    if (
      inBlackHole &&
      bot.abilities.magnetic_boots.unlocked &&
      !bot.abilities.magnetic_boots.active &&
      bot.abilities.magnetic_boots.cooldown <= 0
    ) {
      actions.push({ type: 'useAbility', survivorId: bot.id, ability: 'magnetic_boots' });
    }

    // Reactive Druid heal if self or ally is below 70% HP
    const hurtAlly = state.survivors.find((s) => s.alive && s.hp < s.maxHp * 0.7);
    if (
      hurtAlly &&
      bot.abilities.druid_heal_thorns.unlocked &&
      bot.abilities.druid_heal_thorns.cooldown <= 0
    ) {
      actions.push({
        type: 'useAbility',
        survivorId: bot.id,
        ability: 'druid_heal_thorns',
        targetWorld: { ...hurtAlly.pos },
      });
    }

    // Defend near base / attack nearest zombie
    let nearestZombie = null;
    let bestZDist = Infinity;
    for (const z of state.zombies) {
      const d = distSq(bot.pos, z.pos);
      if (d < bestZDist) {
        bestZDist = d;
        nearestZombie = z;
      }
    }

    if (nearestZombie) {
      aimWorld = { ...nearestZombie.pos };
      const attackRange = bot.equipped.weapon?.id === 'm4a4' ? 240 : 62;
      if (bestZDist <= attackRange * attackRange) {
        primaryAttack = true;
      } else {
        move = normalize(nearestZombie.pos.x - bot.pos.x, nearestZombie.pos.y - bot.pos.y);
      }
    } else {
      const baseDx = state.map.basePos.x + 56 - bot.pos.x;
      const baseDy = state.map.basePos.y + 18 - bot.pos.y;
      if (baseDx * baseDx + baseDy * baseDy > 30 * 30) {
        move = normalize(baseDx, baseDy);
      }
    }
  }

  return { move, aimWorld, primaryAttack, interact, actions };
}
