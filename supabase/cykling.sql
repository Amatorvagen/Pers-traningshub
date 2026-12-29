-- Nyckeln som genvägen "Cykling till Friggan" använder. Bara kontrollsumman sparas, och bara funktionen cykling når tabellen.
create table if not exists public.cykling_nyckel (
  owner uuid primary key references auth.users(id) on delete cascade,
  hash text not null unique,
  skapad timestamptz not null default now(),
  senast timestamptz
);
alter table public.cykling_nyckel enable row level security;
revoke all on public.cykling_nyckel from anon, authenticated;
grant all on public.cykling_nyckel to service_role;
