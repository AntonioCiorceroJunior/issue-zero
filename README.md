# Issue Zero

Jogo cooperativo (**1–5 jogadores**) e solo em visão isométrica **2.5D** com estética de quadrinhos (**HQ**) e exploração urbana inspirada em *Project Zomboid*. Comece como um sobrevivente comum em uma progressão orgânica *zero-to-hero* (sem classe fixa): explore a cidade e minere de dia, defenda-se contra hordas de zumbis à noite, combine sinergias sistêmicas (ex.: **Buraco Negro** do Físico vs. **Bota Magnética** do Engenheiro), gerencie uma economia cooperativa em tempo real e encerre cada fase com uma **Capa de HQ gerada dinamicamente** destacando o MVP da função.

O jogo conta desde o **Degrau 1** com duas frentes de IA integrada (100% sem voz/TTS): o **Diretor de Apocalipse** (IA tática adaptativa local e determinística) e o **Editor-Chefe de HQ** (LLM com fallback offline determinístico para manchete, título do herói, balões/legendas e gancho da próxima página).

## Stack Planejada

- **Linguagem:** TypeScript
- **Cliente / Renderização:** PixiJS / Canvas 2D (isométrico 2.5D)
- **Servidor / Multiplayer:** Node.js + WebSocket (arquitetura autoritativa)
- **Distribuição:** Web + empacotável para PC / Steam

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
