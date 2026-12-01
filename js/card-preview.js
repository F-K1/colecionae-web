(function () {
    'use strict';

    var slots = document.querySelectorAll('.card-slot-filled');
    var totalSlots = document.querySelectorAll('.card-slot');

    function updateSummary() {
        var summary = document.querySelector('.collection-summary');
        if (!summary || !totalSlots.length) return;

        var values = summary.querySelectorAll('strong');
        if (values.length !== 3) return;

        var filled = slots.length;
        var progress = Math.round((filled / totalSlots.length) * 100);
        values[0].textContent = String(totalSlots.length).padStart(2, '0');
        values[1].textContent = String(filled).padStart(2, '0');
        values[2].textContent = progress + '%';
    }

    updateSummary();
    if (!slots.length) return;

    var game = ['pokemon', 'magic', 'yugioh'].filter(function (g) {
        return document.body.classList.contains(g + '-collection');
    })[0] || 'pokemon';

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
                '<p class="card-preview-hint"></p>' +
            '</aside>' +
        '</div>';
    document.body.appendChild(overlay);

    var cardEl = overlay.querySelector('.card-preview-card');
    var closeButton = overlay.querySelector('.card-preview-close');
    var hint = overlay.querySelector('.card-preview-hint');
    hint.textContent = 'Clique ou toque fora da carta ou pressione Esc para fechar';

    function field(name) {
        return overlay.querySelector('[data-f="' + name + '"]');
    }

    function fill(slot) {
        var d = slot.dataset;
        var nome = d.nome || slot.querySelector('h3').textContent;

        cardEl.innerHTML = '';
        if (d.imagem) {
            var img = document.createElement('img');
            img.src = d.imagem;
            img.alt = 'Imagem da carta ' + nome;
            cardEl.appendChild(img);
        } else {
            var face = document.createElement('div');
            face.className = 'card-preview-face';
            var title = document.createElement('strong');
            title.textContent = nome;
            var collection = document.createElement('span');
            collection.textContent = d.colecao || '';
            face.appendChild(title);
            face.appendChild(collection);
            cardEl.appendChild(face);
        }

        field('nome').textContent = nome;
        field('colecao').textContent = d.colecao || '';

        var badge = field('raridade');
        badge.textContent = d.raridade || '';
        badge.hidden = !d.raridade;

        var lista = field('lista');
        lista.innerHTML = '';
        var rows = [];

        if (d.info) {
            d.info.split('|').forEach(function (pair) {
                var i = pair.indexOf(':');
                if (i > 0) rows.push([pair.slice(0, i).trim(), pair.slice(i + 1).trim()]);
            });
        }
        if (d.qtd) rows.push(['Quantidade', d.qtd + (d.qtd === '1' ? ' cópia' : ' cópias')]);

        rows.forEach(function (row) {
            var dt = document.createElement('dt');
            var dd = document.createElement('dd');
            dt.textContent = row[0];
            dd.textContent = row[1];
            lista.appendChild(dt);
            lista.appendChild(dd);
        });
    }

    var current = null;
    var previousOverflow = '';

    function open(slot) {
        current = slot;
        previousOverflow = document.body.style.overflow;
        fill(slot);
        overlay.classList.add('is-open');
        overlay.setAttribute('aria-hidden', 'false');
        overlay.setAttribute('aria-label', 'Pré-visualização da carta ' + (slot.dataset.nome || ''));
        slot.setAttribute('aria-expanded', 'true');
        document.body.style.overflow = 'hidden';
        closeButton.focus();
    }

    function close() {
        if (!current) return;

        var trigger = current;
        trigger.setAttribute('aria-expanded', 'false');
        current = null;
        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = previousOverflow;
        trigger.focus();
    }

    slots.forEach(function (slot) {
        slot.tabIndex = 0;
        slot.setAttribute('role', 'button');
        slot.setAttribute('aria-haspopup', 'dialog');
        slot.setAttribute('aria-expanded', 'false');

        slot.addEventListener('click', function () { open(slot); });
        slot.addEventListener('keydown', function (event) {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open(slot);
            }
        });
    });

    overlay.addEventListener('click', function (event) {
        if (event.target === overlay || event.target === closeButton) close();
    });

    closeButton.addEventListener('click', close);

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && current) close();

        if (event.key === 'Tab' && current) {
            event.preventDefault();
            closeButton.focus();
        }
    });
})();
