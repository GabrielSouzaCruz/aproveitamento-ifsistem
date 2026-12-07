package ifsuldeminas.edu.br.ifsystem.aproveitamento.domain;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Projecao do anexo para telas e polling: sem textoExtraido e sem os bytes (que ficam em anexos_conteudo). */
public record AnexoResumo(UUID id, String nomeArquivo, Long tamanho, OffsetDateTime criadoEm,
                          StatusVerificacao statusVerificacao, TipoDetectado tipoDetectado,
                          String motivoVerificacao) {

    public static AnexoResumo de(Anexo a) {
        return new AnexoResumo(a.getId(), a.getNomeArquivo(), a.getTamanho(), a.getCriadoEm(),
                a.getStatusVerificacao(), a.getTipoDetectado(), a.getMotivoVerificacao());
    }
}
