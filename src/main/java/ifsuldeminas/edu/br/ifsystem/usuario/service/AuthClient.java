package ifsuldeminas.edu.br.ifsystem.usuario.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Perfil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

/** Consulta a API /usuarios do ifsistem-auth com o token do proprio usuario (o auth so aceita SERVIDOR). */
@Component
public class AuthClient {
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

    private final RestClient http;

    public AuthClient(@Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String authUrl) {
        this.http = RestClient.builder().baseUrl(authUrl.replaceAll("/+$", "")).build();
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
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "O ifsistem-auth nao aceitou a consulta de professores: " + e.getMessage());
        }
    }
}
