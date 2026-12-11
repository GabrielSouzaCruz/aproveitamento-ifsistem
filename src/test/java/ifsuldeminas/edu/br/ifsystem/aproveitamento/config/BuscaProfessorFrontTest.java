package ifsuldeminas.edu.br.ifsystem.aproveitamento.config;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

/**
 * Tela #/coordenadores no Chrome headless, com a API simulada (src/test/resources/front): a busca de professor
 * por CPF/SIAPE precisa sempre liberar o botao (achou, vazio, erro e busca substituida por outra).
 * Sem Chrome na maquina (CHROME_BIN ou caminhos usuais) os testes sao ignorados.
 */
class BuscaProfessorFrontTest {
    private static final Path ESTATICOS = Path.of("src/main/resources/static");
    private static final Path SIMULADO = Path.of("src/test/resources/front");

    private static HttpServer servidor;
    private static Path chrome;

    @BeforeAll
    static void subir() throws IOException {
        chrome = acharChrome();
        servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/", troca -> {
            String caminho = troca.getRequestURI().getPath();
            Path arquivo;
            if (caminho.equals("/js/sso.js")) arquivo = SIMULADO.resolve("sso-simulado.js");
            else if (caminho.equals("/teste/busca.js")) arquivo = SIMULADO.resolve("busca-coordenadores.js");
            else arquivo = ESTATICOS.resolve(caminho.substring(1)).normalize();
            if (!arquivo.startsWith(ESTATICOS.normalize()) && !arquivo.startsWith(SIMULADO) || !Files.isRegularFile(arquivo)) {
                troca.sendResponseHeaders(404, -1);
                troca.close();
                return;
            }
            byte[] corpo = Files.readAllBytes(arquivo);
            if (caminho.equals("/aproveitamento.html"))
                corpo = new String(corpo, StandardCharsets.UTF_8)
                        .replace("</head>", "<script defer src=\"teste/busca.js\"></script></head>")
                        .getBytes(StandardCharsets.UTF_8);
            String nome = arquivo.getFileName().toString();
            troca.getResponseHeaders().add("Content-Type", nome.endsWith(".html") ? "text/html; charset=utf-8"
                    : nome.endsWith(".js") ? "text/javascript; charset=utf-8" : nome.endsWith(".css") ? "text/css" : "application/octet-stream");
            troca.sendResponseHeaders(200, corpo.length);
            troca.getResponseBody().write(corpo);
            troca.close();
        });
        servidor.start();
    }

    @AfterAll
    static void parar() {
        if (servidor != null) servidor.stop(0);
    }

    private static Path acharChrome() {
        List<String> candidatos = new java.util.ArrayList<>();
        if (System.getenv("CHROME_BIN") != null) candidatos.add(System.getenv("CHROME_BIN"));
        candidatos.addAll(List.of("C:/Program Files/Google/Chrome/Application/chrome.exe",
                "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
                "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
                "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"));
        return candidatos.stream().map(Path::of).filter(Files::isExecutable).findFirst().orElse(null);
    }

    /** Abre a tela no cenario e devolve o JSON gravado pelo roteiro em #saida. */
    private String rodar(String cenario, Path perfil) throws Exception {
        assumeTrue(chrome != null, "Chrome nao encontrado: teste de front ignorado");
        String url = "http://127.0.0.1:" + servidor.getAddress().getPort() + "/aproveitamento.html?cenario=" + cenario + "#/coordenadores";
        Process p = new ProcessBuilder(chrome.toString(), "--headless=new", "--disable-gpu", "--no-sandbox",
                "--user-data-dir=" + perfil, "--virtual-time-budget=20000", "--dump-dom", url)
                .redirectErrorStream(false).redirectError(ProcessBuilder.Redirect.DISCARD).start();
        String dom = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        assertThat(p.waitFor(60, TimeUnit.SECONDS)).as("Chrome terminou").isTrue();
        Matcher m = Pattern.compile("<pre id=\"saida\">(.*?)</pre>", Pattern.DOTALL).matcher(dom);
        assertThat(m.find()).as("roteiro gravou #saida; DOM: " + dom.substring(0, Math.min(dom.length(), 1500))).isTrue();
        return m.group(1).replace("&quot;", "\"").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">");
    }

    @Test
    void achouMostraOProfessorComBotaoDeVincularESpinnerSai(@TempDir Path perfil) throws Exception {
        String s = rodar("achou", perfil);
        assertThat(s).contains("\"carregandoSumiu\":true").contains("Paulo Professor").contains("SIAPE 1234567")
                .contains("\"temBotaoVincular\":true").contains("\"spinner\":false").doesNotContain("falha");
    }

    @Test
    void vazioMostraMensagemESpinnerSai(@TempDir Path perfil) throws Exception {
        String s = rodar("vazio", perfil);
        assertThat(s).contains("Nenhum professor encontrado para esse CPF/SIAPE.")
                .contains("\"temBotaoVincular\":false").contains("\"spinner\":false").doesNotContain("falha");
    }

    @Test
    void erroMostraAMensagemDoBackendESpinnerSai(@TempDir Path perfil) throws Exception {
        String s = rodar("erro", perfil);
        assertThat(s).contains("O IF Conect demorou para responder. Tente novamente.")
                .contains("\"spinner\":false").doesNotContain("falha");
    }

    @Test
    void novaBuscaCancelaAAnteriorEMostraOResultadoDaNova(@TempDir Path perfil) throws Exception {
        String s = rodar("duas", perfil);
        assertThat(s).contains("Paulo Professor").contains("\"temBotaoVincular\":true")
                .contains("\"spinner\":false").doesNotContain("falha");
    }
}
