-- margem · esquema do banco
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- Pode rodar de novo sem perder dados (tudo é "if not exists" / "or replace").

-- ── Cadernos ──────────────────────────────────────────────────────────────
create table if not exists public.cadernos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome        text not null check (char_length(btrim(nome)) between 1 and 60),
  cor         text not null default 'verde' check (cor in ('verde', 'lilas', 'azul', 'ocre', 'grafite')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cadernos_user_updated on public.cadernos (user_id, updated_at desc);

-- ── Sessões de foco (usadas a partir da fatia 3) ──────────────────────────
create table if not exists public.sessoes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  caderno_id         uuid references public.cadernos(id) on delete set null,
  intencao           text check (intencao is null or char_length(intencao) <= 140),
  duracao_planejada  integer check (duracao_planejada is null or duracao_planejada between 1 and 600), -- minutos; null = livre
  iniciada_em        timestamptz not null default now(),
  encerrada_em       timestamptz,
  recordar           text check (recordar is null or char_length(recordar) <= 4000),
  created_at         timestamptz not null default now()
);
create index if not exists sessoes_user_inicio on public.sessoes (user_id, iniciada_em desc);

-- ── Notas ─────────────────────────────────────────────────────────────────
create table if not exists public.notas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  caderno_id  uuid not null references public.cadernos(id) on delete cascade,
  sessao_id   uuid references public.sessoes(id) on delete set null,
  texto       text not null check (char_length(btrim(texto)) between 1 and 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists notas_caderno_criada on public.notas (caderno_id, created_at desc);

-- ── Cartões + estado do FSRS (usados a partir da fatia 2) ─────────────────
create table if not exists public.cartoes (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  caderno_id      uuid not null references public.cadernos(id) on delete cascade,
  nota_id         uuid references public.notas(id) on delete set null,
  tipo            text not null default 'pergunta' check (tipo in ('pergunta', 'lacuna')),
  frente          text not null check (char_length(btrim(frente)) between 1 and 2000),
  verso           text not null check (char_length(verso) <= 2000),
  -- campos do ts-fsrs (Card)
  due             timestamptz not null default now(),
  stability       double precision not null default 0,
  difficulty      double precision not null default 0,
  elapsed_days    integer not null default 0,
  scheduled_days  integer not null default 0,
  learning_steps  integer not null default 0,
  reps            integer not null default 0,
  lapses          integer not null default 0,
  state           smallint not null default 0 check (state between 0 and 3), -- 0 novo · 1 aprendendo · 2 revisão · 3 reaprendendo
  last_review     timestamptz,
  suspenso        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists cartoes_user_due on public.cartoes (user_id, due) where not suspenso;
create index if not exists cartoes_caderno on public.cartoes (caderno_id);

-- ── Histórico de revisões (recalibra o FSRS com o seu uso) ────────────────
create table if not exists public.revisoes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  cartao_id          uuid not null references public.cartoes(id) on delete cascade,
  rating             smallint not null check (rating between 1 and 4), -- 1 esqueci · 2 difícil · 3 lembrei · 4 fácil
  state              smallint not null,
  due                timestamptz not null,
  stability          double precision not null,
  difficulty         double precision not null,
  elapsed_days       integer not null,
  last_elapsed_days  integer not null,
  scheduled_days     integer not null,
  learning_steps     integer not null default 0,
  review             timestamptz not null default now()
);
create index if not exists revisoes_user_review on public.revisoes (user_id, review desc);

-- ── updated_at automático + caderno "sobe" quando uma nota muda ───────────
create or replace function public.margem_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.margem_touch_caderno() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  update public.cadernos set updated_at = now()
   where id = coalesce(new.caderno_id, old.caderno_id) and user_id = (select auth.uid());
  return null;
end $$;

drop trigger if exists cadernos_touch on public.cadernos;
create trigger cadernos_touch before update on public.cadernos for each row execute function public.margem_touch();
drop trigger if exists notas_touch on public.notas;
create trigger notas_touch before update on public.notas for each row execute function public.margem_touch();
drop trigger if exists cartoes_touch on public.cartoes;
create trigger cartoes_touch before update on public.cartoes for each row execute function public.margem_touch();
drop trigger if exists notas_touch_caderno on public.notas;
create trigger notas_touch_caderno after insert or update or delete on public.notas
  for each row execute function public.margem_touch_caderno();

-- ── Segurança: cada pessoa só vê e mexe no que é seu ──────────────────────
alter table public.cadernos enable row level security;
alter table public.sessoes  enable row level security;
alter table public.notas    enable row level security;
alter table public.cartoes  enable row level security;
alter table public.revisoes enable row level security;

drop policy if exists "dono" on public.cadernos;
create policy "dono" on public.cadernos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "dono" on public.sessoes;
create policy "dono" on public.sessoes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (caderno_id is null or exists (
    select 1 from public.cadernos c where c.id = caderno_id and c.user_id = (select auth.uid()))));

drop policy if exists "dono" on public.notas;
create policy "dono" on public.notas for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.cadernos c where c.id = caderno_id and c.user_id = (select auth.uid())));

drop policy if exists "dono" on public.cartoes;
create policy "dono" on public.cartoes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.cadernos c where c.id = caderno_id and c.user_id = (select auth.uid())));

drop policy if exists "dono" on public.revisoes;
create policy "dono" on public.revisoes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.cartoes k where k.id = cartao_id and k.user_id = (select auth.uid())));

-- ── Trilha: etapas planejadas de cada caderno (importar trilha) ───────────
create table if not exists public.etapas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  caderno_id  uuid not null references public.cadernos(id) on delete cascade,
  titulo      text not null check (char_length(btrim(titulo)) between 1 and 140),
  ordem       integer not null default 0,
  feita       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists etapas_caderno_ordem on public.etapas (caderno_id, ordem);

alter table public.sessoes add column if not exists etapa_id uuid references public.etapas(id) on delete set null;

alter table public.etapas enable row level security;
drop policy if exists "dono" on public.etapas;
create policy "dono" on public.etapas for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.cadernos c where c.id = caderno_id and c.user_id = (select auth.uid())));

-- ── Trilha aninhada: disciplina/seção de cada etapa ───────────────────────
alter table public.etapas add column if not exists secao text;
do $$ begin
  alter table public.etapas add constraint etapas_secao_tamanho check (secao is null or char_length(secao) <= 80);
exception when duplicate_object then null; end $$;

-- ── Resumo do caderno (vem da trilha importada ou escrito à mão) ─────────
alter table public.cadernos add column if not exists resumo text;
do $$ begin
  alter table public.cadernos add constraint cadernos_resumo_tamanho check (resumo is null or char_length(resumo) <= 600);
exception when duplicate_object then null; end $$;
