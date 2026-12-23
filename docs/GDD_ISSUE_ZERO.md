# GDD — Issue Zero

> **Versão:** 1.0 (Fase 1 — Contratos Congelados)  
> **Gênero:** Survival Horror Isométrico 2.5D / Action RPG Tático  
> **Referências:** *Project Zomboid* × *Graphic Novel* sombria (HQ numerada)  
> **Motor:** Simulação TypeScript pura e determinística (`src/engine/*`), renderização Canvas 2D isométrica + HUD tático

---

## 1. Visão & Fantasia

**Issue Zero** coloca o jogador dentro de uma revista em quadrinhos viva e sombria. Cada partida é uma **Edição numerada** onde você começa como um **civil comum** — vulnerável, desarmado e improvisando com o que encontra no bairro — e evolui organicamente até se tornar um **especialista tático** capaz de conter hordas, forjar equipamentos e extrair com lucro.

- **Estética:** Bairro pós-colapso em perspectiva isométrica 2.5D com iluminação dinâmica de Dia/Noite, alto contraste, onomatopeias de HQ flutuantes e capas de edição geradas ao final de cada ciclo.
- **Fantasia Central:** "De civil assustado na Edição #1 a lenda especializada da zona de quarentena."
- **Loop Principal:** Explorar prédios temáticos de dia → Coletar loot, minérios e conhecimento → Forjar/equipar/trocar com o Parceiro de Campo → Sobreviver à horda da Noite → Decidir entre **Extrair** (garantir créditos) ou **Virar a Página** (multiplicador de risco `2x / 3x / 5x`).

---

## 2. Fluxo de Telas

```mermaid
flowchart LR
    A["Menu Principal\n(sobre o bairro vivo)"] --> B["Criação & Customização\n(aparência + 5 antecedentes)"]
    B --> C["Prólogo — Edição #0\n(3 painéis HQ)"]
    C --> D["Gameplay\n(Dia / Noite / Extração / Capa)"]
    D --> E["Pause (ESC)\n+ Save Local (localStorage)"]
    E --> D
```

1. **Menu Principal:** Renderizado diretamente sobre o bairro isométrico vivo (câmera ambiente), sem telas estáticas frias.
2. **Criação & Customização de Sobrevivente:** Nome, cores de aparência (`skinColor`, `hairColor`, `jacketColor`, `pantsColor`, `packColor`) e escolha de 1 dos 5 **Antecedentes Iniciais** (`BackgroundId`).
3. **Prólogo *Edição #0*:** Sequência narrativa curta em 3 painéis de quadrinhos estabelecendo o incidente e a chegada ao bairro.
4. **Gameplay:** Ciclo contínuo **Dia** (exploração, mineração, craft, preparo) → **Noite** (defesa contra ondas dirigidas) → **Intermissão / Extração** → **Capa da Edição** (resumo HQ com MVP e gancho para a próxima página).
5. **Pause (`ESC`) + Save Local:** Pausa determinística da simulação com persistência via `localStorage`.

---

## 3. Regras de Vocação Exclusiva (Anti-"tudo ao mesmo tempo")

Para evitar builds genéricas onde um único sobrevivente faz tudo, o sistema impõe **especialização real**:

| Vocação (`VocationId`) | Fantasia | Habilidades / Maestria |
| --- | --- | --- |
| `fisico` | Controle gravitacional | **Buraco Negro** (puxa zumbis — e aliados desatentos sem âncora!) |
| `engenheiro` | Suporte mecânico & defesa | **Torreta Automática**, **Extrator de Minério**, **Bota Magnética** |
| `arcanista` | Cura & controle de área | **Cura & Espinhos** (despertada ao equipar **Capa de Mago + Anel de Magia**) |
| `vanguarda` | Combate direto & arsenal | Maestria em **M4A4 Tática** (ranged) e **Espada Longa** (melee) |

### Regra Estrita de Limite
- **1 Vocação Primária** por sobrevivente: pode evoluir até **Nível 5**.
- **1 Vocação Secundária** por sobrevivente: pode evoluir até **Nível 2**.
- **Bloqueio de 3ª Vocação:** tentar desbloquear uma 3ª vocação é **estritamente bloqueado** pela simulação.
- **Impacto no Gameplay:** incentiva diretamente o **co-op** e a **troca tática de itens** com o Parceiro de Campo (e com outros jogadores no Degrau 2 multiplayer).

---

## 4. Antecedentes Iniciais (`BackgroundId`)

Cada sobrevivente escolhe um passado equilibrado na criação de personagem:

| Antecedente (`BackgroundId`) | Perfil | Bônus Inicial Equilibrado |
| --- | --- | --- |
| `civil` | Comum / Flexível | Créditos iniciais extras e progressão neutra para moldar a build na partida. |
| `paramedico` | Resgate & Triagem | Começa com `kit_medico` e maior estabilidade de sobrevivência inicial. |
| `mecanico` | Oficina & Arsenal | Começa com `peca_arma` e vantagem para forja/equipamentos de engenharia. |
| `cientista` | Pesquisa & Campo | Pequeno bônus de Inteligência/afinidade para estudar livros e analisar anomalias. |
| `vigia` | Segurança & Ronda | Pequeno bônus de Agilidade/vigilância para posicionamento e combate inicial. |

---

## 5. Pirâmide Real de Raridade

As chances de geração de minérios e drops seguem uma distribuição de escassez real:

| Raridade (`OreRarity`) | Taxa | Cor de Referência | Regra Especial |
| --- | --- | --- | --- |
| **Comum** (`comum`) | `55%` | `#9aa0a6` | Base da economia e forja inicial |
| **Incomum** (`incomum`) | `25%` | `#4caf50` | Equipamentos de transição e receitas intermediárias |
| **Raro** (`raro`) | `13%` | `#29b6f6` | Armas táticas, livros e ligas condutivas |
| **Super Raro** (`super_raro`) | `5%` | `#ab47bc` | Peças de alto impacto (ex.: Bota Magnética) |
| **Ultra Raro** (`ultra_raro`) | `2%` | `#ffca28` | **No máximo 1 veio na Edição #1** |

---

## 6. Loot Temático & Drops de Zumbis

- **Sem "anel artificial de itens" na base:** a base inicial não gera loot de graça espalhado em círculo ao redor do jogador. O sobrevivente precisa **sair e explorar**.
- **Identidade por Prédio:** cada construção tem tabela temática de loot:
  - **Farmácia:** consumíveis médicos (`kit_medico`, `adrenalina`).
  - **Laboratório:** livros de física, reagentes e componentes científicos.
  - **Oficina:** `peca_arma`, `manual_engenharia_1`, ferramentas e minérios.
  - **Mansão:** itens raros, peças arcanas (`capa_mago`, `anel_magia`) e armas.
  - **Casa Azul:** suprimentos residenciais e itens de início de run.
- **Drops de Zumbis:** inimigos derrubam itens e sucata escalados por arquétipo (`walker`, `runner`, `brute`, `anchored_mutant`, `spitter`).

---

## 7. Mochila Limitada

- Capacidade máxima fixa: **`10` slots** por sobrevivente (`MAX_INVENTORY_SLOTS = 10`).
- **Empilhamento:** itens empilháveis (consumíveis, materiais e minérios de mesmo `id`) compartilham um único slot.
- Exige decisões constantes de coleta, consumo, venda ou transferência ao Parceiro de Campo.

---

## 8. Economia & Forja (`Crafting`)

Transforma minérios, peças de arma e créditos em sobrevivência e equipamentos superiores através de **6 receitas oficiais**:

| ID (`CraftingRecipeId`) | Nome | Resultado |
| --- | --- | --- |
| `craft_kit_medico` | Kit Médico | Cria `kit_medico` (consumível de cura) |
| `craft_adrenalina` | Adrenalina | Cria `adrenalina` (buff de velocidade) |
| `craft_upgrade_weapon` | Reforço de Arma | Aprimora o nível da arma atualmente equipada |
| `craft_m4a4` | M4A4 Tática | Forja uma `m4a4` |
| `craft_bota_magnetica` | Bota Magnética | Forja uma `bota_magnetica` |
| `craft_nucleo_obra_prima` | Núcleo Obra-Prima | Item/upgrade de topo combinando minérios raros/super raros/ultra raros |

---

## 9. Consumíveis (`Q`)

Acionados rapidamente em combate pela tecla **`Q`** (ou ação `use_consumable`):

- **`kit_medico`:** restaura **`+35 HP`** imediatamente (não ultrapassa `maxHp`).
- **`adrenalina`:** concede **`+35%` de velocidade de movimento por `8s`** (`speedBuffTimer`).

---

## 10. Direção de Áudio

- **24 SFX reais CC0-1.0** mapeados em `SoundCueId`:
  - Combate/Armas: `weapon_unarmed`, `weapon_m4a4`, `weapon_espada_longa`
  - Passos/Postura: `step_street`, `step_grass`, `step_floor`, `crouch_toggle`
  - Habilidades/Equipamentos: `black_hole_cast`, `boot_on`, `boot_off`, `magic_cloak_equip`, `magic_heal_thorns`, `book_study`, `machine_on`, `machine_off`, `turret_shot`
  - Inimigos/Mundo/UI: `zombie_hit`, `zombie_death`, `zombie_spit`, `zombie_attack`, `mine_hit`, `loot_pickup`, `page_flip`, `alert`
- **2 trilhas instrumentais reais CC0-1.0:**
  - `theme_day` — atmosfera tensa de exploração e coleta
  - `theme_night` — pulso urgente de defesa contra a horda
- **Política Estrita:** **ZERO voz / ZERO TTS** em qualquer parte do jogo.
