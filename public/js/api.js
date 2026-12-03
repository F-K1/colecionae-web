(function () {
    'use strict';

    var renderUrl = 'https://colecionae-web.onrender.com';
    var host = window.location.hostname;
    var sameOriginBackend = host === 'localhost' || host === '127.0.0.1' || host === '';

    function baseUrl() {
        var configured = window.COLECIONAE_API_URL;
        if (typeof configured === 'string' && configured.trim()) {
            return configured.trim().replace(/\/$/, '');
        }
        return sameOriginBackend ? '' : renderUrl;
    }

    window.ColecionaeApi = {
        url: function (path) {
            return baseUrl() + path;
        },
        credentials: 'include'
    };
})();
