(function () {
    'use strict';

    var form = document.querySelector('[data-login-form]');
    var feedback = document.querySelector('[data-auth-feedback]');
    var title = document.getElementById('form-title');
    var description = document.getElementById('form-description');
    var nameField = document.querySelector('[data-name-field]');
    var submit = form.querySelector('button[type="submit"]');
    var toggle = document.querySelector('[data-auth-toggle]');
    var mode = 'login';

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

    function setMode(nextMode) {
        mode = nextMode;
        var signup = mode === 'signup';
        nameField.hidden = !signup;
        nameField.querySelector('input').required = signup;
        title.textContent = signup ? 'Crie sua conta' : 'Bem-vindo de volta';
        description.textContent = signup ? 'Cadastre seus dados para salvar suas coleções.' : 'Entre com seus dados para continuar.';
        submit.firstChild.textContent = signup ? 'Cadastrar ' : 'Entrar ';
        toggle.textContent = signup ? 'Já tem conta? Entrar' : 'Ainda não tem conta? Cadastrar';
        hideFeedback();
    }

    toggle.addEventListener('click', function () {
        setMode(mode === 'login' ? 'signup' : 'login');
    });

    form.addEventListener('submit', async function (event) {
        event.preventDefault();
        hideFeedback();
        if (!form.reportValidity()) return;

        submit.disabled = true;
        var body = {
            email: form.elements.email.value,
            password: form.elements.password.value
        };
        if (mode === 'signup') body.name = form.elements.name.value;

        try {
            var response = await fetch(ColecionaeApi.url(mode === 'signup' ? '/api/auth/signup' : '/api/auth/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: ColecionaeApi.credentials,
                body: JSON.stringify(body)
            });
            var data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
            showFeedback(mode === 'signup' ? 'Conta criada com sucesso!' : 'Login realizado com sucesso!', true);
            window.setTimeout(function () { window.location.href = '../index.html'; }, 500);
        } catch (error) {
            showFeedback(error.message, false);
        } finally {
            submit.disabled = false;
        }
    });

    setMode('login');
})();