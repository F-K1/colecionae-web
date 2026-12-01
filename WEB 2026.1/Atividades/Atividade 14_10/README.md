# Catálogo de Livros

Aplicação web para gerenciamento de um catálogo de livros. O sistema consulta uma API externa e permite visualizar, cadastrar, editar e excluir livros sem recarregar a página.

## Funcionalidades

- Listagem de livros em uma tabela;
- Cadastro de livros com título e autor;
- Edição de livros existentes;
- Exclusão de livros com confirmação;
- Validação dos campos obrigatórios;
- Mensagens de sucesso, carregamento e erro;
- Navegação entre as abas de listagem e cadastro.

## Tecnologias

- HTML5;
- CSS3;
- JavaScript;
- Fetch API;
- API REST externa.

## Estrutura do projeto

```text
Atividade 14_10/
├── index.html   # Interface, abas, tabela e formulário
├── styles.css   # Estilos da aplicação
├── script.js    # Regras da aplicação e integração com a API
└── README.md    # Documentação do projeto
```

## API utilizada

A aplicação utiliza a API pública:

```text
https://livros.acilab.com.br/api/livros
```

As operações realizadas pelo sistema são:

| Operação | Método | Finalidade |
| --- | --- | --- |
| Listar livros | `GET` | Consulta todos os livros |
| Cadastrar livro | `POST` | Adiciona um novo livro |
| Editar livro | `PUT` | Atualiza um livro existente |
| Excluir livro | `DELETE` | Remove um livro pelo ID |

Os dados enviados para cadastro e edição possuem este formato:

```json
{
  "titulo": "Dom Casmurro",
  "autor": "Machado de Assis"
}
```

## Como executar

1. Abra um terminal na pasta `Atividade 14_10`.
2. Inicie um servidor local:

   ```bash
   python3 -m http.server 8000
   ```

3. Acesse [http://localhost:8000](http://localhost:8000) no navegador.

O servidor local é necessário porque a aplicação utiliza JavaScript e requisições feitas pela `Fetch API`. Também é necessário ter acesso à internet para consultar a API externa.

## Como utilizar

1. Ao abrir a aplicação, a aba **Listar Livros** consulta a API e exibe os registros disponíveis.
2. Na aba **Cadastrar Livro**, informe o título e o autor e clique em **Salvar Livro**.
3. Para alterar um registro, clique em **Editar**. Os dados serão carregados no formulário e o botão passará a realizar uma atualização.
4. Para remover um registro, clique em **Excluir** e confirme a operação.

## Tratamento dos dados

O arquivo `script.js` recebe os dados em formato JSON, percorre os livros retornados e cria dinamicamente as linhas e células da tabela HTML. Também trata respostas vazias, erros de comunicação e o estado de carregamento.

Os textos recebidos da API passam por uma função de escape antes de serem inseridos na tabela, reduzindo o risco de execução de HTML ou JavaScript malicioso.

## Autores

- Felipe Kauan dos Santos Silva — 510175
- Kauan Nepomuceno Fontenele — 552754

Projeto desenvolvido como atividade acadêmica de desenvolvimento web.
