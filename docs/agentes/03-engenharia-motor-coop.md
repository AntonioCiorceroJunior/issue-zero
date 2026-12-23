# Squad 3: Engenharia de Motor, Física & Multiplayer Co-op

> Dossiê do squad guardião da arquitetura central, simulação determinística, física vetorial e rede autoritativa para **1–5 jogadores**.

## Jurisdição

- **Motor Determinístico Desacoplado:** simulação em TypeScript totalmente separada do renderizador (PixiJS/Canvas 2D), pronta para rodar em Node.js sem dependências de DOM/gráficos.
- **Física Vetorial Sistêmica:** forças de atração, repulsão, colisão e ancoragem (base física para combos como **Buraco Negro** vs. **Bota Magnética**).
- **Mapas Urbanos Entráveis:** estrutura de dados para casas, prédios, estabelecimentos, visibilidade, extração e posicionamento de defesas.
- **Protocolo Server-Authoritative (1–5 jogadores):** sincronização via Node.js + WebSocket, prevenção de dessincronização/trapaças, suporte a formações livres (ex.: 3+2 ou 5 espalhados).
- **Troca de Itens em Tempo Real:** transações atômicas e seguras de inventário entre jogadores durante a partida e no fechamento da página.

## Portão de Aprovação Arquitetural (Obrigatório)

Qualquer mudança que toque em:
- loop principal de simulação / *fixed timestep*,
- determinismo ou seed de PRNG,
- física vetorial / resolução de colisões e âncoras,
- contratos de estado ou protocolo cliente-servidor,
- sistema de inventário compartilhado/transacional

**exige revisão e aprovação explícita do Squad 3 antes da integração na `main`.**

## Interfaces & Dependências

- **Com Squad 1 (Design):** exposição de dados/configs para balanceamento sem acoplamento rígido.
- **Com Squad 2 (Arte/UI):** snapshots de estado leves para renderização fluida em 2.5D.
- **Com Squad 4 (IA do Jogo):** ganchos de telemetria de partida para o **Diretor de Apocalipse** e exportação do resumo estruturado JSON para o **Editor-Chefe de HQ**.
- **Com Squad 5 (QA):** suporte a testes determinísticos headless no Vitest e cenários E2E multiplayer.

## Critérios de Qualidade

- Simulação 100% reproduzível a partir de seed + inputs.
- Zero vazamento de lógica de renderização dentro do núcleo do motor.
- Integridade transacional na troca de itens em tempo real.
