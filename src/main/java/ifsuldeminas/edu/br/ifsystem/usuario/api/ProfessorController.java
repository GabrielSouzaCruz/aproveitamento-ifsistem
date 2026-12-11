package ifsuldeminas.edu.br.ifsystem.usuario.api;

import ifsuldeminas.edu.br.ifsystem.seguranca.UsuarioAutenticado;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Cpf;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Perfil;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.StatusUsuario;
import ifsuldeminas.edu.br.ifsystem.usuario.domain.Usuario;
import ifsuldeminas.edu.br.ifsystem.usuario.repository.UsuarioRepository;
import ifsuldeminas.edu.br.ifsystem.usuario.service.AuthClient;
import ifsuldeminas.edu.br.ifsystem.usuario.service.AuthClient.Documento;
import ifsuldeminas.edu.br.ifsystem.usuario.service.UsuarioLocalService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Professores para a tela de coordenadores (somente SERVIDOR). A gestao dos usuarios e no ifsistem-auth. */
@RestController
@RequestMapping("/professores")
public class ProfessorController {
    /** {@code matricula} e o SIAPE do professor (null em contas antigas). */
    public record ProfessorResposta(UUID id, String nome, String cpf, String matricula) {
        static ProfessorResposta de(Usuario u) {
            return new ProfessorResposta(u.getId(), u.getNome(), u.getCpf(), u.getMatricula());
        }
    }

    /** Documento ja normalizado (so digitos) e o tipo. */
    record Busca(Documento tipo, String valor) {
        Predicate<Usuario> filtroLocal() {
            return tipo == Documento.CPF ? u -> valor.equals(u.getCpf()) : u -> valor.equals(u.getMatricula());
        }
    }

    private final UsuarioRepository usuarios;
    private final UsuarioLocalService locais;
    private final AuthClient auth;

    public ProfessorController(UsuarioRepository usuarios, UsuarioLocalService locais, AuthClient auth) {
        this.usuarios = usuarios;
        this.locais = locais;
        this.auth = auth;
    }

    /**
     * Sem parametro: professores ativos ja sincronizados (entraram ao menos uma vez). Com {@code cpf}, {@code siape}
     * ou {@code documento} (CPF ou SIAPE, decidido pelo formato): procura tambem no auth pelo filtro exato
     * correspondente (GET /usuarios?perfil=PROFESSOR&cpf= ou &matricula=, com o token do servidor) e sincroniza
     * o encontrado.
     */
    @GetMapping
    public List<ProfessorResposta> listar(@RequestParam(required = false) String cpf,
                                          @RequestParam(required = false) String siape,
                                          @RequestParam(required = false) String documento,
                                          @AuthenticationPrincipal Jwt jwt) {
        UsuarioAutenticado logado = UsuarioAutenticado.de(jwt);
        if (logado == null || logado.perfil() != Perfil.SERVIDOR)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas a secretaria");
        Busca busca = busca(cpf, siape, documento);
        Stream<Usuario> ativos = usuarios.findByPerfilAndStatusOrderByNome(Perfil.PROFESSOR, StatusUsuario.ATIVO).stream();
        if (busca != null) {
            List<AuthClient.UsuarioAuth> doAuth = auth.buscarProfessores(jwt.getTokenValue(), busca.tipo(), busca.valor())
                    .stream().filter(p -> p.perfil() == Perfil.PROFESSOR).toList();
            doAuth.forEach(p -> locais.gravar(p.id(), p.nome(), p.cpf(), p.matricula(), Perfil.PROFESSOR, p.ativo()));
            Set<UUID> retornados = doAuth.stream().map(AuthClient.UsuarioAuth::id).collect(Collectors.toSet());
            // O que o auth devolveu (ja filtrado la) ou o que bate com o documento; nada achado = 200 com lista vazia.
            Predicate<Usuario> local = busca.filtroLocal();
            ativos = usuarios.findByPerfilAndStatusOrderByNome(Perfil.PROFESSOR, StatusUsuario.ATIVO).stream()
                    .filter(u -> retornados.contains(u.getId()) || local.test(u));
        }
        return ativos.map(ProfessorResposta::de).toList();
    }

    /** Leva a mensagem do erro (ex.: "O IF Conect demorou...") ao front, que a mostra como esta. */
    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> erro(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("mensagem", String.valueOf(e.getReason())));
    }

    /** Null sem busca. {@code documento}: 11 digitos com CPF valido e CPF; qualquer outro numero e SIAPE. */
    static Busca busca(String cpf, String siape, String documento) {
        long informados = Stream.of(cpf, siape, documento).filter(v -> v != null && !v.isBlank()).count();
        if (informados == 0)
            return null;
        if (informados > 1)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe só um: cpf, siape ou documento");
        if (cpf != null && !cpf.isBlank())
            return new Busca(Documento.CPF, numero(cpf, "CPF"));
        if (siape != null && !siape.isBlank())
            return new Busca(Documento.SIAPE, numero(siape, "SIAPE"));
        String d = numero(documento, "CPF ou SIAPE");
        return new Busca(d.length() == 11 && Cpf.valido(d) ? Documento.CPF : Documento.SIAPE, d);
    }

    /** Tira mascara e espacos; letras ou nada sobrando dao 400. */
    private static String numero(String valor, String rotulo) {
        String d = valor.replaceAll("[\\s.\\-/]", "");
        if (!d.matches("\\d{1,20}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, rotulo + " inválido: use só números");
        return d;
    }
}
