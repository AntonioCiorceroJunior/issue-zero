import type {
  ComicCoverData,
  GameState,
  IssueSummary,
} from '../engine/types';

export interface ComicCoverCallbacks {
  onExtract: () => void;
  onNextPage: (multiplier: 2 | 3 | 5) => void;
  onRestart: () => void;
}

export class ComicCoverModal {
  public readonly element: HTMLDivElement;
  private card: HTMLDivElement;
  private callbacks: ComicCoverCallbacks;

  constructor(callbacks: ComicCoverCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className = 'iz-modal-backdrop hidden';

    this.card = document.createElement('div');
    this.card.className = 'iz-cover';
    this.element.appendChild(this.card);
  }

  public hide(): void {
    this.element.classList.add('hidden');
  }

  public show(
    state: GameState,
    summary: IssueSummary | null,
    cover: ComicCoverData,
  ): void {
    this.element.classList.remove('hidden');
    this.card.replaceChildren();

    // Masthead
    const masthead = document.createElement('div');
    masthead.className = 'iz-cover__masthead';

    const brand = document.createElement('div');
    brand.className = 'iz-cover__brand';
    brand.textContent = `ISSUE ZERO #${cover.editionNumber}`;

    const meta = document.createElement('div');
    meta.className = 'iz-cover__issue-meta';

    const multBadge = document.createElement('span');
    multBadge.className = 'iz-badge iz-badge--mult';
    multBadge.textContent = `RISCO ${state.riskMultiplier}×`;

    const sourceBadge = document.createElement('span');
    sourceBadge.className = 'iz-badge';
    sourceBadge.style.fontSize = '11px';
    sourceBadge.textContent =
      cover.source === 'llm' ? 'Editor-Chefe IA' : 'Editor-Chefe Offline';

    meta.append(multBadge, sourceBadge);
    masthead.append(brand, meta);

    // Headline & Subtitle
    const headline = document.createElement('h1');
    headline.className = 'iz-cover__headline';
    headline.textContent = cover.headline;

    const subtitle = document.createElement('p');
    subtitle.className = 'iz-cover__subtitle';
    subtitle.textContent = cover.subtitle;

    // MVP Banner
    const mvpBanner = document.createElement('div');
    mvpBanner.className = 'iz-cover__mvp-banner';
    const mvpTitle = document.createElement('span');
    mvpTitle.textContent = `★ MVP DA EDIÇÃO: ${cover.mvpHeroTitle}`;
    const mvpBadge = document.createElement('span');
    mvpBadge.className = 'iz-badge iz-badge--red';
    mvpBadge.style.background = '#e63946';
    mvpBadge.style.color = '#fff';
    mvpBadge.textContent = cover.mvpBadge;
    mvpBanner.append(mvpTitle, mvpBadge);

    this.card.append(masthead, headline, subtitle, mvpBanner);

    // MVP Scorecard table
    if (summary && summary.survivorsSummary.length > 0) {
      const table = document.createElement('table');
      table.className = 'iz-score-table';
      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      for (const h of [
        'Herói',
        'Linha de Frente',
        'Corpo a Corpo',
        'À Distância',
        'Cura/CC',
        'Abates',
      ]) {
        const th = document.createElement('th');
        th.textContent = h;
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (const s of summary.survivorsSummary) {
        const tr = document.createElement('tr');
        const cells = [
          s.name + (s.id === summary.mvpId ? ' ★' : ''),
          Math.round(s.roleScore.frontline).toString(),
          Math.round(s.roleScore.meleeDps).toString(),
          Math.round(s.roleScore.rangedDps).toString(),
          Math.round(s.roleScore.healCc).toString(),
          s.kills.toString(),
        ];
        for (const c of cells) {
          const td = document.createElement('td');
          td.textContent = c;
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      this.card.appendChild(table);
    }

    // 3 Comic panels (pure visual text)
    const panelsWrap = document.createElement('div');
    panelsWrap.className = 'iz-cover__panels';
    for (const p of cover.panels.slice(0, 3)) {
      const pEl = document.createElement('div');
      pEl.className = `iz-comic-panel iz-comic-panel--${p.tone}`;

      const speaker = document.createElement('span');
      speaker.className = 'iz-comic-panel__speaker';
      speaker.textContent = p.speaker;

      const text = document.createElement('span');
      text.className = 'iz-comic-panel__text';
      text.textContent = p.text;

      pEl.append(speaker, text);
      panelsWrap.appendChild(pEl);
    }
    this.card.appendChild(panelsWrap);

    // Cliffhanger
    const cliff = document.createElement('div');
    cliff.className = 'iz-cover__cliffhanger';
    cliff.textContent = `GANCHO DA PRÓXIMA PÁGINA: ${cover.cliffhanger}`;
    this.card.appendChild(cliff);

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'iz-cover__actions';

    if (state.phase === 'intermission') {
      const extractBtn = document.createElement('button');
      extractBtn.className = 'iz-btn iz-btn--emerald';
      extractBtn.textContent = 'Extrair (100%)';
      extractBtn.addEventListener('click', () => this.callbacks.onExtract());

      const p2 = document.createElement('button');
      p2.className = 'iz-btn iz-btn--yellow';
      p2.textContent = 'Virar a Página 2×';
      p2.addEventListener('click', () => this.callbacks.onNextPage(2));

      const p3 = document.createElement('button');
      p3.className = 'iz-btn iz-btn--cyan';
      p3.textContent = 'Virar a Página 3×';
      p3.addEventListener('click', () => this.callbacks.onNextPage(3));

      const p5 = document.createElement('button');
      p5.className = 'iz-btn iz-btn--red';
      p5.textContent = '5× All-in';
      p5.addEventListener('click', () => this.callbacks.onNextPage(5));

      actions.append(extractBtn, p2, p3, p5);
    } else {
      const status = document.createElement('div');
      status.className = 'iz-badge';
      status.textContent =
        state.phase === 'extracted'
          ? `EXTRAÍDO COM SUCESSO! Banco Total: $${Math.floor(state.bankTotal)}`
          : `DERROTA: ${state.gameOverReason ?? 'A horda venceu esta edição.'}`;
      this.card.appendChild(status);

      const restartBtn = document.createElement('button');
      restartBtn.className = 'iz-btn iz-btn--yellow';
      restartBtn.textContent = 'Nova Edição (#1)';
      restartBtn.addEventListener('click', () => this.callbacks.onRestart());
      actions.appendChild(restartBtn);
    }

    this.card.appendChild(actions);
  }
}
