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

    // Configuração de cada jogo: raridades sugeridas, campos extras do formulário e cartas de exemplo.
    var GAMES = {
        pokemon: {
            nome: 'Pokémon TCG',
            raridades: ['Comum', 'Incomum', 'Rara', 'Rara Holo', 'Ultra Rara', 'Secreta Rara'],
            campos: [
                { key: 'tipo', label: 'Tipo', placeholder: 'Ex.: Elétrico' },
                { key: 'estagio', label: 'Estágio', placeholder: 'Ex.: Básico' }
            ],
            exemplos: [
                { nome: 'Pikachu', colecao: 'Base Set', numero: '025', raridade: 'Comum', condicao: 'Near Mint', qtd: 2, extras: { tipo: 'Elétrico', estagio: 'Básico' } },
                { nome: 'Bulbasaur', colecao: 'Base Set', numero: '001', raridade: 'Comum', condicao: 'Near Mint', qtd: 1, extras: { tipo: 'Planta', estagio: 'Básico' } },
                { nome: 'Charizard', colecao: 'Base Set', numero: '006', raridade: 'Rara Holo', condicao: 'Lightly Played', qtd: 1, extras: { tipo: 'Fogo', estagio: 'Estágio 2' } }
            ]
        },
        magic: {
            nome: 'Magic: The Gathering',
            raridades: ['Comum', 'Incomum', 'Rara', 'Mítica', 'Terreno básico'],
            campos: [
                { key: 'tipo', label: 'Tipo', placeholder: 'Ex.: Instantânea' },
                { key: 'cor', label: 'Cor', placeholder: 'Ex.: Vermelho' },
                { key: 'custo', label: 'Custo', placeholder: 'Ex.: 1R' }
            ],
            exemplos: [
                { nome: 'Black Lotus', colecao: 'Alpha', numero: '', raridade: 'Rara', condicao: 'Moderately Played', qtd: 1, extras: { tipo: 'Artefato', custo: '0' } },
                { nome: 'Forest', colecao: 'Terreno básico', numero: '', raridade: 'Terreno básico', condicao: 'Near Mint', qtd: 12, extras: { tipo: 'Terreno básico', cor: 'Verde' } },
                { nome: 'Lightning Bolt', colecao: 'Alpha', numero: '', raridade: 'Comum', condicao: 'Near Mint', qtd: 4, extras: { tipo: 'Instantânea', cor: 'Vermelho', custo: 'R' } }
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
            ],
            exemplos: [
                { nome: 'Dark Magician', colecao: 'Yu-Gi-Oh!', numero: '', raridade: 'Ultra Rara', condicao: 'Near Mint', qtd: 1, extras: { tipo: 'Monstro normal · Mago', atributo: 'TREVAS', nivel: '7', atkdef: '2500 / 2100' } },
                { nome: 'Blue-Eyes White Dragon', colecao: 'Yu-Gi-Oh!', numero: '', raridade: 'Ultra Rara', condicao: 'Near Mint', qtd: 1, extras: { tipo: 'Monstro normal · Dragão', atributo: 'LUZ', nivel: '8', atkdef: '3000 / 2500' } },
                { nome: 'Mirror Force', colecao: 'Yu-Gi-Oh!', numero: '', raridade: 'Super Rara', condicao: 'Lightly Played', qtd: 2, extras: { tipo: 'Armadilha normal' } }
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

    function load(game) {
        var raw = read(game);

        if (raw === null) {
            // Primeiro acesso: começa com as cartas de exemplo.
            var seeded = GAMES[game].exemplos.map(sanitize);
            save(game, seeded);
            return seeded;
        }

        try {
            var data = JSON.parse(raw);
            if (Array.isArray(data)) return data.map(sanitize).filter(Boolean);
        } catch (e) { /* dados corrompidos: começa vazio */ }
        return [];
    }

    function totalCards() {
        return Object.keys(GAMES).reduce(function (sum, game) {
            return sum + load(game).length;
        }, 0);
    }

    global.Colecionae = {
        GAMES: GAMES,
        CONDICOES: CONDICOES,
        SLOTS_PER_PAGE: SLOTS_PER_PAGE,
        MAX_QTD: MAX_QTD,
        load: load,
        save: save,
        sanitize: sanitize,
        newId: newId,
        totalCards: totalCards,
        isPersistent: function () { return persistent; }
    };
})(window);
