// Item catalog, Zero-to-Hero emergent progression, real-time transfers, and upgrades.
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

import {
  MAX_INVENTORY_SLOTS,
  type AbilityId,
  type BackgroundId,
  type CraftingRecipe,
  type CraftingRecipeId,
  type GameState,
  type ItemCategory,
  type ItemId,
  type ItemInstance,
  type OreRarity,
  type SoundCueId,
  type SurvivorAppearance,
  type SurvivorState,
  type VocationId,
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
    description: 'Registros do Reator Zero: induz micro-poços gravitacionais (Buraco Negro) que puxam infectados e aliados desatentos.',
    sellValue: 90,
  },
  manual_engenharia_1: {
    id: 'manual_engenharia_1',
    name: 'Manual de Engenharia',
    rarity: 'raro',
    category: 'book',
    description: 'Esquemas de contenção do Setor 7: libera Torreta Automática, Extrator de Minério e Botas Magnéticas.',
    sellValue: 90,
  },
  capa_mago: {
    id: 'capa_mago',
    name: 'Capa de Mago',
    rarity: 'incomum',
    category: 'cloak',
    description: 'Malha condutora que dissipa carga da Fissura. Com o Anel de Magia, fecha o circuito de Ressonância Arcana.',
    sellValue: 65,
  },
  anel_magia: {
    id: 'anel_magia',
    name: 'Anel de Magia',
    rarity: 'incomum',
    category: 'ring',
    description: 'Ressonador toroidal de fase. Junto da Capa de Mago, canaliza Ressonância Arcana para Cura & Espinhos.',
    sellValue: 65,
  },
  m4a4: {
    id: 'm4a4',
    name: 'M4A4 Tática',
    rarity: 'raro',
    category: 'weapon',
    description: 'Carabina 5.56mm de perímetro. Baixo recuo; o uso contínuo refina a maestria em combate à distância.',
    sellValue: 120,
  },
  espada_longa: {
    id: 'espada_longa',
    name: 'Espada Longa',
    rarity: 'incomum',
    category: 'weapon',
    description: 'Lâmina de aço carbono para contenção silenciosa sem gastar munição. Amplia a maestria em corpo a corpo.',
    sellValue: 100,
  },
  bota_magnetica: {
    id: 'bota_magnetica',
    name: 'Bota Magnética',
    rarity: 'super_raro',
    category: 'boots',
    description: 'Solados eletromagnéticos do Reator Zero. Equipe para ancorar o corpo contra o puxão de um Buraco Negro.',
    sellValue: 140,
  },
  peca_arma: {
    id: 'peca_arma',
    name: 'Peça de Arma',
    rarity: 'comum',
    category: 'material',
    description: 'Ligas, molas e ferrolhos de padrão militar para forjar equipamentos ou converter em créditos.',
    sellValue: 35,
  },
  kit_medico: {
    id: 'kit_medico',
    name: 'Kit Médico',
    rarity: 'comum',
    category: 'consumable',
    description: 'Sutura e estancamento rápido de hemorragia. Use com [Q] para restaurar +35 HP em combate.',
    sellValue: 40,
  },
  adrenalina: {
    id: 'adrenalina',
    name: 'Adrenalina',
    rarity: 'incomum',
    category: 'consumable',
    description: 'Autoinjetor de epinefrina estabilizada. Use com [Q] para descarga simpática de 8s (+35% vel.).',
    sellValue: 55,
  },
  minerio_comum: {
    id: 'minerio_comum',
    name: 'Minério Comum',
    rarity: 'comum',
    category: 'ore',
    description: 'Fragmento metálico superficial ionizado pela Fissura. Base para forja simples e troca por créditos.',
    sellValue: 25,
  },
  minerio_incomum: {
    id: 'minerio_incomum',
    name: 'Minério Incomum',
    rarity: 'incomum',
    category: 'ore',
    description: 'Cristal esverdeado com carga bioelétrica residual. Estabiliza compostos químicos e reforça ligas.',
    sellValue: 45,
  },
  minerio_raro: {
    id: 'minerio_raro',
    name: 'Minério Raro',
    rarity: 'raro',
    category: 'ore',
    description: 'Liga azulada supercondutora gerada pela onda de choque do Setor 7. Essencial para circuitos de precisão.',
    sellValue: 80,
  },
  minerio_super_raro: {
    id: 'minerio_super_raro',
    name: 'Minério Super Raro',
    rarity: 'super_raro',
    category: 'ore',
    description: 'Núcleo púrpura gravitacional instável. Suporta campos magnéticos extremos e forjas avançadas.',
    sellValue: 135,
  },
  minerio_ultra_raro: {
    id: 'minerio_ultra_raro',
    name: 'Minério Ultra Raro',
    rarity: 'ultra_raro',
    category: 'ore',
    description: 'Fragmento dourado puro da Singularidade Zero. Fonte de energia máxima de uma Edição.',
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
  kind: 'system' | 'levelup' | 'transfer' | 'loot' | 'heal' = 'system',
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

function pushSoundEvent(
  state: GameState,
  cue: SoundCueId,
  pos: { x: number; y: number },
  volume = 0.85,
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

export function isStackableCategory(category: ItemCategory): boolean {
  return category === 'ore' || category === 'material' || category === 'consumable';
}

export function canAddItemToInventory(
  survivor: SurvivorState,
  itemId: ItemId,
): boolean {
  const def = ITEM_CATALOG[itemId];
  if (isStackableCategory(def.category)) {
    if (survivor.inventory.some((it) => it.id === itemId)) {
      return true;
    }
  }
  const limit = survivor.maxInventorySlots || MAX_INVENTORY_SLOTS;
  return survivor.inventory.length < limit;
}

export function addItemToInventory(
  survivor: SurvivorState,
  item: ItemInstance,
  force = false,
): boolean {
  if (isStackableCategory(item.category)) {
    const existing = survivor.inventory.find((it) => it.id === item.id);
    if (existing) {
      existing.quantity += item.quantity;
      return true;
    }
  }
  const limit = survivor.maxInventorySlots || MAX_INVENTORY_SLOTS;
  if (!force && survivor.inventory.length >= limit) {
    return false;
  }
  survivor.inventory.push(item);
  return true;
}

export function getVocationForItem(id: ItemId): VocationId | null {
  switch (id) {
    case 'livro_fisica_1':
      return 'fisico';
    case 'manual_engenharia_1':
    case 'bota_magnetica':
      return 'engenheiro';
    case 'capa_mago':
    case 'anel_magia':
      return 'arcanista';
    case 'm4a4':
    case 'espada_longa':
      return 'vanguarda';
    default:
      return null;
  }
}

export function getVocationForAbility(id: AbilityId): VocationId | null {
  switch (id) {
    case 'black_hole':
      return 'fisico';
    case 'deploy_turret':
    case 'deploy_extractor':
    case 'magnetic_boots':
      return 'engenheiro';
    case 'druid_heal_thorns':
      return 'arcanista';
    default:
      return null;
  }
}

export function tryAssignVocation(
  survivor: SurvivorState,
  vocation: VocationId,
): { ok: boolean; reason?: string } {
  if (survivor.primaryVocation === vocation || survivor.secondaryVocation === vocation) {
    return { ok: true };
  }
  if (survivor.primaryVocation === null) {
    survivor.primaryVocation = vocation;
    return { ok: true };
  }
  if (survivor.secondaryVocation === null) {
    survivor.secondaryVocation = vocation;
    return { ok: true };
  }
  return {
    ok: false,
    reason: 'Limite de 2 vocações atingido! Transfira ao aliado ou venda.',
  };
}

export function getAbilityMaxLevel(
  survivor: SurvivorState,
  abilityId: AbilityId,
): number {
  const voc = getVocationForAbility(abilityId);
  if (!voc) return 1;
  if (survivor.primaryVocation === voc) return 5;
  if (survivor.secondaryVocation === voc) return 2;
  return 0;
}

function hasVocationAssigned(survivor: SurvivorState, vocation: VocationId): boolean {
  return survivor.primaryVocation === vocation || survivor.secondaryVocation === vocation;
}

export function syncEmergentAbilities(survivor: SurvivorState): void {
  const hasPhysicsBook = survivor.studiedBooks.includes('livro_fisica_1');
  const bh = survivor.abilities.black_hole;
  const bhAllowed = hasVocationAssigned(survivor, 'fisico');
  bh.unlocked = hasPhysicsBook && bhAllowed;
  if (bh.unlocked) {
    const cap = getAbilityMaxLevel(survivor, 'black_hole');
    bh.level = Math.min(cap, Math.max(1, bh.level));
  }

  const hasEngBook = survivor.studiedBooks.includes('manual_engenharia_1');
  const engAllowed = hasVocationAssigned(survivor, 'engenheiro');
  for (const key of ['deploy_turret', 'deploy_extractor'] as const) {
    const ab = survivor.abilities[key];
    ab.unlocked = hasEngBook && engAllowed;
    if (ab.unlocked) {
      const cap = getAbilityMaxLevel(survivor, key);
      ab.level = Math.min(cap, Math.max(1, ab.level));
    }
  }

  const hasMagBootsItem = survivor.equipped.boots?.id === 'bota_magnetica';
  const boots = survivor.abilities.magnetic_boots;
  boots.unlocked = (hasEngBook || hasMagBootsItem) && engAllowed;
  if (boots.unlocked) {
    const cap = getAbilityMaxLevel(survivor, 'magnetic_boots');
    boots.level = Math.min(
      cap,
      Math.max(boots.level, hasMagBootsItem ? survivor.equipped.boots!.level : 0, 1),
    );
  } else {
    boots.active = false;
  }

  const hasCloak = survivor.equipped.cloak?.id === 'capa_mago';
  const hasRing = survivor.equipped.ring?.id === 'anel_magia';
  const druid = survivor.abilities.druid_heal_thorns;
  const druidAllowed = hasVocationAssigned(survivor, 'arcanista');
  druid.unlocked = hasCloak && hasRing && druidAllowed;
  if (druid.unlocked) {
    const cap = getAbilityMaxLevel(survivor, 'druid_heal_thorns');
    druid.level = Math.min(cap, Math.max(1, druid.level));
  }
}

export function useConsumable(
  state: GameState,
  survivorId: string,
  itemUid?: string,
): GameState {
  const survivor = state.survivors.find((s) => s.id === survivorId);
  if (!survivor || !survivor.alive) return state;

  let idx = -1;
  if (itemUid) {
    idx = survivor.inventory.findIndex(
      (it) => it.uid === itemUid && it.category === 'consumable',
    );
  } else {
    const wantMedkit = survivor.hp < survivor.maxHp * 0.85;
    if (wantMedkit) {
      idx = survivor.inventory.findIndex((it) => it.id === 'kit_medico');
    }
    if (idx === -1) {
      idx = survivor.inventory.findIndex((it) => it.id === 'adrenalina');
    }
    if (idx === -1 && survivor.hp < survivor.maxHp) {
      idx = survivor.inventory.findIndex((it) => it.id === 'kit_medico');
    }
  }

  if (idx === -1) {
    addFloatingEvent(state, 'Sem consumível disponível!', survivor.pos, '#ffb74d', 'system');
    pushSoundEvent(state, 'alert', survivor.pos, 0.5);
    return state;
  }

  const item = survivor.inventory[idx];
  if (item.id === 'kit_medico') {
    if (survivor.hp >= survivor.maxHp) {
      addFloatingEvent(state, 'HP já está cheio!', survivor.pos, '#cfd8dc', 'system');
      return state;
    }
    const heal = Math.min(35, survivor.maxHp - survivor.hp);
    survivor.hp += heal;
    if (item.quantity > 1) {
      item.quantity -= 1;
    } else {
      survivor.inventory.splice(idx, 1);
    }
    addFloatingEvent(state, `+${Math.round(heal)} HP`, survivor.pos, '#69f0ae', 'heal');
    pushSoundEvent(state, 'loot_pickup', survivor.pos, 0.8);
    return state;
  }

  if (item.id === 'adrenalina') {
    survivor.speedBuffTimer = Math.max(survivor.speedBuffTimer, 8);
    if (item.quantity > 1) {
      item.quantity -= 1;
    } else {
      survivor.inventory.splice(idx, 1);
    }
    addFloatingEvent(state, 'ADRENALINA! +35% VEL', survivor.pos, '#ffeb3b', 'levelup');
    pushSoundEvent(state, 'boot_on', survivor.pos, 0.75);
    return state;
  }

  return state;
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

  if (item.category === 'consumable') {
    return useConsumable(state, survivorId, item.uid);
  }

  if (item.category === 'book') {
    const voc = getVocationForItem(item.id);
    if (voc) {
      const check = tryAssignVocation(survivor, voc);
      if (!check.ok) {
        addFloatingEvent(state, check.reason!, survivor.pos, '#ff5252', 'system');
        pushSoundEvent(state, 'alert', survivor.pos, 0.65);
        return state;
      }
    }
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
    pushSoundEvent(state, 'book_study', survivor.pos, 0.85);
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
    pushSoundEvent(state, 'loot_pickup', survivor.pos, 0.75);
    addFloatingEvent(state, `+$${payout}`, survivor.pos, '#ffd54f', 'loot');
    return state;
  }

  // Check vocation rule before equipping
  const itemVoc = getVocationForItem(item.id);
  if (itemVoc) {
    const check = tryAssignVocation(survivor, itemVoc);
    if (!check.ok) {
      addFloatingEvent(state, check.reason!, survivor.pos, '#ff5252', 'system');
      pushSoundEvent(state, 'alert', survivor.pos, 0.65);
      return state;
    }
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

  if (item.id === 'capa_mago' || item.id === 'anel_magia') {
    pushSoundEvent(state, 'magic_cloak_equip', survivor.pos, 0.8);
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
  let fromInvIdx = from.inventory.findIndex((it) => it.uid === itemUid);
  let fromSlot: 'weapon' | 'cloak' | 'ring' | 'boots' | null = null;
  if (fromInvIdx !== -1) {
    item = from.inventory[fromInvIdx];
  } else {
    for (const slot of ['weapon', 'cloak', 'ring', 'boots'] as const) {
      if (from.equipped[slot]?.uid === itemUid) {
        item = from.equipped[slot];
        fromSlot = slot;
        break;
      }
    }
  }

  if (!item) return state;

  if (!canAddItemToInventory(to, item.id)) {
    addFloatingEvent(
      state,
      `Mochila de ${to.name} cheia! (${to.inventory.length}/${to.maxInventorySlots})`,
      to.pos,
      '#ff5252',
      'system',
    );
    pushSoundEvent(state, 'alert', to.pos, 0.55);
    return state;
  }

  if (fromInvIdx !== -1) {
    from.inventory.splice(fromInvIdx, 1);
  } else if (fromSlot) {
    delete from.equipped[fromSlot];
  }

  addItemToInventory(to, item);
  syncEmergentAbilities(from);
  syncEmergentAbilities(to);

  pushSoundEvent(state, 'loot_pickup', to.pos, 0.75);
  addFloatingEvent(
    state,
    `PASSOU ${item.name.toUpperCase()}!`,
    { x: (from.pos.x + to.pos.x) / 2, y: (from.pos.y + to.pos.y) / 2 - 12 },
    '#ffeb3b',
    'transfer',
  );
  return state;
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_kit_medico',
    name: 'Kit Médico',
    description: 'Adapta selante térmico e fixadores metálicos em um Kit Médico de estancamento rápido (+35 HP).',
    ingredients: [
      { itemId: 'minerio_comum', quantity: 1 },
      { itemId: 'peca_arma', quantity: 1 },
    ],
    moneyCost: 15,
    resultItemId: 'kit_medico',
    resultQuantity: 1,
    resultRarity: 'comum',
  },
  {
    id: 'craft_adrenalina',
    name: 'Adrenalina',
    description: 'Estabiliza epinefrina com cristal bioelétrico para um autoinjetor de 8s (+35% vel.).',
    ingredients: [
      { itemId: 'minerio_incomum', quantity: 1 },
      { itemId: 'peca_arma', quantity: 1 },
    ],
    moneyCost: 25,
    resultItemId: 'adrenalina',
    resultQuantity: 1,
    resultRarity: 'incomum',
  },
  {
    id: 'craft_upgrade_weapon',
    name: 'Reforçar Arma',
    description: 'Recalibra folgas e reforça o conjunto da arma equipada em +1 nível (até Nv. 5).',
    ingredients: [
      { itemId: 'peca_arma', quantity: 2 },
      { itemId: 'minerio_incomum', quantity: 1 },
    ],
    moneyCost: 55,
    upgradesEquippedWeapon: true,
    resultRarity: 'incomum',
  },
  {
    id: 'craft_m4a4',
    name: 'M4A4 Tática',
    description: 'Reconstrói gatilho, ferrolho e estabilização supercondutora de uma M4A4 Tática completa.',
    ingredients: [
      { itemId: 'peca_arma', quantity: 3 },
      { itemId: 'minerio_raro', quantity: 2 },
    ],
    moneyCost: 110,
    resultItemId: 'm4a4',
    resultQuantity: 1,
    resultRarity: 'raro',
  },
  {
    id: 'craft_bota_magnetica',
    name: 'Bota Magnética',
    description: 'Acopla bobinas supercondutoras a um núcleo gravitacional para resistir a Buracos Negros.',
    ingredients: [
      { itemId: 'minerio_raro', quantity: 2 },
      { itemId: 'minerio_super_raro', quantity: 1 },
      { itemId: 'peca_arma', quantity: 2 },
    ],
    moneyCost: 140,
    resultItemId: 'bota_magnetica',
    resultQuantity: 1,
    resultRarity: 'super_raro',
  },
  {
    id: 'craft_nucleo_obra_prima',
    name: 'Núcleo Obra-Prima',
    description: 'Condensa a Singularidade Zero para levar a arma equipada ao Nv. 5 ou forjar uma Bota Magnética Nv. 4.',
    ingredients: [
      { itemId: 'minerio_ultra_raro', quantity: 1 },
      { itemId: 'minerio_super_raro', quantity: 2 },
    ],
    moneyCost: 200,
    upgradesEquippedWeapon: true,
    resultItemId: 'bota_magnetica',
    resultQuantity: 1,
    resultRarity: 'ultra_raro',
  },
];

function countItemQuantity(survivor: SurvivorState, itemId: ItemId): number {
  let total = 0;
  for (const it of survivor.inventory) {
    if (it.id === itemId) total += it.quantity;
  }
  return total;
}

function consumeItemQuantity(survivor: SurvivorState, itemId: ItemId, amount: number): void {
  let remaining = amount;
  for (let i = survivor.inventory.length - 1; i >= 0 && remaining > 0; i--) {
    const it = survivor.inventory[i];
    if (it.id !== itemId) continue;
    if (it.quantity > remaining) {
      it.quantity -= remaining;
      remaining = 0;
    } else {
      remaining -= it.quantity;
      survivor.inventory.splice(i, 1);
    }
  }
}

export function craftRecipe(
  state: GameState,
  survivorId: string,
  recipeId: CraftingRecipeId,
): GameState {
  const survivor = state.survivors.find((s) => s.id === survivorId);
  if (!survivor || !survivor.alive) return state;

  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return state;

  if (survivor.money < recipe.moneyCost) {
    addFloatingEvent(state, `Créditos insuficientes ($${recipe.moneyCost})!`, survivor.pos, '#ff5252', 'system');
    pushSoundEvent(state, 'alert', survivor.pos, 0.6);
    return state;
  }

  for (const ing of recipe.ingredients) {
    if (countItemQuantity(survivor, ing.itemId) < ing.quantity) {
      addFloatingEvent(
        state,
        `Falta ${ITEM_CATALOG[ing.itemId].name}!`,
        survivor.pos,
        '#ff5252',
        'system',
      );
      pushSoundEvent(state, 'alert', survivor.pos, 0.6);
      return state;
    }
  }

  if (recipe.id === 'craft_upgrade_weapon') {
    const weapon = survivor.equipped.weapon;
    if (!weapon) {
      addFloatingEvent(state, 'Equipe uma arma para reforçar!', survivor.pos, '#ff5252', 'system');
      pushSoundEvent(state, 'alert', survivor.pos, 0.6);
      return state;
    }
    if (weapon.level >= 5) {
      addFloatingEvent(state, 'Arma já está no nível máximo (5)!', survivor.pos, '#ffd54f', 'system');
      pushSoundEvent(state, 'alert', survivor.pos, 0.6);
      return state;
    }
    survivor.money -= recipe.moneyCost;
    for (const ing of recipe.ingredients) {
      consumeItemQuantity(survivor, ing.itemId, ing.quantity);
    }
    weapon.level += 1;
    addFloatingEvent(state, `FORJADO: ${weapon.name} NV ${weapon.level}!`, survivor.pos, '#69f0ae', 'levelup');
    pushSoundEvent(state, 'machine_on', survivor.pos, 0.85);
    return state;
  }

  if (recipe.id === 'craft_nucleo_obra_prima') {
    const weapon = survivor.equipped.weapon;
    if (weapon && weapon.level < 5) {
      survivor.money -= recipe.moneyCost;
      for (const ing of recipe.ingredients) {
        consumeItemQuantity(survivor, ing.itemId, ing.quantity);
      }
      weapon.level = 5;
      addFloatingEvent(state, `OBRA-PRIMA: ${weapon.name} NV 5!`, survivor.pos, '#ffca28', 'levelup');
      pushSoundEvent(state, 'machine_on', survivor.pos, 0.9);
      return state;
    }
    if (!canAddItemToInventory(survivor, 'bota_magnetica')) {
      addFloatingEvent(state, 'Mochila cheia para criar Bota Magnética!', survivor.pos, '#ff5252', 'system');
      pushSoundEvent(state, 'alert', survivor.pos, 0.6);
      return state;
    }
    survivor.money -= recipe.moneyCost;
    for (const ing of recipe.ingredients) {
      consumeItemQuantity(survivor, ing.itemId, ing.quantity);
    }
    const crafted = createItem('bota_magnetica', `it_${state.nextEntityId++}`, 1, 4);
    addItemToInventory(survivor, crafted, true);
    addFloatingEvent(state, 'OBRA-PRIMA: BOTA MAGNÉTICA NV 4!', survivor.pos, '#ffca28', 'levelup');
    pushSoundEvent(state, 'machine_on', survivor.pos, 0.9);
    return state;
  }

  if (!recipe.resultItemId) return state;
  if (!canAddItemToInventory(survivor, recipe.resultItemId)) {
    addFloatingEvent(
      state,
      `Mochila cheia! (${survivor.inventory.length}/${survivor.maxInventorySlots})`,
      survivor.pos,
      '#ff5252',
      'system',
    );
    pushSoundEvent(state, 'alert', survivor.pos, 0.6);
    return state;
  }

  survivor.money -= recipe.moneyCost;
  for (const ing of recipe.ingredients) {
    consumeItemQuantity(survivor, ing.itemId, ing.quantity);
  }
  const crafted = createItem(
    recipe.resultItemId,
    `it_${state.nextEntityId++}`,
    recipe.resultQuantity ?? 1,
    1,
  );
  addItemToInventory(survivor, crafted, true);
  addFloatingEvent(state, `FORJADO: ${crafted.name}!`, survivor.pos, '#ffd54f', 'loot');
  pushSoundEvent(state, 'machine_on', survivor.pos, 0.85);
  return state;
}

export const BACKGROUNDS: Record<
  BackgroundId,
  { label: string; description: string; startingBonusText: string }
> = {
  civil: {
    label: 'Civil',
    description: 'Morador do Setor 7 evacuado às pressas; adapta-se a qualquer especialização de campo.',
    startingBonusText: '+$35 créditos iniciais',
  },
  paramedico: {
    label: 'Paramédico',
    description: 'Técnico de resgate acostumado a triagem de emergência e ferimentos severos.',
    startingBonusText: '+10 HP Máx e 1 Kit Médico',
  },
  mecanico: {
    label: 'Mecânico',
    description: 'Profissional de manutenção com domínio de peças militares, ferramentas e calibração.',
    startingBonusText: '2 Peças de Arma e +$20',
  },
  cientista: {
    label: 'Cientista',
    description: 'Pesquisador familiarizado com o Reator Zero e leituras anômalas da Fissura.',
    startingBonusText: '+2 INT e +$15',
  },
  vigia: {
    label: 'Vigia',
    description: 'Ronda noturna do perímetro com reflexos rápidos e acesso a estimulantes de turno.',
    startingBonusText: '+1 AGI e 1 Adrenalina',
  },
};

export function applyPlayerCustomization(
  state: GameState,
  options: { name: string; appearance: SurvivorAppearance; background: BackgroundId },
): GameState {
  const player = state.survivors.find((s) => !s.isBot);
  if (!player) return state;

  const trimmed = options.name.trim().slice(0, 20);
  player.name = trimmed.length >= 2 ? trimmed : 'Sobrevivente';
  player.appearance = { ...options.appearance };
  player.background = options.background;

  switch (options.background) {
    case 'civil':
      player.money += 35;
      break;
    case 'paramedico':
      player.maxHp += 10;
      player.hp = Math.min(player.maxHp, player.hp + 10);
      addItemToInventory(
        player,
        createItem('kit_medico', `it_${state.nextEntityId++}`, 1, 1),
        true,
      );
      break;
    case 'mecanico':
      player.money += 20;
      addItemToInventory(
        player,
        createItem('peca_arma', `it_${state.nextEntityId++}`, 2, 1),
        true,
      );
      break;
    case 'cientista':
      player.stats.intelligence += 2;
      player.money += 15;
      break;
    case 'vigia':
      player.stats.agility += 1;
      player.baseSpeed += 10;
      addItemToInventory(
        player,
        createItem('adrenalina', `it_${state.nextEntityId++}`, 1, 1),
        true,
      );
      break;
  }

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
  const maxLevel = getAbilityMaxLevel(survivor, target);
  if (!ab.unlocked || maxLevel <= 0 || ab.level >= maxLevel) {
    if (ab.unlocked && maxLevel > 0 && ab.level >= maxLevel) {
      addFloatingEvent(
        state,
        `Limite da vocação atingido (Nv ${maxLevel})!`,
        survivor.pos,
        '#ffb74d',
        'system',
      );
    }
    return state;
  }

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
