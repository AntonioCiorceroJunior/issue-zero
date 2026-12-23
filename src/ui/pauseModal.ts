import { buildRulesPanelElement, createVolumeControl } from './startMenu';

export interface PauseModalCallbacks {
  onResume: () => void;
  onSaveAndQuitToMenu: () => void;
  onMusicVolumeChange: (volume: number) => void;
  onSfxVolumeChange: (volume: number) => void;
}

export class PauseModal {
  public readonly element: HTMLDivElement;

  private isOpen = false;
  private mainCard: HTMLDivElement;
  private rulesCard: HTMLDivElement;
  private musicControl: ReturnType<typeof createVolumeControl>;
  private sfxControl: ReturnType<typeof createVolumeControl>;

  constructor(
    callbacks: PauseModalCallbacks,
    options?: { musicVolume?: number; sfxVolume?: number },
  ) {
    this.element = document.createElement('div');
    this.element.className = 'iz-modal-backdrop hidden';
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        callbacks.onResume();
      }
    });

    this.mainCard = document.createElement('div');
    this.mainCard.className = 'iz-pause-card';

    const header = document.createElement('div');
    header.className = 'iz-modal__header';
    const title = document.createElement('h2');
    title.className = 'iz-modal__title';
    title.textContent = 'Pausa • Edição Suspensa';
    const badge = document.createElement('span');
    badge.className = 'iz-badge iz-badge--day';
    badge.textContent = 'ESC';
    header.append(title, badge);

    const actions = document.createElement('div');
    actions.className = 'iz-pause-actions';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'iz-btn iz-btn--emerald iz-btn--lg';
    resumeBtn.textContent = 'Retomar';
    resumeBtn.addEventListener('click', () => callbacks.onResume());

    const rulesBtn = document.createElement('button');
    rulesBtn.type = 'button';
    rulesBtn.className = 'iz-btn iz-btn--yellow';
    rulesBtn.textContent = 'Como Jogar & Regras';
    rulesBtn.addEventListener('click', () => {
      this.mainCard.classList.add('hidden');
      this.rulesCard.classList.remove('hidden');
    });

    const audioBox = document.createElement('div');
    audioBox.className = 'iz-audio-box';

    this.musicControl = createVolumeControl(
      'Volume Música',
      options?.musicVolume ?? 0.45,
      callbacks.onMusicVolumeChange,
    );
    this.sfxControl = createVolumeControl(
      'Volume SFX',
      options?.sfxVolume ?? 0.75,
      callbacks.onSfxVolumeChange,
    );
    audioBox.append(this.musicControl.row, this.sfxControl.row);

    const quitBtn = document.createElement('button');
    quitBtn.type = 'button';
    quitBtn.className = 'iz-btn iz-btn--red';
    quitBtn.textContent = 'Salvar e Voltar ao Menu';
    quitBtn.addEventListener('click', () => callbacks.onSaveAndQuitToMenu());

    actions.append(resumeBtn, rulesBtn, audioBox, quitBtn);
    this.mainCard.append(header, actions);

    // Rules panel inside pause modal
    this.rulesCard = document.createElement('div');
    this.rulesCard.className = 'iz-modal hidden';
    this.rulesCard.appendChild(
      buildRulesPanelElement(() => {
        this.rulesCard.classList.add('hidden');
        this.mainCard.classList.remove('hidden');
      }),
    );

    this.element.append(this.mainCard, this.rulesCard);
  }

  public get open(): boolean {
    return this.isOpen;
  }

  public show(musicVolume?: number, sfxVolume?: number): void {
    if (typeof musicVolume === 'number' && typeof sfxVolume === 'number') {
      this.setVolumes(musicVolume, sfxVolume);
    }
    this.isOpen = true;
    this.rulesCard.classList.add('hidden');
    this.mainCard.classList.remove('hidden');
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.isOpen = false;
    this.element.classList.add('hidden');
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
