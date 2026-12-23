# Issue Zero — Lore & Lógica Sistêmica do Setor 7

Este documento define a **história oficial** e a **lógica física, biológica e tática** por trás de cada prédio, item, consumível, receita de Forja, minério, vocação, antecedente e postura do **Issue Zero**.

---

## 1. O Incidente do Setor 7 (Reator de Singularidade Zero)

Às 22h47, durante um teste de contenção no **Laboratório de Física** do Setor 7, o **Reator de Singularidade Zero** entrou em colapso gravitacional. O rompimento abriu uma **Fissura Dimensional** sobre o bairro residencial, isolando o perímetro e disparando o protocolo de quarentena automática.

### Consequências imediatas
- **Infecção e Mutação:** a radiação de Fissura alterou o sistema nervoso central dos moradores, destruindo a cognição superior e hiperativando reflexos de caça. Isso originou cinco perfis biológicos de infectados:
  - **Walkers:** necrose lenta e massa corporal comum; guiados por som e calor.
  - **Runners:** descarga crônica de catecolaminas; rápidos, frágeis e altamente reativos a ruído.
  - **Brutes:** hipertrofia muscular e calcificação dérmica causadas por exposição prolongada.
  - **Spitters:** glândulas salivares mutadas que projetam composto ácido/corrosivo à distância.
  - **Mutantes Ancorados:** especimes saturados por energia de Fissura, altamente resistentes e agressivos durante picos noturnos.
- **Fragmentos de Fissura (5 raridades):** a onda de choque cristalizou matéria bruta do bairro em veios minerais de densidade energética crescente:
  - **Comum (55%):** ferro/silício levemente ionizado.
  - **Incomum (25%):** cristal esverdeado com carga bioelétrica residual.
  - **Raro (13%):** liga azulada supercondutora.
  - **Super Raro (5%):** núcleo púrpura de instabilidade gravitacional.
  - **Ultra Raro (2%):** fragmento dourado puro da própria Singularidade Zero.
- **Por que Ciência e Ressonância Arcana coexistem:** no universo do Setor 7, "magia" não é misticismo — é **Ressonância Arcana**, um fenômeno físico recém-descoberto causado pelo acoplamento entre tecidos/ligas específicas e os campos de fase da Fissura. Assim, **Física Gravitacional** (manipulação de massa/curvatura), **Engenharia de Contenção** (automação e âncoras eletromagnéticas) e **Ressonância Arcana** (regeneração celular induzida e espinhos de fase) seguem a mesma base realista de energia.

---

## 2. O Núcleo da Base e o Ciclo de Edições (HQ)

### Função do Núcleo da Base
Localizado no cruzamento central do Setor 7, o **Núcleo da Base** é um estabilizador de campo portátil que mantém:
1. A energia de emergência e o farol de rádio usado para solicitar **Extração**.
2. Uma zona de interferência parcial onde a Fissura não se expande durante o dia.

À **noite**, com o resfriamento atmosférico e a queda do ruído urbano, o **zumbido eletromagnético** do Núcleo se propaga por todo o bairro e atrai hordas diretamente para o cruzamento central.

### Por que cada noite vira uma Edição de HQ
O terminal tático do Setor 7 registra cada ciclo completo de dia/noite sobrevivido como uma **Edição** de arquivo de campo (`Edição #1`, `Edição #2`, ...).
- **Extrair** encerra o relatório e salva os dados coletados.
- **Virar a Página** aumenta deliberadamente o sinal de telemetria do Núcleo (`2×`, `3×`, `5×`), atraindo mutações mais graves em troca de recompensas proporcionais em créditos e fragmentos raros.

---

## 3. Lógica Real dos 5 Prédios

| Prédio | ID | Papel no Setor 7 | Lógica do Loot |
| :--- | :--- | :--- | :--- |
| **Casa Azul** | `casa_azul` | Abrigo residencial evacuado às pressas durante a sirene inicial. | Suprimentos básicos de defesa doméstica e primeiros socorros (`espada_longa`, `peca_arma`, `kit_medico`). |
| **Mansão do Bairro** | `mansao_bairro` | Residência particular de um colecionador/contratante ligado à pesquisa de fase. | Relíquias de Ressonância Arcana (`capa_mago`, `anel_magia`) e liga rara (`minerio_raro`) trancadas antes do blecaute. |
| **Farmácia Central** | `farmacia_central` | Ponto de triagem improvisado nos primeiros minutos do colapso. | Estoque médico de campanha (`kit_medico`) e estimulantes simpáticos (`adrenalina`). |
| **Laboratório de Física** | `lab_fisica` | Epicentro do **Reator de Singularidade Zero** e origem da Fissura. | Registros gravitacionais (`livro_fisica_1`), cristal de energia (`minerio_incomum`) e injetor de emergência (`adrenalina`). |
| **Oficina do Engenheiro** | `oficina_engenheiro` | Garagem de contenção e manutenção técnica do Setor 7. | Manuais de automação (`manual_engenharia_1`), armamento tático (`m4a4`), protótipo gravitacional (`bota_magnetica`) e peças (`peca_arma`). |

---

## 4. Lógica Real dos Itens & Consumíveis

| Item | ID | Raridade | Categoria | Lógica Física / Biológica / Tática |
| :--- | :--- | :--- | :--- | :--- |
| **Livro de Física Vol. 1** | `livro_fisica_1` | Raro | Livro | Equações de contenção da Singularidade Zero; permite induzir micro-poços gravitacionais (**Buraco Negro**), que puxam massa sem distinguir aliado de infectado. |
| **Manual de Engenharia** | `manual_engenharia_1` | Raro | Livro | Esquemas elétricos do Setor 7 para montar **Torreta Automática**, **Extrator de Minério** e calibrar **Botas Magnéticas**. |
| **Capa de Mago** | `capa_mago` | Incomum | Capa | Malha sintética entrelaçada com fibras condutoras de Fissura; dissipa carga de fase e, combinada ao anel, fecha o circuito de **Ressonância Arcana**. |
| **Anel de Magia** | `anel_magia` | Incomum | Anel | Ressonador toroidal em miniatura que focaliza pulsos bioelétricos; junto da Capa de Mago, desbloqueia **Cura & Espinhos** (Druida). |
| **M4A4 Tática** | `m4a4` | Raro | Arma | Carabina 5.56mm de segurança de perímetro. Baixo recuo e alta cadência; uso contínuo aprimora a memória muscular de combate à distância. |
| **Espada Longa** | `espada_longa` | Incomum | Arma | Lâmina de aço carbono forjada para contenção silenciosa quando a munição acaba. Alcance amplo reduz risco de contato imediato. |
| **Bota Magnética** | `bota_magnetica` | Super Raro | Botas | Solados com eletroímãs de alta retenção projetados para técnicos do Reator Zero; ancora o operador no solo contra puxões de **Buraco Negro**. |
| **Peça de Arma** | `peca_arma` | Comum | Material | Molas, ferrolhos e ligas leves de padrão militar; componente estrutural para Forja, reparos e manutenção de arsenal. |
| **Kit Médico** | `kit_medico` | Comum | Consumível | Compressas hemostáticas, sutura rápida e analgésico local. Estanca sangramentos e recupera **+35 HP** de forma imediata (`[Q]`). |
| **Adrenalina** | `adrenalina` | Incomum | Consumível | Autoinjetor de epinefrina estabilizada. Provoca descarga simpática controlada por **8s** (`+35%` de velocidade de deslocamento, `[Q]`). |
| **Minério Comum** | `minerio_comum` | Comum | Minério | Fragmento metálico superficial ionizado pela Fissura; base para kits simples e troca por créditos. |
| **Minério Incomum** | `minerio_incomum` | Incomum | Minério | Cristal esverdeado com carga energética estável; usado em síntese química (Adrenalina) e reforço de armas. |
| **Minério Raro** | `minerio_raro` | Raro | Minério | Liga azulada supercondutora; essencial para montar circuitos de precisão (`m4a4` e `bota_magnetica`). |
| **Minério Super Raro** | `minerio_super_raro` | Super Raro | Minério | Núcleo púrpura gravitacional instável; suporta campos magnéticos extremos e upgrades de alto nível. |
| **Minério Ultra Raro** | `minerio_ultra_raro` | Ultra Raro | Minério | Fragmento dourado puro da Singularidade Zero; libera o pico de performance em equipamentos obra-prima. |

---

## 5. Lógica das 6 Receitas de Forja

| Receita | ID | Ingredientes + Custo | Lógica de Engenharia |
| :--- | :--- | :--- | :--- |
| **Kit Médico** | `craft_kit_medico` | 1× Minério Comum, 1× Peça de Arma, `$15` | Adapta selante térmico e fixadores metálicos em um curativo de estancamento rápido (+35 HP). |
| **Adrenalina** | `craft_adrenalina` | 1× Minério Incomum, 1× Peça de Arma, `$25` | Usa a carga bioelétrica do cristal esverdeado para estabilizar epinefrina em um autoinjetor de 8s. |
| **Reforçar Arma** | `craft_upgrade_weapon` | 2× Peça de Arma, 1× Minério Incomum, `$55` | Reajusta folgas mecânicas e reforça liga/cano da arma equipada (+1 nível, até Nv. 5). |
| **M4A4 Tática** | `craft_m4a4` | 3× Peça de Arma, 2× Minério Raro, `$110` | Reconstrói o conjunto de gatilho, ferrolho e estabilização supercondutora de uma carabina tática completa. |
| **Bota Magnética** | `craft_bota_magnetica` | 2× Minério Raro, 1× Minério Super Raro, 2× Peça de Arma, `$140` | Acopla bobinas supercondutoras a um núcleo gravitacional para ancorar o operador contra Buracos Negros. |
| **Núcleo Obra-Prima** | `craft_nucleo_obra_prima` | 1× Minério Ultra Raro, 2× Minério Super Raro, `$200` | Condensa um fragmento da Singularidade Zero para levar a arma equipada ao Nv. 5 ou forjar uma Bota Magnética Nv. 4. |

---

## 6. Vocações, Limite de 2 Vocações e Mochila de 10 Slots

### As 4 Vocações do Setor 7
1. **Físico** (`livro_fisica_1`): manipula gradientes gravitacionais com o **Buraco Negro**.
2. **Engenheiro** (`manual_engenharia_1` / `bota_magnetica`): opera **Torreta Automática**, **Extrator de Minério** e **Botas Magnéticas**.
3. **Arcanista** (`capa_mago` + `anel_magia`): canaliza Ressonância Arcana para **Cura & Espinhos** (Druida).
4. **Vanguarda** (`m4a4` / `espada_longa`): combate direto de perímetro com armas de fogo ou lâmina pesada.

### Por que o limite é de 2 Vocações?
Manter equipamento experimental, calibração gravitacional, bioressonância e combate tático simultâneos exige foco neural constante. Acima de **2 vocações** ocorre **sobrecarga cognitiva e tática**: o operador não consegue sustentar o treinamento necessário.
- **Vocação Primária (Nv. 5):** domínio completo e eficiência máxima.
- **Vocação Secundária (Nv. 2):** suporte funcional para cobrir lacunas do esquadrão.
- **3ª Vocação bloqueada:** obriga cooperação e troca real de itens com o **Parceiro de Campo**.

### Por que a mochila tem 10 slots?
É o limite volumétrico e de peso de um **colete/mochila tática de evacuação rápida** — manter mobilidade para correr de Runners e desviar de Spitters impede carregar sucata infinita. Materiais, minérios e consumíveis empilham por serem compactos; armas, livros e equipamentos ocupam slots individuais.

---

## 7. Os 5 Antecedentes

| Antecedente | Papel antes do Incidente | Lógica do Bônus Inicial |
| :--- | :--- | :--- |
| **Civil** | Morador local evacuado com economias e acesso a recursos cotidianos. | `+$35` créditos iniciais (versatilidade de compra/forja). |
| **Paramédico** | Técnico de resgate com condicionamento físico e kit de campanha. | `+10 HP Máx` e `1 Kit Médico`. |
| **Mecânico** | Profissional de manutenção acostumado a lidar com peças e ligas. | `2 Peças de Arma` e `+$20`. |
| **Cientista** | Pesquisador familiarizado com teoria de campo e leituras do Reator Zero. | `+2 INT` e `+$15`. |
| **Vigia** | Ronda noturna com reflexos aguçados e acesso a estimulante de turno. | `+1 AGI` e `1 Adrenalina`. |

---

## 8. Posturas de Stealth (`Shift`) e Agachar (`Ctrl` / `C`)

No Setor 7, infectados caçam principalmente por **assinatura acústica e vibração do solo**. Cada superfície propaga o som dos passos de maneira diferente:
- **Asfalto (ruas):** superfície rígida que reverbera impacto de botas e ecoa entre muros.
- **Madeira (interiores):** tábuas secas que rangem sob pisada rápida e podem alertar alvos no mesmo prédio.
- **Grama (jardins):** vegetação úmida que amortece parte do impacto e reduz o alcance de detecção.

As posturas alteram diretamente o raio de ruído emitido pelo operador:
- **Corrida/Caminhada normal:** deslocamento padrão, maior ruído e vibração.
- **Stealth (`Shift`):** passos controlados e amortecidos, reduzindo significativamente o raio sonoro.
- **Agachar (`Ctrl` / `C`):** centro de gravidade baixo e pisada lenta, quase silencioso em qualquer superfície — ideal para flanquear hordas ou coletar loot em interiores sem disparar perseguições.
