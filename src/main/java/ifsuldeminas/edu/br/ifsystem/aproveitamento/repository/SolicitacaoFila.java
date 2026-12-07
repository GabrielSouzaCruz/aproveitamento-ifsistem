package ifsuldeminas.edu.br.ifsystem.aproveitamento.repository;

import ifsuldeminas.edu.br.ifsystem.aproveitamento.api.AproveitamentoDtos.SolicitacaoResumo;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.StatusSolicitacao;

import java.util.List;
import java.util.UUID;

/** Fila/listagem de solicitacoes em uma consulta so, ja no formato da tabela (sem N+1). */
public interface SolicitacaoFila {
    /**
     * Filtros opcionais (null = sem filtro). {@code professorId} restringe aos cursos que o professor coordena:
     * por FK do catalogo, ou pelo nome do curso nas solicitacoes anteriores ao catalogo.
     * Ordem: atualizadas mais recentemente primeiro.
     */
    List<SolicitacaoResumo> fila(StatusSolicitacao status, UUID alunoId, UUID cursoId, UUID professorId);
}
