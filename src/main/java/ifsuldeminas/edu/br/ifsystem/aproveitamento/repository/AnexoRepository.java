package ifsuldeminas.edu.br.ifsystem.aproveitamento.repository;

import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.Anexo;
import ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.AnexoResumo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AnexoRepository extends JpaRepository<Anexo, UUID> {
    List<Anexo> findBySolicitacaoId(UUID solicitacaoId);

    /** Anexos da solicitacao para exibir: so as colunas da tela (nada de textoExtraido nem bytes). */
    @Query("""
            select new ifsuldeminas.edu.br.ifsystem.aproveitamento.domain.AnexoResumo(
                a.id, a.nomeArquivo, a.tamanho, a.criadoEm, a.statusVerificacao, a.tipoDetectado, a.motivoVerificacao)
            from Anexo a where a.solicitacao.id = :solicitacaoId order by a.criadoEm, a.id""")
    List<AnexoResumo> resumosDaSolicitacao(@Param("solicitacaoId") UUID solicitacaoId);

    Optional<Anexo> findByIdAndSolicitacaoId(UUID id, UUID solicitacaoId);
}
