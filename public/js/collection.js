/*
 * Página de coleção: lista as cartas em formato de pasta, com cadastro, edição,
 * exclusão, controle de quantidade, busca e filtros. Tudo salvo no localStorage.
 */
(function () {
    'use strict';

    var store = window.Colecionae;
    var game = document.body.dataset.game;
    var config = store && store.GAMES[game];
    var grid = document.getElementById('binder-grid');
    var toolsMount = document.getElementById('collection-tools');
    if (!store || !config || !grid || !toolsMount) return;

    var PER_PAGE = store.SLOTS_PER_PAGE;
    var cards = store.load(game);
    var filters = { q: '', colecao: '', raridade: '', status: 'all' };
    var editingId = null;
    var savedId = null;
    var pendingFocus = null;
    var currentPage = 0;
    var pages = store.loadPages(game);
    grid.tabIndex = -1;

    var requiredPages = Math.max(1, Math.ceil(cards.length / PER_PAGE));
    while (pages.length < requiredPages) {
        pages.push('Página ' + String(pages.length + 1).padStart(2, '0'));
    }

    function ensureRequiredPages() {
        var needed = Math.max(1, Math.ceil(cards.length / PER_PAGE));
        var changed = false;
        while (pages.length < needed) {
            pages.push('Página ' + String(pages.length + 1).padStart(2, '0'));
            changed = true;
        }
        if (changed) store.savePages(game, pages);
    }

    function rebalanceCards() {
        ensureRequiredPages();
        var occupied = {};

        cards.forEach(function (card) {
            if (!card.pagina || pages.indexOf(card.pagina) === -1) {
                card.pagina = pages[0];
            }
        });

        cards.forEach(function (card) {
            occupied[card.pagina] = (occupied[card.pagina] || 0) + 1;
        });

        cards.forEach(function (card) {
            if ((occupied[card.pagina] || 0) <= PER_PAGE) return;

            for (var i = 0; i < pages.length; i++) {
                var target = pages[i];
                if ((occupied[target] || 0) < PER_PAGE) {
                    occupied[card.pagina]--;
                    occupied[target] = (occupied[target] || 0) + 1;
                    card.pagina = target;
                    break;
                }
            }
        });
    }

    function pageCardCount(pageName) {
        return cards.filter(function (card) { return card.pagina === pageName; }).length;
    }

    function placeCardOnCurrentPage(card) {
        var pageName = pages[currentPage];
        if (pageCardCount(pageName) >= PER_PAGE) {
            var number = pages.length + 1;
            pages.push('Página ' + String(number).padStart(2, '0'));
            store.savePages(game, pages);
            currentPage = pages.length - 1;
            pageName = pages[currentPage];
        }
        card.pagina = pageName;
    }

    function findPageIndex(card) {
        var pageIndex = pages.indexOf(card.pagina);
        return pageIndex >= 0 ? pageIndex : 0;
    }

    rebalanceCards();
    store.savePages(game, pages);
    store.save(game, cards);

    var pageNameInput = h('input', { type: 'text', class: 'tool-input binder-page-name', maxlength: '80', 'aria-label': 'Nome da página' });
    pageNameInput.hidden = true;
    var addPageButton = h('button', { type: 'button', class: 'binder-add-page', text: '+ Nova página', 'aria-label': 'Criar nova página vazia' });

    function finishPageRename() {
        if (pageNameInput.hidden) return;
        var oldName = pages[currentPage];
        var newName = pageNameInput.value.trim();
        if (!newName) {
            pageNameInput.value = oldName;
        } else {
            pages[currentPage] = newName;
            cards.forEach(function (card) {
                if (card.pagina === oldName) card.pagina = newName;
            });
            store.savePages(game, pages);
            persist();
            announce('Página renomeada para "' + newName + '".');
        }
        pageNameInput.hidden = true;
        var binderTitle = document.getElementById('binder-title');
        if (binderTitle) binderTitle.hidden = false;
        render();
    }

    pageNameInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            finishPageRename();
        }
        if (event.key === 'Escape') {
            pageNameInput.hidden = true;
            var binderTitle = document.getElementById('binder-title');
            if (binderTitle) binderTitle.hidden = false;
            render();
        }
    });
    pageNameInput.addEventListener('change', finishPageRename);

    addPageButton.addEventListener('click', function () {
        var number = pages.length + 1;
        pages.push('Página ' + String(number).padStart(2, '0'));
        store.savePages(game, pages);
        currentPage = pages.length - 1;
        persist();
        render();
        announce('Nova página vazia criada.');
    });

    // ---------- Utilitários ----------
    function h(tag, props, kids) {
        var node = document.createElement(tag);
        Object.keys(props || {}).forEach(function (key) {
            var value = props[key];
            if (value === undefined || value === null || value === false) return;
            if (key === 'class') node.className = value;
            else if (key === 'text') node.textContent = value;
            else node.setAttribute(key, value === true ? '' : value);
        });
        (kids || []).forEach(function (kid) {
            if (kid) node.appendChild(kid);
        });
        return node;
    }

    function norm(text) {
        return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }

    function pad(n) {
        return String(n).padStart(2, '0');
    }

    function plural(n, one, many) {
        return n + ' ' + (n === 1 ? one : many);
    }

    function find(id) {
        for (var i = 0; i < cards.length; i++) {
            if (cards[i].id === id) return cards[i];
        }
        return null;
    }

    function subtitle(card) {
        var parts = [];
        if (card.colecao) parts.push(card.colecao);
        if (card.numero) parts.push('Nº ' + card.numero);
        return parts.join(' · ');
    }

    // ---------- Barra de busca e filtros ----------
    var warning = h('p', { class: 'storage-warning', role: 'alert', text: 'Não foi possível salvar no navegador (armazenamento bloqueado ou cheio). As alterações valem só até fechar esta página.' });
    warning.hidden = store.isPersistent();

    var searchInput = h('input', { type: 'search', id: 'filtro-busca', class: 'tool-input', placeholder: 'Buscar pelo nome da carta…', autocomplete: 'off', maxlength: '80', 'aria-label': 'Buscar carta pelo nome' });
    var addButton = h('button', { type: 'button', class: 'tool-btn tool-btn-primary', text: '+ Adicionar carta' });
    var colecaoSelect = h('select', { id: 'filtro-colecao', class: 'tool-input' });
    var raridadeSelect = h('select', { id: 'filtro-raridade', class: 'tool-input' });
    var clearButton = h('button', { type: 'button', class: 'tool-link', text: 'Limpar filtros' });
    clearButton.hidden = true;
    var resultInfo = h('p', { class: 'tool-result', role: 'status', 'aria-live': 'polite' });
    var announcer = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });

    var statusButtons = {};
    var statusGroup = h('div', { class: 'tool-segmented', role: 'group', 'aria-label': 'Situação da carta' });
    [['all', 'Todas'], ['have', 'Tenho'], ['missing', 'Faltantes']].forEach(function (item) {
        var btn = h('button', { type: 'button', text: item[1], 'aria-pressed': 'false' });
        btn.addEventListener('click', function () {
            filters.status = item[0];
            currentPage = 0;
            render();
        });
        statusButtons[item[0]] = btn;
        statusGroup.appendChild(btn);
    });

    function toolField(labelText, control, forId, extraClass) {
        var label = forId ? h('label', { for: forId, text: labelText }) : h('span', { text: labelText });
        return h('div', { class: 'tool-field' + (extraClass ? ' ' + extraClass : '') }, [label, control]);
    }

    toolsMount.appendChild(warning);
    toolsMount.appendChild(h('div', { class: 'tool-row' }, [
        h('div', { class: 'tool-field tool-search' }, [searchInput]),
        addButton
    ]));
    toolsMount.appendChild(h('div', { class: 'tool-row' }, [
        toolField('Coleção', colecaoSelect, 'filtro-colecao'),
        toolField('Raridade', raridadeSelect, 'filtro-raridade'),
        toolField('Situação', statusGroup, null, 'tool-field-wide')
    ]));
    toolsMount.appendChild(h('div', { class: 'tool-foot' }, [resultInfo, clearButton]));
    toolsMount.appendChild(announcer);

    searchInput.addEventListener('input', function () {
        filters.q = searchInput.value;
        currentPage = 0;
        render();
    });
    colecaoSelect.addEventListener('change', function () {
        filters.colecao = colecaoSelect.value;
        currentPage = 0;
        render();
    });
    raridadeSelect.addEventListener('change', function () {
        filters.raridade = raridadeSelect.value;
        currentPage = 0;
        render();
    });
    clearButton.addEventListener('click', function () {
        resetFilters();
        render();
        searchInput.focus();
    });
    addButton.addEventListener('click', function () { openForm(null); });

    function resetFilters() {
        filters = { q: '', colecao: '', raridade: '', status: 'all' };
        searchInput.value = '';
        currentPage = 0;
    }

    function filtersActive() {
        return !!(filters.q.trim() || filters.colecao || filters.raridade || filters.status !== 'all');
    }

    function matches(card) {
        var q = norm(filters.q.trim());
        if (q && norm(card.nome).indexOf(q) === -1) return false;
        if (filters.colecao && card.colecao !== filters.colecao) return false;
        if (filters.raridade && card.raridade !== filters.raridade) return false;
        if (filters.status === 'have' && card.qtd < 1) return false;
        if (filters.status === 'missing' && card.qtd > 0) return false;
        return true;
    }

    function fillSelect(select, firstLabel, values, current) {
        var signature = values.join('\u0001');
        if (select._signature !== signature) {
            select.innerHTML = '';
            select.appendChild(h('option', { value: '', text: firstLabel }));
            values.forEach(function (value) {
                select.appendChild(h('option', { value: value, text: value }));
            });
            select._signature = signature;
        }
        select.value = current;
    }

    function fillDatalist(list, values) {
        var signature = values.join('\u0001');
        if (list._signature === signature) return;
        list.innerHTML = '';
        values.forEach(function (value) {
            list.appendChild(h('option', { value: value }));
        });
        list._signature = signature;
    }

    function uniqueValues(key) {
        var seen = {};
        cards.forEach(function (card) {
            if (card[key]) seen[card[key]] = true;
        });
        return Object.keys(seen);
    }

    function raridadeValues() {
        var order = config.raridades;
        function rank(value) {
            var i = order.indexOf(value);
            return i === -1 ? order.length : i;
        }
        return uniqueValues('raridade').sort(function (a, b) {
            return rank(a) - rank(b) || a.localeCompare(b, 'pt-BR');
        });
    }

    // ---------- Formulário (cadastro e edição) ----------
    var datalistColecoes = h('datalist', { id: 'lista-colecoes' });
    var datalistRaridades = h('datalist', { id: 'lista-raridades' });
    var formTitle = h('h2', { id: 'card-form-title' });
    var submitButton = h('button', { type: 'submit', class: 'tool-btn tool-btn-primary' });
    var cancelButton = h('button', { type: 'button', class: 'tool-btn', text: 'Cancelar' });
    var form = h('form', { class: 'card-form' });
    var dialog = h('dialog', { class: 'card-form-dialog', 'aria-labelledby': 'card-form-title' });
    var fields = { extras: {} };

    function formField(id, labelText, control, options) {
        options = options || {};
        var kids = [
            h('label', { for: id }, [document.createTextNode(labelText)]),
            control
        ];
        if (options.required) kids[0].appendChild(h('span', { class: 'req', text: ' *', 'aria-hidden': 'true' }));
        if (options.hint) kids.push(h('p', { class: 'form-hint', text: options.hint }));
        return h('div', { class: 'form-field' + (options.wide ? ' wide' : '') }, kids);
    }

    function buildForm() {
        fields.nome = h('input', { type: 'text', id: 'campo-nome', class: 'tool-input', required: true, maxlength: '80', autocomplete: 'off' });
        fields.colecao = h('input', { type: 'text', id: 'campo-colecao', class: 'tool-input', required: true, maxlength: '60', list: 'lista-colecoes', autocomplete: 'off', placeholder: 'Ex.: Base Set' });
        fields.numero = h('input', { type: 'text', id: 'campo-numero', class: 'tool-input', maxlength: '20', autocomplete: 'off', placeholder: 'Ex.: 025' });
        fields.raridade = h('input', { type: 'text', id: 'campo-raridade', class: 'tool-input', maxlength: '40', list: 'lista-raridades', autocomplete: 'off', placeholder: 'Ex.: Rara' });
        fields.condicao = h('select', { id: 'campo-condicao', class: 'tool-input' }, [h('option', { value: '', text: 'Não informada' })]);
        store.CONDICOES.forEach(function (c) {
            fields.condicao.appendChild(h('option', { value: c, text: c }));
        });
        fields.qtd = h('input', { type: 'number', id: 'campo-qtd', class: 'tool-input', required: true, min: '0', max: String(store.MAX_QTD), step: '1', inputmode: 'numeric' });
        fields.imagem = h('input', { type: 'url', id: 'campo-imagem', class: 'tool-input', maxlength: '500', autocomplete: 'off', placeholder: 'https://…' });
        fields.imagem.addEventListener('input', checkImagem);

        var gridEl = h('div', { class: 'card-form-grid' }, [
            formField('campo-nome', 'Nome da carta', fields.nome, { required: true, wide: true }),
            formField('campo-colecao', 'Coleção / expansão', fields.colecao, { required: true }),
            formField('campo-numero', 'Número', fields.numero),
            formField('campo-raridade', 'Raridade', fields.raridade),
            formField('campo-condicao', 'Condição', fields.condicao)
        ]);

        config.campos.forEach(function (campo) {
            var input = h('input', { type: 'text', id: 'campo-' + campo.key, class: 'tool-input', maxlength: '40', autocomplete: 'off', placeholder: campo.placeholder });
            fields.extras[campo.key] = input;
            gridEl.appendChild(formField('campo-' + campo.key, campo.label, input));
        });

        gridEl.appendChild(formField('campo-qtd', 'Quantidade', fields.qtd, { required: true, hint: 'Use 0 para marcar a carta como faltante.' }));
        gridEl.appendChild(formField('campo-imagem', 'Link da imagem (opcional)', fields.imagem, { wide: true }));

        form.appendChild(h('p', { class: 'eyebrow', text: config.nome }));
        form.appendChild(formTitle);
        form.appendChild(gridEl);
        form.appendChild(h('div', { class: 'card-form-actions' }, [cancelButton, submitButton]));
        dialog.appendChild(form);

        document.body.appendChild(datalistColecoes);
        document.body.appendChild(datalistRaridades);
        document.body.appendChild(dialog);

        form.addEventListener('submit', onSubmit);
        cancelButton.addEventListener('click', function () { dialog.close(); });
        dialog.addEventListener('close', onDialogClose);
    }

    function checkImagem() {
        var value = fields.imagem.value.trim();
        fields.imagem.setCustomValidity(value && !/^https?:\/\//i.test(value) ? 'Use um link que comece com http:// ou https://' : '');
    }

    function openForm(card) {
        editingId = card ? card.id : null;
        savedId = null;
        formTitle.textContent = card ? 'Editar carta' : 'Adicionar carta';
        submitButton.textContent = card ? 'Salvar alterações' : 'Adicionar à pasta';

        fields.nome.value = card ? card.nome : '';
        fields.colecao.value = card ? card.colecao : (filters.colecao || '');
        fields.numero.value = card ? card.numero : '';
        fields.raridade.value = card ? card.raridade : (filters.raridade || '');
        fields.condicao.value = card ? card.condicao : '';
        fields.qtd.value = card ? String(card.qtd) : (filters.status === 'missing' ? '0' : '1');
        fields.imagem.value = card ? card.imagem : '';
        config.campos.forEach(function (campo) {
            fields.extras[campo.key].value = card && card.extras[campo.key] ? card.extras[campo.key] : '';
        });
        checkImagem();

        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
        fields.nome.focus();
        dialog.scrollTop = 0;
    }

    function onSubmit(event) {
        event.preventDefault();

        var extras = {};
        config.campos.forEach(function (campo) {
            extras[campo.key] = fields.extras[campo.key].value;
        });

        var data = store.sanitize({
            id: editingId || undefined,
            nome: fields.nome.value,
            colecao: fields.colecao.value,
            numero: fields.numero.value,
            raridade: fields.raridade.value,
            condicao: fields.condicao.value,
            qtd: fields.qtd.value,
            imagem: fields.imagem.value,
            extras: extras
        });
        if (!data) return;

        var index = -1;
        cards.forEach(function (card, i) {
            if (card.id === data.id) index = i;
        });
        if (index >= 0) {
            data.pagina = cards[index].pagina || pages[currentPage];
            cards[index] = data;
        } else {
            placeCardOnCurrentPage(data);
            cards.push(data);
        }

        if (!matches(data)) resetFilters();

        savedId = data.id;
        persist();
        if (findPageIndex(data) !== currentPage) currentPage = findPageIndex(data);
        render();
        announce(index >= 0 ? data.nome + ' atualizada.' : data.nome + ' adicionada à pasta.');
        dialog.close();
    }

    function onDialogClose() {
        form.reset();
        if (savedId) focusCard(savedId);
        else if (editingId) focusCard(editingId);
        else addButton.focus();
        editingId = null;
    }

    // ---------- Ações sobre as cartas ----------
    function persist() {
        rebalanceCards();
        warning.hidden = store.save(game, cards);
        store.savePages(game, pages);
        store.saveToDatabase(game, pages, cards);
    }

    function announce(text) {
        announcer.textContent = '';
        window.setTimeout(function () { announcer.textContent = text; }, 30);
    }

    function qtdLabel(n) {
        return n === 0 ? 'faltando' : plural(n, 'cópia', 'cópias');
    }

    function changeQty(id, delta, act) {
        var card = find(id);
        if (!card) return;

        var next = Math.max(0, Math.min(store.MAX_QTD, card.qtd + delta));
        if (next === card.qtd) return;

        card.qtd = next;
        pendingFocus = act ? { id: id, act: act } : null;
        persist();
        render();
        announce(card.nome + ': ' + qtdLabel(next) + '.');
    }

    function removeCard(id) {
        var card = find(id);
        if (!card) return;
        if (!window.confirm('Excluir "' + card.nome + '" da pasta? Esta ação não pode ser desfeita.')) return;

        cards = cards.filter(function (c) { return c.id !== id; });
        persist();
        render();
        announce(card.nome + ' excluída.');
    }

    window.addEventListener('colecionae:magic-add', function (event) {
        if (game !== 'magic' || !event.detail) return;

        var data = store.sanitize({
            nome: event.detail.nome,
            colecao: event.detail.colecao,
            numero: event.detail.numero,
            raridade: event.detail.raridade,
            condicao: '',
            qtd: 1,
            imagem: event.detail.imagem,
            extras: event.detail.extras
        });
        if (!data) return;

        var existing = null;
        cards.some(function (card) {
            if (norm(card.nome) === norm(data.nome) && norm(card.colecao) === norm(data.colecao) && card.numero === data.numero) {
                existing = card;
                return true;
            }
            return false;
        });

        if (existing) {
            existing.qtd = Math.min(store.MAX_QTD, existing.qtd + 1);
            data = existing;
        } else {
            placeCardOnCurrentPage(data);
            cards.push(data);
        }

        if (!matches(data)) resetFilters();
        persist();
        currentPage = findPageIndex(data);
        render();
        announce(existing ? data.nome + ': quantidade atualizada para ' + data.qtd + '.' : data.nome + ' adicionada à pasta.');
    });

    window.addEventListener('colecionae:pokemon-add', function (event) {
        if (game !== 'pokemon' || !event.detail) return;

        var data = store.sanitize({
            nome: event.detail.nome,
            colecao: event.detail.colecao,
            numero: event.detail.numero,
            raridade: event.detail.raridade,
            condicao: '',
            qtd: 1,
            imagem: event.detail.imagem,
            extras: event.detail.extras
        });
        if (!data) return;

        var existing = null;
        cards.some(function (card) {
            if (norm(card.nome) === norm(data.nome) && norm(card.colecao) === norm(data.colecao) && card.numero === data.numero) {
                existing = card;
                return true;
            }
            return false;
        });

        if (existing) {
            existing.qtd = Math.min(store.MAX_QTD, existing.qtd + 1);
            data = existing;
        } else {
            placeCardOnCurrentPage(data);
            cards.push(data);
        }

        if (!matches(data)) resetFilters();
        persist();
        currentPage = findPageIndex(data);
        render();
        announce(existing ? data.nome + ': quantidade atualizada para ' + data.qtd + '.' : data.nome + ' adicionada à pasta.');
    });

    function focusCard(id) {
        var target = null;
        Array.prototype.forEach.call(grid.querySelectorAll('[data-id]'), function (slot) {
            if (slot.dataset.id === id) target = slot.querySelector('.slot-open');
        });
        (target || addButton).focus();
    }

    var preview = window.CardPreview.create(game, {
        get: find,
        changeQty: function (id, delta) { changeQty(id, delta, null); },
        edit: function (id) {
            var card = find(id);
            preview.close({ restoreFocus: false });
            if (card) openForm(card);
        },
        remove: removeCard,
        focusCard: focusCard
    });

    // ---------- Renderização ----------
    function buildStepper(card) {
        var dec = h('button', { type: 'button', 'data-act': 'dec', 'aria-label': 'Diminuir quantidade de ' + card.nome, text: '\u2212' });
        var inc = h('button', { type: 'button', 'data-act': 'inc', 'aria-label': 'Aumentar quantidade de ' + card.nome, text: '+' });
        dec.disabled = card.qtd <= 0;
        inc.disabled = card.qtd >= store.MAX_QTD;
        dec.addEventListener('click', function () { changeQty(card.id, -1, 'dec'); });
        inc.addEventListener('click', function () { changeQty(card.id, 1, 'inc'); });

        var value = h('span', { class: 'qty-value', text: String(card.qtd) }, [
            h('span', { class: 'sr-only', text: ' ' + (card.qtd === 1 ? 'cópia' : 'cópias') })
        ]);
        return h('div', { class: 'slot-qty' }, [dec, value, inc]);
    }

    function buildSlot(card, number) {
        var missing = card.qtd === 0;
        var slot = h('article', { class: 'card-slot ' + (missing ? 'card-slot-missing' : 'card-slot-filled'), 'data-id': card.id });
        slot.appendChild(h('span', { class: 'slot-number', text: pad(number) }));
        if (missing) slot.appendChild(h('span', { class: 'slot-tag', text: 'Faltando' }));

        if (card.imagem) {
            var img = h('img', { class: 'slot-img', src: card.imagem, alt: '', loading: 'lazy' });
            var scrim = h('div', { class: 'slot-scrim' });
            img.addEventListener('error', function () {
                img.remove();
                scrim.remove();
                slot.classList.remove('card-slot-has-img');
            });
            slot.classList.add('card-slot-has-img');
            slot.appendChild(img);
            slot.appendChild(scrim);
        } else {
            slot.appendChild(h('div', { class: 'slot-art', text: card.nome, 'aria-hidden': 'true' }));
        }

        var open = h('button', { type: 'button', class: 'slot-open', 'data-act': 'open', 'aria-label': 'Ver detalhes de ' + card.nome + (missing ? ' (faltando)' : '') });
        open.addEventListener('click', function () { preview.open(card.id); });
        slot.appendChild(open);

        slot.appendChild(h('div', { class: 'slot-text' }, [
            h('h3', { text: card.nome }),
            h('p', { text: subtitle(card) })
        ]));
        slot.appendChild(buildStepper(card));
        return slot;
    }

    function buildEmptySlot(number) {
        var slot = h('button', { type: 'button', class: 'card-slot card-slot-empty', 'aria-label': 'Adicionar carta no espaço ' + pad(number) }, [
            h('span', { class: 'slot-number', text: pad(number) }),
            h('strong', { text: 'Espaço disponível' }),
            h('p', { text: 'Toque para adicionar uma carta.' })
        ]);
        slot.addEventListener('click', function () { openForm(null); });
        return slot;
    }

    function updateSummary(totalSlots, owned) {
        var values = document.querySelectorAll('.collection-summary strong');
        if (values.length === 3) {
            values[0].textContent = pad(totalSlots);
            values[1].textContent = pad(owned);
            values[2].textContent = Math.round((owned / totalSlots) * 100) + '%';
        }
        var count = document.querySelector('.binder-section .collection-count');
        if (count) count.textContent = pad(totalSlots) + ' espaços';
    }

    function restoreFocus() {
        if (!pendingFocus) return;
        var request = pendingFocus;
        pendingFocus = null;

        var slot = null;
        Array.prototype.forEach.call(grid.querySelectorAll('[data-id]'), function (el) {
            if (el.dataset.id === request.id) slot = el;
        });
        if (!slot) return;

        var target = slot.querySelector('[data-act="' + request.act + '"]');
        if (!target || target.disabled) target = slot.querySelector('.slot-open');
        if (target) target.focus();
    }

    function render() {
        // Opções dos filtros e sugestões do formulário vêm das cartas cadastradas.
        var colecoes = uniqueValues('colecao').sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
        var raridades = raridadeValues();
        if (filters.colecao && colecoes.indexOf(filters.colecao) === -1) filters.colecao = '';
        if (filters.raridade && raridades.indexOf(filters.raridade) === -1) filters.raridade = '';

        fillSelect(colecaoSelect, 'Todas as coleções', colecoes, filters.colecao);
        fillSelect(raridadeSelect, 'Todas as raridades', raridades, filters.raridade);
        fillDatalist(datalistColecoes, colecoes);
        fillDatalist(datalistRaridades, config.raridades.concat(raridades.filter(function (r) { return config.raridades.indexOf(r) === -1; })));

        Object.keys(statusButtons).forEach(function (key) {
            statusButtons[key].setAttribute('aria-pressed', String(filters.status === key));
        });

        var visible = cards.filter(matches);
        var totalSlots = Math.max(PER_PAGE, pages.length * PER_PAGE);
        var owned = cards.filter(function (c) { return c.qtd > 0; }).length;
        var active = filtersActive();

        if (pages.length < 1) pages.push('Página 01');
        var totalPages = pages.length;
        var pageName = pages[currentPage] || pages[0];

        if (currentPage >= totalPages) currentPage = totalPages - 1;
        if (currentPage < 0) currentPage = 0;

        pageName = pages[currentPage] || pages[0];
        pageNameInput.value = pageName;

        var start = currentPage * PER_PAGE;
        var pageCards = active
            ? visible.filter(function (card) { return card.pagina === pageName; })
            : cards.filter(function (card) { return card.pagina === pageName; });

        grid.textContent = '';
        pageCards.forEach(function (card) {
            var globalNumber = start + cards.filter(function (item) { return item.pagina === pageName; }).indexOf(card) + 1;
            grid.appendChild(buildSlot(card, globalNumber));
        });

        var showEmpty = !active;
        var emptyShown = 0;
        if (showEmpty) {
            var pageCardCount = pageCards.length;
            for (var position = pageCardCount + 1; position <= PER_PAGE; position++) {
                var slotNumber = start + position;
                grid.appendChild(buildEmptySlot(slotNumber));
                emptyShown++;
            }
        }

        if (!pageCards.length && !emptyShown) {
            grid.appendChild(h('p', { class: 'binder-empty', text: 'Nenhuma carta encontrada com esses filtros.' }));
        }

        pageStatus.textContent = 'Página ' + (currentPage + 1) + ' de ' + totalPages;
        prevPageButton.disabled = currentPage === 0;
        nextPageButton.disabled = currentPage >= totalPages - 1;
        pageNav.hidden = false;

        var binderTitle = document.getElementById('binder-title');
        if (binderTitle) {
            binderTitle.textContent = pageName;
            binderTitle.setAttribute('role', 'button');
            binderTitle.tabIndex = 0;
            binderTitle.title = 'Clique para renomear esta página';
            binderTitle.classList.add('binder-page-title-editable');

            var titleHost = binderTitle.parentElement;
            if (titleHost && !pageNameInput.parentElement) titleHost.appendChild(pageNameInput);

            binderTitle.onclick = function () {
                binderTitle.hidden = true;
                pageNameInput.value = pageName;
                pageNameInput.hidden = false;
                pageNameInput.focus();
                pageNameInput.select();
            };
            binderTitle.onkeydown = function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    binderTitle.click();
                }
            };
        }

        clearButton.hidden = !active;
        resultInfo.textContent = active
            ? 'Mostrando ' + visible.length + ' de ' + plural(cards.length, 'carta cadastrada', 'cartas cadastradas')
            : plural(cards.length, 'carta cadastrada', 'cartas cadastradas');

        updateSummary(totalSlots, owned);
        preview.refresh();
        restoreFocus();
    }

    var pageNav = h('nav', { class: 'binder-pagination', 'aria-label': 'Páginas da pasta' });
    pageNameInput.id = 'binder-page-name';
    var prevPageButton = h('button', { type: 'button', class: 'tool-btn', text: '← Página anterior' });
    var nextPageButton = h('button', { type: 'button', class: 'tool-btn', text: 'Próxima página →' });
    var pageStatus = h('span', { class: 'binder-page-status', 'aria-live': 'polite' });
    pageNav.appendChild(prevPageButton);
    pageNav.appendChild(pageStatus);
    pageNav.appendChild(addPageButton);
    pageNav.appendChild(nextPageButton);

    prevPageButton.addEventListener('click', function () {
        if (currentPage <= 0) return;
        currentPage--;
        render();
        grid.focus({ preventScroll: true });
    });
    nextPageButton.addEventListener('click', function () {
        currentPage++;
        render();
        grid.focus({ preventScroll: true });
    });

    var binderFrame = grid.closest('.binder-frame');
    if (binderFrame) binderFrame.insertAdjacentElement('afterend', pageNav);

    buildForm();
    render();

    store.loadFromDatabase(game, function (data) {
        if (!Array.isArray(data.cards) || !Array.isArray(data.pages)) return;
        cards = data.cards.map(store.sanitize).filter(Boolean);
        pages = data.pages.map(function (name, i) {
            var value = typeof name === 'string' ? name.trim().slice(0, 80) : '';
            return value || ('Página ' + String(i + 1).padStart(2, '0'));
        });
        if (!pages.length) pages = ['Página 01'];
        rebalanceCards();
        store.save(game, cards);
        store.savePages(game, pages);
        if (currentPage >= pages.length) currentPage = pages.length - 1;
        render();
    });
})();
