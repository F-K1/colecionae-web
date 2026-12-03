/*
 * Camada de dados do Colecionaê.
 * Guarda as cartas de cada jogo no localStorage do navegador
 * (uma chave por jogo: "colecionae:v1:<jogo>").
 */
(function (global) {
    'use strict';

    var PREFIX = 'colecionae:v1:';
    var SLOTS_PER_PAGE = 9;
    var MAX_QTD = 999;

    var CONDICOES = ['Mint', 'Near Mint', 'Lightly Played', 'Moderately Played', 'Heavily Played', 'Damaged'];

    // Impressões usadas pela versão anterior como dados demonstrativos de início.
    // São removidas apenas quando ainda estão sem imagem e coincidem com o registro inicial.
    var LEGACY_STARTERS = {
        pokemon: [
            { nome: 'Pikachu', colecao: 'Base Set', numero: '025', raridade: 'Comum' },
            { nome: 'Bulbasaur', colecao: 'Base Set', numero: '001', raridade: 'Comum' },
            { nome: 'Charizard', colecao: 'Base Set', numero: '006', raridade: 'Rara Holo' }
        ],
        magic: [
            { nome: 'Black Lotus', colecao: 'Alpha', numero: '', raridade: 'Rara' },
            { nome: 'Forest', colecao: 'Terreno básico', numero: '', raridade: 'Terreno básico' },
            { nome: 'Lightning Bolt', colecao: 'Alpha', numero: '', raridade: 'Comum' }
        ],
        yugioh: [
            { nome: 'Dark Magician', colecao: 'Yu-Gi-Oh!', numero: '', raridade: 'Ultra Rara' },
            { nome: 'Blue-Eyes White Dragon', colecao: 'Yu-Gi-Oh!', numero: '', raridade: 'Ultra Rara' },
            { nome: 'Mirror Force', colecao: 'Yu-Gi-Oh!', numero: '', raridade: 'Super Rara' }
        ]
    };

    // Configuração de cada jogo: raridades sugeridas e campos extras do formulário.
    var GAMES = {
        pokemon: {
            nome: 'Pokémon TCG',
            raridades: ['Comum', 'Incomum', 'Rara', 'Rara Holo', 'Ultra Rara', 'Secreta Rara'],
            campos: [
                { key: 'tipo', label: 'Tipo', placeholder: 'Ex.: Elétrico' },
                { key: 'estagio', label: 'Estágio', placeholder: 'Ex.: Básico' }
            ]
        },
        magic: {
            nome: 'Magic: The Gathering',
            raridades: ['Comum', 'Incomum', 'Rara', 'Mítica', 'Terreno básico'],
            campos: [
                { key: 'tipo', label: 'Tipo', placeholder: 'Ex.: Instantânea' },
                { key: 'cor', label: 'Cor', placeholder: 'Ex.: Vermelho' },
                { key: 'custo', label: 'Custo', placeholder: 'Ex.: 1R' }
            ]
        },
        yugioh: {
            nome: 'Yu-Gi-Oh!',
            raridades: ['Comum', 'Rara', 'Super Rara', 'Ultra Rara', 'Secreta Rara'],
            campos: [
                { key: 'tipo', label: 'Tipo', placeholder: 'Ex.: Monstro normal · Mago' },
                { key: 'atributo', label: 'Atributo', placeholder: 'Ex.: TREVAS' },
                { key: 'nivel', label: 'Nível', placeholder: 'Ex.: 7' },
                { key: 'atkdef', label: 'ATK / DEF', placeholder: 'Ex.: 2500 / 2100' }
            ]
        }
    };

    // ---------- Acesso ao localStorage (com reserva em memória) ----------
    var memory = {};
    var persistent = (function () {
        try {
            var k = PREFIX + 'teste';
            global.localStorage.setItem(k, '1');
            global.localStorage.removeItem(k);
            return true;
        } catch (e) {
            return false;
        }
    })();

    function read(game) {
        if (persistent) {
            try {
                return global.localStorage.getItem(PREFIX + game);
            } catch (e) {
                persistent = false;
            }
        }
        return Object.prototype.hasOwnProperty.call(memory, game) ? memory[game] : null;
    }

    function write(game, text) {
        memory[game] = text;
        if (!persistent) return false;
        try {
            global.localStorage.setItem(PREFIX + game, text);
            return true;
        } catch (e) {
            persistent = false;
            return false;
        }
    }

    // ---------- Normalização dos dados ----------
    function newId() {
        if (global.crypto && typeof global.crypto.randomUUID === 'function') {
            try { return global.crypto.randomUUID(); } catch (e) { /* contexto não seguro */ }
        }
        return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }

    function str(value, max) {
        if (typeof value === 'number') value = String(value);
        return typeof value === 'string' ? value.trim().slice(0, max) : '';
    }

    function sanitize(raw) {
        if (!raw || typeof raw !== 'object') return null;

        var nome = str(raw.nome, 80);
        if (!nome) return null;

        var extras = {};
        if (raw.extras && typeof raw.extras === 'object') {
            Object.keys(raw.extras).forEach(function (key) {
                var value = str(raw.extras[key], 40);
                if (value) extras[key] = value;
            });
        }

        var qtd = parseInt(raw.qtd, 10);
        if (isNaN(qtd)) qtd = 1;
        qtd = Math.max(0, Math.min(MAX_QTD, qtd));

        var imagem = str(raw.imagem, 500);
        if (!/^https?:\/\//i.test(imagem)) imagem = '';

        return {
            id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
            pagina: str(raw.pagina, 80),
            nome: nome,
            colecao: str(raw.colecao, 60),
            numero: str(raw.numero, 20),
            raridade: str(raw.raridade, 40),
            condicao: str(raw.condicao, 30),
            qtd: qtd,
            imagem: imagem,
            extras: extras
        };
    }

    // ---------- API pública ----------
    function save(game, cards) {
        return write(game, JSON.stringify(cards));
    }

    function pagesKey(game) {
        return 'colecionae:pages:' + game;
    }

    function loadPages(game) {
        var raw = null;
        try {
            raw = global.localStorage.getItem(pagesKey(game));
        } catch (e) { return ['Página 01']; }
        if (!raw) return ['Página 01'];
        try {
            var pages = JSON.parse(raw);
            if (Array.isArray(pages) && pages.length) {
                return pages.map(function (name, i) {
                    var value = typeof name === 'string' ? name.trim().slice(0, 80) : '';
                    return value || ('Página ' + String(i + 1).padStart(2, '0'));
                });
            }
        } catch (e) { /* usa a página padrão */ }
        return ['Página 01'];
    }

    function savePages(game, pages) {
        var clean = pages.map(function (name, i) {
            var value = typeof name === 'string' ? name.trim().slice(0, 80) : '';
            return value || ('Página ' + String(i + 1).padStart(2, '0'));
        });
        try {
            global.localStorage.setItem(pagesKey(game), JSON.stringify(clean));
            return true;
        } catch (e) {
            return false;
        }
    }

    function isLegacyStarter(game, card) {
        if (card.imagem) return false;
        return (LEGACY_STARTERS[game] || []).some(function (starter) {
            return card.nome === starter.nome &&
                card.colecao === starter.colecao &&
                card.numero === starter.numero &&
                card.raridade === starter.raridade;
        });
    }

    function load(game) {
        var raw = read(game);

        if (raw === null) {
            // Primeiro acesso: a pasta começa vazia, com espaços livres para cadastrar cartas.
            save(game, []);
            return [];
        }

        try {
            var data = JSON.parse(raw);
            if (Array.isArray(data)) {
                var cards = data.map(sanitize).filter(Boolean);
                var cleanCards = cards.filter(function (card) { return !isLegacyStarter(game, card); });
                if (cleanCards.length !== cards.length) save(game, cleanCards);
                return cleanCards;
            }
        } catch (e) { /* dados corrompidos: começa vazio */ }
        return [];
    }

    function totalCards() {
        return Object.keys(GAMES).reduce(function (sum, game) {
            return sum + load(game).length;
        }, 0);
    }

    function loadFromDatabase(game, callback) {
        fetch(ColecionaeApi.url('/api/collections/' + encodeURIComponent(game)), { credentials: ColecionaeApi.credentials })
            .then(function (response) {
                if (!response.ok) return null;
                return response.json();
            })
            .then(function (data) {
                if (data && typeof callback === 'function') callback(data);
            })
            .catch(function () { /* mantém os dados locais */ });
    }

    function saveToDatabase(game, pages, cards) {
        return fetch(ColecionaeApi.url('/api/collections/' + encodeURIComponent(game)), {
            method: 'PUT',
            credentials: ColecionaeApi.credentials,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pages: pages, cards: cards })
        }).then(function (response) {
            return response.ok;
        }).catch(function () { return false; });
    }

    global.Colecionae = {
        GAMES: GAMES,
        CONDICOES: CONDICOES,
        SLOTS_PER_PAGE: SLOTS_PER_PAGE,
        MAX_QTD: MAX_QTD,
        load: load,
        save: save,
        loadPages: loadPages,
        savePages: savePages,
        loadFromDatabase: loadFromDatabase,
        saveToDatabase: saveToDatabase,
        sanitize: sanitize,
        newId: newId,
        totalCards: totalCards,
        isPersistent: function () { return persistent; }
    };
})(window);
