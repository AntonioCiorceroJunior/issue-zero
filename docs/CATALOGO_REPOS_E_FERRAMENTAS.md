# Catálogo de Repositórios e Ferramentas — Issue Zero

Referência consolidada de stack, módulos internos reaproveitáveis e bibliotecas open-source com licenças comerciais seguras, organizados nos **6 degraus** do roadmap oficial do projeto.

## 1. Combo Base Aprovado

- **Degrau 1 (Vertical Slice):** `Vite` + `TypeScript` + `Canvas 2D / PixiJS` + `Rough.js` (traço HQ) + `EasyStar.js` (pathfinding A*) + `ZzFX` (SFX procedural não-vocal) + `Vitest`, com motor 100% puro e desacoplado (`src/engine/` ou workspace `@issuezero/engine`).
- **Degrau 2 (Co-op 1–5 Online + IA Tática):** `Colyseus` (servidor autoritativo TypeScript) + `Yuka` (steering/flocking da horda) + `Zod` (contratos).
- **Degrau 3 (Expansão de Cidades, Árvores & Editor-Chefe de HQ):** `Tiled JSON` + `@google/genai` / `openai-node` (Editor-Chefe de HQ com fallback offline determinístico) + assets CC0.
- **Degrau 4 (Base Permanente, Chefes & Álbum de HQs):** `IndexedDB` (`idb` / `Dexie.js`) + `html-to-image` (exportação de capas PNG/WebP) + `XState` / `matchina` (statecharts de chefes).
- **Degrau 5 (Polimento, Balanceamento & Playtest Real):** `howler.js` / `Tone.js` (áudio instrumental/SFX não-vocal) + `stats.js` + `Playwright` + `Vitest` + `autocannon` (carga) + `i18next` (PT-BR/EN).
- **Degrau 6 (Publicação Comercial — Steam & Web):** `Tauri` (ou `Electron` já testado no `Roque`) + `steamworks.js` / `steamworks-rs` + `@lizenz/checker` + `license-report` + `Sentry` (`sentry-javascript`).

## 2. Reaproveitamento dos Repositórios do Fundador (`AntonioCiorceroJunior`)

> **Nota:** Apenas padrões, scripts e infraestrutura genérica — **nenhuma regra ou IP de jogo de terceiros**.

### Degrau 1 — Vertical Slice

- `catan-online-nosso` (`packages/engine/src/rng.ts`): RNG determinístico puro e forkável (`xmur3 + mulberry32`).
- `catan-online-nosso` (`package.json`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`): estrutura de workspaces (`config`/`protocol`/`engine`) e config Playwright pronta para Windows.
- **Nota:** scripts de validação contínua, orçamento de performance, guarda anti-voz e CI/deploy também entram cedo na fundação e estão detalhados nos **Degraus 5 e 6**.

### Degrau 2 — Co-op Online (1–5 Jogadores) & IA Tática

- `catan-online-nosso` (`packages/protocol/src/index.ts`, `src/durable/GameRoomDO.ts`, `packages/engine/src/online-room.ts`): contratos Zod + projeção pública/privada + migração de salas.
- `catan-online-nosso` (`src/truco/realtime.ts`): broadcast WebSocket com `seatEpoch` (reconexão limpa) e supressão de diff duplicado.
- `catan-online-nosso` (`src/durable/room-lifecycle.ts`, `src/durable/room-directory.ts`): pausa de relógios em sala vazia e transferência de host.
- `catan-online-nosso` (`scripts/bench-f01-realtime.mjs`): bench de carga multi-sala em Node.
- `catan-online-nosso` (`src/ai/bot-profiles.ts`, `packages/engine/src/bot-planner.ts`): perfis de IA determinística configuráveis (`botDeterministicRoll` FNV-1a).

### Degrau 3 — Expansão de Cidades, Árvores & Editor-Chefe de HQ (LLM)

- `catan-online-nosso` (`src/ai/llm/*`, `src/party/pilot-ai.ts`, `tests/ai-llm-adapter.test.ts`): adaptador LLM blindado com allowlist DTO, sanitização contra prompt injection, fallback determinístico (`<= 2s`, JSON inválido, `stale_revision`), `LlmQuotaCircuitBreaker` e `FakeLlmProvider`.
- `Roque` (`online/worker/index.mjs`): referência de worker/API leve para separação entre backend web e execução desktop offline-first.
- **Nota:** `projetinhos_de_pc` e `ChatGPT-Performance-Lab` não têm módulos de motor de jogo diretamente reaproveitáveis (útil apenas referência de diagnóstico CDP/GPU se necessário).

### Degrau 4 — Base Permanente, Chefes & Álbum de HQs

- `Roque` (`online/tools/export-desktop-progress.cjs` + `.html`, `online/public/app-progress.mjs`, `online/db-schema.cjs` + `online/db.cjs`): exportação/importação de progresso persistente, esquema de banco e migração segura entre sessões/builds.
- `catan-online-nosso` (`scripts/backup-restore-rehearsal.mjs`): ensaio automatizado de backup e restauração de dados persistidos.

### Degrau 5 — Polimento, Balanceamento & Playtest Real

- `catan-online-nosso` (`scripts/sim-ilhas-m8.ts`, `scripts/sim-anchor-bots.ts`, `tests/simulation/ilhas-m8-baseline.test.ts`): simulação headless de balanceamento com bots e baseline regressivo.
- `catan-online-nosso` (`scripts/validate-config.ts`): validação estrutural de balanceamento/config no CI.
- `catan-online-nosso` (`scripts/check-perf-budget.mjs`, `scripts/perf-benchmark.mjs`): orçamento de performance de bundle e benchmarks automatizados.
- `catan-online-nosso` (`playwright.config.ts` + `tests/e2e/`): suíte de testes E2E automatizados pronta para Windows.
- `catan-online-nosso` (`tests/no-spoken-audio.test.ts`): guarda automatizada bloqueando TTS/voz/áudio falado.
- `catan-online-nosso` (`scripts/bench-f01-realtime.mjs`): teste de carga/estresse multi-sala em Node.

### Degrau 6 — Publicação Comercial (Steam & Web)

- `catan-online-nosso` (`.github/workflows/ci.yml`, `scripts/test-impact.mjs`, `.github/workflows/deploy.yml`): CI com seleção de testes por impacto via `git diff` e pipeline de deploy.
- `catan-online-nosso` (`scripts/check-assets.ts` + `docs/ASSET_MANIFEST.csv`): validador automático de licenças e proveniência de assets.
- `catan-online-nosso` (`src/worker/portal-lgpd.ts` + gate de privacidade em `scripts/check-perf-budget.mjs`): compliance LGPD/Termos e verificação automática de privacidade no bundle.
- `Roque` (`package.json` com `@electron/packager`, `main.cjs`/`preload.cjs`, `online/build-web.cjs`, `.github/workflows/web.yml`): empacotamento desktop Electron validado + pipeline de build/publicação web.

## 3. Catálogo Open-Source do GitHub (100% Licenças Comerciais Seguras)

### Degrau 1 — Vertical Slice

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `rough-stuff/rough` | MIT | Traços HQ, hachuras, bordas tremidas e balões | Cachear em OffscreenCanvas para performance. |
| `pixijs/pixijs` | MIT | Renderização WebGL/WebGPU 2D/2.5D, z-sorting e shaders (Buraco Negro) | GPU batching para hordas grandes. |
| `prettymuchbryce/easystarjs` | MIT | Pathfinding A* assíncrono em grid isométrico | Evita travar a thread principal. |
| `ondras/rot.js` | BSD-3-Clause | FOV/linha de visão em prédios e utilitários de geração de salas | Preservar aviso de copyright BSD-3. |
| `mourner/rbush` | MIT | Índice espacial R-tree para raio do Buraco Negro, Bota Magnética e culling | Excelente escala para centenas de entidades. |
| `nenjack/check2d` *(antigo `Prozi/detect-collisions`)* | MIT | Colisão 2D e raycasting (BVH + SAT) | Renomeado de `Prozi/detect-collisions`. |
| `jwagner/simplex-noise.js` | MIT | Ruído procedural (asfalto, vegetação, névoa, anomalias) | Determinístico com seed. |
| `davidbau/seedrandom` | MIT | PRNG determinístico por seed | Replays e geração reproduzível no co-op. |
| `KilledByAPixel/ZzFX` | MIT | SFX procedural não-vocal ultraleve (Web Audio API) | Zero áudio falado; leve para web. |

### Degrau 2 — Co-op Online (1–5 Jogadores) & IA Tática

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `colyseus/colyseus` | MIT | Servidor autoritativo multiplayer em Node/TS (1–5 jogadores) | Sync delta binário e reconexão. |
| `Mugen87/yuka` | MIT | Steering/flocking da horda e resposta física ao Buraco Negro | Independente de renderizador. |
| `nikkorn/mistreevous` | MIT | Behavior Trees para Diretor de Apocalipse e zumbis especiais | Leve, browser e Node; visualizador MIT opcional. |
| `behavior3/behavior3js` | MIT | Alternativa de Behavior Trees com Blackboard | Inclui editor visual MIT. |
| `colinhacks/zod` | MIT | Validação em runtime de rede, mapas e JSON de LLM | Tipos end-to-end em TS. |

### Degrau 3 — Expansão de Cidades, Árvores & Editor-Chefe de HQ (LLM)

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `googleapis/js-genai` | Apache-2.0 | SDK `@google/genai` para o Editor-Chefe de HQ (JSON estruturado) | Incluir aviso Apache-2.0 na distribuição. |
| `openai/openai-node` | Apache-2.0 | SDK OpenAI alternativo/fallback para o Editor-Chefe de HQ | Validar saída sempre com `zod`. |
| `kayahr/tiled` | MIT | Tipagens TS e helpers para mapas isométricos Tiled JSON | Roda em browser e Node. |
| `workadventure/tiled-map-type-guard` | MIT | Validação de mapas Tiled JSON com Zod | Barra mapas corrompidos de novas cidades. |
| `riebel/pixi-tiledmap` | MIT | Loader/renderer de mapas Tiled (`.tmj`) para PixiJS v8+ | Batching em GPU. |
| `shorepine/kenney` | CC0 1.0 | Catálogo de assets CC0 da Kenney para prototipagem | Complementar packs recentes via `kenney.nl`. |

### Degrau 4 — Base Permanente, Chefes & Álbum de HQs

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `jakearchibald/idb` | ISC | Wrapper Promises leve sobre IndexedDB | Alternativa minimalista: `idb-keyval` (Apache-2.0). |
| `dexie/Dexie.js` | Apache-2.0 | Banco IndexedDB estruturado com queries e migrações para o Álbum de HQs | Incluir aviso Apache-2.0 na distribuição. |
| `bubkoo/html-to-image` | MIT | Exportação da Capa de HQ para PNG/WebP no browser | Útil para compartilhar e salvar edições. |
| `statelyai/xstate` | MIT | Statecharts hierárquicos para fases e ataques de chefes | Previsível e testável de forma isolada. |
| `WinstonFassett/matchina` | MIT | Alternativa TS-first leve para FSMs simples | Boa opção quando não precisar de hierarquia complexa. |

### Degrau 5 — Polimento, Balanceamento & Playtest Real

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `goldfire/howler.js` | MIT | Reprodução de SFX e trilhas instrumentais sem vocal | Cross-browser estável com sprites de áudio. |
| `Tonejs/Tone.js` | MIT | Síntese e áudio instrumental adaptativo em tempo real | Mantém zero áudio falado/TTS. |
| `mrdoob/stats.js` | MIT | HUD debug de FPS/ms/MB | Expor sempre atrás de flag de debug. |
| `microsoft/playwright` | Apache-2.0 | Testes E2E automatizados | Fluxos reais de UI, partida e multiplayer. |
| `vitest-dev/vitest` | MIT | Testes unitários/integração nativos do ecossistema Vite | Suporte a simulações headless rápidas. |
| `mcollina/autocannon` | MIT | Teste de carga HTTP/API com licença permissiva | Substitui `grafana/k6` (ver seção de descartados). |
| `i18next/i18next` | MIT | Internacionalização PT-BR / EN | Suporte a textos de UI, cartas e capas de HQ. |

### Degrau 6 — Publicação Comercial (Steam & Web)

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `tauri-apps/tauri` | Apache-2.0 OR MIT | Empacotamento desktop leve (Windows/macOS/Linux) | Build bem menor que Electron. |
| `electron/electron` | MIT | Alternativa Chromium/Node (alinhada ao `Roque`) | Incluir notices de Chromium e Node na distribuição. |
| `ceifa/steamworks.js` | MIT | Bindings Steamworks para Node/Electron (conquistas, lobbies, cloud saves) | Requer Steamworks SDK da Valve (proprietário). |
| `Noxime/steamworks-rs` | Apache-2.0 OR MIT | Integração Steamworks nativa em Rust para Tauri | Requer Steamworks SDK da Valve (proprietário). |
| `lizenz-tooling/checker` (`@lizenz/checker`) | BSD-3-Clause | Auditoria de licenças em CI | Sucessor ativo de `license-checker`; preservar aviso BSD-3. |
| `BePo65/license-report` | MIT | Geração de relatórios/insumos para `THIRD_PARTY_NOTICES.md` | Facilita fechamento da build comercial. |
| `getsentry/sentry-javascript` | MIT | Monitoramento de crashes e erros em produção | SDK MIT; evitar embutir `sentry-cli` (`FSL-1.1-Apache-2.0`) sem revisão. |

## 4. Descartados / Pontos de Atenção de Compliance

- **`grafana/k6` (DESCARTADO):** licença **AGPL-3.0** (incompatível com a política comercial do projeto). Substituído por `mcollina/autocannon` (MIT) e scripts internos de carga (`scripts/bench-f01-realtime.mjs`).
- **`davglass/license-checker` e `RSeidelsohn/license-checker-rseidelsohn` (SUBSTITUÍDOS):** substituídos por `@lizenz/checker` (`lizenz-tooling/checker`, BSD-3-Clause) por manutenção ativa.
- **Steamworks SDK da Valve:** mesmo utilizando wrappers permissivos (`ceifa/steamworks.js` MIT ou `Noxime/steamworks-rs` Apache-2.0 OR MIT), o **Steamworks SDK da Valve** segue licença proprietária da Valve e deve ser integrado apenas conforme o contrato Steamworks.
- **Electron (notices de terceiros):** se a distribuição desktop optar por `electron/electron` em vez de `tauri-apps/tauri`, incluir os avisos de licença/copyright de **Chromium** e **Node.js** no pacote final.
- **Sentry CLI (`sentry-cli`):** o SDK `getsentry/sentry-javascript` é **MIT**, mas evitar embutir `sentry-cli` (`FSL-1.1-Apache-2.0`) sem revisão jurídica prévia.

## 5. Regra de Adoção & Avisos de Licença

- Nenhum pacote, script ou asset entra no código sem registro em `package.json` + revisão arquitetural (código) ou registro em `docs/ASSET_MANIFEST.csv` (mídias/assets).
- Na build comercial (**Degrau 6**), gerar `THIRD_PARTY_NOTICES.md` preservando avisos de `BSD-3-Clause`, `Apache-2.0`, `ISC` e `MIT` (e notices de Chromium/Node se optar por Electron).
- Proibido adicionar dependências `GPL`, `AGPL` ou `LGPL` copyleft.
