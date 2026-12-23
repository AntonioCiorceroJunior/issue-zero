export interface StartMenuCallbacks {
  onNewCampaign: () => void;
  onContinueCampaign: () => void;
  onMusicVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
}

export function buildRulesPanelElement(onClose: () => void): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.className = 'iz-rules-panel';

  const header = document.createElement('div');
  header.className = 'iz-modal__header';

  const title = document.createElement('h3');
  title.className = 'iz-modal__title';
  title.textContent = 'Como Jogar & Regras da Edição';

  const closeBtn = document.createElement('button');
  closeBtn.className = 'iz-btn iz-btn--red';
  closeBtn.textContent = 'Fechar';
  closeBtn.addEventListener('click', onClose);
  header.append(title, closeBtn);

  const grid = document.createElement('div');
  grid.className = 'iz-rules-grid';

  const sections: Array<{ heading: string; items: string[] }> = [
    {
      heading: 'História & Lógica do Setor 7',
      items: [
        'O colapso do Reator de Singularidade Zero no Laboratório de Física abriu a Fissura e infectou o bairro (Walkers, Runners, Brutes, Spitters e Mutantes Ancorados).',
        'Núcleo da Base: estabiliza o sinal de extração; à noite, seu zumbido eletromagnético atrai as hordas.',
        'Cada noite sobrevivida vira uma Edição de arquivo (risco/recompensa de 2×, 3× ou 5×).',
        'Física Gravitacional, Engenharia de Contenção e Ressonância Arcana coexistem pela mesma energia de Fissura.',
      ],
    },
    {
      heading: 'Vocações Exclusivas (Limite de 2)',
      items: [
        'Por sobrecarga cognitiva e tática: 1 Vocação Primária (Nv. 5) e 1 Secundária (Nv. 2).',
        'A 3ª vocação é bloqueada: combine funções e troque itens com seu Parceiro de Campo!',
        'Físico (Buraco Negro) • Engenheiro (Torreta/Extrator/Bota) • Arcanista (Cura/Espinhos) • Vanguarda (M4A4/Espada).',
      ],
    },
    {
      heading: 'Raridade da Fissura & Mochila',
      items: [
        'Fragmentos de Fissura: Comum (55%) • Incomum (25%) • Raro (13%) • Super Raro (5%) • Ultra Raro (2%).',
        '5 setores com loot próprio: Casa Azul, Mansão, Farmácia Central, Lab de Física e Oficina do Engenheiro.',
        'Mochila tática de 10 slots para manter mobilidade (materiais e consumíveis empilham).',
      ],
    },
    {
      heading: 'Forja & Consumíveis',
      items: [
        'Aba Forja (I): transforma peças e minérios em Kits, Adrenalina, M4A4, Bota Magnética e Obra-Prima.',
        '[Q] aciona Kit Médico (sutura rápida, +35 HP) ou Adrenalina (descarga simpática de 8s, +35% vel.).',
      ],
    },
    {
      heading: 'Ruído, Stealth & Controles',
      items: [
        'O som dos passos varia por superfície (asfalto, madeira, grama) e atrai infectados próximos.',
        'WASD: Mover • Shift: Stealth (menor ruído) • Ctrl/C: Agachar (quase silencioso).',
        'Click: Atacar • E: Coletar/Minerar • 1-4: Habilidades (Shift+4 Extrator).',
        'I: Inventário/Forja • B: Loja/Upgrades • N: Iniciar Noite • M: Mudo • ESC: Pause.',
      ],
    },
  ];

  for (const sec of sections) {
    const card = document.createElement('div');
    card.className = 'iz-card';
    const h = document.createElement('h3');
    h.textContent = sec.heading;
    card.appendChild(h);

    const ul = document.createElement('ul');
    ul.className = 'iz-rules-list';
    for (const line of sec.items) {
      const li = document.createElement('li');
      li.textContent = line;
      ul.appendChild(li);
    }
    card.appendChild(ul);
    grid.appendChild(card);
  }

  wrap.append(header, grid);
  return wrap;
}

export function createVolumeControl(
  label: string,
  initialValue: number,
  onChange: (value: number) => void,
): { row: HTMLDivElement; input: HTMLInputElement; valueLabel: HTMLSpanElement } {
  const row = document.createElement('div');
  row.className = 'iz-slider-row';

  const lbl = document.createElement('span');
  lbl.className = 'iz-slider-label';
  lbl.textContent = label;

  const input = document.createElement('input');
  input.type = 'range';
  input.min = '0';
  input.max = '100';
  input.step = '1';
  const clamped = Math.max(0, Math.min(100, Math.round(initialValue * 100)));
  input.value = String(clamped);
  input.className = 'iz-slider';

  const valueLabel = document.createElement('span');
  valueLabel.className = 'iz-slider-val';
  valueLabel.textContent = `${clamped}%`;

  input.addEventListener('input', () => {
    const v = Number(input.value);
    valueLabel.textContent = `${v}%`;
    onChange(v / 100);
  });

  row.append(lbl, input, valueLabel);
  return { row, input, valueLabel };
}

export class StartMenuModal {
  public readonly element: HTMLDivElement;
  private continueBtn: HTMLButtonElement;
  private rulesBackdrop: HTMLDivElement;
  private musicControl: ReturnType<typeof createVolumeControl>;
  private sfxControl: ReturnType<typeof createVolumeControl>;

  constructor(
    callbacks: StartMenuCallbacks,
    options?: { hasSave?: boolean; musicVolume?: number; sfxVolume?: number },
  ) {
    this.element = document.createElement('div');
    this.element.className = 'iz-start-overlay';

    const panel = document.createElement('div');
    panel.className = 'iz-start-panel';

    const tag = document.createElement('div');
    tag.className = 'iz-start-tag';
    tag.textContent = 'SURVIVAL HORROR ISOMÉTRICO • EDIÇÃO #0';

    const title = document.createElement('h1');
    title.className = 'iz-start-title';
    title.textContent = 'ISSUE ZERO';

    const subtitle = document.createElement('p');
    subtitle.className = 'iz-start-subtitle';
    subtitle.textContent =
      'Explore o bairro em colapso, forje seu arsenal e sobreviva até virar a próxima página.';

    const actions = document.createElement('div');
    actions.className = 'iz-start-actions';

    const newBtn = document.createElement('button');
    newBtn.className = 'iz-btn iz-btn--red iz-btn--lg';
    newBtn.textContent = 'Nova Campanha';
    newBtn.addEventListener('click', () => callbacks.onNewCampaign());

    this.continueBtn = document.createElement('button');
    this.continueBtn.className = 'iz-btn iz-btn--emerald iz-btn--lg';
    this.continueBtn.textContent = 'Continuar Campanha';
    this.continueBtn.disabled = !options?.hasSave;
    this.continueBtn.addEventListener('click', () => {
      if (!this.continueBtn.disabled) callbacks.onContinueCampaign();
    });

    const rulesBtn = document.createElement('button');
    rulesBtn.className = 'iz-btn iz-btn--yellow';
    rulesBtn.textContent = 'Como Jogar & Regras';
    rulesBtn.addEventListener('click', () => {
      this.rulesBackdrop.classList.remove('hidden');
    });

    actions.append(newBtn, this.continueBtn, rulesBtn);

    const audioBox = document.createElement('div');
    audioBox.className = 'iz-audio-box';

    this.musicControl = createVolumeControl(
      'Volume da Música',
      options?.musicVolume ?? 0.45,
      callbacks.onMusicVolumeChange,
    );
    this.sfxControl = createVolumeControl(
      'Volume dos SFX',
      options?.sfxVolume ?? 0.75,
      callbacks.onSfxVolumeChange,
    );

    audioBox.append(this.musicControl.row, this.sfxControl.row);

    const footer = document.createElement('div');
    footer.className = 'iz-start-footer';
    footer.textContent = 'WASD Mover • Shift Stealth • Ctrl/C Agachar • I Mochila/Forja • ESC Pause';

    panel.append(tag, title, subtitle, actions, audioBox, footer);

    // Rules sub-modal
    this.rulesBackdrop = document.createElement('div');
    this.rulesBackdrop.className = 'iz-modal-backdrop hidden';
    this.rulesBackdrop.addEventListener('click', (e) => {
      if (e.target === this.rulesBackdrop) {
        this.rulesBackdrop.classList.add('hidden');
      }
    });
    const rulesModal = document.createElement('div');
    rulesModal.className = 'iz-modal';
    rulesModal.appendChild(
      buildRulesPanelElement(() => this.rulesBackdrop.classList.add('hidden')),
    );
    this.rulesBackdrop.appendChild(rulesModal);

    this.element.append(panel, this.rulesBackdrop);
  }

  public show(hasSave?: boolean): void {
    if (typeof hasSave === 'boolean') {
      this.setHasSave(hasSave);
    }
    this.rulesBackdrop.classList.add('hidden');
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.rulesBackdrop.classList.add('hidden');
    this.element.classList.add('hidden');
  }

  public setHasSave(hasSave: boolean): void {
    this.continueBtn.disabled = !hasSave;
  }

  public setVolumes(musicVolume: number, sfxVolume: number): void {
    const m = Math.max(0, Math.min(100, Math.round(musicVolume * 100)));
    this.musicControl.input.value = String(m);
    this.musicControl.valueLabel.textContent = `${m}%`;
    const s = Math.max(0, Math.min(100, Math.round(sfxVolume * 100)));
    this.sfxControl.input.value = String(s);
    this.sfxControl.valueLabel.textContent = `${s}%`;
  }
}
