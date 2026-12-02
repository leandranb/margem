# ¶ margem

App pessoal de estudos: sessões de foco, notas que viram cartões e revisão espaçada (FSRS).

Publicado em **https://leandranb.github.io/margem/**

## Fatias

1. ✅ Login, cadernos e notas
2. ✅ Cartões (pergunta / lacuna) e revisão com FSRS
3. ✅ Sessão de foco (timer, intenção, notas ao lado)
4. ✅ Fechamento (recordar → comparar → cartões)
5. ✅ Hoje (tela inicial)
6. ✅ Importar trilha (cronograma → cadernos e etapas, sem IA no app)

## Configurar o Supabase (uma vez)

1. **Tabelas:** *SQL Editor → New query*, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em *Run*. Dá pra rodar de novo sem perder dados.
2. **Login sem link de confirmação:** *Authentication → Sign In / Providers → Email* → desligue **Confirm email**.
3. Abra o app, clique em **Criar conta** e cadastre e-mail e senha.
4. **Feche novos cadastros:** *Authentication → Sign In / Providers* → desligue **Allow new users to sign up**.

As chaves ficam em [`src/config.ts`](src/config.ts). Só a chave *publishable* vai no código; quem protege os dados é o RLS do `schema.sql`. Nunca use a `secret` / `service_role` aqui.

## Publicar

A cada push na `main`, o GitHub Actions gera o build e publica no Pages.
Uma vez só: *Settings → Pages → Build and deployment → Source* = **GitHub Actions**.

## Rodar no computador

```bash
npm install
npm run dev
```

Em desenvolvimento aparece uma chave no rodapé: **Real / Demo / Pior caso / Vazio / Um / 1.000**.
Ela troca o Supabase por dados de teste (`?data=worst` etc.) pra ver como as telas aguentam nomes enormes,
links sem espaço, listas vazias e listas gigantes. Não existe no app publicado.

## Estrutura

```
src/
  config.ts            chaves públicas + limites (iguais aos do banco)
  data/                tipos, repo do Supabase, repo de teste e fixtures
  pages/               Entrar, Hoje, Cadernos, Caderno, NovaSessao, Sessao, Fechamento, Revisar, Importar
  components/          Layout, seletor de cor, texto com links, chave de dados
  lib/format.ts        números, plural, durações, datas relativas
  lib/fsrs.ts          agendamento das revisões (ts-fsrs)
  lib/timer.ts         relógio da sessão de foco
  lib/trilha.ts        pedido pro Claude + leitura da resposta colada
supabase/schema.sql    tabelas, limites e segurança (RLS)
```
