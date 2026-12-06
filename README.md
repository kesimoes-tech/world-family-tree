# Atlas Family World

World Family Tree — primeira aplicação de genealogia com mapa de conexões e histórico de migrações.

## Recursos da versão 0.2
- Cadastro, edição e exclusão de pessoas.
- Relação de parentesco ligada a uma pessoa de referência.
- Ficha individual com notas, fonte e grau de confirmação.
- Árvore agrupada por pessoa de referência.
- Mapa visual de pessoas e vínculos.
- Histórico de migrações.
- Importação e exportação de dados em JSON.

## Privacidade e limitações
- Os dados ficam somente no armazenamento local do navegador (localStorage).
- Não existem contas, sincronização entre dispositivos ou pesquisa automática em registros públicos.
- O repositório contém somente o código. A ficha familiar privada fica no arquivo local `family-private.json`, ignorado pelo Git.
- Não cadastre CPF, endereço residencial ou documentos de pessoas vivas nesta versão.

## Executar
Abra `index.html` no navegador ou acesse a publicação no GitHub Pages.

## Base de contas e colaboração (preparada)
- Tela de cadastro e login por e-mail, condicionada à configuração do Supabase.
- Esquema SQL com famílias, membros, papéis, convites e auditoria, protegido por RLS.
- Instruções em `SUPABASE-SETUP.md`; esquema em `supabase-schema.sql`.
- A árvore ainda funciona localmente: sincronização e convites por e-mail não estão ativos até concluir a configuração e os testes.
- `supabase-config.js` deve receber somente a Project URL e a Publishable key. Nunca publique Secret/service_role.

## Próximas etapas
1. Criar banco privado e autenticação.
2. Permitir convites para familiares contribuírem com permissões.
3. Criar trilha de auditoria e validação de vínculos.
4. Conectar acervos históricos e fontes documentais.
5. Substituir o mapa ilustrativo por mapa geográfico com geocodificação.
