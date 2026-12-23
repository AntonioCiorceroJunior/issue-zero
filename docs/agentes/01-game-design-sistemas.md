# Squad 1: Game Design, Sistemas Emergentes & Balanceamento

> Dossiê do squad responsável pelas regras sistêmicas, progressão *zero-to-hero*, economia de risco-recompensa e equilíbrio do **Issue Zero**.

## Jurisdição

- **Progressão Zero-to-Hero (sem classe fixa):** desenho de evolução orgânica a partir do que o jogador lê, equipa e usa.
- **Livros & Árvores de Habilidade:** Física, Magia/Druida, Engenharia e Armas (evolução escalável por conhecimento e uso).
- **Maestria por Uso:** curvas de progressão para armas como **M4A4**, **Espada Longa** e futuras adições.
- **Sinergias Físicas & Counterplay:** regras de interação sistêmica entre habilidades, aliados e inimigos (ex.: **Buraco Negro** do Físico vs. **Bota Magnética** do Engenheiro).
- **Economia & Loot:** tabelas de raridade de minérios (comum, incomum, raro, super raro, ultra raro), dinheiro, **crafting de peças aleatórias** e decisão *"Extrair ou Virar a Página (All-in)"*.
- **MVP por Função:** fórmulas de pontuação e conversão em dinheiro para Tanque/*frontline*, Dano corpo-a-corpo, Dano à distância e Cura/controle de grupo.

## Interfaces & Dependências

- **Com Squad 2 (Arte/UI):** clareza visual de buffs/debuffs, raridades, feedback de sinergias e informações exibidas na Capa da HQ.
- **Com Squad 3 (Motor/Co-op):** parâmetros numéricos desacoplados em dados/configs para simulação determinística e autoritativa.
- **Com Squad 4 (IA do Jogo):** pesos de ameaça de builds/equipamentos para o **Diretor de Apocalipse** e métricas de destaque para o **Editor-Chefe de HQ**.
- **Com Squad 5 (QA):** cenários de teste de sinergia e balanceamento extremo (solo vs. 5 jogadores).

## Critérios de Qualidade

- Toda habilidade nova deve gerar ao menos uma interação emergente ou contra-jogo relevante.
- Balanceamento documentado com números reproduzíveis para solo e grupos de 1–5 jogadores.
- Zero dependências de classe fixa na criação ou progressão de personagem.
