# Catálogo de Repositórios e Ferramentas — Issue Zero

Referência consolidada de stack, módulos internos reaproveitáveis e bibliotecas open-source com licenças comerciais seguras, organizados por degrau de evolução do projeto.

## 1. Combo Base Aprovado

- **Degrau 1 (Vertical Slice):** `Vite` + `TypeScript` + `Canvas 2D / PixiJS` + `Rough.js` (traço HQ) + `EasyStar.js` (pathfinding A*) + `ZzFX` (SFX procedural não-vocal) + `Vitest`, com motor 100% puro e desacoplado (`src/engine/` ou workspace `@issuezero/engine`).
- **Degrau 2 (Co-op 1–5 Online + IA Tática):** `Colyseus` (servidor autoritativo TypeScript) + `Yuka` (steering/flocking da horda) + `Zod` (contratos).
- **Degrau 3 (Expansão & Steam/PC):** `Tiled JSON` + `@google/genai` / `openai-node` (Editor-Chefe de HQ) + `Tauri` (ou Electron já testado no `Roque`) + `steamworks.js`.

## 2. Reaproveitamento dos Repositórios do Fundador (`AntonioCiorceroJunior`)

> **Nota:** Apenas padrões, scripts e infraestrutura genérica — **nenhuma regra ou IP de jogo de terceiros**.

### Degrau 1 — Vertical Slice

- `catan-online-nosso` (`packages/engine/src/rng.ts`): RNG determinístico puro e forkável (`xmur3 + mulberry32`).
- `catan-online-nosso` (`package.json`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `eslint.config.js`): estrutura de workspaces (`config`/`protocol`/`engine`) e config Playwright pronta para Windows.
- `catan-online-nosso` (`scripts/check-assets.ts` + `docs/ASSET_MANIFEST.csv`): validador automático de licenças e proveniência de assets.
- `catan-online-nosso` (`scripts/validate-config.ts`): validação estrutural de balanceamento/config no CI.
- `catan-online-nosso` (`tests/no-spoken-audio.test.ts`): guarda automatizada bloqueando TTS/voz/áudio falado.
- `catan-online-nosso` (`scripts/check-perf-budget.mjs`): orçamento de performance e gate de privacidade no bundle.
- `catan-online-nosso` (`.github/workflows/ci.yml` + `scripts/test-impact.mjs`): CI com seleção de testes por impacto via `git diff`.

### Degrau 2 — Co-op 1–5 Online + IA Tática

- `catan-online-nosso` (`packages/protocol/src/index.ts`, `src/durable/GameRoomDO.ts`, `packages/engine/src/online-room.ts`): contratos Zod + projeção pública/privada + migração de salas.
- `catan-online-nosso` (`src/truco/realtime.ts`): broadcast WebSocket com `seatEpoch` (reconexão limpa) e supressão de diff duplicado.
- `catan-online-nosso` (`src/durable/room-lifecycle.ts`, `src/durable/room-directory.ts`): pausa de relógios em sala vazia e transferência de host.
- `catan-online-nosso` (`scripts/bench-f01-realtime.mjs`): bench de carga multi-sala em Node.
- `catan-online-nosso` (`src/ai/bot-profiles.ts`, `packages/engine/src/bot-planner.ts`): perfis de IA determinística configuráveis (`botDeterministicRoll` FNV-1a).

### Degrau 3 — Editor-Chefe de HQ com LLM & Build PC/Steam

- `catan-online-nosso` (`src/ai/llm/*`, `src/party/pilot-ai.ts`, `tests/ai-llm-adapter.test.ts`): adaptador LLM blindado com allowlist DTO, sanitização contra prompt injection, fallback determinístico (`<= 2s`, JSON inválido, `stale_revision`), `LlmQuotaCircuitBreaker` e `FakeLlmProvider`.
- `Roque` (`package.json`, `online/build-web.cjs`, `online/worker/index.mjs`, `.github/workflows/web.yml`, `online/tools/export-desktop-progress.cjs`): alternativa Electron (`@electron/packager`) já validada + separação build web vs. desktop offline-first.
- **Nota:** `projetinhos_de_pc` e `ChatGPT-Performance-Lab` não têm módulos de motor de jogo diretamente reaproveitáveis (útil apenas referência de diagnóstico CDP/GPU se necessário).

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

### Degrau 2 — Co-op 1–5 Online + IA Tática

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `colyseus/colyseus` | MIT | Servidor autoritativo multiplayer em Node/TS (1–5 jogadores) | Sync delta binário e reconexão. |
| `Mugen87/yuka` | MIT | Steering/flocking da horda e resposta física ao Buraco Negro | Independente de renderizador. |
| `nikkorn/mistreevous` | MIT | Behavior Trees para Diretor de Apocalipse e zumbis especiais | Leve, browser e Node; visualizador MIT opcional. |
| `behavior3/behavior3js` | MIT | Alternativa de Behavior Trees com Blackboard | Inclui editor visual MIT. |
| `colinhacks/zod` | MIT | Validação em runtime de rede, mapas e JSON de LLM | Tipos end-to-end em TS. |

### Degrau 3 — Expansão & Steam/PC

| Repositório | Licença | Uso no Issue Zero | Notas |
| --- | --- | --- | --- |
| `tauri-apps/tauri` | MIT / Apache-2.0 | Empacotamento desktop leve (Windows/macOS/Linux) | Build bem menor que Electron. |
| `ceifa/steamworks.js` | MIT | Integração Steamworks (conquistas, lobbies, cloud saves) | Focado em Node/Electron; com Tauri requer sidecar Node ou crate Rust nativa. |
| `googleapis/js-genai` | Apache-2.0 | SDK `@google/genai` para o Editor-Chefe de HQ (JSON estruturado) | Incluir aviso Apache-2.0 na distribuição. |
| `openai/openai-node` | Apache-2.0 | SDK OpenAI alternativo/fallback para o Editor-Chefe de HQ | Validar saída sempre com `zod`. |
| `kayahr/tiled` | MIT | Tipagens TS e helpers para mapas isométricos Tiled JSON | Roda em browser e Node. |
| `workadventure/tiled-map-type-guard` | MIT | Validação de mapas Tiled JSON com Zod | Barra mapas corrompidos de novas cidades. |
| `riebel/pixi-tiledmap` | MIT | Loader/renderer de mapas Tiled (`.tmj`) para PixiJS v8+ | Batching em GPU. |
| `shorepine/kenney` | CC0 1.0 | Catálogo de assets CC0 da Kenney para prototipagem | Complementar packs recentes via `kenney.nl`. |

## 4. Regra de Adoção & Avisos de Licença

- Nenhum pacote, script ou asset entra no código sem registro em `package.json` + revisão arquitetural do Squad 3 (código) ou registro em `docs/ASSET_MANIFEST.csv` (mídias/assets).
- Na build comercial (Degrau 3), gerar `THIRD_PARTY_NOTICES.md` preservando avisos de `BSD-3-Clause`, `Apache-2.0` e `MIT`.
- Proibido adicionar dependências `GPL`, `AGPL` ou `LGPL` copyleft.
