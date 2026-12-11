package ifsuldeminas.edu.br.ifsystem.usuario.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Perfil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.net.SocketTimeoutException;
import java.net.http.HttpClient;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

/** Consulta a API /usuarios do ifsistem-auth com o token do proprio usuario (o auth so aceita SERVIDOR). */
@Component
public class AuthClient {
    private static final Logger log = LoggerFactory.getLogger(AuthClient.class);

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record UsuarioAuth(UUID id, String nome, String cpf, String matricula, Perfil perfil, boolean ativo) {
    }

    /** Pagina de GET /usuarios (o auth sempre responde paginado). */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Pagina(List<UsuarioAuth> conteudo) {
    }

    /** Por qual documento procurar o professor no auth; o valor e o nome do filtro exato de GET /usuarios. */
    public enum Documento {
        CPF("cpf"), SIAPE("matricula");

        private final String filtro;

        Documento(String filtro) {
            this.filtro = filtro;
        }
    }

    /** Sem estes limites uma chamada parada ao auth (ex.: servico hibernado) deixaria a tela carregando sem fim. */
    static final Duration TEMPO_CONEXAO = Duration.ofSeconds(10);
    static final Duration TEMPO_LEITURA = Duration.ofSeconds(30);
    static final String MSG_DEMOROU = "O IF Conect demorou para responder. Tente novamente.";

    private final RestClient http;

    @Autowired
    public AuthClient(@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String authUrl) {
        this(authUrl, TEMPO_CONEXAO, TEMPO_LEITURA);
    }

    AuthClient(String authUrl, Duration conexao, Duration leitura) {
        JdkClientHttpRequestFactory fabrica = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(conexao).build());
        fabrica.setReadTimeout(leitura);
        this.http = RestClient.builder().baseUrl(authUrl.replaceAll("/+$", "")).requestFactory(fabrica).build();
    }

    /** GET /usuarios?perfil=PROFESSOR&cpf=... (ou &matricula=... para o SIAPE): filtro exato no auth. */
    public List<UsuarioAuth> buscarProfessores(String accessToken, Documento documento, String valor) {
        try {
            Pagina r = http.get()
                    .uri(u -> u.path("/usuarios").queryParam("perfil", "PROFESSOR")
                            .queryParam(documento.filtro, valor).queryParam("size", 100).build())
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve().body(Pagina.class);
            return r == null || r.conteudo() == null ? List.of() : r.conteudo();
        } catch (HttpClientErrorException.NotFound e) {
            return List.of(); // sem resultado nao e erro
        } catch (RestClientException e) {
            if (estouroDeTempo(e)) {
                log.warn("Consulta de professores ao auth estourou o tempo: {}", e.getMessage());
                throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, MSG_DEMOROU);
            }
            // O detalhe (URL do auth etc.) vai so para o log; a mensagem abaixo aparece na tela.
            log.warn("Consulta de professores recusada pelo auth: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "O IF Conect não aceitou a consulta de professores. Tente novamente.");
        }
    }

    private static boolean estouroDeTempo(RestClientException e) {
        if (!(e instanceof ResourceAccessException))
            return false;
        for (Throwable c = e.getCause(); c != null; c = c.getCause())
            if (c instanceof HttpTimeoutException || c instanceof SocketTimeoutException)
                return true;
        return false;
    }
}
