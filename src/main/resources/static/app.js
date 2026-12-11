'use strict';

/* Tela de demonstracao do fluxo de aproveitamento (padrao visual IF Conect). JS puro, sem build.
 * Autenticacao: login unico do ifsistem-auth (IfsistemSSO, ver js/sso.js). O JWT fica no sessionStorage,
 * e enviado como Authorization: Bearer por IfsistemSSO.fetch. Um 401 leva de volta ao login do auth. */

const API = '/aproveitamentos';

/** Rotulos por perfil (o usuario em si vem do login). */
const PERFIS = {
    ALUNO: { papel: 'Aluno', chip: 'Aluno', area: 'Área do estudante' },
    SERVIDOR: { papel: 'Secretaria', chip: 'Servidor', area: 'Área da secretaria' },
    ADMINISTRADOR: { papel: 'Administrador', chip: 'Administrador', area: 'Área da secretaria' },
    PROFESSOR: { papel: 'Coordenador', chip: 'Professor', area: 'Área da coordenação' }
};

/** Acoes por perfil e status de origem (espelha as classes de transicao do backend). */
const ACOES = [
    { acao: 'enviar', rotulo: 'Enviar solicitação', perfil: 'ALUNO', origens: ['RASCUNHO'] },
    { acao: 'reenviar', rotulo: 'Reenviar', perfil: 'ALUNO', origens: ['PENDENTE'] },
    { acao: 'conferir', rotulo: 'Conferir documentação', perfil: 'SERVIDOR', origens: ['ENVIADA'] },
    { acao: 'concluir-pre-diagnostico', rotulo: 'Concluir pré-diagnóstico', perfil: 'SERVIDOR', origens: ['CONFERENCIA'] },
    { acao: 'devolver-pendencia', rotulo: 'Devolver com pendência', perfil: 'SERVIDOR', origens: ['CONFERENCIA', 'ANALISE'], perigo: true },
    { acao: 'registrar', rotulo: 'Registrar no histórico', perfil: 'SERVIDOR', origens: ['DEFERIDA', 'INDEFERIDA'] },
    { acao: 'analisar', rotulo: 'Concluir análise', perfil: 'PROFESSOR', origens: ['ANALISE'] },
    { acao: 'deferir', rotulo: 'Deferir', perfil: 'PROFESSOR', origens: ['DECISAO'] },
    { acao: 'indeferir', rotulo: 'Indeferir', perfil: 'PROFESSOR', origens: ['DECISAO'], perigo: true }
];

const STATUS_ROTULO = {
    RASCUNHO: 'Rascunho', ENVIADA: 'Enviada', CONFERENCIA: 'Em conferência', PENDENTE: 'Pendente',
    PRE_DIAGNOSTICO: 'Pré-diagnóstico', ANALISE: 'Em análise', DECISAO: 'Aguardando decisão',
    DEFERIDA: 'Deferida', INDEFERIDA: 'Indeferida', REGISTRADA: 'Registrada'
};

const STATUS_FINAIS = ['DEFERIDA', 'INDEFERIDA', 'REGISTRADA'];

const RECOMENDACAO_ROTULO = {
    SUGERE_DEFERIR: 'Sugere deferir', SUGERE_INDEFERIR: 'Sugere indeferir', INCONCLUSIVO: 'Inconclusivo'
};

const STATUS_ANEXO_EDITAVEL = ['RASCUNHO', 'PENDENTE'];

const ICONES = {
    lista: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    mais: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    seta: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    voltar: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    ia: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/></svg>',
    regerar: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>'
};

ICONES.livro = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>';
ICONES.pessoas = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/></svg>';
ICONES.chave = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3"/></svg>';

/** Menu por perfil, em secoes (mesmos titulos do menu do ifsistem-auth): `chave` casa com a chave da rota ativa (ver ROTAS). */
const MENUS = {
    ALUNO: [
        { titulo: 'Aproveitamento', itens: [
            { chave: 'inicio', href: '#/', rotulo: 'Minhas solicitações', icone: ICONES.lista },
            { chave: 'nova', href: '#/nova', rotulo: 'Nova solicitação', icone: ICONES.mais }
        ] }
    ],
    SERVIDOR: [
        { titulo: 'Aproveitamento', itens: [
            { chave: 'inicio', href: '#/', rotulo: 'Fila de solicitações', icone: ICONES.lista },
            { chave: 'cursos', href: '#/cursos', rotulo: 'Cursos e disciplinas', icone: ICONES.livro },
            { chave: 'coordenadores', href: '#/coordenadores', rotulo: 'Coordenadores', icone: ICONES.chave }
        ] },
        // Tela interna (js/usuarios.js); os dados vem direto da API /usuarios do ifsistem-auth.
        { titulo: 'Área da secretaria', itens: [
            { chave: 'usuarios', href: '#/usuarios', rotulo: 'Usuários', icone: ICONES.pessoas }
        ] }
    ],
    ADMINISTRADOR: [
        { titulo: 'Área da secretaria', itens: [
            { chave: 'usuarios', href: '#/usuarios', rotulo: 'Usuários', icone: ICONES.pessoas }
        ] }
    ],
    PROFESSOR: [
        { titulo: 'Aproveitamento', itens: [
            { chave: 'inicio', href: '#/', rotulo: 'Para analisar', icone: ICONES.lista }
        ] }
    ]
};

const app = document.getElementById('app');
let pollingParecer = null;
const RECOMENDACAO_TOM = { SUGERE_DEFERIR: 'deferir', SUGERE_INDEFERIR: 'indeferir', INCONCLUSIVO: 'inconclusivo' };
let pollingAnexos = null;

/** Cancela as leituras (GET) da tela anterior quando a tela muda; escritas nunca sao canceladas. */
let controleTela = new AbortController();

/** Controlador que tambem e cancelado quando a tela muda (ex.: busca de um filtro, que cancela a anterior). */
function controleDaTela() {
    const c = new AbortController();
    controleTela.signal.addEventListener('abort', () => c.abort(), { once: true });
    return c;
}

/** Cancelamento por AbortController: nao e erro para o usuario e nunca leva ao login. */
function cancelado(e) {
    return !!e && e.name === 'AbortError';
}

// ---------- Cache em memoria (vale enquanto a pagina estiver aberta) ----------

/* Cursos e disciplinas mudam pouco: lidos uma vez e reaproveitados entre as telas. A tela que os altera
 * (js/secretaria.js) atualiza o cache com a resposta da API. As cargas nao sao canceladas na troca de tela,
 * porque outra tela pode estar esperando a mesma promessa. */
const cache = { cursos: null, disciplinas: new Map() };

function cursosEmCache() {
    if (!cache.cursos)
        cache.cursos = http('/cursos', { signal: null }).catch(e => { cache.cursos = null; throw e; });
    return cache.cursos;
}

function disciplinasEmCache(cursoId) {
    if (!cache.disciplinas.has(cursoId))
        cache.disciplinas.set(cursoId, http(`/cursos/${cursoId}/disciplinas`, { signal: null })
            .catch(e => { cache.disciplinas.delete(cursoId); throw e; }));
    return cache.disciplinas.get(cursoId);
}

// ---------- Sessao ----------

/** Usuario do token (id, cpf, nome, perfil) com os rotulos do perfil; null sem sessao. */
function usuarioAtual() {
    let u = null;
    try { u = IfsistemSSO.usuario(); } catch (e) { /* token ilegivel: trata como sem sessao */ }
    if (!u) return null;
    const p = PERFIS[u.perfil] || { papel: u.perfil, chip: u.perfil, area: '' };
    return Object.assign({}, u, p, { primeiroNome: (u.nome || '').split(' ')[0] });
}

/** Logout do auth (revoga o refresh token, encerra a sessao de la e volta para a raiz). */
function sair() {
    return IfsistemSSO.logout();
}

// ---------- HTTP ----------

class ErroApi extends Error {
    constructor(status, mensagem, corpo) {
        super(mensagem);
        this.status = status;
        this.corpo = corpo || null;
    }
}

/** Mensagens amigaveis por status; `ctx` refina o texto (acao, catalogo, coordenador, usuario, solicitacao). */
function mensagemAmigavel(status, ctx) {
    const perfil = (usuarioAtual() || {}).perfil;
    switch (status) {
        case 400: return 'Dados inválidos. Confira os campos e tente novamente.';
        case 401: return 'Sessão expirada. Entre novamente.';
        case 403: return ctx === 'acao'
            ? (perfil === 'PROFESSOR'
                ? 'Você não coordena o curso desta solicitação, então não pode executar esta ação.'
                : 'Você não tem permissão para esta ação com o seu perfil.')
            : 'Acesso negado para o seu perfil.';
        case 404: return 'Registro não encontrado. Ele pode ter sido removido.';
        case 409:
            if (ctx === 'acao') return 'Esta ação não é permitida no status atual da solicitação. A tela foi atualizada.';
            if (ctx === 'catalogo') return 'Já existe um registro com este código.';
            if (ctx === 'coordenador') return 'Este professor já coordena o curso.';
            return 'Operação não permitida no status atual da solicitação.';
        case 413: return 'Arquivo maior que o limite de 5 MB.';
        case 415: return 'Apenas arquivos PDF são aceitos.';
        case 422: return ctx === 'coordenador'
            ? 'Só é possível vincular um professor ativo que já tenha entrado no sistema.'
            : 'A disciplina destino não existe mais ou foi inativada. Escolha outra.';
        default: return 'Não foi possível concluir a operação (erro ' + status + ').';
    }
}

const MSG_SEM_CONEXAO = 'Sem conexão, tente novamente.';

/**
 * Chamada autenticada a qualquer endpoint. So um 401 de verdade (ou a falta de sessao) leva ao login;
 * um cancelamento (AbortError) e repassado como esta e uma falha de rede vira "Sem conexao".
 * GETs usam o sinal da tela atual (cancelados ao trocar de tela); `signal` nas opcoes substitui (null = nunca).
 */
async function http(caminho, opcoes = {}) {
    const metodo = opcoes.method || 'GET';
    const headers = Object.assign({}, opcoes.headers || {});
    let corpo = opcoes.body;
    if (opcoes.json !== undefined) {
        headers['Content-Type'] = 'application/json';
        corpo = JSON.stringify(opcoes.json);
    }
    const signal = 'signal' in opcoes ? (opcoes.signal || undefined)
        : (metodo === 'GET' ? controleTela.signal : undefined);
    let resp;
    try {
        resp = await IfsistemSSO.fetch(caminho, { method: metodo, headers, body: corpo, signal });
    } catch (e) {
        if (cancelado(e)) throw e;
        if (e && e.message === 'Não autenticado.') { // sem sessao, ou renovacao recusada pelo auth
            entrar();
            throw new ErroApi(401, mensagemAmigavel(401));
        }
        throw new ErroApi(0, MSG_SEM_CONEXAO);
    }
    if (!resp.ok) {
        if (resp.status === 401) { entrar(); throw new ErroApi(401, mensagemAmigavel(401)); }
        const corpoErro = await resp.json().catch(() => null);
        // `msgServidor`: a mensagem do backend ({mensagem}) vale mais que o texto generico do status.
        const doServidor = opcoes.msgServidor && corpoErro && typeof corpoErro.mensagem === 'string' && corpoErro.mensagem;
        throw new ErroApi(resp.status, doServidor || mensagemAmigavel(resp.status, opcoes.ctx || (opcoes.acao ? 'acao' : undefined)), corpoErro);
    }
    if (opcoes.blob) return resp.blob();
    const texto = await resp.text();
    return texto ? JSON.parse(texto) : null;
}

/** Atalho para /aproveitamentos. */
const api = (caminho, opcoes) => http(API + caminho, opcoes);

// ---------- Utilitarios de UI ----------

function esc(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** HTML montado num DocumentFragment (via <template>), para inserir de uma vez so. */
function fragmento(html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content;
}

/** Troca o conteudo de `el` de uma vez (um so reflow). */
function preencher(el, html) {
    el.replaceChildren(fragmento(html));
}

/** Troca o proprio elemento (ex.: um card) pelo HTML novo e devolve o elemento novo. */
function substituir(el, html) {
    const novo = fragmento(html);
    const primeiro = novo.firstElementChild;
    el.replaceWith(novo);
    return primeiro;
}

/** Botao ocupado durante a acao: desabilitado (evita clique duplo) e com spinner. */
function ocupar(botao, ocupado = true) {
    if (!botao) return;
    botao.disabled = ocupado;
    botao.classList.toggle('ocupado', ocupado);
    if (ocupado) botao.setAttribute('aria-busy', 'true');
    else botao.removeAttribute('aria-busy');
}

function data(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function statusBadge(status) {
    return `<span class="status st-${esc(status)}">${esc(STATUS_ROTULO[status] || status)}</span>`;
}

function nomeUsuario(id) {
    if (!id) return 'Sistema';
    const u = usuarioAtual();
    return u && u.id === id ? `${u.nome} (${u.papel})` : 'Equipe do IF Sul de Minas';
}

function iniciais(nome) {
    const partes = nome.split(' ');
    return (partes[0][0] + (partes[1] ? partes[1][0] : '')).toUpperCase();
}

function tamanho(bytes) {
    if (bytes == null) return '';
    if (bytes < 1024) return bytes + ' B';
    return bytes < 1024 * 1024 ? (bytes / 1024).toFixed(0) + ' KB' : (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function acoesDisponiveis(perfil, status) {
    return ACOES.filter(a => a.perfil === perfil && a.origens.includes(status));
}

/** Fila "Aguardando minha ação": só quem tem ação possível agora; estados finais nunca entram. */
function aguardaAcao(u, s) {
    if (STATUS_FINAIS.includes(s.status)) return false;
    if (u.perfil === 'PROFESSOR' && s.podeDecidir === false) return false;
    return acoesDisponiveis(u.perfil, s.status).length > 0;
}

const aviso = document.getElementById('aviso');
let avisoTimer = null;

function mostrarAviso(mensagem, ok = false) {
    clearTimeout(avisoTimer);
    aviso.className = 'aviso' + (ok ? ' ok' : '');
    aviso.innerHTML = `<span>${esc(mensagem)}</span><button type="button" aria-label="Fechar">×</button>`;
    aviso.hidden = false;
    aviso.querySelector('button').onclick = esconderAviso;
    avisoTimer = setTimeout(esconderAviso, ok ? 4000 : 8000);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function esconderAviso() {
    aviso.hidden = true;
}

function erro(e) {
    if (cancelado(e)) return; // troca de tela ou de filtro: nada a avisar
    mostrarAviso(e instanceof ErroApi ? e.message : 'Falha de comunicação com o servidor.');
}

// ---------- Moldura (menu lateral e barra do topo) ----------

/** Usuario (id e perfil) cuja moldura ja foi desenhada: o menu e desenhado uma vez so. */
let molduraDe = null;

function montarMoldura(u, chaveRota) {
    document.body.classList.toggle('sem-sessao', !u);
    if (!u) { molduraDe = null; return; }
    const dono = u.id + '|' + u.perfil;
    if (molduraDe !== dono) {
        molduraDe = dono;
        document.getElementById('usuario-nome').textContent = u.nome;
        document.getElementById('usuario-papel').textContent = u.chip;
        document.getElementById('usuario-iniciais').textContent = iniciais(u.nome);
        document.getElementById('hoje').textContent = new Date().toLocaleDateString('pt-BR',
            { day: 'numeric', month: 'long', year: 'numeric' }) + ' • ' +
            new Date().toLocaleDateString('pt-BR', { weekday: 'long' });

        const secoes = MENUS[u.perfil] || MENUS.ALUNO;
        preencher(document.getElementById('menus'), secoes.map(secao => `<div class="menu-secao">
                <p class="area">${esc(secao.titulo)}</p>
                <nav class="menu" aria-label="${esc(secao.titulo)}">${secao.itens.map(i => {
                    const href = typeof i.href === 'function' ? i.href() : i.href;
                    return `<a href="${esc(href)}" data-chave="${esc(i.chave)}">${i.icone}<span>${esc(i.rotulo)}</span></a>`;
                }).join('')}</nav>
            </div>`).join(''));
    }
    marcarMenuAtivo(chaveRota);
}

/** So troca o item ativo do menu (sem redesenhar). */
function marcarMenuAtivo(chaveRota) {
    document.querySelectorAll('#menus .menu a').forEach(a => {
        const ativo = a.dataset.chave === chaveRota;
        a.classList.toggle('ativo', ativo);
        if (ativo) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
    });
}

function titulo(texto) {
    document.title = texto + ' · IF Conect';
}

/** Hero verde-claro do topo de cada tela: rotulo "MES DE ANO", titulo, subtitulo de uma linha e chip do perfil. */
function hero(tituloTela, subtitulo) {
    const u = usuarioAtual();
    const agora = new Date();
    const mes = agora.toLocaleDateString('pt-BR', { month: 'long' });
    return `
        <header class="hero">
            <div>
                <p class="hero-rotulo">${esc(mes)} de ${agora.getFullYear()}</p>
                <h1>${esc(tituloTela)}</h1>
                <p class="hero-sub">${esc(subtitulo)}</p>
            </div>
            ${u ? `<span class="chip-perfil">${esc(u.chip)}</span>` : ''}
        </header>`;
}

// ---------- Roteamento ----------

const UUID_RE = '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';

/** Rotas por hash. As telas especificas de cada perfil ficam em js/aluno.js, js/secretaria.js e js/professor.js. */
const ROTAS = [
    { re: new RegExp('^/s/' + UUID_RE + '$', 'i'), chave: 'detalhe', tela: id => telaDetalhe(id) },
    { re: new RegExp('^/s/' + UUID_RE + '/editar$', 'i'), chave: 'detalhe', perfis: ['ALUNO'], tela: id => telaNova(id) },
    { re: /^\/nova$/, chave: 'nova', perfis: ['ALUNO'], tela: () => telaNova() },
    { re: /^\/cursos$/, chave: 'cursos', perfis: ['SERVIDOR'], tela: () => telaCursos() },
    { re: new RegExp('^/cursos/' + UUID_RE + '$', 'i'), chave: 'cursos', perfis: ['SERVIDOR'], tela: id => telaDisciplinas(id) },
    { re: /^\/coordenadores$/, chave: 'coordenadores', perfis: ['SERVIDOR'], tela: () => telaCoordenadores() },
    { re: /^\/usuarios$/, chave: 'usuarios', perfis: ['SERVIDOR', 'ADMINISTRADOR'], tela: () => telaUsuarios() }
];

async function rotear() {
    clearTimeout(pollingParecer);
    clearTimeout(pollingAnexos);
    // Leituras da tela anterior que ainda estejam no ar sao canceladas (e ignoradas: nunca levam ao login).
    controleTela.abort();
    controleTela = new AbortController();
    const u = usuarioAtual();
    if (!u) { montarMoldura(null); return entrar(); }
    const hash = location.hash.replace(/^#/, '') || '/';
    let rota = null, args = [];
    for (const r of ROTAS) {
        const m = hash.match(r.re);
        if (m) { rota = r; args = m.slice(1); break; }
    }
    let avisoDaTela = null;
    if (!rota && u.perfil === 'ADMINISTRADOR') {
        // O administrador so tem a gestao de usuarios: a tela inicial dele e essa.
        history.replaceState(null, '', '#/usuarios');
        rota = ROTAS.find(r => r.chave === 'usuarios');
    }
    if (rota && rota.perfis && !rota.perfis.includes(u.perfil)) {
        // Tela de outro perfil: mostra a tela inicial do usuario (sem novo hashchange, que apagaria o aviso).
        history.replaceState(null, '', '#/');
        rota = null;
        avisoDaTela = 'Esta área não está disponível para o seu perfil.';
    }
    montarMoldura(u, rota ? rota.chave : 'inicio');
    try {
        if (rota) await rota.tela(...args);
        else await telaLista();
        if (avisoDaTela) mostrarAviso(avisoDaTela);
    } catch (e) {
        if (cancelado(e)) return; // o usuario ja foi para outra tela
        if (rota && rota.chave === 'detalhe') navegar('#/', e instanceof ErroApi ? e.message : 'Falha de comunicação com o servidor.');
        else erro(e);
    }
}

/** Aviso a exibir depois da proxima troca de tela (a troca limpa avisos antigos). */
let avisoPendente = null;

function navegar(hash, mensagem, ok = false) {
    avisoPendente = mensagem ? [mensagem, ok] : null;
    if (location.hash === hash) { rotear().then(exibirAvisoPendente); return; }
    location.hash = hash;
}

function exibirAvisoPendente() {
    const pendente = avisoPendente;
    avisoPendente = null;
    if (pendente) mostrarAviso(...pendente);
}

window.addEventListener('hashchange', async () => {
    esconderAviso();
    // Captura antes de rotear: se a rota falhar e chamar navegar(), o aviso e do proximo hashchange.
    const pendente = avisoPendente;
    avisoPendente = null;
    await rotear();
    if (pendente) mostrarAviso(...pendente);
});
document.getElementById('btn-sair').onclick = sair;

// ---------- Lista (aluno: minhas solicitacoes; secretaria: fila; professor: para analisar) ----------

const FILTRO_ACAO = '__acao';

const TEXTOS_LISTA = {
    ALUNO: { titulo: 'Minhas solicitações', numero: 'Minhas solicitações', cartao: 'Solicitações' },
    SERVIDOR: { titulo: 'Fila de solicitações', numero: 'Solicitações no sistema', cartao: 'Fila' },
    PROFESSOR: { titulo: 'Para analisar', numero: 'Solicitações dos meus cursos', cartao: 'Solicitações dos cursos que coordeno' }
};

const SUBTITULO_CARTAO = {
    ALUNO: 'Acompanhe o andamento de cada pedido de aproveitamento.',
    SERVIDOR: 'Confira a documentação e encaminhe cada solicitação.',
    PROFESSOR: 'Analise e decida as solicitações dos seus cursos.'
};

const LINHA_VAZIA_FILA = '<tr><td colspan="4" class="vazio">Nenhuma solicitação encontrada.</td></tr>';

/** Filtros escolhidos na fila; lembrados enquanto a pagina estiver aberta. */
const filtrosLista = { status: FILTRO_ACAO, cursoId: '' };

/** Query string da fila para os filtros atuais ("Aguardando minha acao" e filtrado aqui, nao na API). */
function consultaFila(comFiltros) {
    const params = new URLSearchParams();
    if (comFiltros && filtrosLista.status && filtrosLista.status !== FILTRO_ACAO) params.set('status', filtrosLista.status);
    if (comFiltros && filtrosLista.cursoId) params.set('cursoId', filtrosLista.cursoId);
    return params.toString() ? '?' + params : '';
}

async function buscarFila(consulta, signal) {
    const todas = await api(consulta, signal ? { signal } : {});
    return todas.sort((a, b) => (b.atualizadoEm || '').localeCompare(a.atualizadoEm || ''));
}

function saudacaoFila(aguardando) {
    return aguardando === 0
        ? 'Nenhuma solicitação aguarda ação sua agora.'
        : `Você tem ${aguardando} ${aguardando === 1 ? 'solicitação que aguarda' : 'solicitações que aguardam'} ação sua.`;
}

/** O que aparece na tabela, conforme o filtro de status. */
function visiveisNaFila(f) {
    return f.comFiltros && filtrosLista.status === FILTRO_ACAO ? f.todas.filter(s => aguardaAcao(f.u, s)) : f.todas;
}

/** Saudacao, numeros e contador, calculados da lista em memoria (sem nova chamada). */
function atualizarResumoFila(f) {
    const aguardando = f.todas.filter(s => aguardaAcao(f.u, s)).length;
    const concluidas = f.todas.filter(s => STATUS_FINAIS.includes(s.status)).length;
    app.querySelector('.hero-sub').textContent = `Olá, ${f.u.primeiroNome}. ${saudacaoFila(aguardando)}`;
    preencher(document.getElementById('fila-numeros'), `
            <div class="numero"><span>${esc(f.txt.numero)}</span><strong>${f.todas.length}</strong></div>
            <div class="numero ${aguardando ? 'alerta' : ''}"><span>Aguardando sua ação</span><strong>${aguardando}</strong></div>
            <div class="numero realce"><span>Concluídas</span><strong>${concluidas}</strong></div>`);
    document.getElementById('fila-contador').textContent = visiveisNaFila(f).length;
}

function desenharFila(f) {
    const lista = visiveisNaFila(f);
    preencher(document.getElementById('fila-linhas'),
        lista.length ? lista.map(s => linhaSolicitacao(f.u, s)).join('') : LINHA_VAZIA_FILA);
    atualizarResumoFila(f);
}

async function telaLista() {
    const u = usuarioAtual();
    const txt = TEXTOS_LISTA[u.perfil] || TEXTOS_LISTA.ALUNO;
    const comFiltros = u.perfil !== 'ALUNO';
    titulo(txt.titulo);
    app.innerHTML = '<p class="muted carregando">Carregando solicitações</p>';

    // Fila e cursos em paralelo; os cursos vem do cache (trocar o filtro nao pede /cursos de novo).
    const consulta = consultaFila(comFiltros);
    const [todas, cursos] = await Promise.all([
        buscarFila(consulta),
        comFiltros ? cursosEmCache() : Promise.resolve([])
    ]);
    const f = { u, txt, comFiltros, todas, consulta };

    app.innerHTML = `
        ${hero(txt.titulo, `Olá, ${u.primeiroNome}. ${saudacaoFila(0)}`)}

        <section class="numeros" id="fila-numeros"></section>

        <section class="card">
            <div class="card-cab">
                <div>
                    <h2>${esc(txt.cartao)} <span class="contador" id="fila-contador">0</span></h2>
                    <p class="card-sub">${esc(SUBTITULO_CARTAO[u.perfil] || SUBTITULO_CARTAO.ALUNO)}</p>
                </div>
                ${u.perfil === 'ALUNO' ? `<a class="btn" href="#/nova">${ICONES.mais} Nova solicitação</a>` : ''}
            </div>
            ${comFiltros ? `
                <div class="filtros">
                    <label>Status
                        <select id="filtro-status">
                            <option value="${FILTRO_ACAO}">Aguardando minha ação</option>
                            <option value="">Todos os status</option>
                            ${Object.keys(STATUS_ROTULO).map(k => `<option value="${k}">${esc(STATUS_ROTULO[k])}</option>`).join('')}
                        </select></label>
                    <label>Curso
                        <select id="filtro-curso">
                            <option value="">Todos os cursos</option>
                            ${cursos.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}
                        </select></label>
                </div>` : ''}
            <div class="tabela-wrap">
                <table class="responsiva">
                    <thead><tr><th>Disciplina destino</th><th>Status</th><th>Atualizada em</th><th><span hidden>Ações</span></th></tr></thead>
                    <tbody id="fila-linhas"></tbody>
                </table>
            </div>
        </section>`;
    desenharFila(f);

    if (comFiltros) {
        const fs = document.getElementById('filtro-status'), fc = document.getElementById('filtro-curso');
        fs.value = filtrosLista.status;
        fc.value = filtrosLista.cursoId;
        fs.onchange = () => { filtrosLista.status = fs.value; recarregarFila(f); };
        fc.onchange = () => { filtrosLista.cursoId = fc.value; recarregarFila(f); };
    }
    // Delegacao: um so ouvinte para as linhas, que sao redesenhadas sem religar eventos.
    const tbody = document.getElementById('fila-linhas');
    const abrir = tr => { location.hash = '#/s/' + tr.dataset.id; };
    tbody.onclick = e => {
        const tr = e.target.closest('tr.clicavel');
        if (!tr) return;
        const rapida = e.target.closest('[data-rapida]');
        if (rapida) acaoRapida(f, tr.dataset.id, rapida.dataset.rapida, rapida);
        else abrir(tr);
    };
    tbody.onkeydown = e => {
        const tr = e.target.closest('tr.clicavel');
        if (tr && e.key === 'Enter' && e.target === tr) abrir(tr);
    };
}

let controleFila = null;

/** Troca de filtro: so a lista e buscada de novo (cancelando a busca anterior); o resto da tela fica. */
async function recarregarFila(f) {
    const consulta = consultaFila(f.comFiltros);
    if (consulta === f.consulta) { desenharFila(f); return; } // so mudou o filtro local
    if (controleFila) controleFila.abort();
    const meu = controleFila = controleDaTela();
    const tbody = document.getElementById('fila-linhas');
    tbody.setAttribute('aria-busy', 'true');
    let todas;
    try {
        todas = await buscarFila(consulta, meu.signal);
    } catch (e) {
        erro(e);
        return;
    } finally {
        if (controleFila === meu) tbody.removeAttribute('aria-busy');
    }
    if (meu.signal.aborted || !tbody.isConnected) return;
    f.todas = todas;
    f.consulta = consulta;
    desenharFila(f);
}

function linhaSolicitacao(u, s) {
    const acoes = acoesDisponiveis(u.perfil, s.status);
    // Na fila da secretaria, conferir e devolver pendencia resolvem-se sem abrir o detalhe.
    const rapidas = u.perfil === 'SERVIDOR'
        ? acoes.filter(a => ['conferir', 'devolver-pendencia'].includes(a.acao)) : [];
    return `
        <tr class="clicavel" data-id="${esc(s.id)}" tabindex="0">
            <td class="celula-nome" data-rotulo="Disciplina"><strong>${esc(s.disciplinaDestino)}</strong>
                <span class="sub">${esc(s.curso)}${s.solicitacaoOrigemId ? ' · Nova tentativa' : ''}</span>
                ${aguardaAcao(u, s) ? '<span class="sub destaque-acao">Aguarda sua ação</span>' : ''}</td>
            <td class="nowrap" data-rotulo="Status">${statusBadge(s.status)}</td>
            <td class="nowrap" data-rotulo="Atualizada">${data(s.atualizadoEm)}</td>
            <td class="seta${rapidas.length ? ' celula-acoes' : ''}">${rapidas.length
                ? `<span class="acoes-linha">${rapidas.map(a => `<button type="button" class="btn btn-sec btn-mini" data-rapida="${a.acao}">${esc(a.acao === 'conferir' ? 'Conferir' : 'Devolver')}</button>`).join('')}</span>`
                : ICONES.seta}</td>
        </tr>`;
}

/** So os campos da linha da fila (o detalhe traz mais coisas, como podeDecidir). */
function resumoFila(s) {
    return { id: s.id, alunoId: s.alunoId, curso: s.curso, disciplinaDestino: s.disciplinaDestino, status: s.status,
        atualizadoEm: s.atualizadoEm, solicitacaoOrigemId: s.solicitacaoOrigemId || null };
}

/**
 * Atualiza so a linha da solicitacao `s` (ou remove a de `idRemovido`) e os numeros. A atualizada vai para o topo,
 * como na ordem da API; com filtro de status, quem saiu do status filtrado sai da lista (como numa nova busca).
 */
function atualizarNaFila(f, s, idRemovido) {
    const tbody = document.getElementById('fila-linhas');
    if (!tbody) return; // saiu da tela
    const id = s ? s.id : idRemovido;
    f.todas = f.todas.filter(x => x.id !== id);
    const statusFiltrado = f.comFiltros && filtrosLista.status && filtrosLista.status !== FILTRO_ACAO ? filtrosLista.status : null;
    if (s && (!statusFiltrado || s.status === statusFiltrado)) f.todas.unshift(resumoFila(s));
    const antiga = tbody.querySelector(`tr[data-id="${CSS.escape(id)}"]`);
    if (antiga) antiga.remove();
    if (s && visiveisNaFila(f).some(x => x.id === id)) {
        const vazia = tbody.querySelector('td.vazio');
        if (vazia) vazia.closest('tr').remove();
        tbody.prepend(fragmento(linhaSolicitacao(f.u, f.todas[0])));
    }
    if (!tbody.querySelector('tr.clicavel')) preencher(tbody, LINHA_VAZIA_FILA);
    atualizarResumoFila(f);
}

/** Modal de observacao da acao; null = cancelou, '' = sem observacao (so nas opcionais). */
async function pedirObservacao(acao) {
    const cfg = {
        'devolver-pendencia': { titulo: 'Devolver para o aluno', rotulo: 'Motivo da pendência (o aluno verá no histórico)',
            obrigatorio: true, textoOk: 'Devolver', perigo: true },
        'indeferir': { titulo: 'Indeferir solicitação', rotulo: 'Motivo do indeferimento',
            obrigatorio: true, textoOk: 'Indeferir', perigo: true },
        'deferir': { titulo: 'Deferir solicitação', rotulo: 'Observação', obrigatorio: false, textoOk: 'Deferir' }
    }[acao];
    if (!cfg) return '';
    return modalTexto({ ...cfg, placeholder: 'Registrada no histórico junto com a ação', maxLength: 2000 });
}

/** Conferir/devolver direto na fila: atualiza so a linha e os numeros com a resposta da API. */
async function acaoRapida(f, id, acao, botao) {
    let observacao = null;
    if (acao === 'devolver-pendencia') {
        observacao = await pedirObservacao(acao);
        if (observacao === null) return;
    }
    const botoes = [...botao.closest('tr').querySelectorAll('[data-rapida]')];
    botoes.forEach(b => b.disabled = true);
    ocupar(botao);
    const liberar = () => { botoes.forEach(b => b.disabled = false); ocupar(botao, false); };
    try {
        const r = await api(`/${id}/${acao}`, { method: 'POST', json: observacao ? { observacao } : {}, acao: true });
        atualizarNaFila(f, r);
        mostrarAviso(`Solicitação atualizada. Novo status: ${STATUS_ROTULO[r.status] || r.status}.`, true);
    } catch (e) {
        erro(e);
        if (e.status === 404) return atualizarNaFila(f, null, id);
        if (e.status !== 409) return liberar();
        // Outra pessoa mexeu antes: busca so esta solicitacao e atualiza a linha.
        try {
            atualizarNaFila(f, await api('/' + id));
        } catch (e2) {
            if (e2.status === 404) atualizarNaFila(f, null, id);
            else if (!cancelado(e2)) liberar();
        }
    }
}

// ---------- Detalhe ----------

/** O que o usuario pode fazer no detalhe; recalculado quando o status muda. */
function permissoesDetalhe(u, s) {
    const editavel = u.perfil === 'ALUNO' && STATUS_ANEXO_EDITAVEL.includes(s.status);
    return {
        // Professor so decide nas solicitacoes dos cursos que coordena (podeDecidir vem do backend).
        acoes: u.perfil === 'PROFESSOR' && !s.podeDecidir ? [] : acoesDisponiveis(u.perfil, s.status),
        podeEditar: editavel,
        veParecer: u.perfil !== 'ALUNO',
        // SERVIDOR e professor veem o motivo da verificacao; reverificar: SERVIDOR ou professor coordenador.
        anexos: { podeAnexar: editavel, veMotivo: u.perfil !== 'ALUNO',
            podeReverificar: u.perfil === 'SERVIDOR' || (u.perfil === 'PROFESSOR' && s.podeDecidir) }
    };
}

async function telaDetalhe(id) {
    const u = usuarioAtual();
    titulo('Solicitação de aproveitamento');
    app.innerHTML = '<p class="muted carregando">Carregando solicitação</p>';
    const [s, historico] = await Promise.all([api('/' + id), api('/' + id + '/historico')]);
    const d = { id, u, s, historico };
    const veParecer = permissoesDetalhe(u, s).veParecer;

    app.innerHTML = `
        ${hero('Solicitação de aproveitamento', 'Acompanhe o andamento, os documentos e o histórico desta solicitação.')}
        <a class="voltar" href="#/">${ICONES.voltar} Voltar para a lista</a>
        ${blocoOrigem(s, u)}

        ${cardPrincipal(d)}

        ${veParecer ? '<section class="card destaque parecer" id="parecer"></section>' : ''}
        ${veParecer ? blocoEmentas(s) : ''}

        <div class="grade">
            ${cardDados(d)}

            ${cardHistorico(historico)}
        </div>

        ${cardAnexos(d)}`;

    ligarPrincipal(d);
    ligarAnexos(d);
    acompanharVerificacao(d);
    if (veParecer) carregarParecer(id);
}

/** Cabecalho com status, edicao, nova tentativa e as acoes do perfil. */
function cardPrincipal(d) {
    const { id, u, s } = d;
    const p = permissoesDetalhe(u, s);
    return `
        <section class="card" id="det-principal">
            <div class="card-cab">
                <div>
                    <h2>${esc(s.disciplinaDestino)}</h2>
                    <p class="card-sub">${esc(s.curso)} · ${esc(s.cargaHorariaDestino)} h · Atualizada em ${data(s.atualizadoEm)}</p>
                </div>
                ${statusBadge(s.status)}
            </div>
            ${p.podeEditar ? `<div class="acoes"><a class="btn btn-sec" href="#/s/${esc(id)}/editar">Editar</a></div>` : ''}
            ${blocoNovaTentativa(s, u)}
            ${p.acoes.length ? `
                <div class="campo secao-campo">
                    <label for="obs">Observação (opcional)</label>
                    <textarea id="obs" rows="2" maxlength="2000" placeholder="Registrada no histórico junto com a ação"></textarea>
                </div>
                <div class="acoes">
                    ${p.acoes.map(a => `<button type="button" class="btn ${a.perigo ? 'btn-perigo' : ''}" data-acao="${a.acao}">${esc(a.rotulo)}</button>`).join('')}
                </div>`
            : '<p class="muted secao-campo">Nenhuma ação disponível para o seu perfil neste status.</p>'}
        </section>`;
}

function cardDados(d) {
    const { s } = d;
    const veParecer = permissoesDetalhe(d.u, s).veParecer;
    return `
            <section class="card" id="det-dados">
                <h2>Dados da solicitação</h2>
                <dl class="dados">
                    <dt>Aluno</dt><dd>${esc(nomeUsuario(s.alunoId))}</dd>
                    <dt>Curso</dt><dd>${esc(s.curso)}</dd>
                    <dt>Disciplina</dt><dd>${esc(s.disciplinaDestino)}</dd>
                    <dt>Carga horária</dt><dd>${esc(s.cargaHorariaDestino)} h</dd>
                    <dt>Criada em</dt><dd>${data(s.criadoEm)}</dd>
                </dl>
                ${veParecer ? '' : blocoCursadasAluno(s)}
                ${veParecer && s.preDiagnostico ? `
                    <h3 class="secao">Pré-diagnóstico</h3>
                    <p class="pequeno">Carga: <strong>${esc(s.preDiagnostico.percentualCarga ?? '—')}%</strong>
                    · Conteúdo: <strong>${esc(s.preDiagnostico.percentualConteudo ?? '—')}%</strong></p>
                    ${s.preDiagnostico.justificativa ? `<p class="pequeno muted">${esc(s.preDiagnostico.justificativa)}</p>` : ''}` : ''}
            </section>`;
}

function cardHistorico(historico) {
    return `
            <section class="card" id="det-historico">
                <h2>Histórico de status</h2>
                ${historico.length ? `
                    <ol class="linha-tempo">
                        ${historico.map(h => `
                            <li>
                                ${h.statusAnterior ? statusBadge(h.statusAnterior) + ' → ' : ''}${statusBadge(h.statusNovo)}
                                <div class="pequeno muted">${data(h.criadoEm)} · ${esc(nomeUsuario(h.responsavelId))}</div>
                                ${h.observacao ? `<div class="obs">“${esc(h.observacao)}”</div>` : ''}
                            </li>`).join('')}
                    </ol>` : '<p class="muted">Sem movimentações ainda.</p>'}
            </section>`;
}

function cardAnexos(d) {
    const p = permissoesDetalhe(d.u, d.s).anexos;
    return `
        <section class="card" id="det-anexos">
            <div class="card-cab">
                <div>
                    <h2>Anexos <span class="contador" id="anexos-contador">${d.s.anexos.length}</span></h2>
                    <p class="card-sub">Documentos enviados e o resultado da verificação de cada um.</p>
                </div>
            </div>
            <div id="lista-anexos">${listaAnexos(d.s.anexos, p)}</div>
            ${p.podeAnexar ? `
                <form id="form-anexo">
                    <input type="file" id="arquivo" accept="application/pdf,.pdf" required aria-label="Arquivo PDF">
                    <button type="submit" class="btn">Enviar PDF</button>
                </form>
                <p class="dica">Somente PDF, até 5 MB.</p>` : ''}
        </section>`;
}

/** Troca um card do detalhe (se a tela ainda estiver aberta); devolve false se ja saiu. */
function trocarCard(idCard, html) {
    const el = document.getElementById(idCard);
    if (!el) return false;
    substituir(el, html);
    return true;
}

function ligarPrincipal(d) {
    document.querySelectorAll('#det-principal [data-acao]').forEach(b => b.onclick = () => executarAcao(d, b.dataset.acao, b));
    const btnNova = document.getElementById('solicitar-novamente');
    if (btnNova) btnNova.onclick = () => solicitarNovamente(d.id, btnNova);
}

/** Depois de mudar o status: so o card principal (status e acoes) e o de anexos (anexar/remover dependem dele). */
function redesenharPorStatus(d) {
    if (trocarCard('det-principal', cardPrincipal(d))) ligarPrincipal(d);
    if (trocarCard('det-anexos', cardAnexos(d))) ligarAnexos(d);
}

/** So o historico (uma chamada), depois de uma acao. */
async function atualizarHistorico(d) {
    d.historico = await api(`/${d.id}/historico`);
    trocarCard('det-historico', cardHistorico(d.historico));
}

/** 409: outra pessoa mudou a solicitacao. Busca so ela e o historico e atualiza os cards (o parecer fica). */
async function recarregarSolicitacao(d) {
    const [s, historico] = await Promise.all([api('/' + d.id), api(`/${d.id}/historico`)]);
    d.s = s;
    d.historico = historico;
    redesenharPorStatus(d);
    trocarCard('det-dados', cardDados(d));
    trocarCard('det-historico', cardHistorico(historico));
    acompanharVerificacao(d);
}

/** Aviso no topo: solicitacao que nasceu de um indeferimento (motivo + link para a original). */
function blocoOrigem(s, u) {
    if (!s.solicitacaoOrigemId) return '';
    const motivo = s.motivoIndeferimentoOrigem
        ? `<p>Decisão anterior (indeferida): “${esc(s.motivoIndeferimentoOrigem)}”</p>`
        : '<p class="muted">O indeferimento anterior não tem motivo registrado.</p>';
    const titulo = u.perfil === 'ALUNO' && s.status === 'RASCUNHO'
        ? 'Este rascunho é uma nova tentativa de uma solicitação indeferida.'
        : 'Nova tentativa de uma solicitação indeferida.';
    return `<section class="nota-origem"><span class="selo-nova">Nova tentativa</span>
        <strong>${titulo}</strong>${motivo}
        <a href="#/s/${esc(s.solicitacaoOrigemId)}">Ver solicitação original</a></section>`;
}

/** Aluno: "Solicitar novamente" na INDEFERIDA sem tentativa, ou link para a tentativa existente. */
function blocoNovaTentativa(s, u) {
    if (u.perfil !== 'ALUNO' || s.status !== 'INDEFERIDA') return '';
    if (s.novaTentativaId)
        return `<div class="acoes"><a class="btn btn-sec" href="#/s/${esc(s.novaTentativaId)}">Ver nova tentativa</a></div>`;
    return '<div class="acoes"><button type="button" class="btn" id="solicitar-novamente">Solicitar novamente</button></div>';
}

async function solicitarNovamente(id, botao) {
    const ok = await modalConfirmar({
        titulo: 'Solicitar novamente',
        mensagem: 'Um novo rascunho será criado com os mesmos dados (disciplina de destino e disciplinas cursadas). Os PDFs não são copiados: anexe de novo. Continuar?',
        textoOk: 'Criar rascunho'
    });
    if (!ok) return;
    ocupar(botao);
    try {
        const nova = await api(`/${id}/nova-tentativa`, { method: 'POST', ctx: 'solicitacao' });
        navegar(`#/s/${nova.id}/editar`, 'Rascunho criado. Revise os dados, anexe o PDF e envie.', true);
    } catch (e) {
        if (e.status === 409 && e.corpo && e.corpo.novaTentativaId)
            return navegar('#/s/' + e.corpo.novaTentativaId, 'Esta solicitação já tem uma nova tentativa.');
        erro(e);
        ocupar(botao, false);
    }
}

/** Acao do fluxo no detalhe: atualiza status e cards com a resposta da API e busca so o historico. */
async function executarAcao(d, acao, botao) {
    const obs = document.getElementById('obs');
    let observacao = obs && obs.value.trim() ? obs.value.trim() : null;
    if (['devolver-pendencia', 'indeferir', 'deferir'].includes(acao)) {
        const texto = await pedirObservacao(acao);
        if (texto === null) return;
        observacao = texto || null;
    }
    if (acao === 'enviar' && d.s.anexos.length === 0
        && !(await modalConfirmar({ titulo: 'Enviar sem PDF', mensagem: 'Nenhum PDF foi anexado. Enviar a solicitação mesmo assim?', textoOk: 'Enviar' }))) return;
    const rotulo = botao.textContent;
    const botoes = [...document.querySelectorAll('#det-principal [data-acao]')];
    botoes.forEach(b => b.disabled = true);
    ocupar(botao);
    try {
        const r = await api(`/${d.id}/${acao}`, { method: 'POST', json: observacao ? { observacao } : {}, acao: true });
        d.s.status = r.status;
        d.s.atualizadoEm = r.atualizadoEm;
        redesenharPorStatus(d);
        mostrarAviso(`Ação "${rotulo}" concluída. Novo status: ${STATUS_ROTULO[r.status] || r.status}.`, true);
        await atualizarHistorico(d);
    } catch (e) {
        erro(e);
        if (e.status === 409) await recarregarSolicitacao(d).catch(erro);
        else if (botao.isConnected) { botoes.forEach(b => b.disabled = false); ocupar(botao, false); }
    }
}

// ---------- Anexos ----------

const SELO_ANEXO = {
    VERIFICANDO: { rotulo: 'Verificando…', classe: 'st-ANALISE' },
    VALIDO: { rotulo: 'Válido', classe: 'st-DEFERIDA' },
    INVALIDO: { rotulo: 'Inválido', classe: 'st-INDEFERIDA' },
    PRECISA_CONFERIR: { rotulo: 'Precisa conferir', classe: 'st-PENDENTE' },
};
const TIPO_ANEXO = { EMENTA: 'Ementa', HISTORICO: 'Histórico', OUTRO: 'Outro documento' };

function seloAnexo(a) {
    const selo = SELO_ANEXO[a.statusVerificacao] || SELO_ANEXO.PRECISA_CONFERIR;
    return `<span class="status ${selo.classe}">${esc(selo.rotulo)}</span>`;
}

/** Lista de anexos com selo de verificacao; motivo so para SERVIDOR/professor, aviso so para o aluno. */
function listaAnexos(anexos, ctx) {
    if (!anexos.length) return '<p class="muted">Nenhum anexo.</p>';
    return `<ul class="anexos">${anexos.map(a => `
        <li>
            <span class="anexo-nome">${ICONES.pdf} <span>${esc(a.nomeArquivo)}
                <span class="muted pequeno">· ${tamanho(a.tamanho)} · ${data(a.criadoEm)}</span></span></span>
            <span class="acoes-anexo">
                ${seloAnexo(a)}
                <button type="button" class="btn btn-sec btn-mini" data-baixar="${esc(a.id)}" data-nome="${esc(a.nomeArquivo)}">Baixar</button>
                ${ctx.podeReverificar ? `<button type="button" class="btn btn-sec btn-mini" data-reverificar="${esc(a.id)}">Reverificar</button>` : ''}
                ${ctx.podeAnexar ? `<button type="button" class="btn btn-excluir btn-mini" data-remover="${esc(a.id)}">Remover</button>` : ''}
            </span>
            ${ctx.veMotivo && a.motivoVerificacao ? `<p class="anexo-motivo pequeno muted">${a.tipoDetectado ? esc(TIPO_ANEXO[a.tipoDetectado] || a.tipoDetectado) + ' · ' : ''}${esc(a.motivoVerificacao)}</p>` : ''}
            ${!ctx.veMotivo && a.statusVerificacao === 'INVALIDO' ? '<p class="anexo-motivo pequeno aviso-anexo">Revise o anexo.</p>' : ''}
        </li>`).join('')}</ul>`;
}

/** So a lista e o contador de anexos (o formulario de envio fica como esta, com o arquivo escolhido). */
function desenharListaAnexos(d) {
    const lista = document.getElementById('lista-anexos');
    if (!lista) return;
    preencher(lista, listaAnexos(d.s.anexos, permissoesDetalhe(d.u, d.s).anexos));
    document.getElementById('anexos-contador').textContent = d.s.anexos.length;
}

/** Delegacao no card: a lista e redesenhada sem religar eventos. */
function ligarAnexos(d) {
    const card = document.getElementById('det-anexos');
    if (!card) return;
    card.onclick = e => {
        const b = e.target.closest('button[data-baixar], button[data-remover], button[data-reverificar]');
        if (!b) return;
        if (b.dataset.baixar) baixarAnexo(d.id, b.dataset.baixar, b.dataset.nome, b);
        else if (b.dataset.remover) removerAnexo(d, b.dataset.remover, b);
        else reverificarAnexo(d, b.dataset.reverificar, b);
    };
    const form = document.getElementById('form-anexo');
    if (form) form.onsubmit = e => { e.preventDefault(); enviarAnexo(d, form); };
}

/**
 * Enquanto algum anexo estiver VERIFICANDO, consulta GET /{id}/anexos com intervalo crescente (2 s, 3 s, 4,5 s...
 * ate 15 s; no maximo 12 vezes, cerca de 2 min) e redesenha so a lista quando algo muda. Para ao sair da tela.
 */
function acompanharVerificacao(d, tentativa = 0) {
    clearTimeout(pollingAnexos);
    if (!d.s.anexos.some(a => a.statusVerificacao === 'VERIFICANDO') || tentativa >= 12) return;
    const sinal = controleTela.signal;
    const espera = Math.min(2000 * Math.pow(1.5, tentativa), 15000);
    pollingAnexos = setTimeout(async () => {
        if (sinal.aborted || !document.getElementById('lista-anexos')) return; // saiu da tela
        try {
            const atuais = await api(`/${d.id}/anexos`, { signal: sinal });
            if (sinal.aborted) return;
            if (JSON.stringify(atuais) !== JSON.stringify(d.s.anexos)) {
                d.s.anexos = atuais;
                desenharListaAnexos(d);
            }
        } catch (e) {
            if (cancelado(e) || e.status === 401 || e.status === 403 || e.status === 404) return;
            /* outra falha: tenta de novo no proximo ciclo */
        }
        acompanharVerificacao(d, tentativa + 1);
    }, espera);
}

async function reverificarAnexo(d, anexoId, botao) {
    ocupar(botao);
    try {
        const anexo = await api(`/${d.id}/anexos/${anexoId}/reverificar`, { method: 'POST', acao: true });
        d.s.anexos = d.s.anexos.map(a => a.id === anexoId ? anexo : a);
        desenharListaAnexos(d);
        acompanharVerificacao(d);
        mostrarAviso('Verificação solicitada. O resultado aparece em alguns segundos.', true);
    } catch (e) {
        erro(e);
        ocupar(botao, false);
    }
}

async function enviarAnexo(d, form) {
    const arquivo = form.querySelector('#arquivo').files[0];
    if (!arquivo) return;
    if (arquivo.size > 5 * 1024 * 1024) return mostrarAviso('Arquivo maior que o limite de 5 MB.');
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    const botao = form.querySelector('button');
    ocupar(botao);
    try {
        const anexo = await api(`/${d.id}/anexos`, { method: 'POST', body: corpo });
        d.s.anexos = [...d.s.anexos, anexo];
        form.reset();
        desenharListaAnexos(d);
        acompanharVerificacao(d);
        mostrarAviso('Anexo enviado.', true);
    } catch (e) {
        erro(e);
    } finally {
        ocupar(botao, false);
    }
}

async function baixarAnexo(id, anexoId, nome, botao) {
    ocupar(botao);
    try {
        const blob = await api(`/${id}/anexos/${anexoId}`, { blob: true });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nome || 'anexo.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
        erro(e);
    } finally {
        ocupar(botao, false);
    }
}

async function removerAnexo(d, anexoId, botao) {
    if (!(await modalConfirmar({ titulo: 'Remover anexo', mensagem: 'Remover este anexo?', textoOk: 'Remover', perigo: true }))) return;
    ocupar(botao);
    try {
        await api(`/${d.id}/anexos/${anexoId}`, { method: 'DELETE' });
        d.s.anexos = d.s.anexos.filter(a => a.id !== anexoId);
        desenharListaAnexos(d);
        mostrarAviso('Anexo removido.', true);
    } catch (e) {
        erro(e);
        ocupar(botao, false);
    }
}

// ---------- Parecer da IA ----------

async function carregarParecer(id, tentativas = 0) {
    const card = document.getElementById('parecer');
    if (!card) return;
    let p = null;
    try {
        p = await api(`/${id}/parecer-ia`);
    } catch (e) {
        if (cancelado(e)) return; // saiu da tela
        if (e.status !== 404) { card.innerHTML = cabecalhoParecer() + `<p class="muted">${esc(e.message)}</p>`; return; }
    }
    if (!document.getElementById('parecer')) return; // usuario saiu da tela

    let corpo;
    card.className = 'card destaque parecer';
    if (!p) {
        corpo = '<p class="muted">Ainda não há parecer. Ele é gerado automaticamente quando o aluno envia a solicitação.</p>';
    } else if (p.status === 'PROCESSANDO') {
        corpo = '<p class="muted carregando">A IA está analisando a solicitação</p>';
    } else if (p.status === 'FALHOU') {
        corpo = `<p class="rec rec-SUGERE_INDEFERIR">Falha ao gerar o parecer</p>
                 ${p.erro ? `<p class="muted pequeno">${esc(p.erro)}</p>` : ''}`;
    } else {
        const sim = Math.max(0, Math.min(100, p.similaridade ?? 0));
        const tom = RECOMENDACAO_TOM[p.recomendacao] || "neutro";
        const origem = !p.modelo ? "" : p.modelo.startsWith("heuristica") ? "heurística local" : `gerado por ${p.modelo}`;
        card.className = `card destaque parecer parecer-${tom}`;
        corpo = `
            <span class="rec rec-${esc(p.recomendacao)}">${esc(RECOMENDACAO_ROTULO[p.recomendacao] || p.recomendacao || '—')}</span>
            <div class="pequeno">Similaridade de conteúdo: <strong>${sim}%</strong></div>
            <div class="barra" role="progressbar" aria-valuenow="${sim}" aria-valuemin="0" aria-valuemax="100" aria-label="Similaridade"><span style="width:${sim}%"></span></div>
            <p>${esc(p.justificativa || '')}</p>
            <p class="muted pequeno ultimo">Gerado em ${data(p.geradoEm)}. Sugestão de apoio: a decisão é do coordenador.</p>
            ${origem ? `<p class="muted rodape-modelo">${esc(origem)}</p>` : ""}`;
    }
    card.innerHTML = cabecalhoParecer() + corpo;
    const btn = card.querySelector('#btn-regerar');
    if (btn) {
        btn.disabled = p && p.status === 'PROCESSANDO';
        btn.onclick = () => regerarParecer(id, btn);
    }

    // O parecer e gerado de forma assincrona: enquanto estiver processando (ou logo apos regerar,
    // antes de existir), consulta de novo a cada 2 s, no maximo 15 vezes.
    const aguardando = (p && p.status === 'PROCESSANDO') || (!p && tentativas > 0);
    if (aguardando && tentativas < 15)
        pollingParecer = setTimeout(() => carregarParecer(id, tentativas + 1), 2000);
}

function cabecalhoParecer() {
    return `<div class="card-cab">
                <div>
                    <h2>${ICONES.ia} Pré-parecer da IA</h2>
                    <p class="card-sub">Sugestão de apoio gerada a partir das ementas.</p>
                </div>
                <button type="button" class="btn btn-sec btn-mini" id="btn-regerar">${ICONES.regerar} Regerar</button>
            </div>`;
}

async function regerarParecer(id, botao) {
    ocupar(botao);
    try {
        await api(`/${id}/parecer-ia/regerar`, { method: 'POST', acao: true });
        mostrarAviso('Novo parecer solicitado. Ele aparece aqui em alguns segundos.', true);
        clearTimeout(pollingParecer);
        carregarParecer(id, 1);
    } catch (e) {
        erro(e);
        ocupar(botao, false);
    }
}
