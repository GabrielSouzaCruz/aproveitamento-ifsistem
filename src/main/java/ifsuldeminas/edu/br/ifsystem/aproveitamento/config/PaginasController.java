package ifsuldeminas.edu.br.ifsystem.aproveitamento.config;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Paginas HTML do front (static/*.html) sem cache, com {@code ?v=<hash do conteudo>} nos includes de JS, CSS e
 * imagens: esses arquivos tem cache longo (spring.web.resources.cache), e o hash muda a URL quando o arquivo muda,
 * entao a atualizacao chega ao navegador sem esperar o cache expirar. As fontes ficam sem versao: o preload do HTML
 * e o url() do CSS precisam da mesma URL.
 */
@Controller
public class PaginasController {
    private static final Pattern INCLUDE =
            Pattern.compile("(src|href)=\"((?:js/|img/)[^\"?#]+|app\\.js|style\\.css)\"");
    private static final MediaType HTML = new MediaType(MediaType.TEXT_HTML, StandardCharsets.UTF_8);

    private final Map<String, String> paginas = new ConcurrentHashMap<>();
    private final Map<String, String> hashes = new ConcurrentHashMap<>();

    @GetMapping("/")
    public ResponseEntity<String> inicio() {
        return pagina("index.html");
    }

    @GetMapping("/{nome:[a-z][a-z0-9-]*\\.html}")
    public ResponseEntity<String> pagina(@PathVariable String nome) {
        String html = paginas.computeIfAbsent(nome, this::versionar);
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).contentType(HTML).body(html);
    }

    private String versionar(String nome) {
        String original = new String(ler("static/" + nome), StandardCharsets.UTF_8);
        Matcher m = INCLUDE.matcher(original);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            String arquivo = m.group(2);
            if (!new ClassPathResource("static/" + arquivo).exists()) { // include quebrado: fica como esta
                m.appendReplacement(sb, Matcher.quoteReplacement(m.group()));
                continue;
            }
            String hash = hashes.computeIfAbsent(arquivo, a -> hash(ler("static/" + a)));
            m.appendReplacement(sb, Matcher.quoteReplacement(m.group(1) + "=\"" + arquivo + "?v=" + hash + "\""));
        }
        m.appendTail(sb);
        return sb.toString();
    }

    private static byte[] ler(String caminho) {
        ClassPathResource r = new ClassPathResource(caminho);
        if (!r.exists())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pagina nao encontrada");
        try (InputStream in = r.getInputStream()) {
            return in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String hash(byte[] conteudo) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(conteudo)).substring(0, 10);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
