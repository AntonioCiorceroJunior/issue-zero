# Squad 5: QA Automatizado, Propriedade Intelectual & Publicação

> Dossiê do squad responsável por qualidade, regressão automatizada, conformidade legal/comercial de assets e prontidão para publicação Web/PC (Steam).

## Jurisdição

- **Testes Automatizados (Vitest & Playwright):**
  - **Vitest:** testes unitários e determinísticos do motor, física vetorial, economia, cálculo de MVP, Diretor de Apocalipse e fallback offline do Editor-Chefe de HQ.
  - **Playwright:** testes E2E de fluxo completo (Dia → Noite → Fechamento da Página → Capa da HQ), UI/inventário e sessões co-op simuladas.
- **Regressão de Sinergias:** bateria dedicada validando interações críticas (ex.: **Buraco Negro** atraindo zumbis/aliados e **Bota Magnética** ancorando o time).
- **Auditoria de Originalidade & Licenças:** verificação contínua de [`docs/ASSET_MANIFEST.csv`](../ASSET_MANIFEST.csv) garantindo que todo asset seja **100% comercializável**, sem violação de copyright ou ausência de atribuição exigida.
- **Auditoria da Diretriz de Áudio:** checagem de que nenhum arquivo de áudio introduza fala gravada, TTS ou narração.
- **Preparação de Build Web/Steam:** validação de empacotamento, performance mínima, integridade de assets e checklist de lançamento.

## Interfaces & Dependências

- **Com Núcleo 0 (Victor/DevOps):** integração das suítes no CI/CD e bloqueio de release em caso de falha crítica ou pendência de licença.
- **Com Squad 1 (Design):** validação das regras de balanceamento e casos extremos (solo vs. 5 jogadores).
- **Com Squad 2 (Arte/UI):** conferência visual, legibilidade e rastreabilidade de licenças de sprites, fontes, SFX e músicas.
- **Com Squad 3 (Motor/Co-op):** testes headless de determinismo e protocolo multiplayer.
- **Com Squad 4 (IA do Jogo):** validação de contrato JSON do Editor-Chefe de HQ e testes de resiliência offline.

## Critérios de Liberação (Release Gate)

- Suítes críticas Vitest/Playwright verdes com evidência real de execução.
- `docs/ASSET_MANIFEST.csv` íntegro e auditado para 100% dos assets incorporados.
- Zero áudio vocal/TTS detectado no pacote final.
- Build Web/PC testada e livre de segredos ou dependências não licenciadas.
