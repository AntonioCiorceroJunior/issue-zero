# Relatório Detalhado de Testes & Auditoria — Degrau 1 (*Issue Zero*)

- **Data:** 2026-12-23
- **Branch base:** `main` (`f569e07`)
- **Ambiente:** Windows, PowerShell 5.1, Node `v24.22.1`, Vite `8.4.5`, Vitest `5.1.2`, TypeScript `7.1.2`, Google Chrome Headless via CDP (`1280×800`).
- **Escopo:** Auditoria linha-a-linha de todos os arquivos em `src/`, `index.html`, `scripts/check-assets.mjs` e `tests/*.test.ts`; execução da suíte automatizada + build; e teste E2E real na aba web em `http://localhost:5173`.

---

## 1. Resumo Executivo

| Camada | Resultado | Detalhes |
|---|---|---|
| `npm run typecheck` | **PASS** | 0 erros TypeScript (`strict: true`). |
| `npm test` (Vitest) | **PASS** | 3 arquivos, **21/21 testes passando** (`engine`, `ai`, `no-spoken-audio`). |
| `npm run check:assets` | **PASS** | `docs/ASSET_MANIFEST.csv` válido. |
| `npm run build` | **PASS** | `dist/assets/index-B-3S2o5m.js` (`110.77 kB` / `36.13 kB` gzip). |
| Auditoria estática linha-a-linha | **ATENÇÃO** | **14 achados** (`2 CRÍTICO`, `3 ALTO`, `5 MÉDIO`, `4 BAIXO`). |
| Teste E2E real (Chrome headless) | **PASS c/ ressalvas** | **0 `console.error`**, **0 `console.warn`**, **0 `pageerror`**, 1 HTTP `404` (`/favicon.ico`) e **5 pontos visuais/UX** (`E2E-01`..`E2E-05`). |
| Áudio (`src/audio/sfx.ts`) | **REPROVADO (Fundador)** | Os osciladores/beeps sintéticos ("som de sistema") foram reprovados e devem ser substituídos por **SFX reais CC0 1.0 não-vocais** (`AUDIO-01`). |
| Diretriz anti-voz/TTS | **PASS** | Zero referências a `speechSynthesis`, `SpeechSynthesisUtterance`, TTS ou áudio falado em todo o repositório. |

---

## 2. Matriz de Cenários E2E Testados na Aba Web (`http://localhost:5173`)

| # | Cenário | Resultado | Observação |
|---|---|---|---|
| 1 | Renderização `<canvas>` | **PASS** | `1264×705`, `651` cores distintas, `16000/16000` pixels opacos. |
| 2 | HUD superior e inferior (PT-BR) | **PASS** | `EDIÇÃO #1`, `1×`, `DIA • 0:59`, `BASE 300/300`, `$60`, `Banco: $0`, slots `1–4`, botões `Iniciar Noite (N)`, `SFX: ON (M)`, `Inventário (I)`, `Loja/Upgrades (B)`. |
| 3 | Movimentação `WASD` | **PASS** | Segurar `D+W` por 600ms alterou a cena renderizada (`dataUrlLen`: `874686` → `833106`). |
| 4 | Interação `E` e clique esquerdo no canvas | **PASS** | Sem erros de execução. |
| 5 | Mudo SFX (`M`) | **PASS** | Alternou `SFX: ON (M)` → `SFX: MUDO (M)` → `SFX: ON (M)`. |
| 6 | Modal Inventário (`I`) / `Escape` / botão Fechar | **PASS** | `.iz-modal-backdrop.hidden` alterna corretamente; nós do modal permanecem no DOM por 300ms (~18 rAF frames) enquanto a assinatura não muda. |
| 7 | Modal Loja / Upgrades (`B`) | **PASS c/ bug** | Abre e exibe saldos/botões corretamente, mas `BUG-02` permite clique enganoso em `"Destravar ($70)"`. |
| 8 | Iniciar Noite (`N`) & Habilidades `1–4` | **PASS c/ bugs** | Fase mudou para `NOITE` com banner do Diretor e zero erros ao usar `1–4`, mas HUD exibiu `NOITE • 0:00` (`BUG-11`). |
| 9 | Rede / Console / Page Errors | **PARCIAL** | 0 `console.error`, 0 `pageerror`, mas `404 Not Found /favicon.ico` (`E2E-01`). |

---

## 3. Lista Completa de Achados (Auditoria + E2E + Áudio)

| ID | Severidade | Arquivo / Local | Causa Raiz & Impacto | Squad Responsável | Status Inicial |
|---|---|---|---|---|---|
| `BUG-01` | **CRÍTICO** | `src/main.ts:425-427`, `src/ui/inventoryModal.ts:113-128` | `invModal.refresh(state)` chama `this.body.replaceChildren()` a 60fps no `rAF`, engolindo cliques quando o estado atualiza e resetando o scroll da lista. | Squad 2 (UI) | ABERTO |
| `BUG-02` | **CRÍTICO** | `src/ui/inventoryModal.ts:298-307`, `src/engine/items.ts:362-363` | Botão de habilidade na loja mostra `"Destravar ($70)"` habilitado quando `!ab.unlocked`, mas `buyUpgrade()` rejeita silenciosamente (`!ab.unlocked \|\| ab.level >= 5`). | Squad 2 (UI) | ABERTO |
| `BUG-03` | **ALTO** | `src/engine/simulation.ts:815-827` | `state.metrics.friendlyPullIncidents += 1` executa em **todo tick** em vez de dentro do rate-limit (`state.tick % 30 === 0`). | Squad 1+3 (Engine) | ABERTO |
| `BUG-04` | **ALTO** | `src/engine/simulation.ts:476-520`, `src/main.ts:367-377` | `chooseNextPage` não limpa `lastDirectorPlan`, cooldowns nem `magnetic_boots.active`; e quando o Dia acaba naturalmente (`phaseTimer <= 0`), `evaluateDirectorPlan` nunca é chamado. | Squad 1+3 + Squad 2 | ABERTO |
| `BUG-05` | **ALTO** | `src/main.ts:113-132` | `triggerAbility()` dispara SFX e shake mesmo se o jogador estiver morto, em fase inválida ou com habilidade bloqueada/em cooldown. | Squad 2 (UI) | ABERTO |
| `BUG-06` | **MÉDIO** | `src/main.ts:272-317` | Atalhos `n`, `e` e `1–4` disparam mesmo com `invModal.open` ou fora de `day`/`night`. | Squad 2 (UI) | ABERTO |
| `BUG-07` | **MÉDIO** | `src/render/comicRenderer.ts:465-487` | `rc.polygon()` sem `seed` fixo redesenha hachuras aleatórias todo frame (flicker nos telhados e custo extra de CPU). | Squad 2 (Render) | ABERTO |
| `BUG-08` | **MÉDIO** | `src/ui/inventoryModal.ts:227-237` | `equipOrUseItem()` aceita vender `ore` e `material`, mas a UI não exibe botão `"Vender"`. | Squad 2 (UI) | ABERTO |
| `BUG-09` | **MÉDIO** | `src/main.ts:155-171` | Callbacks de Inventário/Loja tocam SFX antes de verificar se o estado realmente mudou. | Squad 2 (UI) | ABERTO |
| `BUG-10` | **MÉDIO** | `src/engine/items.ts:290-327` | Transferir `capa_mago`/`anel_magia`/`bota_magnetica` não reavalia os desbloqueios dependentes de equipamento (duplicando habilidades). | Squad 1+3 (Engine) | ABERTO |
| `BUG-11` | **BAIXO** | `src/ui/hud.ts:213` | Durante `night`, HUD mostra `NOITE • 0:00` fixo em vez do total de zumbis restantes. | Squad 2 (UI) | ABERTO |
| `BUG-12` | **BAIXO** | `src/engine/simulation.ts:1032-1037` | `gameover` não preenche `state.lastIssueSummary`, causando fallback divergente de pontuação no MVP. | Squad 1+3 (Engine) | ABERTO |
| `BUG-13` | **BAIXO** | `src/main.ts:123-124`, `src/render/comicRenderer.ts:162-168` | Screen shake duplicado no cast de Buraco Negro do jogador. | Squad 2 (UI/Render) | ABERTO |
| `BUG-14` | **BAIXO** | `src/engine/map.ts:42-44`, `src/engine/physics.ts:97` | Tiles `ore` são caminháveis antes de minerar (nota de design — opcional). | Squad 1+3 | DOCUMENTADO |
| `E2E-01` | **BAIXO** | `index.html` | `404 Not Found /favicon.ico` no DevTools. Adicionar favicon SVG inline. | Squad 2 (UI) | ABERTO |
| `E2E-02` | **MÉDIO** | `src/render/comicRenderer.ts` | Rótulo no mapa `"Livro de Física I"` é cortado para `"Livro de Físic"`. | Squad 2 (Render) | ABERTO |
| `E2E-03` | **MÉDIO** | `src/render/comicRenderer.ts` | Hachura dos telhados fechados sobrepõe rótulos de loot interno (`Espada Longa`, `Bota Magnética`, `M4A4 Tática`) e nome do prédio. | Squad 2 (Render) | ABERTO |
| `E2E-04` | **BAIXO** | `src/ui/styles.css` | Badge `[2]` e `[3]` muito colado ao texto nos slots de habilidade inferiores. | Squad 2 (UI) | ABERTO |
| `E2E-05` | **BAIXO** | `src/ai/director.ts` | Diretor disparou alerta `"COMBO BURACO NEGRO + BOTA MAGNÉTICA"` numa run onde o jogador ainda estava com as 4 habilidades bloqueadas (verificar condição para considerar combo real). | Squad 4 (IA) | ABERTO |
| `AUDIO-01` | **ALTO (Fundador)** | `src/audio/sfx.ts`, `public/assets/sfx/`, `docs/ASSET_MANIFEST.csv` | Substituir **100%** dos beeps sintéticos (`OscillatorNode`) por **11 arquivos SFX reais CC0 1.0 não-vocais** (ex.: Kenney.nl / OpenGameArt CC0), carregados via `fetch` + `decodeAudioData` com variação sutil de pitch, todos registrados em `docs/ASSET_MANIFEST.csv`. | Squad 2 (Audio) | ABERTO |

---

## 4. Plano de Correção & Revalidação

As correções foram divididas em 3 worktrees Git isolados:
1. `feat/fix-engine` (`Squad 1+3+4`): `BUG-03`, `BUG-04` (engine), `BUG-10`, `BUG-12`, `E2E-05` + testes de regressão.
2. `feat/fix-ui` (`Squad 2 UI/Render`): `BUG-01`, `BUG-02`, `BUG-04` (`main.ts`), `BUG-05`, `BUG-06`, `BUG-07`, `BUG-08`, `BUG-09`, `BUG-11`, `BUG-13`, `E2E-01`..`E2E-04`.
3. `feat/real-sfx` (`Squad 2 Audio`): `AUDIO-01` (SFX reais CC0 1.0 não-vocais + manifesto + loader Web Audio).

Após o merge na `main`, a suíte completa (`typecheck`, `vitest`, `check:assets`, `build`) e o **teste E2E no Chrome headless** serão re-executados, atualizando este relatório com o status final pós-correções.

---

## 5. Resultado Pós-Correções & Revalidação Final

- **Branch final:** `main` (`79cf14e`)
- **Commits integrados:**
  - `5b2f0bc` (`feat/fix-engine`, merge `5a6e67f`): `fix(engine,ai): resolve BUG-03, BUG-04, BUG-10, BUG-12 and E2E-05 with regression tests`
  - `ff935cb` (`feat/fix-ui`, merge `e5b6b36`): `fix(ui,render): resolve BUG-01..02,04..09,11,13 and E2E-01..04`
  - `edd0ec6` (`feat/real-sfx`, merge `79cf14e`): `feat(audio): replace synthetic beeps with real CC0 non-vocal SFX`

### 5.1. Status Atualizado dos Achados

| ID | Status Final | Observação |
|---|---|---|
| `BUG-01` | **CORRIGIDO E VERIFICADO** | Estabilidade de DOM do modal confirmada no E2E (`headingSameNode: true`). |
| `BUG-02` | **CORRIGIDO E VERIFICADO** | Botão na loja exibe `"Requer livro/item"` desabilitado quando `!ab.unlocked`. |
| `BUG-03` | **CORRIGIDO E VERIFICADO** | Rate-limit aplicado ao incremento de `friendlyPullIncidents`; coberto por regressão. |
| `BUG-04` | **CORRIGIDO E VERIFICADO** | Limpeza de estado em `chooseNextPage` e chamada de `evaluateDirectorPlan` ao fim natural do Dia. |
| `BUG-05` | **CORRIGIDO E VERIFICADO** | `triggerAbility()` valida estado, fase, desbloqueio e cooldown antes de SFX/shake. |
| `BUG-06` | **CORRIGIDO E VERIFICADO** | Atalhos `n`, `e` e `1–4` respeitam modal aberto e fase ativa. |
| `BUG-07` | **CORRIGIDO E VERIFICADO** | `rc.polygon()` com `seed` fixo elimina flicker nas hachuras dos telhados. |
| `BUG-08` | **CORRIGIDO E VERIFICADO** | Botão `"Vender"` exibido na UI para itens vendáveis (`ore`/`material`). |
| `BUG-09` | **CORRIGIDO E VERIFICADO** | Callbacks de Inventário/Loja só tocam SFX após confirmação de mudança de estado. |
| `BUG-10` | **CORRIGIDO E VERIFICADO** | Transferência de equipamento reavalia desbloqueios dependentes sem duplicar habilidades. |
| `BUG-11` | **CORRIGIDO E VERIFICADO** | HUD exibe contador real durante a noite (`NOITE • 11 zumbis`). |
| `BUG-12` | **CORRIGIDO E VERIFICADO** | `gameover` preenche `state.lastIssueSummary` corretamente; coberto por regressão. |
| `BUG-13` | **CORRIGIDO E VERIFICADO** | Screen shake duplicado removido no cast de Buraco Negro do jogador. |
| `BUG-14` | **DOCUMENTADO (opcional)** | Mantido como nota de design opcional (tiles `ore` caminháveis antes de minerar). |
| `E2E-01` | **CORRIGIDO E VERIFICADO** | Favicon SVG inline adicionado; `0` HTTP `>= 400` no carregamento. |
| `E2E-02` | **CORRIGIDO E VERIFICADO** | Rótulo `Livro de Física Vol. 1` renderizado sem corte no mapa (confirmado em screenshot). |
| `E2E-03` | **CORRIGIDO E VERIFICADO** | Pílula/rótulo do telhado nítido e sem sobreposição visual indevida (confirmado em screenshot). |
| `E2E-04` | **CORRIGIDO E VERIFICADO** | Espaçamento ajustado nos badges `[1–4]` dos slots inferiores (confirmado em screenshot). |
| `E2E-05` | **CORRIGIDO E VERIFICADO** | Condição do banner do Diretor corrigida e revalidada no E2E ao vivo. |
| `AUDIO-01` | **CORRIGIDO E VERIFICADO** | 100% dos osciladores substituídos por 11 SFX reais CC0-1.0 não-vocais. |

### 5.2. Resumo dos SFX Reais CC0-1.0 (`AUDIO-01`)

- **Quantidade:** 11 arquivos `.ogg` não-vocais em `public/assets/sfx/` (copiados para `dist/assets/sfx/` no build).
- **Origem/Licença:** pacotes oficiais **Kenney.nl** sob **CC0-1.0** (*Sci-Fi Sounds*, *RPG Audio*, *Impact Sounds*, *Interface Sounds*).
- **Rastreabilidade:** todos os 11 assets estão registrados em `docs/ASSET_MANIFEST.csv`.
- **Carregamento:** `fetch` + `decodeAudioData` via Web Audio API (**zero osciladores**, **zero TTS/voz**).

### 5.3. Saídas Finais de Validação

| Verificação | Resultado | Detalhes |
|---|---|---|
| `npm run typecheck` | **PASS** | Exit `0`. |
| `npm test` (Vitest) | **PASS** | **3/3 arquivos, 26/26 testes** (`272ms`). |
| `npm run check:assets` | **PASS** | `11 registered asset(s)`. |
| `npm run build` | **PASS** | `dist/assets/index-xBgFW2Ut.js` (`113.13 kB`), todos os 11 `.ogg` em `dist/assets/sfx/`. |
| Chrome Headless E2E (`http://localhost:5173`) | **PASS** | **0 `console.error`, 0 `console.warn`, 0 `pageerror`, 0 HTTP >= 400**; **11/11** `/assets/sfx/*.ogg` retornaram **HTTP 200**; Shop `BUG-02` (`"Requer livro/item"` desabilitado) PASS; estabilidade DOM do modal `BUG-01` (`headingSameNode: true`) PASS; `NOITE • 11 zumbis` `BUG-11` PASS; banner do Diretor `E2E-05` PASS; screenshots visuais (`Livro de Física Vol. 1` sem corte, pílula do telhado nítida, badges `[1–4]` espaçados) PASS; toggle mudo `M` PASS. |
