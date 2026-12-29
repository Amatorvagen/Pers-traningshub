-- Polar-kopplingen. polar_auth nås bara av funktionen polar-callback (service role): RLS utan policy, inga rättigheter.
create table if not exists public.polar_auth (
  owner uuid primary key references auth.users(id) on delete cascade,
  polar_user text unique,
  token text,
  webhook_secret text,
  webhook_id text,
  state text,
  state_at timestamptz,
  connected_at timestamptz,
  synced_at timestamptz,
  last_error text
);
alter table public.polar_auth enable row level security;
revoke all on public.polar_auth from anon, authenticated;
grant all on public.polar_auth to service_role;

-- Hämtade pass som väntar på att läggas på ett loggat pass. Appen läser och bockar av dem.
create table if not exists public.polar_pass (
  id text primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  date text not null,
  start_ms bigint not null,
  sport text,
  samples jsonb not null,
  log_id bigint,
  dismissed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists polar_pass_owner on public.polar_pass(owner);
alter table public.polar_pass enable row level security;
revoke all on public.polar_pass from anon, authenticated;
grant select on public.polar_pass to authenticated;
grant update (log_id, dismissed) on public.polar_pass to authenticated;
grant all on public.polar_pass to service_role;
create policy polar_pass_las on public.polar_pass for select to authenticated using (owner = (select auth.uid()));
create policy polar_pass_bocka on public.polar_pass for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
