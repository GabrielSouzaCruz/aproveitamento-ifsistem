'use strict';
/* Substitui js/sso.js nos testes de front: sem login e com a API simulada conforme ?cenario=. */
const configPronta = Promise.resolve({ authUrl: '', clientId: 'teste', portalUrl: '#' });
const ssoPronto = Promise.resolve({});
const CENARIO = new URLSearchParams(location.search).get('cenario');
const PROFESSOR = { id: 'p1', nome: 'Paulo Professor', cpf: '52998224725', matricula: '1234567' };
let chamadasBusca = 0;

function resposta(status, corpo) {
    return new Response(corpo === undefined ? '' : JSON.stringify(corpo), { status });
}

/** Busca que nunca responde, a nao ser que seja cancelada (como um auth parado). */
function pendurada(signal) {
    return new Promise((ok, falha) => {
        if (signal) signal.addEventListener('abort', () => falha(new DOMException('cancelada', 'AbortError')));
    });
}

const IfsistemSSO = {
    init() {},
    getToken: async () => 'token-simulado',
    usuario: () => ({ id: 's1', perfil: 'SERVIDOR', nome: 'Sara Secretaria', cpf: '52998224725' }),
    login() {},
    logout() {},
    async fetch(url, init = {}) {
        const u = new URL(url, location.origin);
        if (u.pathname === '/cursos') return resposta(200, [{ id: 'c1', nome: 'Sistemas', codigo: 'ADS', ativo: true }]);
        if (u.pathname === '/cursos/c1/coordenadores') return resposta(200, []);
        if (u.pathname === '/professores') {
            if (!u.searchParams.get('documento')) return resposta(200, []);
            chamadasBusca++;
            switch (CENARIO) {
                case 'achou': return resposta(200, [PROFESSOR]);
                case 'vazio': return resposta(200, []);
                case 'erro': return resposta(504, { mensagem: 'O IF Conect demorou para responder. Tente novamente.' });
                case 'duas': // a 1a busca fica pendurada; a 2a acha
                    return chamadasBusca === 1 ? pendurada(init.signal) : resposta(200, [PROFESSOR]);
                default: return resposta(500, {});
            }
        }
        return resposta(404, {});
    }
};
