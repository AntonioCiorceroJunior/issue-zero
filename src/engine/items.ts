// Item catalog, Zero-to-Hero emergent progression, real-time transfers, and upgrades.
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

import type {
  AbilityId,
  GameState,
  ItemCategory,
  ItemId,
  ItemInstance,
  OreRarity,
  SurvivorState,
} from './types';

export interface ItemCatalogEntry {
  id: ItemId;
  name: string;
  rarity: OreRarity;
  category: ItemCategory;
  description: string;
  sellValue: number;
}

export const ITEM_CATALOG: Record<ItemId, ItemCatalogEntry> = {
  livro_fisica_1: {
    id: 'livro_fisica_1',
    name: 'Livro de Física Vol. 1',
    rarity: 'raro',
    category: 'book',
    description: 'Estude para desbloquear o Buraco Negro (e arrastar zumbis — ou aliados desatentos!).',
    sellValue: 90,
  },
  manual_engenharia_1: {
    id: 'manual_engenharia_1',
    name: 'Manual de Engenharia',
    rarity: 'raro',
    category: 'book',
    description: 'Desbloqueia Botas Magnéticas, Torreta Automática e Extrator de Minério.',
    sellValue: 90,
  },
  capa_mago: {
    id: 'capa_mago',
    name: 'Capa de Mago',
    rarity: 'incomum',
    category: 'cloak',
    description: 'Tecido arcano encontrado no bairro. Combine com o Anel de Magia para despertar o Druida.',
    sellValue: 65,
  },
  anel_magia: {
    id: 'anel_magia',
    name: 'Anel de Magia',
    rarity: 'incomum',
    category: 'ring',
    description: 'Foca energia natural. Junto da Capa de Mago, desbloqueia Cura & Espinhos.',
    sellValue: 65,
  },
  m4a4: {
    id: 'm4a4',
    name: 'M4A4 Tática',
    rarity: 'raro',
    category: 'weapon',
    description: 'Rifle de assalto confiável. Quanto mais atira, maior a maestria em distância.',
    sellValue: 120,
  },
  espada_longa: {
    id: 'espada_longa',
    name: 'Espada Longa',
    rarity: 'incomum',
    category: 'weapon',
    description: 'Lâmina pesada de corpo a corpo. Aumenta maestria em cortes amplos.',
    sellValue: 100,
  },
  bota_magnetica: {
    id: 'bota_magnetica',
    name: 'Bota Magnética',
    rarity: 'super_raro',
    category: 'boots',
    description: 'Âncora eletromagnética. Equipe para ativar e segurar o puxão de um Buraco Negro.',
    sellValue: 140,
  },
  peca_arma: {
    id: 'peca_arma',
    name: 'Peça de Arma',
    rarity: 'comum',
    category: 'material',
    description: 'Sucata militar útil para reforçar o arsenal e converter em créditos.',
    sellValue: 35,
  },
  kit_medico: {
    id: 'kit_medico',
    name: 'Kit Médico',
    rarity: 'comum',
    category: 'consumable',
    description: 'Suprimento de emergência. Use com [Q] para restaurar +35 HP.',
    sellValue: 40,
  },
  adrenalina: {
    id: 'adrenalina',
    name: 'Adrenalina',
    rarity: 'incomum',
    category: 'consumable',
    description: 'Injetor tático. Use com [Q] para ganhar +35% de velocidade por 8s.',
    sellValue: 55,
  },
  minerio_comum: {
    id: 'minerio_comum',
    name: 'Minério Comum',
    rarity: 'comum',
    category: 'ore',
    description: 'Fragmento metálico básico. Use para vender por créditos.',
    sellValue: 25,
  },
  minerio_incomum: {
    id: 'minerio_incomum',
    name: 'Minério Incomum',
    rarity: 'incomum',
    category: 'ore',
    description: 'Cristal esverdeado energético. Bom retorno na oficina.',
    sellValue: 45,
  },
  minerio_raro: {
    id: 'minerio_raro',
    name: 'Minério Raro',
    rarity: 'raro',
    category: 'ore',
    description: 'Liga azulada altamente condutiva.',
    sellValue: 80,
  },
  minerio_super_raro: {
    id: 'minerio_super_raro',
    name: 'Minério Super Raro',
    rarity: 'super_raro',
    category: 'ore',
    description: 'Núcleo púrpura instável de alto valor.',
    sellValue: 135,
  },
  minerio_ultra_raro: {
    id: 'minerio_ultra_raro',
    name: 'Minério Ultra Raro',
    rarity: 'ultra_raro',
    category: 'ore',
    description: 'Fragmento dourado cósmico da Edição!',
    sellValue: 220,
  },
};

export function createItem(
  id: ItemId,
  nextUid: string,
  quantity = 1,
  level = 1,
): ItemInstance {
  const def = ITEM_CATALOG[id];
  return {
    uid: nextUid,
    id: def.id,
    name: def.name,
    quantity,
    level,
    rarity: def.rarity,
    category: def.category,
    description: def.description,
  };
}

function addFloatingEvent(
  state: GameState,
  text: string,
  pos: { x: number; y: number },
  color: string,
  kind: 'system' | 'levelup' | 'transfer' | 'loot' = 'system',
): void {
  const id = `ev_${state.nextEntityId++}`;
  state.events.push({
    id,
    kind,
    text,
    pos: { x: pos.x, y: pos.y },
    color,
    ttl: 2.2,
    maxTtl: 2.2,
    scale: 1,
  });
}

export function syncEmergentAbilities(survivor: SurvivorState): void {
  const hasPhysicsBook = survivor.studiedBooks.includes('livro_fisica_1');
  const bh = survivor.abilities.black_hole;
  bh.unlocked = hasPhysicsBook;
  if (hasPhysicsBook) {
    bh.level = Math.max(1, bh.level);
  }

  const hasEngBook = survivor.studiedBooks.includes('manual_engenharia_1');
  for (const key of ['deploy_turret', 'deploy_extractor'] as const) {
    const ab = survivor.abilities[key];
    ab.unlocked = hasEngBook;
    if (hasEngBook) {
      ab.level = Math.max(1, ab.level);
    }
  }

  const hasMagBootsItem = survivor.equipped.boots?.id === 'bota_magnetica';
  const boots = survivor.abilities.magnetic_boots;
  boots.unlocked = hasEngBook || hasMagBootsItem;
  if (boots.unlocked) {
    boots.level = Math.max(
      boots.level,
      hasMagBootsItem ? survivor.equipped.boots!.level : 0,
      1,
    );
  } else {
    boots.active = false;
  }

  const hasCloak = survivor.equipped.cloak?.id === 'capa_mago';
  const hasRing = survivor.equipped.ring?.id === 'anel_magia';
  const druid = survivor.abilities.druid_heal_thorns;
  druid.unlocked = hasCloak && hasRing;
  if (druid.unlocked) {
    druid.level = Math.max(1, druid.level);
  }
}

export function equipOrUseItem(
  state: GameState,
  survivorId: string,
  itemUid: string,
): GameState {
  const survivor = state.survivors.find((s) => s.id === survivorId);
  if (!survivor) return state;

  const idx = survivor.inventory.findIndex((it) => it.uid === itemUid);
  if (idx === -1) return state;

  const item = survivor.inventory[idx];

  if (item.category === 'book') {
    if (!survivor.studiedBooks.includes(item.id)) {
      survivor.studiedBooks.push(item.id);
      survivor.stats.intelligence += 1;
    }
    if (item.quantity > 1) {
      item.quantity -= 1;
    } else {
      survivor.inventory.splice(idx, 1);
    }
    syncEmergentAbilities(survivor);
    addFloatingEvent(
      state,
      item.id === 'livro_fisica_1'
        ? 'DESBLOQUEADO: BURACO NEGRO!'
        : 'DESBLOQUEADO: ENGENHARIA!',
      survivor.pos,
      '#40c4ff',
      'levelup',
    );
    return state;
  }

  if (item.category === 'ore' || item.category === 'material') {
    const def = ITEM_CATALOG[item.id];
    const payout = def.sellValue * item.quantity;
    survivor.money += payout;
    survivor.inventory.splice(idx, 1);
    addFloatingEvent(state, `+$${payout}`, survivor.pos, '#ffd54f', 'loot');
    return state;
  }

  // Equipment slots
  let slot: 'weapon' | 'cloak' | 'ring' | 'boots';
  if (item.category === 'weapon') slot = 'weapon';
  else if (item.category === 'cloak') slot = 'cloak';
  else if (item.category === 'ring') slot = 'ring';
  else slot = 'boots';

  const prev = survivor.equipped[slot];
  survivor.equipped[slot] = item;
  survivor.inventory.splice(idx, 1);
  if (prev) {
    survivor.inventory.push(prev);
  }

  const prevDruid = survivor.abilities.druid_heal_thorns.unlocked;
  syncEmergentAbilities(survivor);
  if (!prevDruid && survivor.abilities.druid_heal_thorns.unlocked) {
    addFloatingEvent(
      state,
      'DESBLOQUEADO: DRUIDA & ESPINHOS!',
      survivor.pos,
      '#69f0ae',
      'levelup',
    );
  } else {
    addFloatingEvent(state, `Equipado: ${item.name}`, survivor.pos, '#ffffff', 'system');
  }

  return state;
}

export function transferItem(
  state: GameState,
  fromId: string,
  toId: string,
  itemUid: string,
): GameState {
  if (fromId === toId) return state;
  const from = state.survivors.find((s) => s.id === fromId);
  const to = state.survivors.find((s) => s.id === toId);
  if (!from || !to) return state;

  let item: ItemInstance | undefined;
  const invIdx = from.inventory.findIndex((it) => it.uid === itemUid);
  if (invIdx !== -1) {
    item = from.inventory.splice(invIdx, 1)[0];
  } else {
    for (const slot of ['weapon', 'cloak', 'ring', 'boots'] as const) {
      if (from.equipped[slot]?.uid === itemUid) {
        item = from.equipped[slot];
        delete from.equipped[slot];
        break;
      }
    }
  }

  if (!item) return state;
  to.inventory.push(item);
  syncEmergentAbilities(from);
  syncEmergentAbilities(to);

  addFloatingEvent(
    state,
    `PASSOU ${item.name.toUpperCase()}!`,
    { x: (from.pos.x + to.pos.x) / 2, y: (from.pos.y + to.pos.y) / 2 - 12 },
    '#ffeb3b',
    'transfer',
  );
  return state;
}

export function getUpgradeCost(
  survivor: SurvivorState,
  target: 'strength' | 'agility' | 'vitality' | 'intelligence' | AbilityId,
): number {
  if (
    target === 'strength' ||
    target === 'agility' ||
    target === 'vitality' ||
    target === 'intelligence'
  ) {
    return 40 + survivor.stats[target] * 25;
  }
  const ab = survivor.abilities[target];
  return 70 + Math.max(0, ab.level) * 60;
}

export function buyUpgrade(
  state: GameState,
  survivorId: string,
  target: 'strength' | 'agility' | 'vitality' | 'intelligence' | AbilityId,
): GameState {
  const survivor = state.survivors.find((s) => s.id === survivorId);
  if (!survivor) return state;

  const cost = getUpgradeCost(survivor, target);
  if (survivor.money < cost) return state;

  if (
    target === 'strength' ||
    target === 'agility' ||
    target === 'vitality' ||
    target === 'intelligence'
  ) {
    survivor.money -= cost;
    survivor.stats[target] += 1;
    if (target === 'vitality') {
      survivor.maxHp += 18;
      survivor.hp = Math.min(survivor.maxHp, survivor.hp + 18);
    } else if (target === 'agility') {
      survivor.baseSpeed += 10;
    }
    addFloatingEvent(state, `${target.toUpperCase()} +1!`, survivor.pos, '#ffd54f', 'levelup');
    return state;
  }

  const ab = survivor.abilities[target];
  if (!ab.unlocked || ab.level >= 5) return state;

  survivor.money -= cost;
  ab.level += 1;
  ab.maxCooldown = Math.max(2.5, ab.maxCooldown * 0.92);
  addFloatingEvent(
    state,
    `${target.replace(/_/g, ' ').toUpperCase()} NV ${ab.level}!`,
    survivor.pos,
    '#40c4ff',
    'levelup',
  );
  return state;
}
