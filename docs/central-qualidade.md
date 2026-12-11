# Central de Qualidade no Dashboard - proposta para revisao

Repositorio alvo: Kaneko23/Gestao-OS-Manutencao-Porto-Belo. Base main observada: be0d10e9b662aead60475afebdff4f0682c8560a (arvore Git retornada na inspeção). A integracao GitHub indicou push=true mas recusou a criacao da branch com HTTP 403, Resource not accessible by integration. Nenhum commit remoto ou deploy efetuado.

## Escopo
- Secao de qualidade abaixo dos paineis do dashboard, com tema existente, indicadores, unidades, evolucao mensal, temas e avaliacoes derivadas.
- Leitura somente; nao altera OS, Forms, Apps Script, banco ou permissoes existentes. Modo demo nao consulta dados institucionais. Sem dados reais ou segredos no pacote.
- Planejamento semestral de materiais fora deste patch: fonte ainda nao homologada.
- Nao permite registrar acoes corretivas no portal; o registro continua na planilha institucional. O dashboard exibe indicadores de acompanhamento e acoes sugeridas.

## Aplicacao pelo mantenedor, em branch de revisao
1. Usar uma copia atualizada do repositorio e criar uma branch local separada.
2. Este ZIP contem o codigo completo atualizado. Extrair sobre uma copia limpa e atualizada do repositorio, em branch separada. Nao substituir alteracoes posteriores ou apagar arquivos locais. Revisar `git diff` e arquivos novos antes do commit e push.
3. Executar `node --test tests/qualidade.test.cjs` na raiz do repositorio (Node 22); verificar tambem os scripts da copia com `node --check`.
4. Configurar o ambiente de preview Vercel, sem publicar chaves, sem compartilhar a planilha publicamente e sem contratar servicos. Configuracao apenas por administrador autorizado:
   - QUALITY_SUPABASE_URL: URL HTTPS do projeto Supabase existente, sem barra final.
   - QUALITY_SUPABASE_ANON_KEY: chave publica anon existente, armazenada como variavel de servidor.
   - QUALITY_ALLOWED_USER_IDS: UUIDs dos gestores autorizados (lista separada por virgula, confirmada pelo administrador). Nao usar todos os usuarios autenticados.
   - QUALITY_SHEET_ID: ID da planilha institucional existente.
   - QUALITY_GOOGLE_CLIENT_EMAIL: conta de servico Google dedicada com acesso de leitor a planilha, Sheets API habilitada; confirmar autorizacao institucional.
   - QUALITY_GOOGLE_PRIVATE_KEY: chave da conta de servico, somente no gerenciador de segredos Vercel. Nunca em arquivos, GitHub, chat ou frontend. Avaliar politica institucional antes de criar a chave.
5. Validar franquias e limites antes de ativar consultas. Sem garantia de custo zero em uso futuro. Nenhum servico pago necessario para o codigo ou testes locais; operacao real depende das contas existentes e respectivas cotas.
6. Em preview privado, validar login real autorizado, acesso negado a nao gestores, demo sem chamadas, logout, temas claro/escuro, dispositivos, valores comparados com a planilha, ausencia de resposta (sem nota), indisponibilidade e fluxo original. Verificar erros e cotas. Somente apos homologacao decidir merge/deploy.

## Evidencias e limites
13 testes Node com dados ficticios passaram. Sintaxe dos arquivos novos conferida. Os 14 arquivos originais foram reconstruidos e conferidos individualmente pelos hashes Git da main consultada; a atualizacao foi aplicada sobre essa base, com sintaxe verificada e 13 testes locais aprovados. Nao foi executado teste ponta a ponta com servicos reais, nem teste visual no Vercel, nem chamada real Google/Supabase. Sem configuracao o endpoint retorna indisponibilidade; nunca simula numeros. Dados do painel sao agregados/derivados, sem emails, tokens ou comentarios integrais. A API le apenas cinco intervalos fixos, com limite de detalhamento; nao faz gravacoes. A leitura por conta de servico exige governanca e compartilhamento privado autorizado.
