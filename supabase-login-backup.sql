-- VIVA — Login e backup: colunas que faltam (rodar 1 VEZ)
-- Supabase > SQL Editor > New query > cole todo este arquivo > Run
-- Deve dar "Success. No rows returned".
-- Sem isso o app continua funcionando: o supabase.js salva sem os campos
-- novos e avisa no console. Com isso, done/repeat/priority da agenda,
-- cliente_nome do financeiro do escritório e as contas pessoais passam
-- a ter backup na nuvem também.

-- Agenda: feito / repetição / prioridade (o app já usa esses campos)
alter table public.agenda add column if not exists done boolean not null default false;
alter table public.agenda add column if not exists repeat text not null default 'none';
alter table public.agenda add column if not exists priority boolean not null default false;

-- Financeiro do escritório: nome do cliente em texto (o app guarda texto, não uuid)
alter table public.financeiro_escritorio add column if not exists cliente_nome text;

-- Financeiro pessoal: contas (o app guarda accounts com nome, banco, saldo inicial e tipo)
create table if not exists public.contas_pessoais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null,
  banco text,
  saldo_inicial numeric(12,2) not null default 0,
  tipo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.contas_pessoais enable row level security;
drop policy if exists "Usuario acessa so os proprios dados" on public.contas_pessoais;
create policy "Usuario acessa so os proprios dados" on public.contas_pessoais
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.contas_pessoais to authenticated;
