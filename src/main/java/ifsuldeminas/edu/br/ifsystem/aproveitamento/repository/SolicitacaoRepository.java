package ifsuldeminas.edu.br.ifsystem.aproveitamento.repository;

import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.Solicitacao;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.StatusSolicitacao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SolicitacaoRepository extends JpaRepository<Solicitacao, UUID>, SolicitacaoFila {
    /** Carrega a disciplina do catalogo junto: o parecer da IA roda fora de transacao (sem open-in-view). */
    @Override
    @EntityGraph(attributePaths = "disciplinaCursoDestino")
    Optional<Solicitacao> findById(UUID id);

    List<Solicitacao> findByAlunoId(UUID alunoId);

    Optional<Solicitacao> findBySolicitacaoOrigemId(UUID origemId);

    List<Solicitacao> findByStatus(StatusSolicitacao status);

    /**
     * Dados extras do detalhe numa consulta so: id da nova tentativa (se houver) e quantas coordenacoes do
     * curso da solicitacao o professor tem (mesma regra de CatalogoService.coordena; 0 com professorId nulo).
     */
    @Query("""
            select new ifsuldeminas.edu.br.ifsystem.aproveitamento.repository.ExtrasDetalhe(
                (select n.id from Solicitacao n where n.solicitacaoOrigem.id = s.id),
                (select count(c.id) from Coordenador c join c.curso cc
                    where c.professorId = :professorId
                      and (cc.id = d.curso.id or (d.id is null and cc.nome = s.curso))))
            from Solicitacao s left join s.disciplinaCursoDestino d where s.id = :id""")
    Optional<ExtrasDetalhe> extrasDoDetalhe(@Param("id") UUID id, @Param("professorId") UUID professorId);
}
