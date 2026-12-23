export interface IntroModalCallbacks {
  onFinish: () => void;
}

interface IntroPanelDef {
  number: string;
  tag: string;
  title: string;
  narration: string;
  quote: string;
  accentClass: string;
}

const INTRO_PANELS: IntroPanelDef[] = [
  {
    number: 'PAINEL 1 / 3',
    tag: 'O COLAPSO',
    title: 'O Bairro Caiu Antes da Meia-Noite',
    narration:
      'Sirenes rasgaram o céu cinzento e as pontes foram isoladas em menos de uma hora. Não há reforços a caminho — apenas você, seu Parceiro de Campo e as ruas tomadas por infectados.',
    quote: '“Não somos heróis. Somos apenas os que ainda têm munição e fôlego.”',
    accentClass: 'iz-intro-panel--collapse',
  },
  {
    number: 'PAINEL 2 / 3',
    tag: 'REGRAS DA EDIÇÃO',
    title: 'Escolha Seu Papel. Limite Seu Peso.',
    narration:
      'Ninguém sobrevive tentando fazer tudo sozinho. Domine 1 Vocação Primária (Nv. 5) e 1 Secundária (Nv. 2), gerencie sua mochila de 10 slots e troque suprimentos reais com seu parceiro.',
    quote: '“Uma mochila cheia de sucata não salva ninguém. Um plano salvo na oficina, sim.”',
    accentClass: 'iz-intro-panel--rules',
  },
  {
    number: 'PAINEL 3 / 3',
    tag: 'SOBREVIVA AO DIA E À NOITE',
    title: 'Explore de Dia. Segure a Base à Noite.',
    narration:
      'Vasculhe a Farmácia, o Lab, a Oficina e a Mansão sob luz do dia. Use Stealth (Shift) ou Agache (Ctrl/C) para evitar atrair hordas. Quando o sol cair, defenda a base e decida: Extrair ou Virar a Página.',
    quote: '“Edição #0 aberta. Faça sua história valer a próxima capa.”',
    accentClass: 'iz-intro-panel--night',
  },
];

export class IntroModal {
  public readonly element: HTMLDivElement;

  private index = 0;
  private progressFill: HTMLDivElement;
  private panelContainer: HTMLDivElement;
  private prevBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private enterBtn: HTMLButtonElement;
  private callbacks: IntroModalCallbacks;

  constructor(callbacks: IntroModalCallbacks) {
    this.callbacks = callbacks;

    this.element = document.createElement('div');
    this.element.className = 'iz-modal-backdrop hidden';

    const card = document.createElement('div');
    card.className = 'iz-intro-card';

    const masthead = document.createElement('div');
    masthead.className = 'iz-cover__masthead';
    const brand = document.createElement('div');
    brand.className = 'iz-cover__brand';
    brand.textContent = 'ISSUE ZERO';
    const meta = document.createElement('div');
    meta.className = 'iz-cover__issue-meta';
    const badge = document.createElement('span');
    badge.className = 'iz-badge iz-badge--edition';
    badge.textContent = 'PRÓLOGO • EDIÇÃO #0';
    meta.appendChild(badge);
    masthead.append(brand, meta);

    const progressTrack = document.createElement('div');
    progressTrack.className = 'iz-intro-progress';
    this.progressFill = document.createElement('div');
    this.progressFill.className = 'iz-intro-progress__fill';
    progressTrack.appendChild(this.progressFill);

    this.panelContainer = document.createElement('div');
    this.panelContainer.className = 'iz-intro-stage';

    const footer = document.createElement('div');
    footer.className = 'iz-intro-footer';

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'iz-btn';
    skipBtn.textContent = 'Pular';
    skipBtn.addEventListener('click', () => this.finish());

    const nav = document.createElement('div');
    nav.className = 'iz-intro-nav';

    this.prevBtn = document.createElement('button');
    this.prevBtn.type = 'button';
    this.prevBtn.className = 'iz-btn';
    this.prevBtn.textContent = 'Anterior';
    this.prevBtn.addEventListener('click', () => {
      if (this.index > 0) {
        this.index -= 1;
        this.render();
      }
    });

    this.nextBtn = document.createElement('button');
    this.nextBtn.type = 'button';
    this.nextBtn.className = 'iz-btn iz-btn--yellow';
    this.nextBtn.textContent = 'Próximo';
    this.nextBtn.addEventListener('click', () => {
      if (this.index < INTRO_PANELS.length - 1) {
        this.index += 1;
        this.render();
      }
    });

    this.enterBtn = document.createElement('button');
    this.enterBtn.type = 'button';
    this.enterBtn.className = 'iz-btn iz-btn--red iz-btn--lg';
    this.enterBtn.textContent = 'Entrar no Bairro';
    this.enterBtn.addEventListener('click', () => this.finish());

    nav.append(this.prevBtn, this.nextBtn, this.enterBtn);
    footer.append(skipBtn, nav);

    card.append(masthead, progressTrack, this.panelContainer, footer);
    this.element.appendChild(card);

    this.render();
  }

  public show(): void {
    this.index = 0;
    this.render();
    this.element.classList.remove('hidden');
  }

  public hide(): void {
    this.element.classList.add('hidden');
  }

  private finish(): void {
    this.hide();
    this.callbacks.onFinish();
  }

  private render(): void {
    const panel = INTRO_PANELS[this.index];
    const pct = ((this.index + 1) / INTRO_PANELS.length) * 100;
    this.progressFill.style.width = `${pct}%`;

    this.panelContainer.replaceChildren();

    const frame = document.createElement('div');
    frame.className = `iz-intro-panel ${panel.accentClass}`;

    const top = document.createElement('div');
    top.className = 'iz-intro-panel__top';
    const num = document.createElement('span');
    num.className = 'iz-intro-panel__num';
    num.textContent = panel.number;
    const tag = document.createElement('span');
    tag.className = 'iz-intro-panel__tag';
    tag.textContent = panel.tag;
    top.append(tag, num);

    const h = document.createElement('h2');
    h.className = 'iz-intro-panel__title';
    h.textContent = panel.title;

    const p = document.createElement('p');
    p.className = 'iz-intro-panel__text';
    p.textContent = panel.narration;

    const quote = document.createElement('blockquote');
    quote.className = 'iz-intro-panel__quote';
    quote.textContent = panel.quote;

    frame.append(top, h, p, quote);
    this.panelContainer.appendChild(frame);

    const isLast = this.index === INTRO_PANELS.length - 1;
    this.prevBtn.disabled = this.index === 0;
    this.nextBtn.style.display = isLast ? 'none' : 'inline-flex';
    this.enterBtn.style.display = isLast ? 'inline-flex' : 'none';
  }
}
