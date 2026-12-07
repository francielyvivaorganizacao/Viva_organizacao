-- VIVA (main) — tabela da sincronização: viva_sync_data (rodar 1 VEZ, SE não existir)
-- Supabase > SQL Editor > New query > cole todo este arquivo > Run
-- Deve dar "Success. No rows returned".
--
-- A main NÃO usa as 10 tabelas por módulo para o backup: ela sincroniza o
-- localStorage inteiro (agenda, finanças, clientes, casa, metas, marketing
-- e hábitos) nesta única tabela, pelo VivaSync (supabase-sync.js).
-- Se a tabela não existir, o login trava na tela "Não foi possível conferir
-- os dados" — por isso este SQL. Se ela já existir, o CREATE ... IF NOT
-- EXISTS não muda nada e pode rodar sem medo.
-- (O SQL supabase-login-backup.sql, das colunas por módulo, NÃO é preciso
-- para o backup da main — ele só faria sentido se o backup fosse por
-- tabelas, como no branch de desenvolvimento.)

create table if not exists public.viva_sync_data (
  user_id uuid not null references auth.users(id) on delete cascade,
  data_key text not null,
  data jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, data_key)
);
alter table public.viva_sync_data enable row level security;
drop policy if exists "Usuario acessa so os proprios dados" on public.viva_sync_data;
create policy "Usuario acessa so os proprios dados" on public.viva_sync_data
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.viva_sync_data to authenticated;
