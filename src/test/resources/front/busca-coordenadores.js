'use strict';
/* Dirige a tela #/coordenadores como um usuario e grava o que viu em <pre id="saida"> (lido pelo teste Java). */
(async () => {
    const dormir = ms => new Promise(r => setTimeout(r, ms));
    const esperar = async (cond, ms = 8000) => {
        const t = Date.now();
        while (!cond()) {
            if (Date.now() - t > ms) throw new Error('tempo esgotado esperando a tela');
            await dormir(20);
        }
    };
    const buscar = doc => {
        document.getElementById('busca-doc').value = doc;
        document.getElementById('form-busca-prof').requestSubmit();
    };
    const botao = () => document.querySelector('#form-busca-prof [type=submit]');
    const saida = {};
    try {
        await esperar(() => document.getElementById('busca-doc'));
        saida.carregandoSumiu = !document.querySelector('.carregando');
        buscar(CENARIO === 'duas' ? '111' : '52998224725');
        if (CENARIO === 'duas') {
            await esperar(() => botao().classList.contains('ocupado'));
            await dormir(100);
            buscar('222'); // cancela a 1a e vale a 2a
        }
        await esperar(() => document.getElementById('busca-resultado').textContent.trim() !== '');
        await dormir(100);
        saida.resultado = document.getElementById('busca-resultado').textContent.replace(/\s+/g, ' ').trim();
        saida.temBotaoVincular = !!document.querySelector('#busca-resultado [data-vincular]');
        saida.spinner = botao().classList.contains('ocupado') || botao().hasAttribute('aria-busy') || botao().disabled;
    } catch (e) {
        saida.falha = String(e && e.message || e);
        const b = botao();
        saida.spinner = !!b && (b.classList.contains('ocupado') || b.hasAttribute('aria-busy'));
    }
    const pre = document.createElement('pre');
    pre.id = 'saida';
    pre.textContent = JSON.stringify(saida);
    document.body.appendChild(pre);
})();
