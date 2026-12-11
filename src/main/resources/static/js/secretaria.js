'use strict';

/* Telas da secretaria (SERVIDOR): cursos e disciplinas, coordenadores. A gestao de usuarios fica em js/usuarios.js (API do ifsistem-auth).
 * Depois de cada escrita so a tabela e o contador afetados sao redesenhados, com a resposta da API. */

function seloAtivo(ativo) {
    return `<span class="status ${ativo ? 'st-DEFERIDA' : 'st-INDEFERIDA'}">${ativo ? 'Ativo' : 'Inativo'}</span>`;
}

/** Mesma ordem da API (por nome). */
const porNome = (a, b) => (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0);

/**
 * Escrita com o botao ocupado (spinner, sem clique duplo). Com sucesso, `aplicar(resposta)` atualiza so o que
 * mudou na tela e o aviso aparece; em erro, so avisa e libera o botao. Devolve true se deu certo.
 */
async function escrever(botao, chamada, aplicar, mensagemOk) {
    ocupar(botao);
    let resposta;
    try {
        resposta = await chamada();
    } catch (e) {
        erro(e);
        ocupar(botao, false);
        return false;
    }
    ocupar(botao, false);
    aplicar(resposta);
    mostrarAviso(mensagemOk, true);
    return true;
}

// ---------- Cursos ----------

function linhaCurso(c) {
    return `
                            <tr>
                                <td class="celula-nome" data-rotulo="Curso"><strong>${esc(c.nome)}</strong><span class="sub">Código ${esc(c.codigo)}</span></td>
                                <td class="nowrap" data-rotulo="Situação">${seloAtivo(c.ativo)}</td>
                                <td class="celula-acoes"><span class="acoes-linha">
                                    <a class="btn btn-sec btn-mini" href="#/cursos/${esc(c.id)}">Disciplinas</a>
                                    <button type="button" class="btn btn-sec btn-mini" data-editar="${esc(c.id)}">Editar</button>
                                    <button type="button" class="btn btn-sec btn-mini" data-ativo="${esc(c.id)}" data-novo="${!c.ativo}">${c.ativo ? 'Inativar' : 'Ativar'}</button>
                                </span></td>
                            </tr>`;
}

async function telaCursos() {
    titulo('Cursos e disciplinas');
    app.innerHTML = '<p class="muted carregando">Carregando cursos</p>';
    let cursos = [...await cursosEmCache()];
    let editando = null;

    app.innerHTML = `
        ${hero('Cursos e disciplinas', 'Mantenha o catálogo usado pelos alunos nas solicitações de aproveitamento.')}

        <section class="card">
            <div class="card-cab">
                <div>
                    <h2>Cursos <span class="contador" id="cursos-contador">${cursos.length}</span></h2>
                    <p class="card-sub">Cursos cadastrados e suas disciplinas.</p>
                </div>
                <button type="button" class="btn" id="novo-curso">Novo curso</button>
            </div>
            <div class="tabela-wrap">
                <table class="responsiva">
                    <thead><tr><th>Curso</th><th>Situação</th><th><span hidden>Ações</span></th></tr></thead>
                    <tbody id="cursos-linhas"></tbody>
                </table>
            </div>
        </section>

        <form id="form-curso" class="card">
            <div class="card-cab"><div>
                <h2 id="titulo-form-curso">Novo curso</h2>
                <p class="card-sub">Informe o código e o nome como constam no projeto pedagógico.</p>
            </div></div>
            <div class="grade-campos">
                <div class="campo"><label for="curso-codigo">Código</label><input id="curso-codigo" required maxlength="50" placeholder="Ex.: TADS"></div>
                <div class="campo"><label for="curso-nome">Nome</label><input id="curso-nome" required maxlength="255" placeholder="Ex.: Tecnologia em Análise e Desenvolvimento de Sistemas"></div>
            </div>
            <div class="acoes">
                <button type="submit" class="btn" id="salvar-curso">Cadastrar curso</button>
                <button type="button" class="btn btn-sec" id="cancelar-curso" hidden>Cancelar edição</button>
            </div>
        </form>`;

    const tbody = document.getElementById('cursos-linhas');
    const desenhar = () => {
        preencher(tbody, cursos.length === 0
            ? '<tr><td colspan="3" class="vazio">Nenhum curso cadastrado.</td></tr>' : cursos.map(linhaCurso).join(''));
        document.getElementById('cursos-contador').textContent = cursos.length;
    };
    /** Curso devolvido pela API: entra na tabela e no cache (a fila e as outras telas usam o mesmo cache). */
    const aplicarCurso = c => {
        if (!tbody.isConnected) return;
        cursos = cursos.filter(x => x.id !== c.id).concat(c).sort(porNome);
        cache.cursos = Promise.resolve(cursos.slice());
        desenhar();
    };
    desenhar();

    const form = document.getElementById('form-curso');
    const codigo = document.getElementById('curso-codigo'), nome = document.getElementById('curso-nome');
    const sairDaEdicao = () => {
        editando = null;
        form.reset();
        document.getElementById('titulo-form-curso').textContent = 'Novo curso';
        document.getElementById('salvar-curso').textContent = 'Cadastrar curso';
        document.getElementById('cancelar-curso').hidden = true;
    };
    document.getElementById('cancelar-curso').onclick = sairDaEdicao;
    document.getElementById('novo-curso').onclick = () => { sairDaEdicao(); form.scrollIntoView({ behavior: 'smooth' }); codigo.focus(); };

    tbody.onclick = async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.editar) {
            const c = cursos.find(x => x.id === b.dataset.editar);
            editando = c.id;
            codigo.value = c.codigo;
            nome.value = c.nome;
            document.getElementById('titulo-form-curso').textContent = 'Editar curso';
            document.getElementById('salvar-curso').textContent = 'Salvar alterações';
            document.getElementById('cancelar-curso').hidden = false;
            form.scrollIntoView({ behavior: 'smooth' });
            nome.focus();
        } else if (b.dataset.ativo) {
            const ativar = b.dataset.novo === 'true';
            if (!ativar && !(await modalConfirmar({ titulo: 'Confirmar', mensagem: 'Inativar este curso? Ele deixa de aparecer para novas solicitações.', textoOk: 'Inativar', perigo: true }))) return;
            escrever(b, () => http(`/cursos/${b.dataset.ativo}/${ativar ? 'ativar' : 'inativar'}`, { method: 'POST', ctx: 'catalogo' }),
                aplicarCurso, ativar ? 'Curso ativado.' : 'Curso inativado.');
        }
    };
    form.onsubmit = e => {
        e.preventDefault();
        const corpo = { codigo: codigo.value.trim(), nome: nome.value.trim() };
        const edicao = editando;
        escrever(document.getElementById('salvar-curso'), () => edicao
                ? http(`/cursos/${edicao}`, { method: 'PUT', json: corpo, ctx: 'catalogo' })
                : http('/cursos', { method: 'POST', json: corpo, ctx: 'catalogo' }),
            c => { aplicarCurso(c); if (form.isConnected) sairDaEdicao(); },
            edicao ? 'Curso atualizado.' : 'Curso cadastrado.');
    };
}

// ---------- Disciplinas de um curso ----------

function linhaDisciplinaCurso(d) {
    return `
                            <tr>
                                <td class="celula-nome" data-rotulo="Disciplina"><strong>${esc(d.nome)}</strong><span class="sub">Código ${esc(d.codigo)}</span>
                                    <details class="cursada"><summary>Ver ementa</summary><p class="ementa">${esc(d.ementa)}</p></details></td>
                                <td class="nowrap" data-rotulo="Carga">${esc(d.cargaHoraria)} h</td>
                                <td class="nowrap" data-rotulo="Situação">${seloAtivo(d.ativo)}</td>
                                <td class="celula-acoes"><span class="acoes-linha">
                                    <button type="button" class="btn btn-sec btn-mini" data-editar="${esc(d.id)}">Editar</button>
                                    <button type="button" class="btn btn-sec btn-mini" data-ativo="${esc(d.id)}" data-novo="${!d.ativo}">${d.ativo ? 'Inativar' : 'Ativar'}</button>
                                </span></td>
                            </tr>`;
}

async function telaDisciplinas(cursoId) {
    titulo('Disciplinas do curso');
    app.innerHTML = '<p class="muted carregando">Carregando disciplinas</p>';
    const [curso, lista] = await Promise.all([http(`/cursos/${cursoId}`), disciplinasEmCache(cursoId)]);
    let disciplinas = [...lista];
    let editando = null;

    app.innerHTML = `
        ${hero('Disciplinas do curso', `${curso.nome} · ${curso.ativo ? 'curso ativo' : 'curso inativo'}`)}
        <a class="voltar" href="#/cursos">${ICONES.voltar} Voltar para os cursos</a>

        <section class="card">
            <div class="card-cab">
                <div>
                    <h2>Disciplinas <span class="contador" id="disc-contador">${disciplinas.length}</span></h2>
                    <p class="card-sub">${esc(curso.nome)} · Código ${esc(curso.codigo)}</p>
                </div>
                <button type="button" class="btn" id="nova-disc">Nova disciplina</button>
            </div>
            <div class="tabela-wrap">
                <table class="responsiva">
                    <thead><tr><th>Disciplina</th><th>Carga</th><th>Situação</th><th><span hidden>Ações</span></th></tr></thead>
                    <tbody id="disc-linhas"></tbody>
                </table>
            </div>
        </section>

        <form id="form-disc" class="card">
            <div class="card-cab"><div>
                <h2 id="titulo-form-disc">Nova disciplina</h2>
                <p class="card-sub">A ementa é comparada pelo parecer da IA com a ementa cursada pelo aluno.</p>
            </div></div>
            <div class="grade-campos">
                <div class="campo"><label for="disc-codigo">Código</label><input id="disc-codigo" required maxlength="50" placeholder="Ex.: TADS201"></div>
                <div class="campo"><label for="disc-carga">Carga (h)</label><input id="disc-carga" type="number" min="1" required></div>
                <div class="campo col-todas"><label for="disc-nome">Nome</label><input id="disc-nome" required maxlength="255" placeholder="Ex.: Banco de Dados"></div>
            </div>
            <div class="campo"><label for="disc-ementa">Ementa</label>
                <textarea id="disc-ementa" rows="6" required placeholder="Conteúdo programático da disciplina. O parecer da IA compara este texto com a ementa cursada pelo aluno."></textarea></div>
            <div class="acoes">
                <button type="submit" class="btn" id="salvar-disc">Cadastrar disciplina</button>
                <button type="button" class="btn btn-sec" id="cancelar-disc" hidden>Cancelar edição</button>
            </div>
        </form>`;

    const tbody = document.getElementById('disc-linhas');
    const desenhar = () => {
        preencher(tbody, disciplinas.length === 0
            ? '<tr><td colspan="4" class="vazio">Nenhuma disciplina cadastrada neste curso.</td></tr>'
            : disciplinas.map(linhaDisciplinaCurso).join(''));
        document.getElementById('disc-contador').textContent = disciplinas.length;
    };
    /** Disciplina devolvida pela API: entra na tabela e no cache das disciplinas do curso. */
    const aplicarDisciplina = d => {
        if (!tbody.isConnected) return;
        disciplinas = disciplinas.filter(x => x.id !== d.id).concat(d).sort(porNome);
        cache.disciplinas.set(cursoId, Promise.resolve(disciplinas.slice()));
        desenhar();
    };
    desenhar();

    const form = document.getElementById('form-disc');
    const campo = id => document.getElementById(id);
    const sairDaEdicao = () => {
        editando = null;
        form.reset();
        campo('titulo-form-disc').textContent = 'Nova disciplina';
        campo('salvar-disc').textContent = 'Cadastrar disciplina';
        campo('cancelar-disc').hidden = true;
    };
    campo('cancelar-disc').onclick = sairDaEdicao;
    campo('nova-disc').onclick = () => { sairDaEdicao(); form.scrollIntoView({ behavior: 'smooth' }); campo('disc-codigo').focus(); };

    tbody.onclick = async e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.editar) {
            const d = disciplinas.find(x => x.id === b.dataset.editar);
            editando = d.id;
            campo('disc-codigo').value = d.codigo;
            campo('disc-nome').value = d.nome;
            campo('disc-carga').value = d.cargaHoraria;
            campo('disc-ementa').value = d.ementa;
            campo('titulo-form-disc').textContent = 'Editar disciplina';
            campo('salvar-disc').textContent = 'Salvar alterações';
            campo('cancelar-disc').hidden = false;
            form.scrollIntoView({ behavior: 'smooth' });
            campo('disc-nome').focus();
        } else if (b.dataset.ativo) {
            const ativar = b.dataset.novo === 'true';
            if (!ativar && !(await modalConfirmar({ titulo: 'Confirmar', mensagem: 'Inativar esta disciplina? Ela deixa de aparecer para novas solicitações.', textoOk: 'Inativar', perigo: true }))) return;
            escrever(b, () => http(`/cursos/${cursoId}/disciplinas/${b.dataset.ativo}/${ativar ? 'ativar' : 'inativar'}`,
                    { method: 'POST', ctx: 'catalogo' }),
                aplicarDisciplina, ativar ? 'Disciplina ativada.' : 'Disciplina inativada.');
        }
    };
    form.onsubmit = e => {
        e.preventDefault();
        const corpo = {
            codigo: campo('disc-codigo').value.trim(),
            nome: campo('disc-nome').value.trim(),
            cargaHoraria: Number(campo('disc-carga').value),
            ementa: campo('disc-ementa').value.trim()
        };
        const edicao = editando;
        escrever(campo('salvar-disc'), () => edicao
                ? http(`/cursos/${cursoId}/disciplinas/${edicao}`, { method: 'PUT', json: corpo, ctx: 'catalogo' })
                : http(`/cursos/${cursoId}/disciplinas`, { method: 'POST', json: corpo, ctx: 'catalogo' }),
            d => { aplicarDisciplina(d); if (form.isConnected) sairDaEdicao(); },
            edicao ? 'Disciplina atualizada.' : 'Disciplina cadastrada.');
    };
}

// ---------- Coordenadores ----------

function mascaraCpf(cpf) {
    const d = String(cpf || '').replace(/\D/g, '');
    return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : d;
}

let cursoCoordSelecionado = '';
/** CPF ou SIAPE digitado na busca de professor (so digitos; consulta tambem o auth); vazio lista os ja sincronizados. */
let docBuscaProfessor = '';

/** "CPF 000.000.000-00 · SIAPE 1234567" (o SIAPE so quando o professor tem). */
function documentosProfessor(p) {
    return 'CPF ' + mascaraCpf(p.cpf) + (p.matricula ? ' · SIAPE ' + p.matricula : '');
}

/** ?documento= : o backend decide pelo formato (11 digitos com CPF valido = CPF; outro numero = SIAPE). */
function buscarProfessores(signal) {
    const url = '/professores' + (docBuscaProfessor ? '?documento=' + encodeURIComponent(docBuscaProfessor) : '');
    return http(url, Object.assign({ msgServidor: true }, signal ? { signal } : {}));
}

/** Carga inicial da tela: cursos (do cache), professores e os coordenadores do curso escolhido, em paralelo. */
async function carregarCoordenadores() {
    const lembrado = cursoCoordSelecionado;
    const [cursos, professores, doLembrado] = await Promise.all([
        cursosEmCache(),
        buscarProfessores(),
        lembrado ? http(`/cursos/${lembrado}/coordenadores`).catch(e => { if (cancelado(e)) throw e; return null; })
            : Promise.resolve(null)
    ]);
    if (!cursos.some(c => c.id === cursoCoordSelecionado)) cursoCoordSelecionado = cursos.length ? cursos[0].id : '';
    return {
        cursos,
        est: {
            professores,
            coordenadores: cursoCoordSelecionado === lembrado && doLembrado ? doLembrado
                : cursoCoordSelecionado ? await http(`/cursos/${cursoCoordSelecionado}/coordenadores`) : [],
            erroBusca: ''
        }
    };
}

async function telaCoordenadores() {
    titulo('Coordenadores');
    app.innerHTML = '<p class="muted carregando">Carregando</p>';
    // A tela sempre abre com a lista local: a busca (que consulta o auth) so roda quando o usuario pede.
    docBuscaProfessor = '';
    let carga;
    try {
        carga = await carregarCoordenadores();
    } catch (e) {
        if (cancelado(e)) throw e;
        // Nunca deixar "Carregando" sem fim: mostra o erro e deixa tentar de novo.
        app.innerHTML = `<p class="erro-carga" role="alert">${esc(e instanceof ErroApi ? e.message : 'Falha de comunicação com o servidor.')}</p>
            <p><button type="button" class="btn btn-sec" id="recarregar-coord">Tentar novamente</button></p>`;
        document.getElementById('recarregar-coord').onclick = () => telaCoordenadores();
        return;
    }
    const { cursos, est } = carga;

    app.innerHTML = `
        ${hero('Coordenadores', 'Defina quais professores coordenam cada curso e podem decidir as solicitações.')}

        <section class="card">
            <div class="card-cab">
                <div>
                    <h2>Coordenadores do curso <span class="contador" id="coord-contador">0</span></h2>
                    <p class="card-sub">Escolha o curso para ver e gerenciar quem o coordena.</p>
                </div>
                <button type="button" class="btn" id="ir-vincular">Vincular professor</button>
            </div>
            <div class="filtros">
                <label>Curso
                    <select id="sel-curso">
                        ${cursos.length === 0 ? '<option value="">Nenhum curso cadastrado</option>' : ''}
                        ${cursos.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}${c.ativo ? '' : ' (inativo)'}</option>`).join('')}
                    </select></label>
            </div>
            <div class="tabela-wrap">
                <table class="responsiva">
                    <thead><tr><th>Professor</th><th><span hidden>Ações</span></th></tr></thead>
                    <tbody id="coord-linhas"></tbody>
                </table>
            </div>
        </section>

        <form id="form-coord" class="card"></form>

        <form id="form-busca-prof" class="card"></form>`;

    const tbody = document.getElementById('coord-linhas');
    const formCoord = document.getElementById('form-coord');
    const formBusca = document.getElementById('form-busca-prof');

    /** Tabela de coordenadores e contador. */
    const desenharCoordenadores = () => {
        const porId = new Map(est.professores.map(p => [p.id, p]));
        preencher(tbody, est.coordenadores.length === 0
            ? '<tr><td colspan="2" class="vazio">Nenhum professor coordena este curso.</td></tr>'
            : est.coordenadores.map(c => {
                const p = porId.get(c.professorId);
                return `<tr>
                                <td class="celula-nome" data-rotulo="Professor"><strong>${esc(p ? p.nome : 'Professor não encontrado')}</strong><span class="sub">${esc(p ? documentosProfessor(p) : 'CPF —')}</span></td>
                                <td class="celula-acoes"><button type="button" class="btn btn-excluir btn-mini" data-desvincular="${esc(c.professorId)}">Desvincular</button></td>
                            </tr>`;
            }).join(''));
        document.getElementById('coord-contador').textContent = est.coordenadores.length;
    };
    /** Formulario de vinculo: os candidatos dependem dos professores e de quem ja coordena. */
    const desenharFormCoord = () => {
        const vinculados = new Set(est.coordenadores.map(c => c.professorId));
        const candidatos = est.professores.filter(p => !vinculados.has(p.id));
        const habilitado = candidatos.length && cursoCoordSelecionado;
        preencher(formCoord, `
            <div class="card-cab"><div>
                <h2>Vincular professor ao curso</h2>
                <p class="card-sub">O professor passa a decidir as solicitações do curso selecionado acima.</p>
            </div></div>
            <div class="grade-campos">
                <div class="campo"><label for="sel-prof">Professor (ativo)</label>
                    <select id="sel-prof" required ${habilitado ? '' : 'disabled'}>
                        ${candidatos.length
                            ? '<option value="">Selecione o professor</option>' + candidatos.map(p => `<option value="${esc(p.id)}">${esc(p.nome)} · ${esc(documentosProfessor(p))}</option>`).join('')
                            : '<option value="">Nenhum professor ativo disponível para vincular</option>'}
                    </select></div>
            </div>
            ${est.professores.length === 0 && !docBuscaProfessor ? '<p class="dica">Nenhum professor entrou no sistema ainda. Busque pelo CPF ou SIAPE abaixo; o cadastro dos usuários é feito no IF Conect.</p>' : ''}
            <div class="acoes">
                <button type="submit" class="btn" ${habilitado ? '' : 'disabled'}>Vincular</button>
            </div>`);
    };
    /** Resultado da busca: erro do backend, "nenhum encontrado" ou os professores achados com o botao de vincular. */
    const resultadoBusca = () => {
        if (est.erroBusca)
            return `<p class="erro-busca" role="alert">${esc(est.erroBusca)}</p>`;
        if (!docBuscaProfessor)
            return '';
        if (est.professores.length === 0)
            return '<p class="dica">Nenhum professor encontrado para esse CPF/SIAPE.</p>';
        const vinculados = new Set(est.coordenadores.map(c => c.professorId));
        return `<div class="tabela-wrap"><table class="responsiva"><tbody>${est.professores.map(p => `<tr>
                <td class="celula-nome" data-rotulo="Professor"><strong>${esc(p.nome)}</strong><span class="sub">${esc(documentosProfessor(p))}</span></td>
                <td class="celula-acoes">${vinculados.has(p.id)
                    ? '<span class="sub">Já coordena este curso</span>'
                    : `<button type="button" class="btn btn-mini" data-vincular="${esc(p.id)}" ${cursoCoordSelecionado ? '' : 'disabled'}>Vincular ao curso</button>`}</td>
            </tr>`).join('')}</tbody></table></div>`;
    };
    const desenharBusca = () => {
        preencher(formBusca, `
            <div class="card-cab"><div>
                <h2>Buscar professor por CPF ou SIAPE</h2>
                <p class="card-sub">Encontre um professor pelo CPF ou SIAPE para vinculá-lo como coordenador, mesmo que ele ainda não tenha acessado o Aproveitamento.</p>
            </div></div>
            <div class="grade-campos">
                <div class="campo"><label for="busca-doc">CPF ou SIAPE</label>
                    <input id="busca-doc" inputmode="numeric" placeholder="CPF (000.000.000-00) ou SIAPE" maxlength="20" autocomplete="off" value="${esc(docBuscaProfessor)}">
                    <p class="dica">Digite só números. O CPF pode ter pontos e traço.</p></div>
            </div>
            <div id="busca-resultado" aria-live="polite">${resultadoBusca()}</div>
            <div class="acoes">
                <button type="submit" class="btn">Buscar</button>
                ${docBuscaProfessor ? '<button type="button" class="btn btn-sec" id="limpar-busca">Limpar busca</button>' : ''}
            </div>`);
    };
    desenharCoordenadores();
    desenharFormCoord();
    desenharBusca();

    // Troca de curso: so os coordenadores do curso sao buscados (cancelando a busca anterior).
    let controleCurso = null;
    const sel = document.getElementById('sel-curso');
    sel.value = cursoCoordSelecionado;
    sel.onchange = async () => {
        cursoCoordSelecionado = sel.value;
        if (controleCurso) controleCurso.abort();
        const meu = controleCurso = controleDaTela();
        try {
            const lista = cursoCoordSelecionado
                ? await http(`/cursos/${cursoCoordSelecionado}/coordenadores`, { signal: meu.signal }) : [];
            if (meu.signal.aborted) return;
            est.coordenadores = lista;
        } catch (e) {
            erro(e);
            return;
        }
        desenharCoordenadores();
        desenharFormCoord();
    };
    document.getElementById('ir-vincular').onclick = () => {
        formCoord.scrollIntoView({ behavior: 'smooth' });
        const campoProf = document.getElementById('sel-prof');
        if (!campoProf.disabled) campoProf.focus({ preventScroll: true });
    };
    tbody.onclick = async e => {
        const b = e.target.closest('[data-desvincular]');
        if (!b) return;
        if (!(await modalConfirmar({ titulo: 'Confirmar', mensagem: 'Desvincular este professor da coordenação do curso?', textoOk: 'Desvincular', perigo: true }))) return;
        const curso = cursoCoordSelecionado, professorId = b.dataset.desvincular;
        escrever(b, () => http(`/cursos/${curso}/coordenadores`,
                { method: 'DELETE', json: { professorId }, ctx: 'coordenador' }),
            () => {
                if (!tbody.isConnected || curso !== cursoCoordSelecionado) return;
                est.coordenadores = est.coordenadores.filter(c => c.professorId !== professorId);
                desenharCoordenadores();
                desenharFormCoord();
            }, 'Professor desvinculado do curso.');
    };
    // Busca de professor: so /professores e buscado de novo; cursos e coordenadores ficam. So uma nova busca
    // (ou sair da tela, via controleDaTela) cancela a busca em andamento; o botao sempre e liberado (finally).
    let controleBusca = null;
    const buscar = async () => {
        if (controleBusca) controleBusca.abort();
        const meu = controleBusca = controleDaTela();
        const botao = formBusca.querySelector('[type=submit]');
        ocupar(botao);
        try {
            const lista = await buscarProfessores(meu.signal);
            if (meu.signal.aborted) return; // substituida por outra busca (ou a tela foi trocada)
            est.professores = lista;
            est.erroBusca = '';
        } catch (e) {
            if (cancelado(e)) return;
            est.erroBusca = e instanceof ErroApi ? e.message : 'Falha de comunicação com o servidor.';
        } finally {
            // Libera o botao, a nao ser que outra busca ja tenha assumido (ela cuida do proprio spinner).
            if (controleBusca === meu && botao.isConnected) ocupar(botao, false);
        }
        if (!formBusca.isConnected) return;
        desenharCoordenadores();
        desenharFormCoord();
        desenharBusca();
    };
    /** Vincula ao curso selecionado um professor (do formulario ou do resultado da busca). */
    const vincular = (botao, professorId) => {
        const curso = cursoCoordSelecionado;
        return escrever(botao, () => http(`/cursos/${curso}/coordenadores`,
                { method: 'POST', json: { professorId }, ctx: 'coordenador' }),
            c => {
                if (!tbody.isConnected || curso !== cursoCoordSelecionado) return;
                est.coordenadores = est.coordenadores.concat(c);
                desenharCoordenadores();
                desenharFormCoord();
                desenharBusca();
            }, 'Professor vinculado ao curso.');
    };
    formBusca.onsubmit = e => {
        e.preventDefault();
        docBuscaProfessor = document.getElementById('busca-doc').value.replace(/\D/g, '');
        buscar();
    };
    formBusca.onclick = e => {
        if (e.target.closest('#limpar-busca')) {
            docBuscaProfessor = '';
            buscar();
            return;
        }
        const b = e.target.closest('[data-vincular]');
        if (b) vincular(b, b.dataset.vincular);
    };
    formCoord.onsubmit = e => {
        e.preventDefault();
        vincular(formCoord.querySelector('[type=submit]'), document.getElementById('sel-prof').value);
    };
}
