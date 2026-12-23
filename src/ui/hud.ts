import type { AbilityId, GameState, VocationId } from '../engine/types';

export interface HudCallbacks {
  onStartNight: () => void;
  onToggleMute: () => void;
  onUseAbility: (ability: AbilityId) => void;
  onOpenInventory: () => void;
  onOpenShop: () => void;
  onUseConsumable?: () => void;
  onPause?: () => void;
}

const VOCATION_SHORT_PT: Record<VocationId, string> = {
  fisico: 'Físico',
  engenheiro: 'Engenheiro',
  arcanista: 'Arcanista',
  vanguarda: 'Vanguarda',
};

const ABILITY_SLOTS: Array<{
  key: string;
  id: AbilityId;
  label: string;
}> = [
  { key: '1', id: 'black_hole', label: 'Buraco Negro' },
  { key: '2', id: 'magnetic_boots', label: 'Bota Magnética' },
  { key: '3', id: 'druid_heal_thorns', label: 'Cura/Espinhos' },
  { key: '4', id: 'deploy_turret', label: 'Torreta' },
];

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export class HudView {
  public readonly element: HTMLDivElement;

  private editionBadge: HTMLSpanElement;
  private multBadge: HTMLSpanElement;
  private phaseBadge: HTMLSpanElement;
  private baseHpFill: HTMLDivElement;
  private baseHpText: HTMLSpanElement;
  private moneyBadge: HTMLSpanElement;
  private bankBadge: HTMLSpanElement;
  private vocationBadge: HTMLSpanElement;
  private startNightBtn: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;
  private pauseBtn: HTMLButtonElement;
  private alertBanner: HTMLDivElement;

  private playerHpFill: HTMLDivElement;
  private playerHpText: HTMLSpanElement;
  private weaponText: HTMLSpanElement;
  private stancePill: HTMLSpanElement;
  private civilHint: HTMLDivElement;
  private skillButtons = new Map<
    AbilityId,
    {
      btn: HTMLButtonElement;
      meta: HTMLSpanElement;
      cd: HTMLDivElement;
    }
  >();

  constructor(callbacks: HudCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'iz-hud';

    // ===== Top Bar =====
    const topWrap = document.createElement('div');
    topWrap.style.display = 'flex';
    topWrap.style.flexDirection = 'column';
    topWrap.style.gap = '6px';

    const topBar = document.createElement('div');
    topBar.className = 'iz-topbar';

    const leftGroup = document.createElement('div');
    leftGroup.className = 'iz-top-group';

    this.editionBadge = document.createElement('span');
    this.editionBadge.className = 'iz-badge iz-badge--edition';
    this.multBadge = document.createElement('span');
    this.multBadge.className = 'iz-badge iz-badge--mult';
    this.phaseBadge = document.createElement('span');
    this.phaseBadge.className = 'iz-badge iz-badge--day';

    const baseBadge = document.createElement('div');
    baseBadge.className = 'iz-badge iz-base-hp';
    const baseLabel = document.createElement('span');
    baseLabel.textContent = 'BASE';
    const baseBar = document.createElement('div');
    baseBar.className = 'iz-bar';
    this.baseHpFill = document.createElement('div');
    this.baseHpFill.className = 'iz-bar__fill';
    this.baseHpFill.style.background = '#4a9364';
    baseBar.appendChild(this.baseHpFill);
    this.baseHpText = document.createElement('span');
    baseBadge.append(baseLabel, baseBar, this.baseHpText);

    leftGroup.append(this.editionBadge, this.multBadge, this.phaseBadge, baseBadge);

    const rightGroup = document.createElement('div');
    rightGroup.className = 'iz-top-group';

    this.moneyBadge = document.createElement('span');
    this.moneyBadge.className = 'iz-badge iz-badge--money';
    this.bankBadge = document.createElement('span');
    this.bankBadge.className = 'iz-badge iz-badge--bank';
    this.vocationBadge = document.createElement('span');
    this.vocationBadge.className = 'iz-badge iz-badge--vocation';
    this.vocationBadge.style.display = 'none';

    this.startNightBtn = document.createElement('button');
    this.startNightBtn.className = 'iz-btn iz-btn--red';
    this.startNightBtn.textContent = 'Iniciar Noite (N)';
    this.startNightBtn.addEventListener('click', () => callbacks.onStartNight());

    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'iz-btn iz-btn--yellow';
    this.muteBtn.textContent = 'SFX: ON (M)';
    this.muteBtn.addEventListener('click', () => callbacks.onToggleMute());

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.className = 'iz-btn';
    this.pauseBtn.textContent = '[ESC] Pause';
    this.pauseBtn.addEventListener('click', () => callbacks.onPause?.());

    rightGroup.append(
      this.vocationBadge,
      this.moneyBadge,
      this.bankBadge,
      this.startNightBtn,
      this.muteBtn,
      this.pauseBtn,
    );

    topBar.append(leftGroup, rightGroup);

    this.alertBanner = document.createElement('div');
    this.alertBanner.className = 'iz-alert-banner iz-alert-banner--calm';

    topWrap.append(topBar, this.alertBanner);

    // ===== Bottom Bar =====
    const bottomWrap = document.createElement('div');
    bottomWrap.className = 'iz-bottom-wrap';

    const bottomBar = document.createElement('div');
    bottomBar.className = 'iz-bottombar';

    const playerCard = document.createElement('div');
    playerCard.className = 'iz-panel iz-player-card';

    const hpRow = document.createElement('div');
    hpRow.className = 'iz-player-row';
    const hpTitle = document.createElement('span');
    hpTitle.textContent = 'VOCÊ (HP)';
    this.playerHpText = document.createElement('span');
    hpRow.append(hpTitle, this.playerHpText);

    const pBar = document.createElement('div');
    pBar.className = 'iz-bar';
    pBar.style.width = '100%';
    this.playerHpFill = document.createElement('div');
    this.playerHpFill.className = 'iz-bar__fill';
    this.playerHpFill.style.background = '#4a9364';
    pBar.appendChild(this.playerHpFill);

    this.weaponText = document.createElement('span');
    this.weaponText.style.fontSize = '12px';
    this.weaponText.style.fontWeight = '800';

    const metaRow = document.createElement('div');
    metaRow.className = 'iz-player-meta';
    this.stancePill = document.createElement('span');
    this.stancePill.className = 'iz-stance-pill iz-stance-pill--normal';
    this.stancePill.textContent = 'ANDANDO';
    metaRow.append(this.weaponText, this.stancePill);

    playerCard.append(hpRow, pBar, metaRow);

    const skillsWrap = document.createElement('div');
    skillsWrap.className = 'iz-skills';

    this.civilHint = document.createElement('div');
    this.civilHint.className = 'iz-civil-hint';
    this.civilHint.textContent =
      'Civil sem poderes — explore prédios e estude livros/relíquias para despertar sua trilha';
    skillsWrap.appendChild(this.civilHint);

    for (const slot of ABILITY_SLOTS) {
      const btn = document.createElement('button');
      btn.className = 'iz-skill-slot iz-interactive';
      btn.addEventListener('click', () => callbacks.onUseAbility(slot.id));

      const key = document.createElement('span');
      key.className = 'iz-skill-slot__key';
      key.textContent = slot.key;

      const name = document.createElement('span');
      name.className = 'iz-skill-slot__name';
      name.textContent = slot.label;

      const meta = document.createElement('span');
      meta.className = 'iz-skill-slot__meta';

      const cd = document.createElement('div');
      cd.className = 'iz-skill-slot__cd';
      cd.style.display = 'none';

      btn.append(key, name, meta, cd);
      skillsWrap.appendChild(btn);
      this.skillButtons.set(slot.id, { btn, meta, cd });
    }

    const quick = document.createElement('div');
    quick.className = 'iz-quick-actions';

    const kitBtn = document.createElement('button');
    kitBtn.className = 'iz-btn iz-btn--purple';
    kitBtn.textContent = '[Q] Kit';
    kitBtn.addEventListener('click', () => callbacks.onUseConsumable?.());

    const invBtn = document.createElement('button');
    invBtn.className = 'iz-btn iz-btn--cyan';
    invBtn.textContent = 'Inventário (I)';
    invBtn.addEventListener('click', () => callbacks.onOpenInventory());

    const shopBtn = document.createElement('button');
    shopBtn.className = 'iz-btn iz-btn--emerald';
    shopBtn.textContent = 'Loja/Upgrades (B)';
    shopBtn.addEventListener('click', () => callbacks.onOpenShop());

    quick.append(kitBtn, invBtn, shopBtn);

    bottomBar.append(playerCard, skillsWrap, quick);

    const legend = document.createElement('div');
    legend.className = 'iz-legend';
    legend.textContent =
      'WASD Mover • Shift Stealth • Ctrl/C Agachar • Click Atacar • E Coletar/Minerar • 1-4 Skills (Shift+4 Extrator) • I Itens/Troca • B Loja';

    bottomWrap.append(bottomBar, legend);

    this.element.append(topWrap, bottomWrap);
  }

  public update(state: GameState, muted: boolean): void {
    this.editionBadge.textContent = `EDIÇÃO #${state.editionNumber}`;
    this.multBadge.textContent = `${state.riskMultiplier}×`;

    const isNight = state.phase === 'night';
    const phaseLabel =
      state.phase === 'day'
        ? 'DIA'
        : state.phase === 'night'
          ? 'NOITE'
          : state.phase === 'intermission'
            ? 'CAPA'
            : state.phase === 'extracted'
              ? 'EXTRAÍDO'
              : 'FIM';
    this.phaseBadge.textContent = isNight
      ? `NOITE • ${state.zombies.length + state.nightSpawnRemaining} zumbis`
      : `${phaseLabel} • ${formatTimer(state.phaseTimer)}`;
    this.phaseBadge.className = `iz-badge ${isNight ? 'iz-badge--night' : 'iz-badge--day'}`;

    const baseRatio = Math.max(
      0,
      Math.min(1, state.baseHp / Math.max(1, state.baseMaxHp)),
    );
    this.baseHpFill.style.width = `${baseRatio * 100}%`;
    this.baseHpFill.style.background = baseRatio > 0.45 ? '#4a9364' : '#c43434';
    this.baseHpText.textContent = `${Math.ceil(state.baseHp)}/${state.baseMaxHp}`;

    const player = state.survivors.find((s) => !s.isBot) ?? state.survivors[0];
    if (player) {
      if (player.primaryVocation || player.secondaryVocation) {
        const parts: string[] = [];
        if (player.primaryVocation) {
          parts.push(VOCATION_SHORT_PT[player.primaryVocation]);
        }
        if (player.secondaryVocation) {
          parts.push(VOCATION_SHORT_PT[player.secondaryVocation]);
        }
        this.vocationBadge.textContent = `VOC: ${parts.join(' / ')}`;
        this.vocationBadge.style.display = 'inline-flex';
      } else {
        this.vocationBadge.style.display = 'none';
      }

      this.moneyBadge.textContent = `$${Math.floor(player.money)}`;
      const pRatio = Math.max(
        0,
        Math.min(1, player.hp / Math.max(1, player.maxHp)),
      );
      this.playerHpFill.style.width = `${pRatio * 100}%`;
      this.playerHpFill.style.background =
        pRatio > 0.55 ? '#4a9364' : pRatio > 0.25 ? '#d99b38' : '#c43434';
      this.playerHpText.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;

      const weapon = player.equipped.weapon;
      const wId = weapon?.id ?? 'desarmado';
      const mastery = weapon ? (player.weaponMastery[wId] ?? 0) : 0;
      this.weaponText.textContent = weapon
        ? `Arma: ${weapon.name} (Maestria ${Math.floor(mastery)})`
        : 'Arma: Mãos nuas';

      if (player.stance === 'stealth') {
        this.stancePill.textContent = 'STEALTH (SHIFT)';
        this.stancePill.className = 'iz-stance-pill iz-stance-pill--stealth';
      } else if (player.stance === 'crouch') {
        this.stancePill.textContent = 'AGACHADO (CTRL/C)';
        this.stancePill.className = 'iz-stance-pill iz-stance-pill--crouch';
      } else {
        this.stancePill.textContent = 'ANDANDO';
        this.stancePill.className = 'iz-stance-pill iz-stance-pill--normal';
      }

      let anyUnlocked = false;
      for (const slot of ABILITY_SLOTS) {
        const ref = this.skillButtons.get(slot.id);
        if (!ref) continue;
        const ab = player.abilities[slot.id];
        ref.btn.style.display = ab.unlocked ? '' : 'none';
        if (ab.unlocked) anyUnlocked = true;
        ref.btn.classList.toggle('iz-skill-slot--active', ab.active);
        ref.btn.classList.toggle('iz-skill-slot--locked', !ab.unlocked);

        if (!ab.unlocked) {
          ref.meta.textContent = 'Bloqueada (livro)';
        } else if (slot.id === 'magnetic_boots') {
          ref.meta.textContent = `Nv.${ab.level} • ${ab.active ? 'ATIVA' : 'OFF'}`;
        } else if (slot.id === 'deploy_turret') {
          const ex = player.abilities.deploy_extractor;
          ref.meta.textContent = `Nv.${ab.level} • Shift+4 Ext Nv.${ex.level}`;
        } else {
          ref.meta.textContent = `Nv.${ab.level}`;
        }

        if (ab.unlocked && ab.cooldown > 0.05) {
          ref.cd.style.display = 'flex';
          ref.cd.textContent = ab.cooldown.toFixed(1);
        } else {
          ref.cd.style.display = 'none';
        }
      }
      this.civilHint.style.display = anyUnlocked ? 'none' : '';
    }

    this.bankBadge.textContent = `Banco: $${Math.floor(state.bankTotal)}`;
    this.startNightBtn.style.display =
      state.phase === 'day' ? 'inline-flex' : 'none';
    this.muteBtn.textContent = muted ? 'SFX: MUDO (M)' : 'SFX: ON (M)';

    if (state.lastDirectorPlan) {
      this.alertBanner.textContent = `DIRETOR: ${state.lastDirectorPlan.alertText}`;
      this.alertBanner.className = `iz-alert-banner ${
        isNight ? '' : 'iz-alert-banner--calm'
      }`;
    } else if (isNight) {
      this.alertBanner.textContent = `HORDA ATIVA • Restam ${state.nightSpawnRemaining} zumbis`;
      this.alertBanner.className = 'iz-alert-banner';
    } else {
      this.alertBanner.textContent =
        'EXPLORAÇÃO DE DIA — Entre em casas, minere veios e prepare a base!';
      this.alertBanner.className = 'iz-alert-banner iz-alert-banner--calm';
    }
  }
}
