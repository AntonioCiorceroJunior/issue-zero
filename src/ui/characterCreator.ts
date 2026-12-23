import {
  DEFAULT_PLAYER_APPEARANCE,
  MAX_INVENTORY_SLOTS,
  type BackgroundId,
  type SurvivorAppearance,
  type SurvivorState,
} from '../engine/types';
import { drawDetailedSurvivor } from '../render/characters';

export interface CharacterCreatorResult {
  name: string;
  appearance: SurvivorAppearance;
  background: BackgroundId;
}

export interface CharacterCreatorCallbacks {
  onBack: () => void;
  onConfirm: (result: CharacterCreatorResult) => void;
}

interface BackgroundOption {
  id: BackgroundId;
  label: string;
  tag: string;
  bonus: string;
}

const BACKGROUNDS: BackgroundOption[] = [
  {
    id: 'civil',
    label: 'Civil',
    tag: 'Flexível',
    bonus: 'Créditos iniciais extras e progressão neutra para moldar a build durante a partida.',
  },
  {
    id: 'paramedico',
    label: 'Paramédico',
    tag: 'Resgate',
    bonus: 'Começa com 1 Kit Médico e maior estabilidade de sobrevivência inicial.',
  },
  {
    id: 'mecanico',
    label: 'Mecânico',
    tag: 'Oficina',
    bonus: 'Começa com 1 Peça de Arma e vantagem para forja e equipamentos de engenharia.',
  },
  {
    id: 'cientista',
    label: 'Cientista',
    tag: 'Pesquisa',
    bonus: 'Bônus de Inteligência e afinidade para estudar livros e analisar anomalias.',
  },
  {
    id: 'vigia',
    label: 'Vigia',
    tag: 'Ronda',
    bonus: 'Bônus de Agilidade e vigilância para posicionamento e combate inicial.',
  },
];

const PALETTES: Record<keyof SurvivorAppearance, { label: string; colors: string[] }> = {
  skinColor: {
    label: 'Pele',
    colors: ['#e2c0a4', '#c9a282', '#b38361', '#8d6041', '#5f3e2b'],
  },
  hairColor: {
    label: 'Cabelo',
    colors: ['#1a1715', '#2d2219', '#5a3d28', '#8d6b43', '#7a7e82', '#5b2b29'],
  },
  jacketColor: {
    label: 'Jaqueta',
    colors: ['#3b5368', '#4c5742', '#6e5638', '#5c2d30', '#383d45', '#3e4c5e'],
  },
  pantsColor: {
    label: 'Calça',
    colors: ['#283038', '#33302b', '#2d372e', '#3a343d', '#1f2326'],
  },
  packColor: {
    label: 'Mochila',
    colors: ['#4c5742', '#594b3a', '#3a3f46', '#613c33', '#2e383b'],
  },
};

export class CharacterCreatorModal {
  public readonly element: HTMLDivElement;

  private nameInput: HTMLInputElement;
  private appearance: SurvivorAppearance = { ...DEFAULT_PLAYER_APPEARANCE };
  private background: BackgroundId = 'civil';
  private previewCanvas: HTMLCanvasElement;
  private previewCtx: CanvasRenderingContext2D | null;
  private rafId: number | null = null;
  private startTime = performance.now();
  private hoverAngle: number | null = null;
  private isOpen = false;

  private swatchButtons = new Map<keyof SurvivorAppearance, HTMLButtonElement[]>();
  private bgButtons = new Map<BackgroundId, HTMLButtonElement>();

  constructor(callbacks: CharacterCreatorCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'iz-modal-backdrop hidden';

    const modal = document.createElement('div');
    modal.className = 'iz-creator-modal';

    const header = document.createElement('div');
    header.className = 'iz-modal__header';

    const title = document.createElement('h2');
    title.className = 'iz-modal__title';
    title.textContent = 'Identidade do Sobrevivente';

    const issuePill = document.createElement('span');
    issuePill.className = 'iz-badge iz-badge--edition';
    issuePill.textContent = 'EDIÇÃO #0';

    header.append(title, issuePill);

    const layout = document.createElement('div');
    layout.className = 'iz-creator-layout';

    // ===== Left Column: Live Canvas Preview =====
    const previewCard = document.createElement('div');
    previewCard.className = 'iz-card iz-creator-preview-card';

    const previewTitle = document.createElement('h3');
    previewTitle.textContent = 'Prévia Tática (Ao Vivo)';

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'iz-preview-wrap';

    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.width = 280;
    this.previewCanvas.height = 280;
    this.previewCanvas.className = 'iz-preview-canvas';
    this.previewCtx = this.previewCanvas.getContext('2d');

    this.previewCanvas.addEventListener('pointermove', (e) => {
      const rect = this.previewCanvas.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      if (dx * dx + dy * dy > 16) {
        this.hoverAngle = Math.atan2(dy, dx);
      }
    });
    this.previewCanvas.addEventListener('pointerleave', () => {
      this.hoverAngle = null;
    });

    canvasWrap.appendChild(this.previewCanvas);

    const previewHint = document.createElement('div');
    previewHint.className = 'iz-preview-hint';
    previewHint.textContent = 'Passe o mouse para girar a mira do sobrevivente';

    // Name input under preview
    const nameGroup = document.createElement('div');
    nameGroup.className = 'iz-field-group';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'iz-field-label';
    nameLabel.textContent = 'Nome do Sobrevivente';
    this.nameInput = document.createElement('input');
    this.nameInput.type = 'text';
    this.nameInput.maxLength = 18;
    this.nameInput.value = 'Sobrevivente';
    this.nameInput.placeholder = 'Ex: Alex, Marina, Rocha...';
    this.nameInput.className = 'iz-input';
    nameGroup.append(nameLabel, this.nameInput);

    previewCard.append(previewTitle, canvasWrap, previewHint, nameGroup);

    // ===== Right Column: Palettes & Backgrounds =====
    const controlsCol = document.createElement('div');
    controlsCol.className = 'iz-creator-controls';

    const colorsCard = document.createElement('div');
    colorsCard.className = 'iz-card';
    const ch = document.createElement('h3');
    ch.textContent = 'Aparência & Equipamento';
    colorsCard.appendChild(ch);

    const keys = Object.keys(PALETTES) as Array<keyof SurvivorAppearance>;
    for (const key of keys) {
      const palette = PALETTES[key];
      const row = document.createElement('div');
      row.className = 'iz-palette-row';

      const lbl = document.createElement('span');
      lbl.className = 'iz-palette-label';
      lbl.textContent = palette.label;

      const swatches = document.createElement('div');
      swatches.className = 'iz-swatches';
      const btnList: HTMLButtonElement[] = [];

      for (const color of palette.colors) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'iz-swatch';
        sw.style.backgroundColor = color;
        sw.title = `${palette.label}: ${color}`;
        sw.dataset.color = color;
        sw.addEventListener('click', () => {
          this.appearance[key] = color;
          this.syncSwatchSelection();
        });
        swatches.appendChild(sw);
        btnList.push(sw);
      }

      this.swatchButtons.set(key, btnList);
      row.append(lbl, swatches);
      colorsCard.appendChild(row);
    }

    const bgCard = document.createElement('div');
    bgCard.className = 'iz-card';
    const bh = document.createElement('h3');
    bh.textContent = 'Antecedente Inicial';
    bgCard.appendChild(bh);

    const bgList = document.createElement('div');
    bgList.className = 'iz-bg-list';

    for (const opt of BACKGROUNDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'iz-bg-card';
      btn.addEventListener('click', () => {
        this.background = opt.id;
        this.syncBackgroundSelection();
      });

      const top = document.createElement('div');
      top.className = 'iz-bg-card__top';
      const name = document.createElement('span');
      name.className = 'iz-bg-card__name';
      name.textContent = opt.label;
      const tag = document.createElement('span');
      tag.className = 'iz-bg-card__tag';
      tag.textContent = opt.tag;
      top.append(name, tag);

      const desc = document.createElement('div');
      desc.className = 'iz-bg-card__desc';
      desc.textContent = opt.bonus;

      btn.append(top, desc);
      bgList.appendChild(btn);
      this.bgButtons.set(opt.id, btn);
    }

    bgCard.appendChild(bgList);
    controlsCol.append(colorsCard, bgCard);

    layout.append(previewCard, controlsCol);

    const footer = document.createElement('div');
    footer.className = 'iz-creator-footer';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'iz-btn';
    backBtn.textContent = 'Voltar';
    backBtn.addEventListener('click', () => callbacks.onBack());

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'iz-btn iz-btn--red iz-btn--lg';
    startBtn.textContent = 'Iniciar Edição #0';
    startBtn.addEventListener('click', () => {
      const cleanName = this.nameInput.value.trim() || 'Sobrevivente';
      callbacks.onConfirm({
        name: cleanName,
        appearance: { ...this.appearance },
        background: this.background,
      });
    });

    footer.append(backBtn, startBtn);

    modal.append(header, layout, footer);
    this.element.appendChild(modal);

    this.syncSwatchSelection();
    this.syncBackgroundSelection();
  }

  public show(initial?: Partial<CharacterCreatorResult>): void {
    if (initial?.name) this.nameInput.value = initial.name;
    if (initial?.appearance) this.appearance = { ...initial.appearance };
    if (initial?.background) this.background = initial.background;
    this.syncSwatchSelection();
    this.syncBackgroundSelection();

    this.isOpen = true;
    this.element.classList.remove('hidden');
    this.startLoop();
  }

  public hide(): void {
    this.isOpen = false;
    this.element.classList.add('hidden');
    this.stopLoop();
  }

  private syncSwatchSelection(): void {
    for (const [key, buttons] of this.swatchButtons.entries()) {
      const active = this.appearance[key].toLowerCase();
      for (const btn of buttons) {
        btn.classList.toggle(
          'iz-swatch--active',
          (btn.dataset.color || '').toLowerCase() === active,
        );
      }
    }
  }

  private syncBackgroundSelection(): void {
    for (const [id, btn] of this.bgButtons.entries()) {
      btn.classList.toggle('iz-bg-card--active', id === this.background);
    }
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.startTime = performance.now();
    const tick = (now: number) => {
      if (!this.isOpen) {
        this.rafId = null;
        return;
      }
      this.renderPreview((now - this.startTime) / 1000);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderPreview(t: number): void {
    const ctx = this.previewCtx;
    if (!ctx) return;

    const w = this.previewCanvas.width;
    const h = this.previewCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark tactical grid backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#1a232d');
    bg.addColorStop(1, '#0b0e12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Soft isometric floor diamond under survivor
    ctx.save();
    ctx.translate(w * 0.5, h * 0.68);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.strokeStyle = 'rgba(217, 155, 56, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(74, 0);
    ctx.lineTo(0, 34);
    ctx.lineTo(-74, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const angle = this.hoverAngle !== null ? this.hoverAngle : t * 0.85 + Math.PI * 0.35;
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);

    const lockedAbility = {
      level: 0,
      cooldown: 0,
      maxCooldown: 1,
      active: false,
      unlocked: false,
    };

    const previewSurvivor: SurvivorState = {
      id: 'preview-survivor',
      name: this.nameInput.value.trim() || 'Sobrevivente',
      isBot: false,
      pos: { x: 0, y: 0 },
      vel: { x: fx * 22, y: fy * 22 },
      facing: { x: fx, y: fy },
      hp: 100,
      maxHp: 100,
      baseSpeed: 165,
      money: 0,
      stats: { strength: 1, agility: 1, vitality: 1, intelligence: 1 },
      inventory: [],
      equipped: {},
      studiedBooks: [],
      weaponMastery: {},
      abilities: {
        black_hole: { ...lockedAbility },
        magnetic_boots: { ...lockedAbility },
        druid_heal_thorns: { ...lockedAbility },
        deploy_turret: { ...lockedAbility },
        deploy_extractor: { ...lockedAbility },
      },
      roleScore: { frontline: 0, meleeDps: 0, rangedDps: 0, healCc: 0 },
      attackCooldown: 0,
      alive: true,
      color: this.appearance.jacketColor,
      stance: 'normal',
      noiseRadius: 120,
      stepDistanceAcc: t * 18,
      appearance: { ...this.appearance },
      background: this.background,
      primaryVocation: null,
      secondaryVocation: null,
      speedBuffTimer: 0,
      maxInventorySlots: MAX_INVENTORY_SLOTS,
    };

    // Place survivor feet cleanly at bottom-center of canvas using worldToScreen camera offset
    drawDetailedSurvivor(
      ctx,
      previewSurvivor,
      t,
      null,
      { x: 0, y: 0 },
      w,
      h + 104,
      3.0,
      true,
    );
  }
}
