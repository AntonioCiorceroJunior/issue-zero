# AGENTS.md — Regras Permanentes (Issue Zero)

Estas regras aplicam-se a todos os agentes, colaboradores e entregas no repositório `issue-zero`.

1. **Repositório privado e segurança:** o repositório deve permanecer **privado** por padrão. Nunca torná-lo público e nunca versionar segredos, tokens, credenciais ou arquivos `.env` reais no Git.
2. **Documentação clara das mudanças:** toda mudança relevante deve ser documentada com clareza, registrando **escopo**, **motivo** e **validação realmente executada** (sem alegar testes ou verificações não realizados).
3. **Arquitetura desacoplada e server-authoritative:** a simulação/motor do jogo deve permanecer desacoplada do renderizador e preparada desde o dia 1 para arquitetura autoritativa de servidor, suportando co-op de **1–5 jogadores**.
4. **Diretriz permanente de áudio (fundador):** é estritamente proibido reproduzir fala gravada, síntese de voz/TTS, narração ou vozes de personagens/bots. São permitidos apenas **música instrumental**, **efeitos sonoros (SFX)**, **ambientes não vocais** e **balões/onomatopeias em texto estilo HQ**.
5. **Licenciamento de assets:** todo asset externo ou gerado exige licença comprovada/comercializável e registro explícito em [`docs/ASSET_MANIFEST.csv`](docs/ASSET_MANIFEST.csv) antes de ser incorporado ao projeto.
6. **Governança multi-agente:** o projeto opera sob coordenação do **Victor** (**Núcleo 0**) com a estrutura formal de empresa e squads documentada em `docs/agentes/`:
   - **Núcleo 0** (`00-orquestracao-devops.md`): orquestração, governança e DevOps (CI/CD e empacotamento Web/PC).
   - **Squads 1 a 5** (`01-game-design-sistemas.md` a `05-qa-ip-publicacao.md`): Game Design/Sistemas, Arte HQ/UI/Áudio Não-Vocal, Engenharia de Motor/Co-op, IA do Jogo (Diretor de Apocalipse & Editor-Chefe de HQ) e QA/IP/Publicação.
   - **Worktrees isolados:** execuções paralelas devem usar `git worktree add` dedicado para evitar conflitos no diretório principal.
   - **Comunicação livre entre squads:** squads podem alinhar contratos e dependências diretamente entre si, mantendo decisões relevantes documentadas.
   - **Portão arquitetural obrigatório:** mudanças que afetem o motor de simulação, a física vetorial ou o protocolo multiplayer exigem aprovação explícita do **Squad 3**.
   - **Áudio sem voz/TTS:** reforçando a regra 4, todos os squads (incluindo IA narrativa e Capa da HQ) devem operar sem fala, voz ou síntese vocal.
