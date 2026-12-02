(function () {
    'use strict';

    var form = document.querySelector('[data-login-form]');
    var feedback = document.querySelector('[data-auth-feedback]');

    function hideFeedback() {
        feedback.hidden = true;
        feedback.textContent = '';
        feedback.classList.remove('is-success');
    }

    function showFeedback(message, success) {
        feedback.textContent = message;
        feedback.hidden = false;
        feedback.classList.toggle('is-success', Boolean(success));
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        hideFeedback();

        if (!form.reportValidity()) return;

        showFeedback('Dados preenchidos corretamente.', true);
    });
})();