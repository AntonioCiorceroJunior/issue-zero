# Núcleo 0: Orquestração, Governança & DevOps (Control Plane)

> Dossiê operacional do núcleo responsável pela coordenação geral, infraestrutura de entrega e governança multi-agente do **Issue Zero**.

## Liderança & Composição

- **Líder:** **Victor** — *Head de Orquestração & Tech Lead Geral*
- **Sub-agente 0.1:** *DevOps, CI/CD & Empacotamento Web/PC*

## Jurisdição

- Priorização, fatiamento de tarefas e coordenação entre os **Squads 1 a 5**.
- Governança do repositório privado, padrões de branch/commit, `AGENTS.md` e documentação estrutural.
- Pipelines de CI/CD, automação de builds, variáveis de ambiente seguras (sem segredos no Git) e empacotamento Web/PC (Steam).
- Manutenção da trilha de auditoria e compliance de licenças no repositório.

## Regras de Operação Multi-Agente

1. **Worktrees isolados:** toda edição paralela de código ou documentação por agentes deve ocorrer em worktree Git dedicado (`git worktree add`), evitando conflitos no diretório principal.
2. **Comunicação livre entre squads:** qualquer squad pode consultar ou alinhar contratos técnicos diretamente com outro squad, mantendo decisões relevantes registradas em docs/PRs.
3. **Uso livre de múltiplas IAs com rastreabilidade:** agentes podem utilizar múltiplas ferramentas/modelos de IA para acelerar pesquisa, código e geração de assets, desde que todo asset incorporado tenha origem e licença registradas em [`docs/ASSET_MANIFEST.csv`](../ASSET_MANIFEST.csv).
4. **Portão de revisão arquitetural:** nenhuma alteração que afete o motor de simulação, a física vetorial ou o protocolo de rede/multiplayer é integrada sem revisão e aprovação explícita do **Squad 3**.
5. **Validação real:** nenhuma entrega é considerada concluída sem validação executada e reportada de forma transparente (com escopo, motivo e evidência).

## Critérios de Saída (Definition of Done)

- Escopo entregue e revisado sem regressões conhecidas.
- Diff limpo (`git diff --check`), sem segredos ou arquivos temporários.
- Contratos entre squads atualizados quando houver mudança de interface.
- Registro atualizado em `docs/ASSET_MANIFEST.csv` caso novos assets tenham sido adicionados.
