-- Supabase SQL Editor에서 한 번 실행한다.
create table if not exists public.rooms (
  id text primary key,
  version integer not null,
  state jsonb not null,
  start_at bigint not null,
  humans integer not null
);
create index if not exists rooms_start_at on public.rooms (start_at);

-- 정책을 만들지 않아 브라우저에서는 읽을 수 없다. 서버의 secret key만 접근한다.
alter table public.rooms enable row level security;
revoke all on public.rooms from anon, authenticated;
grant select, insert, update, delete on public.rooms to service_role;
