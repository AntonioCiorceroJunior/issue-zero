import {
  MAX_INVENTORY_SLOTS,
  ORE_COLORS,
  type AbilityId,
  type CraftingRecipe,
  type CraftingRecipeId,
  type GameState,
  type ItemId,
  type ItemInstance,
  type SurvivorState,
  type VocationId,
} from '../engine/types';

export type UpgradeTarget =
  | 'strength'
  | 'agility'
  | 'vitality'
  | 'intelligence'
  | AbilityId;

export interface InventoryModalCallbacks {
  getUpgradeCost: (state: GameState, survivorId: string, target: UpgradeTarget) => number;
  onEquipOrUse: (survivorId: string, itemUid: string) => void;
  onTransfer: (fromId: string, toId: string, itemUid: string) => void;
  onBuyUpgrade: (survivorId: string, target: UpgradeTarget) => void;
  recipes?: CraftingRecipe[];
  onCraftRecipe?: (recipeId: CraftingRecipeId) => void;
  onUseConsumable?: (itemUid: string) => void;
}

const STAT_LABELS: Array<{ key: 'strength' | 'agility' | 'vitality' | 'intelligence'; label: string }> = [
  { key: 'strength', label: 'Força' },
  { key: 'agility', label: 'Agilidade' },
  { key: 'vitality', label: 'Vitalidade' },
  { key: 'intelligence', label: 'Inteligência' },
];

const ABILITY_LABELS: Array<{ key: AbilityId; label: string }> = [
  { key: 'black_hole', label: 'Buraco Negro' },
  { key: 'magnetic_boots', label: 'Bota Magnética' },
  { key: 'druid_heal_thorns', label: 'Cura / Espinhos' },
  { key: 'deploy_turret', label: 'Torreta Automática' },
  { key: 'deploy_extractor', label: 'Extrator de Minério' },
];

const VOCATION_LABELS: Record<VocationId, string> = {
  fisico: 'Físico',
  engenheiro: 'Engenheiro',
  arcanista: 'Arcanista',
  vanguarda: 'Vanguarda',
};

const ITEM_SHORT_LABELS: Partial<Record<ItemId, string>> = {
  minerio_comum: 'Minério Comum',
  minerio_incomum: 'Minério Incomum',
  minerio_raro: 'Minério Raro',
  minerio_super_raro: 'Minério Super Raro',
  minerio_ultra_raro: 'Minério Ultra Raro',
  peca_arma: 'Peça de Arma',
  kit_medico: 'Kit Médico',
  adrenalina: 'Adrenalina',
  m4a4: 'M4A4 Tática',
  bota_magnetica: 'Bota Magnética',
};

const FALLBACK_CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_kit_medico',
    name: 'Kit Médico',
    description: 'Restaura +35 HP imediatamente em combate ([Q]).',
    ingredients: [{ itemId: 'minerio_comum', quantity: 2 }],
    moneyCost: 30,
    resultItemId: 'kit_medico',
    resultQuantity: 1,
    resultRarity: 'comum',
  },
  {
    id: 'craft_adrenalina',
    name: 'Adrenalina',
    description: 'Concede +35% de velocidade de movimento por 8s ([Q]).',
    ingredients: [{ itemId: 'minerio_incomum', quantity: 2 }],
    moneyCost: 45,
    resultItemId: 'adrenalina',
    resultQuantity: 1,
    resultRarity: 'incomum',
  },
  {
    id: 'craft_upgrade_weapon',
    name: 'Reforço de Arma',
    description: 'Aprimora o nível da arma atualmente equipada.',
    ingredients: [
      { itemId: 'peca_arma', quantity: 2 },
      { itemId: 'minerio_incomum', quantity: 1 },
    ],
    moneyCost: 120,
    upgradesEquippedWeapon: true,
    resultRarity: 'raro',
  },
  {
    id: 'craft_m4a4',
    name: 'M4A4 Tática',
    description: 'Forja um fuzil tático confiável para defesa de médio alcance.',
    ingredients: [
      { itemId: 'peca_arma', quantity: 3 },
      { itemId: 'minerio_raro', quantity: 2 },
    ],
    moneyCost: 220,
    resultItemId: 'm4a4',
    resultQuantity: 1,
    resultRarity: 'raro',
  },
  {
    id: 'craft_bota_magnetica',
    name: 'Bota Magnética',
    description: 'Ancora o sobrevivente contra o puxão do Buraco Negro.',
    ingredients: [
      { itemId: 'minerio_raro', quantity: 2 },
      { itemId: 'minerio_super_raro', quantity: 1 },
    ],
    moneyCost: 260,
    resultItemId: 'bota_magnetica',
    resultQuantity: 1,
    resultRarity: 'super_raro',
  },
  {
    id: 'craft_nucleo_obra_prima',
    name: 'Núcleo Obra-Prima',
    description: 'Combina minérios lendários para elevar seu equipamento ao ápice.',
    ingredients: [
      { itemId: 'minerio_raro', quantity: 2 },
      { itemId: 'minerio_super_raro', quantity: 1 },
      { itemId: 'minerio_ultra_raro', quantity: 1 },
    ],
    moneyCost: 450,
    upgradesEquippedWeapon: true,
    resultRarity: 'ultra_raro',
  },
];

function countItemInInventory(owner: SurvivorState, itemId: ItemId): number {
  let total = 0;
  for (const it of owner.inventory) {
    if (it.id === itemId) total += it.quantity;
  }
  return total;
}

export class InventoryModal {
  public readonly element: HTMLDivElement;
  private tab: 'inventory' | 'shop' | 'forge' = 'inventory';
  private body: HTMLDivElement;
  private invTabBtn: HTMLButtonElement;
  private shopTabBtn: HTMLButtonElement;
  private forgeTabBtn: HTMLButtonElement;
  private callbacks: InventoryModalCallbacks;
  private lastState: GameState | null = null;
  private lastSignature = '';
  private isOpen = false;

  constructor(callbacks: InventoryModalCallbacks) {
    this.callbacks = callbacks;

    this.element = document.createElement('div');
    this.element.className = 'iz-modal-backdrop hidden';
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.close();
      }
    });

    const modal = document.createElement('div');
    modal.className = 'iz-modal';

    const header = document.createElement('div');
    header.className = 'iz-modal__header';

    const title = document.createElement('h2');
    title.className = 'iz-modal__title';
    title.textContent = 'Mochila Co-op & Oficina HQ';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'iz-btn iz-btn--red';
    closeBtn.textContent = 'Fechar (ESC)';
    closeBtn.addEventListener('click', () => this.close());
    header.append(title, closeBtn);

    const tabs = document.createElement('div');
    tabs.className = 'iz-tabs';

    this.invTabBtn = document.createElement('button');
    this.invTabBtn.className = 'iz-btn iz-btn--yellow';
    this.invTabBtn.textContent = 'Inventário & Troca (I)';
    this.invTabBtn.addEventListener('click', () => {
      this.tab = 'inventory';
      if (this.lastState) this.render(this.lastState);
    });

    this.shopTabBtn = document.createElement('button');
    this.shopTabBtn.className = 'iz-btn';
    this.shopTabBtn.textContent = 'Loja / Upgrades (B)';
    this.shopTabBtn.addEventListener('click', () => {
      this.tab = 'shop';
      if (this.lastState) this.render(this.lastState);
    });

    this.forgeTabBtn = document.createElement('button');
    this.forgeTabBtn.className = 'iz-btn';
    this.forgeTabBtn.textContent = 'Forja / Crafting';
    this.forgeTabBtn.addEventListener('click', () => {
      this.tab = 'forge';
      if (this.lastState) this.render(this.lastState);
    });

    tabs.append(this.invTabBtn, this.shopTabBtn, this.forgeTabBtn);

    this.body = document.createElement('div');
    modal.append(header, tabs, this.body);
    this.element.appendChild(modal);
  }

  public get open(): boolean {
    return this.isOpen;
  }

  public show(tab: 'inventory' | 'shop' | 'forge', state: GameState): void {
    this.tab = tab;
    this.isOpen = true;
    this.lastState = state;
    this.element.classList.remove('hidden');
    this.render(state);
  }

  public toggle(tab: 'inventory' | 'shop' | 'forge', state: GameState): void {
    if (this.isOpen && this.tab === tab) {
      this.close();
    } else {
      this.show(tab, state);
    }
  }

  public close(): void {
    this.isOpen = false;
    this.element.classList.add('hidden');
  }

  public refresh(state: GameState): void {
    this.lastState = state;
    if (!this.isOpen) return;
    const sig = this.computeSignature(state);
    if (sig === this.lastSignature) return;
    this.render(state);
  }

  private computeSignature(state: GameState): string {
    const player = state.survivors.find((s) => !s.isBot);
    const ally = state.survivors.find((s) => s.isBot);
    const encodeItems = (items: ItemInstance[]) =>
      items.map((it) => `${it.uid}:${it.quantity}:${it.level}`).join(',');
    const encodeEquipped = (eq: SurvivorState['equipped']) =>
      `${eq.weapon?.uid ?? ''}:${eq.weapon?.level ?? ''}|${eq.cloak?.uid ?? ''}|${eq.ring?.uid ?? ''}|${eq.boots?.uid ?? ''}`;

    const pSig = player
      ? [
          Math.floor(player.money),
          Math.ceil(player.hp),
          player.primaryVocation ?? '',
          player.secondaryVocation ?? '',
          player.stats.strength,
          player.stats.agility,
          player.stats.vitality,
          player.stats.intelligence,
          encodeEquipped(player.equipped),
          encodeItems(player.inventory),
          ABILITY_LABELS.map((a) => {
            const ab = player.abilities[a.key];
            return `${a.key}:${ab.unlocked ? 1 : 0}:${ab.level}`;
          }).join(','),
          player.studiedBooks.join(','),
        ].join(';')
      : 'none';

    const aSig = ally
      ? [
          ally.name,
          Math.floor(ally.money),
          ally.primaryVocation ?? '',
          ally.secondaryVocation ?? '',
          encodeEquipped(ally.equipped),
          encodeItems(ally.inventory),
        ].join(';')
      : 'none';

    return `${this.tab}||${pSig}||${aSig}`;
  }

  private render(state: GameState): void {
    const savedScrolls = Array.from(
      this.body.querySelectorAll<HTMLElement>('.iz-item-list'),
    ).map((el) => el.scrollTop);

    this.lastSignature = this.computeSignature(state);
    this.invTabBtn.className = `iz-btn ${this.tab === 'inventory' ? 'iz-btn--yellow' : ''}`;
    this.shopTabBtn.className = `iz-btn ${this.tab === 'shop' ? 'iz-btn--yellow' : ''}`;
    this.forgeTabBtn.className = `iz-btn ${this.tab === 'forge' ? 'iz-btn--purple' : ''}`;

    this.body.replaceChildren();
    const player = state.survivors.find((s) => !s.isBot);
    const ally = state.survivors.find((s) => s.isBot);
    if (!player) return;

    if (this.tab === 'inventory') {
      this.body.appendChild(this.buildInventoryView(player, ally));
    } else if (this.tab === 'shop') {
      this.body.appendChild(this.buildShopView(state, player));
    } else {
      this.body.appendChild(this.buildForgeView(player));
    }

    const newLists = this.body.querySelectorAll<HTMLElement>('.iz-item-list');
    newLists.forEach((el, idx) => {
      if (savedScrolls[idx] !== undefined) {
        el.scrollTop = savedScrolls[idx];
      }
    });
  }

  private buildVocationBadges(owner: SurvivorState): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'iz-vocation-strip';

    const prim = document.createElement('span');
    prim.className = `iz-voc-badge ${owner.primaryVocation ? 'iz-voc-badge--primary' : ''}`;
    prim.textContent = owner.primaryVocation
      ? `Primária: ${VOCATION_LABELS[owner.primaryVocation]} (Nv.5)`
      : 'Primária: Livre';

    const sec = document.createElement('span');
    sec.className = `iz-voc-badge ${owner.secondaryVocation ? 'iz-voc-badge--secondary' : ''}`;
    sec.textContent = owner.secondaryVocation
      ? `Secundária: ${VOCATION_LABELS[owner.secondaryVocation]} (Nv.2)`
      : 'Secundária: Livre';

    const cap = owner.maxInventorySlots || MAX_INVENTORY_SLOTS;
    const bag = document.createElement('span');
    bag.className = `iz-voc-badge ${owner.inventory.length >= cap ? 'iz-voc-badge--full' : ''}`;
    bag.textContent = `Mochila ${owner.inventory.length}/${cap}`;

    wrap.append(prim, sec, bag);
    return wrap;
  }

  private buildInventoryView(
    player: SurvivorState,
    ally: SurvivorState | undefined,
  ): HTMLElement {
    const grid = document.createElement('div');
    grid.className = 'iz-grid-2';

    grid.appendChild(
      this.buildSurvivorItemCard(player, ally, 'Sua Mochila', true),
    );
    if (ally) {
      grid.appendChild(
        this.buildSurvivorItemCard(ally, player, `Parceiro: ${ally.name}`, false),
      );
    }

    return grid;
  }

  private buildSurvivorItemCard(
    owner: SurvivorState,
    other: SurvivorState | undefined,
    titleText: string,
    isPlayer: boolean,
  ): HTMLElement {
    const card = document.createElement('div');
    card.className = 'iz-card';

    const h3 = document.createElement('h3');
    h3.textContent = `${titleText} ($${Math.floor(owner.money)})`;
    card.appendChild(h3);

    card.appendChild(this.buildVocationBadges(owner));

    const list = document.createElement('div');
    list.className = 'iz-item-list';

    if (owner.inventory.length === 0) {
      const empty = document.createElement('div');
      empty.style.fontSize = '13px';
      empty.style.fontStyle = 'italic';
      empty.textContent = 'Nenhum item na mochila.';
      list.appendChild(empty);
    } else {
      for (const item of owner.inventory) {
        list.appendChild(this.buildItemRow(owner, other, item, isPlayer));
      }
    }

    card.appendChild(list);
    return card;
  }

  private buildItemRow(
    owner: SurvivorState,
    other: SurvivorState | undefined,
    item: ItemInstance,
    isPlayer: boolean,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'iz-item-row';

    const info = document.createElement('div');
    info.className = 'iz-item-info';

    const name = document.createElement('span');
    name.className = 'iz-item-name';
    name.style.color = ORE_COLORS[item.rarity] ?? '#e6edf3';
    name.textContent = `${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`;

    const desc = document.createElement('span');
    desc.className = 'iz-item-desc';
    desc.textContent = item.description;

    info.append(name, desc);

    const actions = document.createElement('div');
    actions.className = 'iz-item-actions';

    if (item.category === 'consumable') {
      const useBtn = document.createElement('button');
      useBtn.className = 'iz-btn iz-btn--emerald';
      useBtn.textContent = 'Usar';
      useBtn.addEventListener('click', () => {
        if (this.callbacks.onUseConsumable) {
          this.callbacks.onUseConsumable(item.uid);
        } else {
          this.callbacks.onEquipOrUse(owner.id, item.uid);
        }
      });
      actions.appendChild(useBtn);
    } else if (
      item.category === 'book' ||
      item.category === 'weapon' ||
      item.category === 'cloak' ||
      item.category === 'ring' ||
      item.category === 'boots'
    ) {
      const useBtn = document.createElement('button');
      useBtn.className = 'iz-btn iz-btn--emerald';
      useBtn.textContent = item.category === 'book' ? 'Estudar' : 'Equipar';
      useBtn.addEventListener('click', () =>
        this.callbacks.onEquipOrUse(owner.id, item.uid),
      );
      actions.appendChild(useBtn);
    } else if (item.category === 'ore' || item.category === 'material') {
      const sellBtn = document.createElement('button');
      sellBtn.className = 'iz-btn iz-btn--yellow';
      sellBtn.textContent = 'Vender';
      sellBtn.addEventListener('click', () =>
        this.callbacks.onEquipOrUse(owner.id, item.uid),
      );
      actions.appendChild(sellBtn);
    }

    if (other) {
      const sendBtn = document.createElement('button');
      sendBtn.className = 'iz-btn iz-btn--cyan';
      sendBtn.textContent = isPlayer ? 'Enviar p/ Parceiro' : 'Puxar p/ Mim';
      sendBtn.addEventListener('click', () =>
        this.callbacks.onTransfer(owner.id, other.id, item.uid),
      );
      actions.appendChild(sendBtn);
    }

    row.append(info, actions);
    return row;
  }

  private buildShopView(state: GameState, player: SurvivorState): HTMLElement {
    const grid = document.createElement('div');
    grid.className = 'iz-grid-2';

    const statsCard = document.createElement('div');
    statsCard.className = 'iz-card';
    const sh = document.createElement('h3');
    sh.textContent = `Atributos • Saldo: $${Math.floor(player.money)}`;
    statsCard.appendChild(sh);

    for (const s of STAT_LABELS) {
      const cost = this.callbacks.getUpgradeCost(state, player.id, s.key);
      const row = document.createElement('div');
      row.className = 'iz-upgrade-row';

      const lbl = document.createElement('span');
      lbl.style.fontWeight = '900';
      lbl.textContent = `${s.label}: Nv.${player.stats[s.key]}`;

      const btn = document.createElement('button');
      btn.className = 'iz-btn iz-btn--yellow';
      btn.textContent = `Melhorar ($${cost})`;
      btn.disabled = player.money < cost;
      btn.addEventListener('click', () =>
        this.callbacks.onBuyUpgrade(player.id, s.key),
      );

      row.append(lbl, btn);
      statsCard.appendChild(row);
    }

    const abCard = document.createElement('div');
    abCard.className = 'iz-card';
    const ah = document.createElement('h3');
    ah.textContent = 'Habilidades & Engenharia';
    abCard.appendChild(ah);

    const progNote = document.createElement('div');
    progNote.style.fontSize = '11.5px';
    progNote.style.color = '#8b949e';
    progNote.style.lineHeight = '1.35';
    progNote.style.marginBottom = '6px';
    progNote.textContent =
      'Nv. 1→5 fortalece: Buraco Negro (raio/puxão/dano) • Bota Magnética (força de âncora) • Pulso Arcano & Espinhos (cura/slow/dano) • Torreta (cadência/dano) • Extrator (rendimento/$).';
    abCard.appendChild(progNote);

    for (const a of ABILITY_LABELS) {
      const ab = player.abilities[a.key];
      const cost = this.callbacks.getUpgradeCost(state, player.id, a.key);
      const row = document.createElement('div');
      row.className = 'iz-upgrade-row';

      const lbl = document.createElement('span');
      lbl.style.fontWeight = '900';
      lbl.textContent = `${a.label}: Nv.${ab.level}${ab.unlocked ? '' : ' (Bloq.)'}`;

      const btn = document.createElement('button');
      btn.className = 'iz-btn iz-btn--emerald';
      if (!ab.unlocked) {
        btn.textContent = 'Requer livro/item';
        btn.disabled = true;
      } else if (ab.level >= 5) {
        btn.textContent = 'MAX';
        btn.disabled = true;
      } else {
        btn.textContent = `Subir ($${cost})`;
        btn.disabled = player.money < cost;
      }
      btn.addEventListener('click', () =>
        this.callbacks.onBuyUpgrade(player.id, a.key),
      );

      row.append(lbl, btn);
      abCard.appendChild(row);
    }

    grid.append(statsCard, abCard);
    return grid;
  }

  private buildForgeView(player: SurvivorState): HTMLElement {
    const card = document.createElement('div');
    card.className = 'iz-card';

    const h3 = document.createElement('h3');
    h3.textContent = `Forja & Bancada Tática • Saldo: $${Math.floor(player.money)}`;
    card.appendChild(h3);
    card.appendChild(this.buildVocationBadges(player));

    const recipes =
      this.callbacks.recipes && this.callbacks.recipes.length > 0
        ? this.callbacks.recipes
        : FALLBACK_CRAFTING_RECIPES;

    const grid = document.createElement('div');
    grid.className = 'iz-forge-grid';

    for (const recipe of recipes) {
      const hasMoney = player.money >= recipe.moneyCost;
      const hasAllIngredients = recipe.ingredients.every(
        (ing) => countItemInInventory(player, ing.itemId) >= ing.quantity,
      );
      const needsWeapon = Boolean(recipe.upgradesEquippedWeapon && !player.equipped.weapon);
      const canCraft = hasMoney && hasAllIngredients && !needsWeapon;

      const tile = document.createElement('div');
      tile.className = 'iz-forge-card';
      tile.style.borderLeftColor = ORE_COLORS[recipe.resultRarity] ?? '#7c5cbf';

      const top = document.createElement('div');
      top.className = 'iz-forge-card__top';

      const name = document.createElement('span');
      name.className = 'iz-forge-card__name';
      name.style.color = ORE_COLORS[recipe.resultRarity] ?? '#e6edf3';
      name.textContent = recipe.name;

      const costPill = document.createElement('span');
      costPill.className = `iz-forge-cost ${hasMoney ? '' : 'iz-forge-cost--miss'}`;
      costPill.textContent = `$${recipe.moneyCost}`;
      top.append(name, costPill);

      const desc = document.createElement('div');
      desc.className = 'iz-item-desc';
      desc.textContent = recipe.description;

      const ings = document.createElement('div');
      ings.className = 'iz-forge-ings';
      for (const ing of recipe.ingredients) {
        const have = countItemInInventory(player, ing.itemId);
        const chip = document.createElement('span');
        chip.className = `iz-ing-chip ${have >= ing.quantity ? 'iz-ing-chip--ok' : 'iz-ing-chip--miss'}`;
        const label = ITEM_SHORT_LABELS[ing.itemId] ?? ing.itemId;
        chip.textContent = `${label} ${have}/${ing.quantity}`;
        ings.appendChild(chip);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'iz-btn iz-btn--purple';
      btn.textContent = needsWeapon ? 'Equipe uma arma' : 'Forjar';
      btn.disabled = !canCraft || !this.callbacks.onCraftRecipe;
      btn.addEventListener('click', () => {
        this.callbacks.onCraftRecipe?.(recipe.id);
      });

      tile.append(top, desc, ings, btn);
      grid.appendChild(tile);
    }

    card.appendChild(grid);
    return card;
  }
}
