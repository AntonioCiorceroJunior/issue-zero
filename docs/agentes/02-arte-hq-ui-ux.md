# Squad 2: Arte HQ, Isométrico 2.5D, UI/UX & Áudio Não-Vocal

> Dossiê do squad responsável pela identidade visual de **HQ jogável em 2.5D isométrico**, experiência de interface e paisagem sonora estritamente não vocal.

## Jurisdição

- **Direção Visual Isométrica 2.5D:** leitura espacial urbana inspirada em *Project Zomboid*, combinada a traço, paleta, iluminação e enquadramento de histórias em quadrinhos.
- **Onomatopeias & Linguagem HQ:** balões, quadros, impactos visuais e efeitos gráficos de combate/sinergia (ex.: distorção gravitacional do Buraco Negro, ancoragem da Bota Magnética).
- **HUD & UX:** interface limpa e legível em tempo real, com foco em ação cooperativa (status de equipe, equipamentos, loot, objetivo Dia/Noite).
- **Inventário & Troca em Tempo Real:** fluxo rápido e intuitivo para compartilhamento/transferência de itens entre até 5 jogadores.
- **Compositor Visual da Capa da HQ:** template dinâmico que recebe dados e textos do **Editor-Chefe de HQ** para montar a capa de encerramento de cada página/fase.
- **Áudio Não-Vocal:** SFX de armas/habilidades, ambientes urbanos e música instrumental dinâmica.

## Diretriz Permanente de Áudio

> **Proibição absoluta:** zero fala gravada, zero TTS, zero narração e zero vozes de personagens/bots. Toda comunicação narrativa e de impacto acontece via texto, balões e onomatopeias estilo HQ.

## Interfaces & Dependências

- **Com Squad 1 (Design):** legibilidade de raridades, maestria, alertas de risco e pontuação de MVP.
- **Com Squad 3 (Motor/Co-op):** desacoplamento total entre camada de renderização (PixiJS/Canvas 2D) e simulação.
- **Com Squad 4 (IA do Jogo):** contrato visual para manchetes, legendas, balões e gancho da próxima página na Capa da HQ.
- **Com Squad 5 (QA/IP):** registro obrigatório de todo asset visual/sonoro em [`docs/ASSET_MANIFEST.csv`](../ASSET_MANIFEST.csv).

## Critérios de Qualidade

- Leitura espacial imediata em ambientes internos/externos durante hordas intensas.
- Nenhuma faixa ou SFX contendo voz humana ou síntese vocal.
- Todos os assets com origem e licença comercializável comprovadas.
