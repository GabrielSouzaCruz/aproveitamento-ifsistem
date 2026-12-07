-- A copia local guarda a matricula vinda da claim "matricula" do ifsistem-auth: matricula do aluno ou SIAPE,
-- so digitos. Valores legados que nao sao so digitos (ex.: PRO-<cpf>, SER-<cpf>, DEMO-...) viram NULL, como no auth;
-- nada e inventado. A proxima requisicao do usuario (ou a busca de professor) traz o numero real, se houver.
-- "So digitos" sem expressao regular, para funcionar igual no PostgreSQL e no H2 dos testes.
UPDATE usuarios SET matricula = NULL
 WHERE matricula = ''
    OR TRANSLATE(matricula, '123456789', '000000000') <> REPEAT('0', LENGTH(matricula));
