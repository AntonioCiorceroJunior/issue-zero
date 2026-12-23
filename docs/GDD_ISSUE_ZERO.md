# GDD — Issue Zero (v0.1)

> Documento base de design do projeto **Issue Zero**, alinhado para o início do desenvolvimento.

## 1. Conceito & Identidade

- **Gênero:** Ação / sobrevivência cooperativa isométrica **2.5D** com progressão orgânica *zero-to-hero* e economia de risco-recompensa.
- **Fantasia central:** Uma **HQ jogável** em 2.5D isométrico. A câmera, a leitura espacial e a exploração urbana remetem a *Project Zomboid*, combinadas ao traço, paleta de cores, quadros e onomatopeias de histórias em quadrinhos.
- **Diretriz de áudio:** Sem fala gravada, TTS, narração ou vozes. Apenas música instrumental, SFX, ambientes não vocais e balões/onomatopeias em texto estilo HQ.

## 2. Progressão Zero-to-Hero (Sem Classe Fixa)

Todos os jogadores começam **iguais, lentos e frágeis**. Não existe tela de seleção de classe: o "herói" nasce organicamente daquilo que o jogador encontra, lê, equipa e usa durante a partida.

- **Livros & Conhecimento:** ler um **Livro de Física I** desbloqueia e inicia a evolução de habilidades de física; outros livros e tomos abrem caminhos distintos.
- **Equipamentos & Sinergias de Build:** itens como **Capa de Mago** + **Anel de Magia** habilitam e amplificam repertório mágico.
- **Armas & Maestria por Uso:** armas como **M4A4** ou **Espada Longa** evoluem sua maestria conforme o uso real em combate.
- **Atributos com Dinheiro:** atributos base podem ser melhorados investindo o dinheiro obtido na exploração, na mineração e no fechamento das fases.

## 3. Sinergias Sistêmicas & Counterplay

As habilidades interagem fisicamente entre si — tanto com inimigos quanto com aliados — criando oportunidades de combinação e resposta tática:

- **Exemplo-âncora (Físico vs. Engenheiro):**
  - **Físico — Buraco Negro (escalável):** puxa zumbis **e** aliados na área de efeito, criando alto poder de agrupamento e risco real para a equipe.
  - **Engenheiro — Bota Magnética (escalável):** ancora o usuário/time ao solo, neutralizando ou mitigando o puxão do Buraco Negro para transformar o risco em combo dominante.
- **Magia / Druida:** cura, espinhos com lentidão (*slow*), fogo e gelo (interações de controle e dano elemental).
- **Controle de Tempo:** manipulação temporal para reposicionamento, janelas de dano e suporte.
- **Crafting com Peças Aleatórias:** montagem e melhoria de equipamentos a partir de peças encontradas durante a exploração urbana.

## 4. Loop de Partida ("Edição de Quadrinho")

Cada fase funciona como uma página/edição da HQ, dividida em ciclos claros:

### 4.1. Exploração / Dia
- Entrar em casas, prédios e estabelecimentos em cidades variadas (prédios, casas, bairro rico).
- Coletar **dinheiro**, **minérios** (comum, incomum, raro, super raro, ultra raro) e **peças de armas**.
- Instalar **extratores** e **defesas** para preparar o terreno antes do anoitecer.

### 4.2. Noite / Horda
- Segurar ondas crescentes de zumbis usando o posicionamento, as defesas construídas e as sinergias da equipe.

### 4.3. Fechamento da Página
- **Capa da HQ gerada dinamicamente:** ao final da fase, o jogo gera uma capa de quadrinho destacando o **MVP da fase** com pontuação por papel/função:
  - Tanque / *frontline*
  - Dano corpo-a-corpo
  - Dano à distância
  - Cura / controle de grupo
- **Conversão em dinheiro:** os pontos conquistados são convertidos em dinheiro para progressão imediata.
- **Loja, upgrades e economia cooperativa:** compra de melhorias e **troca de itens em tempo real** entre os jogadores.
- **Decisão final:** **"Extrair ou Virar a Página (Dobrar / All-in)"** — garantir os ganhos ou arriscar tudo em uma próxima edição mais difícil e recompensadora.

## 5. Co-op Livre (1–5 Jogadores)

- Jogável **solo** ou em grupos de até **5 jogadores** com total liberdade tática.
- Formações flexíveis: a equipe pode agir unida ou se dividir (ex.: **2+2**, **3+2**, ou **5 jogadores espalhados** explorando pontos distintos da cidade).
- Inventário compartilhável com **transferência de itens em tempo real** entre jogadores.

## 6. Roadmap Oficial em 6 Degraus

1. **Degrau 1 — Vertical Slice (*Edição #1: Bairro Residencial*):** isométrico 2.5D estilo HQ, progressão *Zero-to-Hero* sem classe fixa, ciclo Dia/Noite, sinergia **Buraco Negro vs. Bota Magnética**, M4A4/Espada/Druida e primeira **Capa da HQ**.
2. **Degrau 2 — Co-op Online (1–5 Jogadores) & IA Tática:** servidor autoritativo (`Colyseus`), salas por link, grupos divididos pela cidade (ex.: 2+2, 3+2, 5 espalhados), troca de itens em tempo real e **Diretor de Apocalipse** adaptativo.
3. **Degrau 3 — Expansão de Cidades, Árvores & Editor-Chefe de HQ (LLM):** novos distritos (Prédios/Centro, Bairro Rico, Industrial), todas as árvores (Física + Controle de Tempo, Magia/Druida, Engenharia, Conjurador, Arco, Espada, Armas), crafting com peças aleatórias e **Editor-Chefe de HQ** com LLM + fallback offline determinístico.
4. **Degrau 4 — Base Permanente, Chefes & Álbum de HQs:** meta-progressão persistida entre runs, chefes mutantes de fim de arco com fases/statecharts, eventos de cidade e estante/álbum de HQs salvas com exportação de capas PNG/WebP.
5. **Degrau 5 — Polimento, Balanceamento & Playtest Real:** game feel fino, áudio instrumental/SFX não-vocal completo (zero TTS/voz), simulação headless de balanceamento, orçamento de performance, internacionalização PT-BR/EN, testes de carga e rodadas de playtest.
6. **Degrau 6 — Publicação Comercial (Steam & Web):** build PC (`Tauri` ou `Electron`), integração Steamworks (conquistas, lobbies, Cloud Save), auditoria final de licenças (`ASSET_MANIFEST.csv` + `THIRD_PARTY_NOTICES.md`), compliance LGPD/Termos, monitoramento de crashes e lançamento.

## IA Integrada no Jogo

A IA faz parte da experiência central de **Issue Zero**, combinando sistemas locais determinísticos (custo zero de API) com geração narrativa opcional em texto e visual — **sempre respeitando a diretriz permanente de áudio (zero fala/TTS)**.

### Degrau 1 — Diretor de Apocalipse (IA Tática Adaptativa local)
- **Execução:** 100% local e determinística, com custo zero de API e total reprodutibilidade entre cliente e servidor autoritativo.
- **Monitoramento em tempo real:** lê builds emergentes, equipamentos ativos (ex.: combo **Buraco Negro + Bota Magnética**) e a divisão tática do grupo pela cidade (ex.: formação **3+2** ou **5 jogadores espalhados**).
- **Resposta dinâmica:** adapta composição das ondas de zumbis, tipos de mutantes, timing de pressão e emboscadas noturnas/urbanas para manter tensão justa e recompensar contra-jogo inteligente.

### Degrau 1 — Editor-Chefe de HQ (LLM + Fallback Offline)
- **Entrada:** ao final de cada página/fase, recebe um resumo estruturado (JSON) dos eventos reais da partida: **MVP da função**, abates, mortes, curas, incidentes de fogo amigo do **Buraco Negro**, loot coletado e decisões de risco.
- **Saída (estritamente texto/visual):** gera a **manchete da edição**, o **título do herói destaque**, **balões/legendas de quadrinho** e o **gancho da próxima página** (zero voz/TTS).
- **Resiliência obrigatória:** opera com **gerador offline determinístico como fallback obrigatório** caso a API de LLM esteja indisponível, desativada ou fora do orçamento.

### Degrau 3 — Gerador de Lore & Eventos de Bairro
- Expande a rejogabilidade urbana com **jornais rasgados**, **bilhetes encontrados nas casas** e **modificadores de cidade** coerentes com o bioma, o histórico da equipe e a escalada das edições.
