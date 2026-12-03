# Colecionaê

O Colecionaê é um protótipo de pasta digital para organizar coleções de cartas de Pokémon TCG e Magic: The Gathering.

O projeto é desenvolvido para a disciplina de **Desenvolvimento de Software para Web (2026.2)** da **Universidade Federal do Ceará (UFC) - Campus Quixadá**.

## Contexto

Colecionadores e jogadores da comunidade de Quixadá enfrentam dificuldades para controlar suas cartas usando cadernos, planilhas ou ferramentas pouco práticas. O Colecionaê busca oferecer uma interface simples, visual e adaptada ao celular para facilitar consultas durante trocas, partidas e campeonatos.

## Interação Realizada e Escuta Comunitária

* **Público Beneficiado:** Colecionadores e jogadores de Card Games da comunidade de Quixadá.
* **Necessidades Relatadas:** Durante a conversa com os colecionadores, identificamos dores como a dificuldade de lembrar a quantidade exata de cartas, a burocracia excessiva para atualizar inventários em aplicativos tradicionais e a fragmentação na busca por preços em plataformas separadas (*LigaMagic*, *LigaPokémon* e *MypCards*).
* **Retorno sobre a Proposta:** A ideia de uma interface em formato de "pasta de cartas" acessível diretamente pelo celular (inspirada em métodos visuais de organização) foi muito bem recebida e validada pelo grupo.

## Proposta

O Colecionaê apresenta uma tela inicial responsiva para selecionar o universo de cartas e uma pasta digital funcional para cada jogo. A evolução planejada inclui:

- links para referências de mercado;
- sincronização/backup dos dados (exportar e importar);
- banco de dados e integração com APIs de cartas.

## Estado atual (MVP funcional)

O catálogo já é utilizável: os dados ficam salvos no navegador (`localStorage`) e sobrevivem a recarregar a página.

- **Cadastro e edição de cartas:** nome, coleção, número, raridade, condição, quantidade, link de imagem (opcional) e campos próprios de cada jogo.
- **Exclusão** com confirmação.
- **Quantidade:** botões − e + direto em cada carta (e também na pré-visualização). Quantidade 0 marca a carta como **faltante**.
- **Busca** pelo nome da carta (ignora maiúsculas e acentos).
- **Filtros** por coleção, raridade e situação (Todas / Tenho / Faltantes), combináveis com a busca.
- **Resumo da pasta** (espaços, cartas encontradas e progresso) atualizado automaticamente. A pasta cresce de 9 em 9 espaços.
- Cada jogo tem sua própria pasta; na primeira visita ela começa vazia, com espaços clicáveis para adicionar cartas.
- Acessibilidade: navegação por teclado, foco gerenciado, formulário com validação nativa e anúncios para leitores de tela.

Na página de Magic, a busca no catálogo público do [Scryfall](https://api.scryfall.com) permite pesquisar cartas e impressões em português e inglês, consultar seus dados e imagens e adicioná-las à pasta. Na página Pokémon, a [API REST da TCGdex](https://tcgdex.dev/rest) permite pesquisar o catálogo em português, preencher os dados da carta e adicioná-la à pasta. As cartas importadas continuam salvas apenas no navegador; a integração não envia nem sincroniza sua coleção com esses serviços.

### Como os dados são salvos

Uma chave por jogo: `colecionae:v1:pokemon` e `colecionae:v1:magic`, cada uma com uma lista JSON de cartas:

```json
{ "id": "…", "nome": "Pikachu", "colecao": "Base Set", "numero": "025",
  "raridade": "Comum", "condicao": "Near Mint", "qtd": 2, "imagem": "",
  "extras": { "tipo": "Elétrico", "estagio": "Básico" } }
```

Os dados ficam só neste navegador/aparelho. Se o navegador bloquear o armazenamento, a página mostra um aviso e as alterações valem apenas até fechá-la.

## Como executar

Abra o arquivo `index.html` no navegador ou use o Live Server do VS Code. Não há dependências para instalar.

## Validação de dados (banco de dados futuro)

A página `pages/conta.html` oferece um formulário simples com nome e e-mail. No momento, ele valida os campos apenas no navegador e não realiza autenticação, não envia nem salva os dados. A integração com o banco de dados será implementada futuramente; quando existir, a validação deverá ser repetida no backend. As coleções continuam salvas no `localStorage` compartilhado por navegador.

## Estrutura

```text
colecionae-web/
├── .github/
│   └── workflows/
│       └── pages.yml           (publicação automática no GitHub Pages)
├── .gitignore
├── index.html
├── README.md
├── docs/
│   └── apresentacao-do-problema.md
├── pages/
│   ├── conta.html
│   ├── pokemon.html
│   └── magic.html
├── js/
│   ├── auth.js                 (validação local do formulário de dados)
│   ├── storage.js              (dados e localStorage)
│   ├── collection.js           (cadastro, edição, exclusão, quantidade, busca e filtros)
│   ├── card-preview.js         (pré-visualização da carta)
│   ├── home.js                 (total de cartas na página inicial)
│   ├── magic-scryfall.js       (busca de cartas Magic na API do Scryfall)
│   └── pokemon-tcgdex.js       (busca de cartas Pokémon na API da TCGdex)
├── css/
│   ├── auth.css
│   ├── base.css
│   ├── home.css
│   ├── collection.css
│   ├── collection-tools.css
│   └── card-preview.css
└── assets/
    ├── logos/
    │   ├── Pokémon_Trading_Card_Game_logo.svg.webp
    │   └── mtg.jpeg
    └── backgrounds/
        ├── pkmn.png
        └── Magic_card_back.webp
```

## Integrantes da equipe

| Nome completo | Matrícula | Curso |

- Felipe Kauan Dos Santos Silva - 510175 - Engenharia da Computação
- Kauan Nepomuceno Fontenele - 552754 - Sistemas de Informação

> **Nota:** O projeto passou a contemplar apenas Pokémon TCG e Magic: The Gathering. Yu-Gi-Oh! foi retirado devido à baixa frequência de coleções desse jogo identificada entre os participantes da pesquisa.
