/* Busca no Scryfall pelo campo principal e pelo formulário da página Magic. */
(function () {
    'use strict';

    if (document.body.dataset.game !== 'magic') return;

    var API = 'https://api.scryfall.com/cards/search';

    function imageFor(card) {
        if (card.image_uris) return card.image_uris.normal || card.image_uris.large || '';
        if (card.card_faces && card.card_faces[0] && card.card_faces[0].image_uris) {
            return card.card_faces[0].image_uris.normal || card.card_faces[0].image_uris.large || '';
        }
        return '';
    }

    function rarityLabel(card) {
        var labels = { common: 'Comum', uncommon: 'Incomum', rare: 'Rara', mythic: 'Mítica' };
        return labels[card.rarity] || card.rarity || '';
    }

    function colorsLabel(card) {
        var labels = { W: 'Branco', U: 'Azul', B: 'Preto', R: 'Vermelho', G: 'Verde' };
        var colors = card.colors || card.color_identity || [];
        if (!colors.length) return card.type_line && card.type_line.indexOf('Land') !== -1 ? 'Incolor' : '';
        return colors.map(function (color) { return labels[color] || color; }).join(', ');
    }

    function searchQuery(query) {
        // Por padrão, busca impressões em português e inglês; lang: explícito continua respeitado.
        if (/\blang(?:uage)?\s*:/i.test(query)) return query;
        return '(' + query + ') (lang:pt or lang:en)';
    }

    function displayName(card) {
        return card.printed_name || card.name;
    }

    function displayType(card) {
        return card.printed_type_line || card.type_line || '';
    }

    function createSearch(input, container, options) {
        var timer = null;
        var controller = null;
        var nextPage = null;
        var popover = document.createElement('div');
        popover.className = 'scryfall-popover' + (options.inline ? ' scryfall-inline-popover' : '');
        popover.id = options.id;
        popover.hidden = true;
        popover.setAttribute('role', 'region');
        popover.setAttribute('aria-label', 'Resultados do catálogo Scryfall');

        var status = document.createElement('p');
        status.className = 'scryfall-status';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        var results = document.createElement('div');
        results.className = 'scryfall-results';
        var pagination = document.createElement('div');
        pagination.className = 'scryfall-pagination';
        popover.appendChild(status);
        popover.appendChild(results);
        popover.appendChild(pagination);
        container.appendChild(popover);

        input.setAttribute('aria-controls', popover.id);
        input.setAttribute('aria-expanded', 'false');

        function showPopover() {
            popover.hidden = false;
            input.setAttribute('aria-expanded', 'true');
        }

        function hidePopover() {
            popover.hidden = true;
            input.setAttribute('aria-expanded', 'false');
        }

        function cancelPendingSearch() {
            window.clearTimeout(timer);
            if (controller) controller.abort();
            controller = null;
        }

        function renderCard(card) {
            var imageUrl = imageFor(card);
            var item = document.createElement('article');
            item.className = 'scryfall-result';

            var art = document.createElement('div');
            art.className = 'scryfall-result-art';
            if (imageUrl) {
                var image = document.createElement('img');
                image.src = imageUrl;
                image.alt = '';
                image.loading = 'lazy';
                image.addEventListener('error', function () { image.remove(); });
                art.appendChild(image);
            } else {
                art.textContent = 'Sem imagem';
            }

            var setName = card.set_name || card.set || '';
            var collectorNumber = card.collector_number || '';
            var details = document.createElement('div');
            details.className = 'scryfall-result-details';
            var name = document.createElement('strong');
            name.textContent = displayName(card);
            var edition = document.createElement('span');
            edition.textContent = [setName, collectorNumber ? 'Nº ' + collectorNumber : ''].filter(Boolean).join(' · ');
            var type = document.createElement('span');
            type.textContent = [rarityLabel(card), displayType(card)].filter(Boolean).join(' · ');
            details.appendChild(name);
            details.appendChild(edition);
            details.appendChild(type);

            var select = document.createElement('button');
            select.type = 'button';
            select.className = 'tool-btn tool-btn-primary scryfall-add';
            select.textContent = options.buttonText;
            select.addEventListener('click', function () {
                options.onSelect(card, {
                    nome: displayName(card),
                    colecao: setName,
                    numero: collectorNumber,
                    raridade: rarityLabel(card),
                    imagem: imageUrl,
                    extras: {
                        tipo: displayType(card),
                        cor: colorsLabel(card),
                        custo: card.mana_cost || ''
                    }
                });
                select.textContent = options.selectedText;
                select.disabled = true;
                status.textContent = options.successMessage(displayName(card));
                if (options.closeOnSelect) hidePopover();
            });

            item.appendChild(art);
            item.appendChild(details);
            item.appendChild(select);
            return item;
        }

        function renderPagination(data) {
            pagination.textContent = '';
            nextPage = data.has_more ? data.next_page : null;
            if (!nextPage) return;

            var more = document.createElement('button');
            more.type = 'button';
            more.className = 'tool-link scryfall-more';
            more.textContent = 'Carregar mais resultados';
            more.addEventListener('click', function () {
                if (nextPage) fetchCards(nextPage, true);
            });
            pagination.appendChild(more);
        }

        function fetchCards(url, append) {
            if (controller) controller.abort();
            var requestController = new AbortController();
            controller = requestController;
            showPopover();
            status.textContent = 'Buscando no Scryfall…';
            if (!append) {
                results.textContent = '';
                pagination.textContent = '';
            } else if (pagination.firstChild) {
                pagination.firstChild.disabled = true;
            }

            fetch(url, { signal: requestController.signal, headers: { Accept: 'application/json' } })
                .then(function (response) {
                    return response.json().then(function (data) {
                        if (response.status === 404 && data.object === 'error') {
                            return { data: [], has_more: false, total_cards: 0 };
                        }
                        if (!response.ok) throw new Error(data.details || 'Não foi possível consultar o Scryfall.');
                        return data;
                    });
                })
                .then(function (data) {
                    if (requestController.signal.aborted) return;
                    (data.data || []).forEach(function (card) { results.appendChild(renderCard(card)); });
                    renderPagination(data);
                    status.textContent = data.total_cards
                        ? data.total_cards + ' impressão(ões) encontrada(s).'
                        : 'Nenhuma carta encontrada no Scryfall.';
                })
                .catch(function (error) {
                    if (error.name === 'AbortError') return;
                    if (!append) results.textContent = '';
                    else if (pagination.firstChild) pagination.firstChild.disabled = false;
                    status.textContent = error.message || 'Falha ao conectar ao Scryfall. Verifique sua conexão.';
                });
        }

        input.addEventListener('input', function () {
            cancelPendingSearch();
            var query = input.value.trim();
            if (query.length < 2) {
                results.textContent = '';
                pagination.textContent = '';
                status.textContent = '';
                hidePopover();
                return;
            }

            showPopover();
            results.textContent = '';
            pagination.textContent = '';
            status.textContent = 'Buscando no Scryfall…';
            timer = window.setTimeout(function () {
                var params = new URLSearchParams({
                    q: searchQuery(query),
                    unique: 'prints',
                    order: 'name',
                    include_multilingual: 'true'
                });
                fetchCards(API + '?' + params.toString(), false);
            }, 400);
        });

        input.addEventListener('focus', function () {
            if (input.value.trim().length >= 2 && status.textContent) showPopover();
        });

        input.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') hidePopover();
        });

        document.addEventListener('click', function (event) {
            if (!container.contains(event.target)) hidePopover();
        });

        return {
            reset: function () {
                cancelPendingSearch();
                input.value = '';
                results.textContent = '';
                pagination.textContent = '';
                status.textContent = '';
                hidePopover();
            }
        };
    }

    var mainInput = document.getElementById('filtro-busca');
    var mainSearchField = mainInput && mainInput.closest('.tool-search');
    if (mainInput && mainSearchField) {
        mainInput.placeholder = 'Buscar carta em português ou inglês…';
        mainInput.setAttribute('aria-label', 'Buscar carta pelo nome na coleção e no Scryfall');
        createSearch(mainInput, mainSearchField, {
            id: 'scryfall-results-popover',
            buttonText: 'Adicionar',
            selectedText: 'Adicionada',
            closeOnSelect: false,
            successMessage: function (name) { return name + ' adicionada à pasta.'; },
            onSelect: function (card, data) {
                window.dispatchEvent(new CustomEvent('colecionae:magic-add', { detail: data }));
            }
        });

        var clearButton = document.querySelector('#collection-tools .tool-link');
        if (clearButton) clearButton.addEventListener('click', function () {
            mainInput.dispatchEvent(new Event('input', { bubbles: true }));
        });
    }

    var dialog = document.querySelector('.card-form-dialog');
    var cardForm = dialog && dialog.querySelector('.card-form');
    var formTitle = cardForm && cardForm.querySelector('#card-form-title');
    var cardGrid = cardForm && cardForm.querySelector('.card-form-grid');
    if (!dialog || !cardForm || !formTitle || !cardGrid) return;

    var formSearch = document.createElement('div');
    formSearch.className = 'form-field scryfall-form-search';
    var formSearchLabel = document.createElement('label');
    formSearchLabel.htmlFor = 'scryfall-form-query';
    formSearchLabel.textContent = 'Buscar carta no Scryfall';
    var formSearchInput = document.createElement('input');
    formSearchInput.id = 'scryfall-form-query';
    formSearchInput.type = 'search';
    formSearchInput.className = 'tool-input';
    formSearchInput.placeholder = 'Ex.: Raio, Lightning Bolt, t:dragon, set:mh3';
    formSearchInput.autocomplete = 'off';
    formSearchInput.setAttribute('aria-label', 'Buscar carta no catálogo Scryfall');
    var formSearchHint = document.createElement('p');
    formSearchHint.className = 'form-hint';
    formSearchHint.textContent = 'Selecione uma impressão para preencher os dados da carta.';
    formSearch.appendChild(formSearchLabel);
    formSearch.appendChild(formSearchInput);
    formSearch.appendChild(formSearchHint);
    cardForm.insertBefore(formSearch, cardGrid);

    var formSearchController = createSearch(formSearchInput, formSearch, {
        id: 'scryfall-form-results',
        inline: true,
        buttonText: 'Usar esta carta',
        selectedText: 'Selecionada',
        closeOnSelect: true,
        successMessage: function (name) { return 'Dados de ' + name + ' preenchidos no cadastro.'; },
        onSelect: function (card, data) {
            var fieldValues = {
                'campo-nome': data.nome,
                'campo-colecao': data.colecao,
                'campo-numero': data.numero,
                'campo-raridade': data.raridade,
                'campo-tipo': data.extras.tipo,
                'campo-cor': data.extras.cor,
                'campo-custo': data.extras.custo,
                'campo-imagem': data.imagem
            };
            Object.keys(fieldValues).forEach(function (id) {
                var field = cardForm.querySelector('#' + id);
                if (field) field.value = fieldValues[id];
            });
            var imageField = cardForm.querySelector('#campo-imagem');
            if (imageField) imageField.dispatchEvent(new Event('input', { bubbles: true }));
            var conditionField = cardForm.querySelector('#campo-condicao');
            if (conditionField) conditionField.focus();
        }
    });

    dialog.addEventListener('close', function () { formSearchController.reset(); });
})();