# Colecionaê

O Colecionaê é um protótipo de pasta digital para organizar coleções de cartas de Pokémon TCG, Magic: The Gathering e Yu-Gi-Oh!.

O projeto é desenvolvido para a disciplina de **Desenvolvimento de Software para Web (2026.2)** da **Universidade Federal do Ceará (UFC) - Campus Quixadá**.

## Contexto

Colecionadores e jogadores da comunidade de Quixadá enfrentam dificuldades para controlar suas cartas usando cadernos, planilhas ou ferramentas pouco práticas. O Colecionaê busca oferecer uma interface simples, visual e adaptada ao celular para facilitar consultas durante trocas, partidas e campeonatos.

## Interação Realizada e Escuta Comunitária

* **Público Beneficiado:** Colecionadores e jogadores de Card Games da comunidade de Quixadá.
* **Necessidades Relatadas:** Durante a conversa com os colecionadores, identificamos dores como a dificuldade de lembrar a quantidade exata de cartas, a burocracia excessiva para atualizar inventários em aplicativos tradicionais e a fragmentação na busca por preços em plataformas separadas (*LigaMagic*, *LigaPokémon*, *LigaYuGiOh* e *MypCards*).
* **Retorno sobre a Proposta:** A ideia de uma interface em formato de "pasta de cartas" acessível diretamente pelo celular (inspirada em métodos visuais de organização) foi muito bem recebida e validada pelo grupo.

## Proposta

O Colecionaê apresenta uma tela inicial responsiva para selecionar o universo de cartas e uma pasta digital funcional para cada jogo. O projeto também conta com cadastro e autenticação de usuários e persistência das coleções no Neon PostgreSQL.

Evoluções futuras incluem:

- links para referências de mercado;
- sincronização/backup adicional das coleções;
- recuperação de senha e verificação de e-mail;
- integração ampliada com APIs públicas de cartas.

## Estado atual

O projeto está funcional com uma API Express e persistência no Neon PostgreSQL. Os usuários podem criar contas, entrar na aplicação e sincronizar suas coleções entre sessões e dispositivos. O `localStorage` continua disponível como fallback local.

- **Cadastro e edição de cartas:** nome, coleção, número, raridade, condição, quantidade, link de imagem (opcional) e campos próprios de cada jogo (ex.: ATK/DEF no Yu-Gi-Oh!).
- **Exclusão** com confirmação.
- **Quantidade:** botões − e + direto em cada carta (e também na pré-visualização). Quantidade 0 marca a carta como **faltante**.
- **Busca** pelo nome da carta (ignora maiúsculas e acentos).
- **Filtros** por coleção, raridade e situação (Todas / Tenho / Faltantes), combináveis com a busca.
- **Resumo da pasta** (espaços, cartas encontradas e progresso) atualizado automaticamente. A pasta cresce de 9 em 9 espaços.
- Cada jogo tem sua própria pasta; na primeira visita ela começa vazia, com espaços clicáveis para adicionar cartas.
- Acessibilidade: navegação por teclado, foco gerenciado, formulário com validação nativa e anúncios para leitores de tela.

Na página de Magic, a busca no catálogo público do [Scryfall](https://api.scryfall.com) permite pesquisar cartas e impressões em português e inglês, consultar seus dados e imagens e adicioná-las à pasta. Na página Pokémon, a [API REST da TCGdex](https://tcgdex.dev/rest) permite pesquisar o catálogo em português, preencher os dados da carta e adicioná-la à pasta. Essas APIs fornecem apenas os dados da carta; a coleção do usuário é persistida pelo backend do Colecionaê.

### Como os dados são salvos

As informações são organizadas no Neon PostgreSQL nas tabelas `users`, `sessions`, `collections`, `pages` e `cards`. Cada coleção pertence a um usuário e identifica o jogo: `pokemon`, `magic` ou `yugioh`. Os campos específicos de cada carta são armazenados em JSONB.

O navegador também utiliza chaves `colecionae:v1:pokemon`, `colecionae:v1:magic` e `colecionae:v1:yugioh` para manter um fallback local. Ao entrar em uma conta, a pasta é carregada pela API e as alterações são sincronizadas com o banco.

Senhas não são armazenadas em texto puro: o backend usa bcrypt para gerar os hashes, e a autenticação utiliza sessões HTTP-only com expiração.

## Como executar

Instale as dependências e inicie o servidor Express:

```bash
npm install
npm start
```

Acesse `http://localhost:3000`. A aplicação será servida pela pasta `public/` e usará o Neon PostgreSQL configurado em `.env.local`.

Para aplicar o schema manualmente:

```bash
npm run db:migrate
```

## Persistência

Contas, sessões e coleções são armazenadas no Neon PostgreSQL. O `localStorage` permanece como fallback local, mas os dados autenticados são enviados à API para sincronização entre dispositivos.

## API principal

| Método | Rota | Finalidade |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Criar conta |
| `POST` | `/api/auth/login` | Entrar na conta |
| `POST` | `/api/auth/logout` | Encerrar sessão |
| `GET` | `/api/auth/me` | Consultar usuário autenticado |
| `GET` | `/api/collections/:game` | Carregar uma coleção |
| `PUT` | `/api/collections/:game` | Sincronizar páginas e cartas |

Todas as rotas de coleção exigem autenticação por sessão. Os dados devem ser enviados pelo frontend como JSON; o backend valida os limites e repete a validação necessária no servidor.

## Segurança

- Senhas armazenadas somente como hashes bcrypt.
- Sessões enviadas em cookies HTTP-only.
- Conexão PostgreSQL protegida por SSL.
- Chave `.env.local` excluída do Git e utilizada apenas pelo servidor.
- O frontend não recebe a URL nem a senha do banco.

## Estrutura

```text
ProjetoWEB_Colecionae/
├── public/
│   ├── index.html
│   ├── assets/
│   │   ├── logos/
│   │   └── backgrounds/
│   ├── css/
│   ├── js/
│   └── pages/
│       ├── conta.html
│       ├── pokemon.html
│       ├── magic.html
│       └── yugioh.html
├── server/
│   ├── server.js
│   └── migrations/
│       └── 001_initial.sql
├── neon.ts
├── package.json
├── .env.local
└── README.md
```

## Integrantes da equipe

- Felipe Kauan
- Kauan Nepomuceno

## Publicação no Render e GitHub Pages

Use o Render para publicar o backend Express:

- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Variáveis:** `DATABASE_URL=<URL do Neon>` e `NODE_ENV=production`
- Opcional: `FRONTEND_URLS=https://f-k1.github.io`

A URL padrão da API no frontend é `https://colecionae-web.onrender.com`. Para usar outro backend, defina `window.COLECIONAE_API_URL` antes de carregar `js/api.js`, ou altere `public/js/api.js`.

Ao executar localmente, o frontend continua chamando o backend do próprio domínio em `localhost:3000`. No GitHub Pages, as chamadas são enviadas ao Render e os cookies usam `SameSite=None; Secure` em produção.
