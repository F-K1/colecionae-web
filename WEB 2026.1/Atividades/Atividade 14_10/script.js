/* ==========================================================================
   CONFIGURAÇÕES E VARIÁVEIS GERAIS
   ========================================================================== */
const API_URL = "https://livros.acilab.com.br/api/livros";

// Guarda o ID do livro que está sendo editado (null se estiver cadastrando)
let livroEmEdicaoId = null;

// Executa assim que a página é carregada
document.addEventListener("DOMContentLoaded", () => {
    listarLivros();
});

/* ==========================================================================
   1. NAVEGAÇÃO ENTRE ABAS
   ========================================================================== */
function mudarAba(aba) {
    const secaoListar = document.getElementById("secao-listar");
    const secaoCadastrar = document.getElementById("secao-cadastrar");
    const botoes = document.querySelectorAll(".menu .btn");

    if (aba === 'listar') {
        secaoListar.classList.add("ativa");
        secaoCadastrar.classList.remove("ativa");
        botoes[0].classList.add("active");
        botoes[1].classList.remove("active");
        
        // Se cancelou uma edição ao trocar de aba, reseta o formulário
        resetarFormulario();
        listarLivros();
    } else if (aba === 'cadastrar') {
        secaoCadastrar.classList.add("ativa");
        secaoListar.classList.remove("ativa");
        botoes[1].classList.add("active");
        botoes[0].classList.remove("active");
    }
}

/* ==========================================================================
   2. LISTAR LIVROS (GET) - Versão Segura para Respostas Vazias
   ========================================================================== */
function listarLivros() {
    const corpoTabela = document.getElementById("corpo-tabela");
    
    // Estado de Carregamento
    corpoTabela.innerHTML = `
        <tr>
            <td colspan="3" style="text-align: center; padding: 20px; color: #7f8c8d;">
                Carregando livros...
            </td>
        </tr>
    `;

    fetch(API_URL, { method: "GET" })
        .then(async response => {
            if (!response.ok) throw new Error("Erro ao carregar os livros.");
            
            // Lê o texto puro da resposta para evitar quebras se o corpo estiver vazio
            const textoResposta = await response.text();
            
            // Se houver texto, converte para JSON; caso contrário, retorna um array vazio
            return textoResposta ? JSON.parse(textoResposta) : [];
        })
        .then(data => {
            corpoTabela.innerHTML = ""; // Limpa a tabela

            // Estado de Lista Vazia
            if (!data || data.length === 0) {
                corpoTabela.innerHTML = `
                    <tr>
                        <td colspan="3" style="text-align: center; padding: 20px; color: #7f8c8d;">
                            Nenhum livro cadastrado no momento.
                        </td>
                    </tr>
                `;
                return;
            }

            // Preenche a tabela dinamicamente via DOM
            data.forEach(livro => {
                const tr = document.createElement("tr");

                tr.innerHTML = `
                    <td>${escaparHTML(livro.titulo)}</td>
                    <td>${escaparHTML(livro.autor)}</td>
                    <td>
                        <button onclick="prepararEdicao(${livro.id}, '${escaparJS(livro.titulo)}', '${escaparJS(livro.autor)}')" 
                                style="background-color: #ce9731; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; margin-right: 5px;">
                            Editar
                        </button>
                        <button onclick="excluirLivro(${livro.id})" 
                                style="background-color: #e53e3e; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer;">
                            Excluir
                        </button>
                    </td>
                `;
                corpoTabela.appendChild(tr);
            });
        })
        .catch(error => {
            console.error("Detalhe do erro:", error);
            corpoTabela.innerHTML = `
                <tr>
                    <td colspan="3" style="text-align: center; padding: 20px; color: #e53e3e;">
                        Erro ao carregar a lista de livros. Tente novamente mais tarde.
                    </td>
                </tr>
            `;
        });
}

/* ==========================================================================
   3. CADASTRAR / EDITAR LIVRO (POST / PUT)
   ========================================================================== */
function cadastrarLivro(event) {
    event.preventDefault();

    const inputTitulo = document.getElementById("cad-titulo");
    const inputAutor = document.getElementById("cad-autor");

    const titulo = inputTitulo.value.trim();
    const autor = inputAutor.value.trim();

    // Validação de campos vazios ou apenas espaços
    if (!titulo || !autor) {
        alert("Por favor, preencha o título e o autor corretamente.");
        return;
    }

    const livroData = { titulo, autor };

    if (livroEmEdicaoId) {
        // --- Operação de Edição (PUT) ---
        fetch(`${API_URL}/${livroEmEdicaoId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(livroData)
        })
        .then(response => {
            if (!response.ok) throw new Error("Erro ao atualizar o livro.");
            return response.json();
        })
        .then(() => {
            alert("Livro atualizado com sucesso!");
            resetarFormulario();
            mudarAba('listar');
        })
        .catch(error => {
            console.error(error);
            alert("Falha ao atualizar o livro.");
        });
    } else {
        // --- Operação de Cadastro (POST) ---
        fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(livroData)
        })
        .then(response => {
            if (!response.ok) throw new Error("Erro ao cadastrar o livro.");
            return response.json();
        })
        .then(() => {
            alert("Livro cadastrado com sucesso!");
            resetarFormulario();
            mudarAba('listar');
        })
        .catch(error => {
            console.error(error);
            alert("Falha ao cadastrar o livro.");
        });
    }
}

/* ==========================================================================
   4. PREPARAR EDIÇÃO DE UM LIVRO
   ========================================================================== */
function prepararEdicao(id, titulo, autor) {
    livroEmEdicaoId = id;

    // Preenche os campos do formulário
    document.getElementById("cad-titulo").value = titulo;
    document.getElementById("cad-autor").value = autor;

    // Altera o título da seção e o botão
    const tituloSecao = document.querySelector("#secao-cadastrar h2");
    const botaoSubmit = document.querySelector("#form-cadastrar button[type='submit']");

    if (tituloSecao) tituloSecao.innerText = "Editar Livro";
    if (botaoSubmit) {
        botaoSubmit.innerText = "Atualizar Livro";
        botaoSubmit.style.backgroundColor = "#3182ce";
    }

    // Alterna para a aba do formulário
    mudarAba('cadastrar');
}

/* Reset da interface do formulário */
function resetarFormulario() {
    livroEmEdicaoId = null;
    document.getElementById("form-cadastrar").reset();

    const tituloSecao = document.querySelector("#secao-cadastrar h2");
    const botaoSubmit = document.querySelector("#form-cadastrar button[type='submit']");

    if (tituloSecao) tituloSecao.innerText = "Cadastrar Novo Livro";
    if (botaoSubmit) {
        botaoSubmit.innerText = "Salvar Livro";
        botaoSubmit.style.backgroundColor = "#38a169";
    }
}

/* ==========================================================================
   5. EXCLUIR LIVRO (DELETE)
   ========================================================================== */
function excluirLivro(id) {
    if (!confirm("Tem certeza que deseja excluir este livro?")) {
        return;
    }

    fetch(`${API_URL}/${id}`, {
        method: "DELETE"
    })
    .then(response => {
        if (!response.ok) throw new Error("Erro ao excluir o livro.");
        alert("Livro removido com sucesso!");
        listarLivros(); // Atualiza a lista via DOM sem recarregar a página
    })
    .catch(error => {
        console.error(error);
        alert("Falha ao excluir o livro.");
    });
}

/* ==========================================================================
   FUNÇÕES AUXILIARES DE SEGURANÇA (Prevenção contra XSS)
   ========================================================================== */
function escaparHTML(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escaparJS(str) {
    return String(str)
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/"/g, '\\"');
}