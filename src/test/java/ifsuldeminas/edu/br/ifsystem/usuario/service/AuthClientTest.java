package ifsuldeminas.edu.br.ifsystem.usuario.service;

import com.sun.net.httpserver.HttpServer;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Perfil;
import ifsuldeminas.edu.br.ifsystem.usuario.service.AuthClient.Documento;
import ifsuldeminas.edu.br.ifsystem.usuario.service.AuthClient.UsuarioAuth;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** AuthClient contra um servidor HTTP de verdade: filtro exato na URL e leitura da resposta paginada do auth. */
class AuthClientTest {
    private static final UUID ID = UUID.fromString("3f2b8c1e-5a4d-4e7b-9c10-2d6f8a7b1c34");

    private HttpServer servidor;
    private final AtomicReference<String> consulta = new AtomicReference<>();
    private final AtomicReference<String> autorizacao = new AtomicReference<>();
    private volatile int status = 200;
    private volatile long demoraMs = 0;
    private volatile String corpoResposta = null;

    @BeforeEach
    void subir() throws Exception {
        servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/usuarios", troca -> {
            consulta.set(troca.getRequestURI().getRawQuery());
            try { Thread.sleep(demoraMs); } catch (InterruptedException ignorada) { Thread.currentThread().interrupt(); }
            autorizacao.set(troca.getRequestHeaders().getFirst("Authorization"));
            byte[] corpo = corpoResposta != null ? corpoResposta.getBytes(StandardCharsets.UTF_8) : ("""
                    {"conteudo":[{"id":"%s","nome":"Paulo Professor","cpf":"52998224725","email":"p@if.br",
                    "matricula":"1234567","telefone":null,"perfil":"PROFESSOR","status":"ATIVO","ativo":true}],
                    "pagina":0,"tamanho":100,"totalElementos":1,"totalPaginas":1}
                    """.formatted(ID)).getBytes(StandardCharsets.UTF_8);
            troca.getResponseHeaders().add("Content-Type", "application/json");
            troca.sendResponseHeaders(status, corpo.length);
            troca.getResponseBody().write(corpo);
            troca.close();
        });
        servidor.start();
    }

    @AfterEach
    void parar() {
        servidor.stop(0);
    }

    private AuthClient cliente() {
        return new AuthClient("http://127.0.0.1:" + servidor.getAddress().getPort() + "/");
    }

    @Test
    void buscaPorSiapeUsaOFiltroMatriculaELeAPagina() {
        List<UsuarioAuth> r = cliente().buscarProfessores("tok-123", Documento.SIAPE, "1234567");
        assertThat(consulta.get()).isEqualTo("perfil=PROFESSOR&matricula=1234567&size=100");
        assertThat(autorizacao.get()).isEqualTo("Bearer tok-123");
        assertThat(r).containsExactly(
                new UsuarioAuth(ID, "Paulo Professor", "52998224725", "1234567", Perfil.PROFESSOR, true));
    }

    @Test
    void buscaPorCpfUsaOFiltroCpf() {
        cliente().buscarProfessores("tok", Documento.CPF, "52998224725");
        assertThat(consulta.get()).isEqualTo("perfil=PROFESSOR&cpf=52998224725&size=100");
    }

    @Test
    void recusaDoAuthViraBadGateway() {
        status = 403;
        assertThatThrownBy(() -> cliente().buscarProfessores("tok", Documento.SIAPE, "1234567"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("502");
    }

    @Test
    void autoDemoraAlemDoLimiteDeLeituraViraGatewayTimeoutComMensagemParaATela() {
        demoraMs = 1500;
        AuthClient lento = new AuthClient("http://127.0.0.1:" + servidor.getAddress().getPort(),
                java.time.Duration.ofSeconds(2), java.time.Duration.ofMillis(300));
        assertThatThrownBy(() -> lento.buscarProfessores("tok", Documento.CPF, "52998224725"))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> {
                    assertThat(e.getStatusCode().value()).isEqualTo(504);
                    assertThat(e.getReason()).isEqualTo("O IF Conect demorou para responder. Tente novamente.");
                });
    }

    @Test
    void authForaDoArNaoEhTimeout() {
        int porta = servidor.getAddress().getPort();
        servidor.stop(0);
        assertThatThrownBy(() -> new AuthClient("http://127.0.0.1:" + porta).buscarProfessores("tok", Documento.CPF, "1"))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(502));
    }

    @Test
    void paginaVaziaEAuth404ViramListaVazia() {
        corpoResposta = "{\"conteudo\":[],\"pagina\":0,\"tamanho\":100,\"totalElementos\":0,\"totalPaginas\":0}";
        assertThat(cliente().buscarProfessores("tok", Documento.SIAPE, "999")).isEmpty();
        status = 404;
        assertThat(cliente().buscarProfessores("tok", Documento.SIAPE, "999")).isEmpty();
    }

    @Test
    void limitesPadraoSaoConexao10sELeitura30s() {
        assertThat(AuthClient.TEMPO_CONEXAO).isEqualTo(java.time.Duration.ofSeconds(10));
        assertThat(AuthClient.TEMPO_LEITURA).isEqualTo(java.time.Duration.ofSeconds(30));
    }
}
