-- Indices das consultas das telas (fila, detalhe, historico, parecer e pre-diagnostico).
-- solicitacao_origem_id ja tem indice: o UNIQUE uk_solicitacao_origem (V3).

-- Fila: ordenada pela ultima atualizacao.
CREATE INDEX IF NOT EXISTS idx_solicitacoes_atualizado_em ON solicitacoes_aproveitamento (atualizado_em DESC);

-- Pares (solicitacao, data): atendem "da solicitacao X, em ordem de data" e "o mais recente da solicitacao X".
-- O indice composto tambem cobre a busca so por solicitacao_id, entao o indice simples da V1 sai.
CREATE INDEX IF NOT EXISTS idx_historico_solicitacao_data ON historico_status (solicitacao_id, criado_em);
DROP INDEX IF EXISTS idx_historico_solicitacao;

CREATE INDEX IF NOT EXISTS idx_pareceres_solicitacao_data ON pareceres_ia (solicitacao_id, gerado_em);
DROP INDEX IF EXISTS idx_pareceres_solicitacao;

CREATE INDEX IF NOT EXISTS idx_pre_diagnosticos_solicitacao_data ON pre_diagnosticos (solicitacao_id, criado_em);
DROP INDEX IF EXISTS idx_pre_diagnosticos_solicitacao;
