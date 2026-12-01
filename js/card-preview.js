(function (global) {
    'use strict';

    function create(game, ctrl) {
        var config = global.Colecionae.GAMES[game];
        var maxQtd = global.Colecionae.MAX_QTD;
        var currentId = null;
        var shownKey = '';
        var previousOverflow = '';

        var overlay = document.createElement('div');
        overlay.className = 'card-preview ' + game;
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-hidden', 'true');
        overlay.innerHTML =
            '<button class="card-preview-close" type="button" aria-label="Fechar pré-visualização">&times;</button>' +
            '<div class="card-preview-inner">' +
                '<div class="card-preview-card"></div>' +
                '<aside class="card-preview-info">' +
                    '<p class="eyebrow" data-f="colecao"></p>' +
                    '<h2 data-f="nome"></h2>' +
                    '<span class="card-preview-badge" data-f="raridade"></span>' +
                    '<dl data-f="lista"></dl>' +
                    '<div class="card-preview-qty">' +
                        '<span>Quantidade</span>' +
                        '<div class="card-preview-stepper">' +
                            '<button type="button" data-act="dec" aria-label="Diminuir quantidade">&minus;</button>' +
                            '<output data-f="qtd" aria-live="polite"></output>' +
                            '<button type="button" data-act="inc" aria-label="Aumentar quantidade">+</button>' +
                        '</div>' +
                    '</div>' +
                    '<div class="card-preview-actions">' +
                        '<button type="button" data-act="edit">Editar</button>' +
                        '<button type="button" data-act="delete">Excluir</button>' +
                    '</div>' +
                    '<p class="card-preview-hint">Clique fora da carta ou pressione Esc para fechar</p>' +
                '</aside>' +
            '</div>';
        document.body.appendChild(overlay);

        var cardEl = overlay.querySelector('.card-preview-card');
        var closeButton = overlay.querySelector('.card-preview-close');
        var decButton = overlay.querySelector('[data-act="dec"]');
        var incButton = overlay.querySelector('[data-act="inc"]');
        var editButton = overlay.querySelector('[data-act="edit"]');
        var deleteButton = overlay.querySelector('[data-act="delete"]');

        function field(name) {
            return overlay.querySelector('[data-f="' + name + '"]');
        }

        function renderFace(card) {
            cardEl.innerHTML = '';
            var face = document.createElement('div');
            face.className = 'card-preview-face';
            var title = document.createElement('strong');
            title.textContent = card.nome;
            var collection = document.createElement('span');
            collection.textContent = card.colecao;
            face.appendChild(title);
            face.appendChild(collection);
            cardEl.appendChild(face);
        }

        function renderCardArt(card) {
            var key = [card.id, card.nome, card.colecao, card.imagem].join('|');
            if (key === shownKey) return;
            shownKey = key;

            if (!card.imagem) {
                renderFace(card);
                return;
            }

            cardEl.innerHTML = '';
            var img = document.createElement('img');
            img.alt = 'Imagem da carta ' + card.nome;
            img.addEventListener('error', function () { renderFace(card); });
            img.src = card.imagem;
            cardEl.appendChild(img);
        }

        function rowsFor(card) {
            var rows = [];
            if (card.numero) rows.push(['Número', card.numero]);
            config.campos.forEach(function (campo) {
                if (card.extras[campo.key]) rows.push([campo.label, card.extras[campo.key]]);
            });
            if (card.condicao) rows.push(['Condição', card.condicao]);
            rows.push(['Situação', card.qtd > 0 ? 'Na pasta' : 'Faltando']);
            return rows;
        }

        function fill(card) {
            renderCardArt(card);

            field('nome').textContent = card.nome;
            field('colecao').textContent = card.colecao;

            var badge = field('raridade');
            badge.textContent = card.raridade;
            badge.hidden = !card.raridade;

            var lista = field('lista');
            lista.innerHTML = '';
            rowsFor(card).forEach(function (row) {
                var dt = document.createElement('dt');
                var dd = document.createElement('dd');
                dt.textContent = row[0];
                dd.textContent = row[1];
                lista.appendChild(dt);
                lista.appendChild(dd);
            });

            field('qtd').textContent = String(card.qtd);
            decButton.setAttribute('aria-label', 'Diminuir quantidade de ' + card.nome);
            incButton.setAttribute('aria-label', 'Aumentar quantidade de ' + card.nome);

            var decOff = card.qtd <= 0;
            var incOff = card.qtd >= maxQtd;
            if (decOff && document.activeElement === decButton) incButton.focus();
            if (incOff && document.activeElement === incButton) decButton.focus();
            decButton.disabled = decOff;
            incButton.disabled = incOff;

            overlay.setAttribute('aria-label', 'Pré-visualização da carta ' + card.nome);
        }

        function open(id) {
            var card = ctrl.get(id);
            if (!card) return;

            if (currentId === null) previousOverflow = document.body.style.overflow;
            currentId = id;
            shownKey = '';
            fill(card);
            overlay.classList.add('is-open');
            overlay.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
            closeButton.focus();
        }

        function close(options) {
            if (currentId === null) return;

            var id = currentId;
            currentId = null;
            overlay.classList.remove('is-open');
            overlay.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = previousOverflow;

            if (!options || options.restoreFocus !== false) ctrl.focusCard(id);
        }

        function refresh() {
            if (currentId === null) return;
            var card = ctrl.get(currentId);
            if (!card) close();
            else fill(card);
        }

        decButton.addEventListener('click', function () { if (currentId !== null) ctrl.changeQty(currentId, -1); });
        incButton.addEventListener('click', function () { if (currentId !== null) ctrl.changeQty(currentId, 1); });
        editButton.addEventListener('click', function () { if (currentId !== null) ctrl.edit(currentId); });
        deleteButton.addEventListener('click', function () { if (currentId !== null) ctrl.remove(currentId); });
        closeButton.addEventListener('click', function () { close(); });

        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) close();
        });

        document.addEventListener('keydown', function (event) {
            if (currentId === null) return;

            if (event.key === 'Escape') {
                close();
                return;
            }

            if (event.key === 'Tab') {
                var items = overlay.querySelectorAll('button:not([disabled])');
                if (!items.length) return;
                var first = items[0];
                var last = items[items.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        });

        return {
            open: open,
            close: close,
            refresh: refresh,
            isOpen: function () { return currentId !== null; }
        };
    }

    global.CardPreview = { create: create };
})(window);
