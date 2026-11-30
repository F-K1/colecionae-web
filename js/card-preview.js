(function () {
    'use strict';

    var slots = document.querySelectorAll('.card-slot-filled');
    if (!slots.length) return;

    var game = ['pokemon', 'magic', 'yugioh'].filter(function (g) {
        return document.body.classList.contains(g + '-collection');
    })[0] || 'pokemon';

    //monta o overlay uma única vez
    var overlay = document.createElement('div');
    overlay.className = 'card-preview ' + game;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'false');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML =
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
    var hint = overlay.querySelector('.card-preview-hint');
    hint.textContent = 'Clique ou toque fora da carta para fechar';

    function field(name) { return overlay.querySelector('[data-f="' + name + '"]'); }

    function fill(slot) {
        var d = slot.dataset;
        var nome = d.nome || slot.querySelector('h3').textContent;

        // carta ampliada: imagem real se existir, senão uma "carta" desenhada
        cardEl.innerHTML = '';
        if (d.imagem) {
            var img = document.createElement('img');
            img.src = d.imagem;
            img.alt = nome;
            cardEl.appendChild(img);
        } else {
            var face = document.createElement('div');
            face.className = 'card-preview-face';
            var t = document.createElement('strong');
            t.textContent = nome;
            var s = document.createElement('span');
            s.textContent = d.colecao || '';
            face.appendChild(t);
            face.appendChild(s);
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
        rows.forEach(function (r) {
            var dt = document.createElement('dt');
            var dd = document.createElement('dd');
            dt.textContent = r[0];
            dd.textContent = r[1];
            lista.appendChild(dt);
            lista.appendChild(dd);
        });
    }

    //abrir / fechar
    var current = null;

    function open(slot) {
        current = slot;
        fill(slot);
        overlay.classList.add('is-open');
        overlay.setAttribute('aria-hidden', 'false');
        overlay.setAttribute('aria-label', 'Carta ' + (slot.dataset.nome || ''));
        slot.setAttribute('aria-expanded', 'true');
    }

    function close() {
        if (current) current.setAttribute('aria-expanded', 'false');
        current = null;
        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
    }

    slots.forEach(function (slot) {
        slot.tabIndex = 0;
        slot.setAttribute('role', 'button');
        slot.setAttribute('aria-haspopup', 'dialog');
        slot.setAttribute('aria-expanded', 'false');

        slot.addEventListener('click', function () { open(slot); });
        slot.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                open(slot);
            }
        });
    });

    // O overlay recebe o clique/toque para fechar a pré-visualização.
    overlay.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && current) close();
    });
})();
