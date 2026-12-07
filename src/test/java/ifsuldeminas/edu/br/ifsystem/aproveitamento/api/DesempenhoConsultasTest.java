package ifsuldeminas.edu.br.ifsystem.aproveitamento.api;

import com.jayway.jsonpath.JsonPath;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.Anexo;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.AnexoConteudo;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.Coordenador;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.Curso;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.DisciplinaCursada;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.DisciplinaCurso;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.HistoricoStatus;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.Solicitacao;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.StatusSolicitacao;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.StatusVerificacao;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.TipoDetectado;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.AnexoConteudoRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.AnexoRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.CoordenadorRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.CursoRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.DisciplinaCursadaRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.DisciplinaCursoRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.HistoricoStatusRepository;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.SolicitacaoRepository;
import ifsuldeminas.edu.br.ifsystem.auth.AuthTestSupport;
import ifsuldeminas.edu.br.ifsystem.auth.TestJwtDecoderConfig;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Perfil;
import org.hibernate.resource.jdbc.spi.StatementInspector;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

import static ifsuldeminas.edu.br.ifsystem.auth.AuthTestSupport.cpfAleatorio;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Desempenho das consultas das telas: confere o NUMERO de comandos SQL por requisicao (nao o tempo, que varia
 * com a maquina). Base: 120 solicitacoes com 2 anexos cada, em tres cursos do catalogo e uma anterior ao catalogo.
 * Os tempos medios sao so impressos, para acompanhamento.
 */
@SpringBootTest(properties = "spring.jpa.properties.hibernate.session_factory.statement_inspector="
        + "ifsuldeminas.edu.br.ifsystem.aproveitamento.api.DesempenhoConsultasTest$ContadorSql")
@AutoConfigureMockMvc
@Import(TestJwtDecoderConfig.class)
class DesempenhoConsultasTest {
    private static final int SOLICITACOES = 120;
    private static final String TEXTO_SECRETO = "TEXTO-EXTRAIDO-QUE-NAO-PODE-SAIR";

    /** Registra todo SQL que o Hibernate prepara. */
    public static class ContadorSql implements StatementInspector {
        static final List<String> SQL = new CopyOnWriteArrayList<>();

        @Override
        public String inspect(String sql) {
            SQL.add(sql);
            return sql;
        }
    }

    private record Medicao(int sql, List<String> comandos, String corpo) {
    }

    /** Dados criados uma vez para a classe toda (o contexto do Spring e o banco H2 sao compartilhados). */
    private static Base base;

    private record Base(String servidor, String professor, String aluno, UUID alunoId, UUID cursoCoordenado,
                        UUID solicitacaoCatalogo, int doProfessor) {
    }

    @Autowired
    private MockMvc mvc;
    @Autowired
    private TransactionTemplate tx;
    @Autowired
    private CursoRepository cursos;
    @Autowired
    private DisciplinaCursoRepository disciplinasCurso;
    @Autowired
    private CoordenadorRepository coordenadores;
    @Autowired
    private SolicitacaoRepository solicitacoes;
    @Autowired
    private DisciplinaCursadaRepository cursadas;
    @Autowired
    private AnexoRepository anexos;
    @Autowired
    private AnexoConteudoRepository conteudos;
    @Autowired
    private HistoricoStatusRepository historicos;

    @BeforeEach
    void preparar() throws Exception {
        if (base != null)
            return;
        UUID professorId = UUID.randomUUID();
        UUID alunoId = UUID.randomUUID();
        String sufixo = UUID.randomUUID().toString().substring(0, 6);
        StatusSolicitacao[] status = StatusSolicitacao.values();

        Base criada = tx.execute(t -> {
            List<DisciplinaCurso> destinos = new ArrayList<>();
            List<Curso> doCatalogo = new ArrayList<>();
            for (int c = 0; c < 3; c++) {
                Curso curso = cursos.save(new Curso("PERF" + c + sufixo, "Curso de desempenho " + c + " " + sufixo));
                doCatalogo.add(curso);
                destinos.add(disciplinasCurso.save(new DisciplinaCurso(curso, "D" + c, "Disciplina " + c, 60,
                        "ementa " + c)));
            }
            // Curso so com o nome nas solicitacoes antigas (anteriores ao catalogo): coordena pelo nome.
            Curso antigo = cursos.save(new Curso("PERFANT" + sufixo, "Curso antigo " + sufixo));
            coordenadores.save(new Coordenador(professorId, doCatalogo.get(0)));
            coordenadores.save(new Coordenador(professorId, antigo));

            int doProfessor = 0;
            UUID primeira = null;
            for (int i = 0; i < SOLICITACOES; i++) {
                Solicitacao s;
                int grupo = i % 4;
                if (grupo == 3) {
                    s = new Solicitacao(i % 10 == 3 ? alunoId : UUID.randomUUID(), antigo.getNome(),
                            "Disciplina antiga", 60);
                } else {
                    s = new Solicitacao(i % 10 == 0 ? alunoId : UUID.randomUUID(), destinos.get(grupo));
                }
                if (grupo == 0 || grupo == 3)
                    doProfessor++;
                s.alterarStatus(status[i % status.length]);
                s = solicitacoes.save(s);
                if (primeira == null && grupo == 0 && s.getAlunoId().equals(alunoId))
                    primeira = s.getId();
                cursadas.save(new DisciplinaCursada(s, "Cursada " + i, "UFLA", 60, "ementa cursada " + i));
                historicos.save(new HistoricoStatus(s, null, StatusSolicitacao.RASCUNHO, s.getAlunoId(), null));
                historicos.save(new HistoricoStatus(s, StatusSolicitacao.RASCUNHO, s.getStatus(), s.getAlunoId(),
                        "obs " + i));
                for (int a = 0; a < 2; a++) {
                    Anexo anexo = new Anexo(s, "doc" + a + ".pdf", "application/pdf", 2048L);
                    anexo.setTextoExtraido(TEXTO_SECRETO + " " + "x".repeat(2000));
                    anexo.registrarVerificacao(StatusVerificacao.VALIDO, TipoDetectado.EMENTA, "ok", "teste");
                    anexo = anexos.save(anexo);
                    conteudos.save(new AnexoConteudo(anexo, ("%PDF-1.4 " + i).getBytes(StandardCharsets.UTF_8)));
                }
            }
            return new Base(null, null, null, alunoId, doCatalogo.get(0).getId(), primeira, doProfessor);
        });

        String servidor = AuthTestSupport.bearer(UUID.randomUUID(), Perfil.SERVIDOR, cpfAleatorio());
        String professor = AuthTestSupport.bearer(professorId, Perfil.PROFESSOR, cpfAleatorio());
        String aluno = AuthTestSupport.bearer(alunoId, Perfil.ALUNO, cpfAleatorio());
        // Primeira requisicao de cada usuario grava a copia local (sincronizador): fora da contagem.
        for (String bearer : List.of(servidor, professor, aluno))
            mvc.perform(get("/cursos").header("Authorization", bearer)).andExpect(status().isOk());
        base = new Base(servidor, professor, aluno, criada.alunoId(), criada.cursoCoordenado(),
                criada.solicitacaoCatalogo(), criada.doProfessor());
    }

    /** Executa a requisicao e devolve quantos comandos SQL ela gerou (e quais). */
    private Medicao medir(String bearer, String url) throws Exception {
        ContadorSql.SQL.clear();
        String corpo = mvc.perform(get(url).header("Authorization", bearer))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        List<String> comandos = List.copyOf(ContadorSql.SQL);
        return new Medicao(comandos.size(), comandos, corpo);
    }

    /** Media de varias execucoes, so para o relatorio (nao e conferida). */
    private void imprimirTempo(String nome, String bearer, String url, int sql) throws Exception {
        int vezes = 30;
        for (int i = 0; i < 10; i++) // aquecimento (JIT e caches), fora da media
            mvc.perform(get(url).header("Authorization", bearer)).andExpect(status().isOk());
        long inicio = System.nanoTime();
        for (int i = 0; i < vezes; i++)
            mvc.perform(get(url).header("Authorization", bearer)).andExpect(status().isOk());
        double ms = (System.nanoTime() - inicio) / 1_000_000.0 / vezes;
        System.out.printf(Locale.ROOT, "[desempenho] %-28s | SQL %2d | %6.1f ms%n", nome, sql, ms);
    }

    private static void semTextoExtraidoNemBytes(Medicao m) {
        assertThat(m.comandos()).noneMatch(sql -> sql.toLowerCase(Locale.ROOT).contains("texto_extraido"));
        assertThat(m.comandos()).noneMatch(sql -> sql.toLowerCase(Locale.ROOT).contains("anexos_conteudo"));
        assertThat(m.corpo()).doesNotContain("textoExtraido").doesNotContain(TEXTO_SECRETO).doesNotContain("%PDF");
    }

    @Test
    void filaDaSecretariaEmUmaConsulta() throws Exception {
        Medicao m = medir(base.servidor(), "/aproveitamentos");
        assertThat(m.sql()).as("SQL da fila da secretaria: %s", m.comandos()).isLessThanOrEqualTo(3);
        assertThat(JsonPath.<List<Object>>read(m.corpo(), "$")).hasSizeGreaterThanOrEqualTo(SOLICITACOES);
        semTextoExtraidoNemBytes(m);
        imprimirTempo("Fila secretaria", base.servidor(), "/aproveitamentos", m.sql());
    }

    @Test
    void filaPorCursoSemNMaisUm() throws Exception {
        String url = "/aproveitamentos?cursoId=" + base.cursoCoordenado();
        Medicao m = medir(base.servidor(), url);
        assertThat(m.sql()).as("SQL da fila com cursoId: %s", m.comandos()).isLessThanOrEqualTo(3);
        assertThat(JsonPath.<List<Object>>read(m.corpo(), "$")).hasSize(SOLICITACOES / 4);
        semTextoExtraidoNemBytes(m);
        imprimirTempo("Fila com ?cursoId", base.servidor(), url, m.sql());
    }

    @Test
    void filaDoProfessorSemNMaisUmNaCoordenacao() throws Exception {
        Medicao m = medir(base.professor(), "/aproveitamentos");
        assertThat(m.sql()).as("SQL da fila do professor: %s", m.comandos()).isLessThanOrEqualTo(3);
        // So os cursos que coordena: pelo catalogo (curso 0) e pelo nome (curso antigo).
        assertThat(JsonPath.<List<Object>>read(m.corpo(), "$")).hasSize(base.doProfessor());
        semTextoExtraidoNemBytes(m);
        imprimirTempo("Fila do professor", base.professor(), "/aproveitamentos", m.sql());
    }

    @Test
    void detalheDaSecretariaComPoucasConsultas() throws Exception {
        String url = "/aproveitamentos/" + base.solicitacaoCatalogo();
        Medicao m = medir(base.servidor(), url);
        assertThat(m.sql()).as("SQL do detalhe: %s", m.comandos()).isLessThanOrEqualTo(6);
        assertThat(JsonPath.<List<Object>>read(m.corpo(), "$.anexos")).hasSize(2);
        assertThat(JsonPath.<String>read(m.corpo(), "$.anexos[0].motivoVerificacao")).isEqualTo("ok");
        semTextoExtraidoNemBytes(m);
        imprimirTempo("Detalhe (secretaria)", base.servidor(), url, m.sql());
    }

    @Test
    void detalheDoProfessorCoordenadorComPoucasConsultas() throws Exception {
        String url = "/aproveitamentos/" + base.solicitacaoCatalogo();
        Medicao m = medir(base.professor(), url);
        assertThat(m.sql()).as("SQL do detalhe do professor: %s", m.comandos()).isLessThanOrEqualTo(6);
        assertThat(JsonPath.<Boolean>read(m.corpo(), "$.podeDecidir")).isTrue();
        semTextoExtraidoNemBytes(m);
        imprimirTempo("Detalhe (professor)", base.professor(), url, m.sql());
    }

    @Test
    void detalheDoAlunoDonoSemMotivoDosAnexos() throws Exception {
        Medicao m = medir(base.aluno(), "/aproveitamentos/" + base.solicitacaoCatalogo());
        assertThat(m.sql()).as("SQL do detalhe do aluno: %s", m.comandos()).isLessThanOrEqualTo(6);
        assertThat(JsonPath.<Object>read(m.corpo(), "$.anexos[0].motivoVerificacao")).isNull();
        semTextoExtraidoNemBytes(m);
    }

    @Test
    void historicoComPoucasConsultas() throws Exception {
        String url = "/aproveitamentos/" + base.solicitacaoCatalogo() + "/historico";
        Medicao m = medir(base.servidor(), url);
        assertThat(m.sql()).as("SQL do historico: %s", m.comandos()).isLessThanOrEqualTo(3);
        assertThat(JsonPath.<List<Object>>read(m.corpo(), "$")).hasSize(2);
        imprimirTempo("Historico", base.servidor(), url, m.sql());
    }

    @Test
    void anexosParaOPollingEmDuasConsultas() throws Exception {
        String url = "/aproveitamentos/" + base.solicitacaoCatalogo() + "/anexos";
        Medicao m = medir(base.servidor(), url);
        assertThat(m.sql()).as("SQL de GET /{id}/anexos: %s", m.comandos()).isLessThanOrEqualTo(2);
        assertThat(JsonPath.<List<Object>>read(m.corpo(), "$")).hasSize(2);
        semTextoExtraidoNemBytes(m);
        imprimirTempo("Anexos (polling)", base.servidor(), url, m.sql());
    }
}
