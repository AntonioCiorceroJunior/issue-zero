import type {
  AbilityId,
  GameState,
  ItemInstance,
  SurvivorState,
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

export class InventoryModal {
  public readonly element: HTMLDivElement;
  private tab: 'inventory' | 'shop' = 'inventory';
  private body: HTMLDivElement;
  private invTabBtn: HTMLButtonElement;
  private shopTabBtn: HTMLButtonElement;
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

    tabs.append(this.invTabBtn, this.shopTabBtn);

    this.body = document.createElement('div');
    modal.append(header, tabs, this.body);
    this.element.appendChild(modal);
  }

  public get open(): boolean {
    return this.isOpen;
  }

  public show(tab: 'inventory' | 'shop', state: GameState): void {
    this.tab = tab;
    this.isOpen = true;
    this.lastState = state;
    this.element.classList.remove('hidden');
    this.render(state);
  }

  public toggle(tab: 'inventory' | 'shop', state: GameState): void {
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

    this.body.replaceChildren();
    const player = state.survivors.find((s) => !s.isBot);
    const ally = state.survivors.find((s) => s.isBot);
    if (!player) return;

    if (this.tab === 'inventory') {
      this.body.appendChild(this.buildInventoryView(player, ally));
    } else {
      this.body.appendChild(this.buildShopView(state, player));
    }

    const newLists = this.body.querySelectorAll<HTMLElement>('.iz-item-list');
    newLists.forEach((el, idx) => {
      if (savedScrolls[idx] !== undefined) {
        el.scrollTop = savedScrolls[idx];
      }
    });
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
    name.textContent = `${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`;

    const desc = document.createElement('span');
    desc.className = 'iz-item-desc';
    desc.textContent = item.description;

    info.append(name, desc);

    const actions = document.createElement('div');
    actions.className = 'iz-item-actions';

    if (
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
}
