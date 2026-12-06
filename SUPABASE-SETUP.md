# Configuração do Atlas com Supabase

## O que esta etapa prepara
- Login e cadastro por e-mail e senha.
- Famílias separadas por permissões no banco (RLS).
- Papéis: proprietário, editor, colaborador e leitor.
- Convites com token aleatório, validade de 7 dias e conferência do e-mail.
- Registro de auditoria para futuras alterações compartilhadas.

## Configuração necessária no painel Supabase
1. Crie um projeto no painel do Supabase.
2. No SQL Editor, execute todo o conteúdo de `supabase-schema.sql`.
3. Em Project Settings / API, copie a Project URL e a Publishable key (sb_publishable_...). Não use Secret key nem service_role.
4. Preencha os dois campos em `supabase-config.js`.
5. Em Authentication / URL Configuration, adicione como Site URL e Redirect URL: https://kesimoes-tech.github.io/world-family-tree/.
6. Mantenha a confirmação de e-mail ativada.

## Segurança
A chave publishable pode ficar no navegador porque o acesso é limitado pelas políticas RLS. A chave Secret/service_role nunca deve ser publicada. Convites geram um token de uso único; o envio automático de e-mail será ligado por uma Edge Function na etapa de ativação, usando segredo apenas no servidor.

## Estado atual
O site ainda mantém a árvore local no navegador. Não faça upload de dados familiares reais até que a conexão e os testes de isolamento entre contas estejam concluídos. A sincronização e os convites por e-mail não são considerados ativos até a configuração do projeto e a etapa de integração.
