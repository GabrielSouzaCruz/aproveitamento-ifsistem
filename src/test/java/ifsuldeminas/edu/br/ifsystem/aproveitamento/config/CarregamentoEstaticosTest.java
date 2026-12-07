package ifsuldeminas.edu.br.ifsystem.aproveitamento.config;

import ifsuldeminas.edu.br.ifsystem.auth.TestJwtDecoderConfig;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/** Servidor real (porta aleatoria): Cache-Control do HTML e dos estaticos, ?v= nos includes e gzip. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestJwtDecoderConfig.class)
class CarregamentoEstaticosTest {
    private static final String CACHE_LONGO = "max-age=31536000, public";

    @Value("${local.server.port}")
    private int porta;

    private final HttpClient cliente = HttpClient.newHttpClient();

    private HttpResponse<String> get(String caminho, String... cabecalhos) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder(URI.create("http://localhost:" + porta + caminho));
        if (cabecalhos.length > 0)
            b.headers(cabecalhos);
        return cliente.send(b.GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/", "/index.html", "/aproveitamento.html", "/login.html", "/callback.html"})
    void htmlSemCache(String caminho) throws Exception {
        HttpResponse<String> r = get(caminho);
        assertThat(r.statusCode()).isEqualTo(200);
        assertThat(r.headers().firstValue("Cache-Control")).hasValue("no-cache");
        assertThat(r.headers().firstValue("Content-Type")).hasValueSatisfying(t -> assertThat(t).startsWith("text/html"));
    }

    @Test
    void htmlVersionaOsIncludesPeloConteudo() throws Exception {
        String html = get("/aproveitamento.html").body();
        assertThat(html).containsPattern("src=\"app\\.js\\?v=[0-9a-f]{10}\"")
                .containsPattern("src=\"js/sso\\.js\\?v=[0-9a-f]{10}\"")
                .containsPattern("href=\"style\\.css\\?v=[0-9a-f]{10}\"")
                .containsPattern("href=\"img/favicon\\.png\\?v=[0-9a-f]{10}\"")
                // Fonte sem versao: o preload precisa da mesma URL do url() do CSS.
                .contains("href=\"fonts/inter-latin.woff2\"")
                .doesNotContain("src=\"app.js\"");
        // Arquivos diferentes, hashes diferentes; e a URL versionada e servida.
        Matcher app = Pattern.compile("app\\.js\\?v=([0-9a-f]{10})").matcher(html);
        Matcher sso = Pattern.compile("sso\\.js\\?v=([0-9a-f]{10})").matcher(html);
        assertThat(app.find() && sso.find()).isTrue();
        assertThat(app.group(1)).isNotEqualTo(sso.group(1));
        assertThat(get("/app.js?v=" + app.group(1)).statusCode()).isEqualTo(200);
    }

    @Test
    void scriptsDasPaginasComDefer() throws Exception {
        for (String pagina : new String[]{"/aproveitamento.html", "/index.html", "/login.html", "/callback.html"}) {
            String html = get(pagina).body();
            assertThat(html).as(pagina).doesNotContainPattern("<script src=\"[^\"]+\"></script>");
            assertThat(html).as(pagina).containsPattern("<script defer src=\"js/sso\\.js\\?v=");
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"/app.js", "/style.css", "/js/sso.js", "/js/menu-gaveta.js", "/img/favicon.png",
            "/fonts/inter-latin.woff2"})
    void estaticosComCacheLongo(String caminho) throws Exception {
        HttpResponse<String> r = get(caminho);
        assertThat(r.statusCode()).isEqualTo(200);
        assertThat(r.headers().firstValue("Cache-Control")).hasValue(CACHE_LONGO);
    }

    @Test
    void apiNaoGanhaCacheLongo() throws Exception {
        HttpResponse<String> r = get("/config");
        assertThat(r.statusCode()).isEqualTo(200);
        assertThat(r.headers().firstValue("Cache-Control").orElse("")).doesNotContain("max-age=31536000");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/app.js", "/style.css", "/aproveitamento.html"})
    void textoComprimidoComGzip(String caminho) throws Exception {
        HttpResponse<String> r = get(caminho, "Accept-Encoding", "gzip");
        assertThat(r.statusCode()).isEqualTo(200);
        assertThat(r.headers().firstValue("Content-Encoding")).hasValue("gzip");
    }
}
