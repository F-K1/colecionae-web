/* Página inicial: mostra o total de cartas salvas neste navegador. */
(function () {
    'use strict';

    var total = document.getElementById('total-cartas');
    if (!total || !window.Colecionae) return;
    total.textContent = String(window.Colecionae.totalCards()).padStart(2, '0');
})();
