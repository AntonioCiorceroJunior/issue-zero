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

## 6. Roadmap em 3 Degraus

1. **Degrau 1 — Vertical Slice:** Bairro Residencial com loop completo (Dia/Exploração → Noite/Horda → Fechamento da Página), cobrindo **Físico**, **Engenheiro**, **Druida**, **M4A4**, **Espada Longa** e geração dinâmica da **Capa da HQ**.
2. **Degrau 2 — Co-op Online (1–5 jogadores):** arquitetura autoritativa de servidor com Node.js/WebSocket e **troca de itens em tempo real**.
3. **Degrau 3 — Expansão:** novas cidades (prédios, bairro rico e novos biomas urbanos), mais árvores/sinergias sistêmicas e meta-progressão entre edições.
