package ifsuldeminas.edu.br.ifsystem.aproveitamento.repository;

import ifsuldeminas.edu.br.ifsystem.aproveitamento.api.AproveitamentoDtos.SolicitacaoResumo;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.StatusSolicitacao;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * JPQL montado so com os filtros informados (evita "(:p is null or ...)", que o Postgres nao consegue tipar).
 * O filtro do professor espelha CatalogoService.coordena, como EXISTS na mesma consulta.
 */
class SolicitacaoFilaImpl implements SolicitacaoFila {
    @PersistenceContext
    private EntityManager em;

    @Override
    public List<SolicitacaoResumo> fila(StatusSolicitacao status, UUID alunoId, UUID cursoId, UUID professorId) {
        StringBuilder jpql = new StringBuilder("""
                select new ifsuldeminas.edu.br.ifsystem.aproveitamento.api.AproveitamentoDtos$SolicitacaoResumo(
                    s.id, s.alunoId, s.curso, s.disciplinaDestino, s.status, s.atualizadoEm, o.id)
                from Solicitacao s left join s.solicitacaoOrigem o left join s.disciplinaCursoDestino d
                where 1 = 1""");
        Map<String, Object> params = new LinkedHashMap<>();
        if (status != null) {
            jpql.append(" and s.status = :status");
            params.put("status", status);
        }
        if (alunoId != null) {
            jpql.append(" and s.alunoId = :alunoId");
            params.put("alunoId", alunoId);
        }
        if (cursoId != null) {
            jpql.append(" and d.curso.id = :cursoId");
            params.put("cursoId", cursoId);
        }
        if (professorId != null) {
            jpql.append("""
                     and exists (select c.id from Coordenador c join c.curso cc
                         where c.professorId = :professorId
                           and (cc.id = d.curso.id or (d.id is null and cc.nome = s.curso)))""");
            params.put("professorId", professorId);
        }
        jpql.append(" order by s.atualizadoEm desc, s.id");
        TypedQuery<SolicitacaoResumo> q = em.createQuery(jpql.toString(), SolicitacaoResumo.class);
        params.forEach(q::setParameter);
        return q.getResultList();
    }
}
