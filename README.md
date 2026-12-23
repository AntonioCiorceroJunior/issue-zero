# Issue Zero

Jogo cooperativo (**1–5 jogadores**) e solo em visão isométrica **2.5D** com estética de quadrinhos (**HQ**) e exploração urbana inspirada em *Project Zomboid*. Comece como um sobrevivente comum em uma progressão orgânica *zero-to-hero* (sem classe fixa): explore a cidade e minere de dia, defenda-se contra hordas de zumbis à noite, combine sinergias sistêmicas (ex.: **Buraco Negro** do Físico vs. **Bota Magnética** do Engenheiro), gerencie uma economia cooperativa em tempo real e encerre cada fase com uma **Capa de HQ gerada dinamicamente** destacando o MVP da função.

O jogo conta desde o **Degrau 1** com duas frentes de IA integrada (100% sem voz/TTS): o **Diretor de Apocalipse** (IA tática adaptativa local e determinística) e o **Editor-Chefe de HQ** (LLM com fallback offline determinístico para manchete, título do herói, balões/legendas e gancho da próxima página).

## Stack Planejada

- **Linguagem:** TypeScript
- **Cliente / Renderização:** PixiJS / Canvas 2D (isométrico 2.5D)
- **Servidor / Multiplayer:** Node.js + WebSocket (arquitetura autoritativa)
- **Distribuição:** Web + empacotável para PC / Steam

## Degrau 1 — Vertical Slice Jogável (*Edição #1: Bairro Residencial*)

### Comandos

```bash
npm install
npm run dev          # abre em http://localhost:5173
npm run typecheck
npm test
npm run check:assets
npm run build
```

### Controles

| Tecla / Ação | Função |
| --- | --- |
| `WASD` / Setas | Mover |
| `Shift` | Modo stealth silencioso (reduz `noiseRadius`, passos silenciados) |
| `Ctrl` (segurar) / `C` (alternar) | Agachar (`0.50×` velocidade, `noiseRadius` reduzido, bônus de precisão `1.15×` na `M4A4`) |
| Mouse + Clique esquerdo | Mirar / atacar |
| `E` | Coletar loot / minerar |
| `1` | Buraco Negro |
| `2` | Bota Magnética (toggle) |
| `3` | Cura / Espinhos |
| `4` / `Shift+4` | Torreta / Extrator |
| `I` / `Tab` | Inventário & troca em tempo real com o Parceiro de Campo |
| `B` | Loja / Upgrades |
| `N` | Iniciar Noite |
| `M` | Mudo SFX |

### Módulos Entregues

- `src/engine/` — Loop de simulação, física, combate, sinergias, loot, economia e progressão do Degrau 1.
- `src/ai/` — Diretor de Apocalipse (tático local/determinístico) e Editor-Chefe de HQ (com fallback offline determinístico, 100% sem voz/TTS).
- `src/render/` — Renderização isométrica 2.5D com estética HQ.
- `src/audio/` — **24 SFX reais CC0 1.0 não-vocais** (Kenney.nl) registrados em `docs/ASSET_MANIFEST.csv`, cobrindo armas distintas, passos por superfície (`rua`, `grama`, `piso`), postura (`crouch_toggle`), magia/poderes (`black_hole_cast`, `boot_on`/`boot_off`, `magic_cloak_equip`, `magic_heal_thorns`, `book_study`), máquinas (`machine_on`, `machine_off`, `turret_shot`), foley não-vocal de zumbis (`zombie_hit`, `zombie_death`, `zombie_spit`, `zombie_attack`), mineração, loot, alerta e virar página, com controle de mudo (`M`).
- `src/ui/` — HUD, inventário/troca com o Parceiro de Campo, loja de upgrades e Capa de HQ dinâmica.
- `tests/` — Suíte de testes automatizados em Vitest.

### Validação

- `npm run typecheck` — OK
- `npm test` — `32/32` testes Vitest passando
- `npm run check:assets` — OK (`24` registered asset(s))
- `npm run build` (`vite build`) — OK (`24` `.ogg` em `dist/assets/sfx/`)
- Chrome headless E2E — OK (`0` erros, `24/24` HTTP 200 nos SFX, `Shift` → `STEALTH (SHIFT)`, `C`/`Ctrl` → `AGACHADO (CTRL/C)`)

## Empresa de Agentes & Governança

O projeto é coordenado pelo **Victor** (**Núcleo 0**) com squads especializados e comunicação livre entre si, trabalhando em worktrees isolados:

| Unidade | Foco Principal | Dossiê |
| --- | --- | --- |
| **Núcleo 0** | Orquestração, Governança & DevOps (Victor + Sub-agente 0.1) | [00-orquestracao-devops.md](docs/agentes/00-orquestracao-devops.md) |
| **Squad 1** | Game Design, Sistemas Emergentes & Balanceamento | [01-game-design-sistemas.md](docs/agentes/01-game-design-sistemas.md) |
| **Squad 2** | Arte HQ, Isométrico 2.5D, UI/UX & Áudio Não-Vocal | [02-arte-hq-ui-ux.md](docs/agentes/02-arte-hq-ui-ux.md) |
| **Squad 3** | Engenharia de Motor, Física & Multiplayer Co-op | [03-engenharia-motor-coop.md](docs/agentes/03-engenharia-motor-coop.md) |
| **Squad 4** | IA do Jogo (Diretor de Apocalipse & Editor-Chefe de HQ) | [04-ia-diretor-hq.md](docs/agentes/04-ia-diretor-hq.md) |
| **Squad 5** | QA Automatizado, Propriedade Intelectual & Publicação | [05-qa-ip-publicacao.md](docs/agentes/05-qa-ip-publicacao.md) |

## Documentação

- [GDD — Issue Zero (v0.1)](docs/GDD_ISSUE_ZERO.md)
- [AGENTS.md — Regras Permanentes do Repositório](AGENTS.md)
- [ASSET_MANIFEST.csv — Manifesto de Licenças de Assets](docs/ASSET_MANIFEST.csv)
- [docs/CATALOGO_REPOS_E_FERRAMENTAS.md](docs/CATALOGO_REPOS_E_FERRAMENTAS.md) — Catálogo de Repositórios e Ferramentas por Degrau
