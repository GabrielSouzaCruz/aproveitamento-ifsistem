'use strict';

/* Link "← Portal IFSISTEM": a URL vem de GET /config (PORTAL_URL), lido uma vez so em js/sso.js (configPronta).
 * Sem URL configurada, fica escondido. */
(function () {
    const link = document.querySelector('.voltar-portal');
    if (!link) return;
    configPronta.then(c => {
        const url = ((c && c.portalUrl) || '').trim();
        if (url && url !== '#') { link.href = url; link.hidden = false; }
    }).catch(() => { /* mantem escondido */ });
})();
