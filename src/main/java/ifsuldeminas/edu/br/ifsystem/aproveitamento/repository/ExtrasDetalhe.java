package ifsuldeminas.edu.br.ifsystem.aproveitamento.repository;

import java.util.UUID;

/** Ver {@link SolicitacaoRepository#extrasDoDetalhe(UUID, UUID)}. */
public record ExtrasDetalhe(UUID novaTentativaId, Long coordenacoes) {
    public boolean coordena() {
        return coordenacoes != null && coordenacoes > 0;
    }
}
