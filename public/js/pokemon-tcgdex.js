/* Busca cartas Pokémon na API REST pública da TCGdex. */
(function () {
    'use strict';

    if (document.body.dataset.game !== 'pokemon') return;

    var API = 'https://api.tcgdex.net/v2/pt';
    var PAGE_SIZE = 20;
    var rarityLabels = {
        Common: 'Comum', Uncommon: 'Incomum', Rare: 'Rara',
        'Rare Holo': 'Rara Holo', 'Rare Holo EX': 'Rara Holo EX',
        'Rare Holo GX': 'Rara Holo GX', 'Rare Holo V': 'Rara Holo V',
        'Rare Holo VMAX': 'Rara Holo VMAX', 'Rare Holo VSTAR': 'Rara Holo VSTAR',
        'Ultra Rare': 'Ultra Rara', 'Secret Rare': 'Secreta Rara',
        Promo: 'Promo'
    };
    var detailCache = {};

    function imageUrl(card, quality) {
        var image = card.image || '';
        if (!image) return '';
        return image.replace(/\/$/, '') + '/' + (quality || 'low') + '.webp';
    }

    function rarityLabel(rarity) {
        return rarityLabels[rarity] || rarity || '';
    }

    function errorMessage(error, fallback) {
        if (error instanceof TypeError || /failed to fetch|networkerror/i.test(error.message || '')) {
            return 'Não foi possível acessar a TCGdex. Verifique a conexão, a política CORS da API ou o certificado HTTPS e tente novamente.';
        }
        return error.message || fallback;
    }

    function readResponse(response, fallback) {
        return response.json().catch(function () { return {}; }).then(function (data) {
            if (response.ok) return data;

            var detail = data.detail || data.details || '';

            if (response.status === 500) {
                var endpoint = data.endpoint || '/pt/cards';
                var serverMessage = 'A TCGdex retornou erro interno (500) em ' + endpoint + '. Tente novamente mais tarde.';
                if (detail) serverMessage += ' ' + detail;
                throw new Error(serverMessage);
            }

            if (String(data.type || '').indexOf('/errors/language-invalid') !== -1) {
                throw new Error(detail || 'O idioma informado não está disponível na TCGdex.');
            }

            var message = data.title || data.error || data.message || fallback;
            if (detail && detail !== message) message += ' ' + detail;
            if (data.status) message += ' (HTTP ' + data.status + ')';
            throw new Error(message);
        });
    }

    function stageLabel(stage) {
        var labels = { Basic: 'Básico', Stage1: 'Estágio 1', Stage2: 'Estágio 2' };
        return labels[stage] || stage || '';
    }

    function cardData(card, brief) {
        var types = card.types || [];
        var category = card.category === 'Trainer' ? (card.trainerType || 'Treinador')
            : card.category === 'Energy' ? (card.energyType || 'Energia') : '';
        if (category) types = types.concat([category]);

        return {
            nome: card.name || brief.name || '',
            colecao: card.set && card.set.name ? card.set.name : (card.set && card.set.id ? card.set.id : ''),
            numero: card.localId || brief.localId || '',
            raridade: rarityLabel(card.rarity),
            imagem: imageUrl(card, 'high') || imageUrl(brief, 'high'),
            extras: {
                tipo: types.join(', '),
                estagio: stageLabel(card.stage)
            }
        };
    }

    function getCard(brief, signal) {
        if (detailCache[brief.id]) return Promise.resolve(detailCache[brief.id]);
        return fetch(API + '/cards/' + encodeURIComponent(brief.id), { signal: signal })
            .then(function (response) { return readResponse(response, 'Não foi possível carregar os dados completos da carta.'); })
            .then(function (card) {
                detailCache[brief.id] = card;
                return card;
            });
    }

    function createSearch(input, container, options) {
        var timer = null;
        var controller = null;
        var page = 1;
        var query = '';
        var popover = document.createElement('div');
        popover.className = 'tcgdex-popover' + (options.inline ? ' tcgdex-inline-popover' : '');
        popover.id = options.id;
        popover.hidden = true;
        popover.setAttribute('role', 'region');
        popover.setAttribute('aria-label', 'Resultados do catálogo TCGdex');

        var status = document.createElement('p');
        status.className = 'tcgdex-status';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        var results = document.createElement('div');
        results.className = 'tcgdex-results';
        var pagination = document.createElement('div');
        pagination.className = 'tcgdex-pagination';
        popover.appendChild(status);
        popover.appendChild(results);
        popover.appendChild(pagination);
        container.appendChild(popover);

        input.setAttribute('aria-controls', popover.id);
        input.setAttribute('aria-expanded', 'false');

        function show() {
            popover.hidden = false;
            input.setAttribute('aria-expanded', 'true');
        }

        function hide() {
            popover.hidden = true;
            input.setAttribute('aria-expanded', 'false');
        }

        function cancel() {
            window.clearTimeout(timer);
            if (controller) controller.abort();
            controller = null;
        }

        function fetchPage(append) {
            if (controller) controller.abort();
            var requestController = new AbortController();
            controller = requestController;
            var params = 'name=' + encodeURIComponent(query)
                + '&pagination:page=' + page
                + '&pagination:itemsPerPage=' + PAGE_SIZE;
            status.textContent = 'Buscando no catálogo TCGdex…';
            if (!append) {
                results.textContent = '';
                pagination.textContent = '';
            } else if (pagination.firstChild) {
                pagination.firstChild.disabled = true;
            }

            fetch(API + '/cards?' + params, { signal: requestController.signal })
                .then(function (response) { return readResponse(response, 'Não foi possível consultar a TCGdex.'); })
                .then(function (cards) {
                    if (requestController.signal.aborted) return;
                    if (!Array.isArray(cards)) throw new Error('A resposta da TCGdex veio em um formato inesperado.');
                    cards.forEach(function (card) { results.appendChild(renderCard(card)); });
                    pagination.textContent = '';
                    if (cards.length === PAGE_SIZE) {
                        var more = document.createElement('button');
                        more.type = 'button';
                        more.className = 'tool-link tcgdex-more';
                        more.textContent = 'Carregar mais resultados';
                        more.addEventListener('click', function () {
                            page++;
                            fetchPage(true);
                        });
                        pagination.appendChild(more);
                    }
                    status.textContent = results.children.length
                        ? results.children.length + ' resultado(s) carregado(s).'
                        : 'Nenhuma carta encontrada. Tente outro nome.';
                })
                .catch(function (error) {
                    if (error.name === 'AbortError') return;
                    if (!append) results.textContent = '';
                    else if (pagination.firstChild) pagination.firstChild.disabled = false;
                    status.textContent = errorMessage(error, 'Não foi possível consultar a TCGdex.');
                });
        }

        function renderCard(brief) {
            var item = document.createElement('article');
            item.className = 'tcgdex-result';
            var art = document.createElement('div');
            art.className = 'tcgdex-result-art';
            var image = document.createElement('img');
            image.src = imageUrl(brief, 'low');
            image.alt = '';
            image.loading = 'lazy';
            image.addEventListener('error', function () { image.remove(); art.textContent = 'Sem imagem'; });
            art.appendChild(image);

            var details = document.createElement('div');
            details.className = 'tcgdex-result-details';
            var name = document.createElement('strong');
            name.textContent = brief.name || 'Carta Pokémon';
            var edition = document.createElement('span');
            edition.textContent = 'Nº ' + (brief.localId || '—') + ' · ' + brief.id;
            details.appendChild(name);
            details.appendChild(edition);

            var select = document.createElement('button');
            select.type = 'button';
            select.className = 'tool-btn tool-btn-primary tcgdex-add';
            select.textContent = options.buttonText;
            select.addEventListener('click', function () {
                select.disabled = true;
                select.textContent = 'Carregando…';
                getCard(brief, controller && controller.signal)
                    .then(function (card) {
                        var data = cardData(card, brief);
                        options.onSelect(card, data);
                        select.textContent = options.selectedText;
                        status.textContent = options.successMessage(data.nome);
                    })
                    .catch(function (error) {
                        if (error.name === 'AbortError') return;
                        select.disabled = false;
                        select.textContent = options.buttonText;
                        status.textContent = errorMessage(error, 'Não foi possível carregar essa carta.');
                    });
            });

            item.appendChild(art);
            item.appendChild(details);
            item.appendChild(select);
            return item;
        }

        input.addEventListener('input', function () {
            cancel();
            query = input.value.trim();
            page = 1;
            results.textContent = '';
            pagination.textContent = '';
            if (query.length < 2) {
                status.textContent = '';
                hide();
                return;
            }
            show();
            status.textContent = 'Buscando no catálogo TCGdex…';
            timer = window.setTimeout(function () { fetchPage(false); }, 350);
        });

        input.addEventListener('focus', function () {
            if (input.value.trim().length >= 2 && status.textContent) show();
        });
        input.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') hide();
        });
        document.addEventListener('click', function (event) {
            if (!container.contains(event.target)) hide();
        });

        return {
            reset: function () {
                cancel();
                input.value = '';
                results.textContent = '';
                pagination.textContent = '';
                status.textContent = '';
                hide();
            }
        };
    }

    var mainInput = document.getElementById('filtro-busca');
    var mainSearchField = mainInput && mainInput.closest('.tool-search');
    if (mainInput && mainSearchField) {
        mainInput.placeholder = 'Buscar carta pelo nome na coleção e na TCGdex…';
        mainInput.setAttribute('aria-label', 'Buscar carta pelo nome na coleção e no catálogo TCGdex');
        createSearch(mainInput, mainSearchField, {
            id: 'tcgdex-results-popover',
            buttonText: 'Adicionar',
            selectedText: 'Adicionada',
            successMessage: function (name) { return name + ' adicionada à pasta.'; },
            onSelect: function (card, data) {
                window.dispatchEvent(new CustomEvent('colecionae:pokemon-add', { detail: data }));
            }
        });
    }

    var dialog = document.querySelector('.card-form-dialog');
    var cardForm = dialog && dialog.querySelector('.card-form');
    var cardGrid = cardForm && cardForm.querySelector('.card-form-grid');
    if (!dialog || !cardForm || !cardGrid) return;

    var formSearch = document.createElement('div');
    formSearch.className = 'form-field tcgdex-form-search';
    var label = document.createElement('label');
    label.htmlFor = 'tcgdex-form-query';
    label.textContent = 'Buscar carta no catálogo TCGdex';
    var formInput = document.createElement('input');
    formInput.id = 'tcgdex-form-query';
    formInput.type = 'search';
    formInput.className = 'tool-input';
    formInput.placeholder = 'Ex.: Pikachu, Charizard…';
    formInput.autocomplete = 'off';
    formInput.setAttribute('aria-label', 'Buscar carta Pokémon no catálogo TCGdex');
    var hint = document.createElement('p');
    hint.className = 'form-hint';
    hint.textContent = 'Selecione uma impressão para preencher os dados do cadastro.';
    formSearch.appendChild(label);
    formSearch.appendChild(formInput);
    formSearch.appendChild(hint);
    cardForm.insertBefore(formSearch, cardGrid);

    var formController = createSearch(formInput, formSearch, {
        id: 'tcgdex-form-results',
        inline: true,
        buttonText: 'Usar esta carta',
        selectedText: 'Selecionada',
        successMessage: function (name) { return 'Dados de ' + name + ' preenchidos no cadastro.'; },
        onSelect: function (card, data) {
            var fieldValues = {
                'campo-nome': data.nome,
                'campo-colecao': data.colecao,
                'campo-numero': data.numero,
                'campo-raridade': data.raridade,
                'campo-tipo': data.extras.tipo,
                'campo-estagio': data.extras.estagio,
                'campo-imagem': data.imagem
            };
            Object.keys(fieldValues).forEach(function (id) {
                var field = cardForm.querySelector('#' + id);
                if (field) field.value = fieldValues[id];
            });
            var imageField = cardForm.querySelector('#campo-imagem');
            if (imageField) imageField.dispatchEvent(new Event('input', { bubbles: true }));
            var nameField = cardForm.querySelector('#campo-nome');
            if (nameField) nameField.focus();
        }
    });
    dialog.addEventListener('close', function () { formController.reset(); });
})();