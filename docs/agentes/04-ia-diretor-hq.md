# Squad 4: IA do Jogo (Diretor de Apocalipse & Editor-Chefe de HQ)

> Dossiê do squad responsável pela inteligência artificial integrada à jogabilidade e à narrativa em quadrinhos do **Issue Zero**.

## Jurisdição

- **Telemetria Estruturada de Partida:** coleta leve de eventos reais (builds emergentes, equipamentos ativos, dispersão do grupo no mapa, abates, mortes, curas, fogo amigo do Buraco Negro, loot e decisões de extração/all-in).
- **Degrau 1 — Diretor de Apocalipse (local e determinístico):** heurísticas táticas adaptativas com custo zero de API, ajustando ondas de zumbis, tipos de mutantes e emboscadas em reação ao grupo (ex.: combo **Buraco Negro + Bota Magnética**, divisão **3+2** ou **5 espalhados**).
- **Degrau 1 — Editor-Chefe de HQ (LLM + Fallback Offline):** contrato JSON, engenharia de prompt e validação de saída para gerar:
  - manchete da edição;
  - título do herói destaque (MVP da função);
  - balões/legendas de quadrinho;
  - gancho narrativo da próxima página.
- **Fallback Offline Determinístico (Obrigatório):** gerador local baseado em templates e regras que garante geração instantânea e coerente da Capa da HQ mesmo sem internet, chave de API ou resposta de LLM.
- **Degrau 3 — Lore & Eventos de Bairro:** jornais rasgados, bilhetes nas casas e modificadores urbanos.

## Restrições Obrigatórias

- **Zero voz/TTS:** toda saída narrativa da IA é estritamente textual/visual para a HQ.
- **Sem bloqueio de gameplay:** o **Diretor de Apocalipse** não pode depender de chamadas externas de rede; a falha do LLM no **Editor-Chefe de HQ** nunca pode travar o fechamento da página.
- **Segurança de dados:** prompts e chamadas externas não devem vazar segredos nem aceitar injeção arbitrária vinda de texto do usuário.

## Interfaces & Dependências

- **Com Squad 1 (Design):** calibração de ameaça e critérios de destaque do MVP.
- **Com Squad 2 (Arte/UI):** limites de caracteres e campos esperados pelo compositor visual da Capa da HQ.
- **Com Squad 3 (Motor/Co-op):** consumo determinístico da telemetria de simulação sem quebrar reprodutibilidade.
- **Com Squad 5 (QA):** validação de schema JSON e cobertura automatizada do fallback offline.
