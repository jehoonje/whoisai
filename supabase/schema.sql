-- whoisai 방 저장용. 다른 앱과 DB를 같이 쓰므로 이름 앞에 whoisai_를 붙인다.
create table public.whoisai_rooms (
  id text primary key,
  version integer not null,
  state jsonb not null,
  start_at bigint not null,
  humans integer not null
);
create index whoisai_rooms_start_at on public.whoisai_rooms (start_at);
comment on table public.whoisai_rooms is 'whoisai: one row per game room, deleted after 24h. Server-only (service role); no RLS policies on purpose.';

-- 정책을 만들지 않아 브라우저에서는 읽을 수 없다. 서버의 secret key만 접근한다.
alter table public.whoisai_rooms enable row level security;
revoke all on public.whoisai_rooms from anon, authenticated;
grant select, insert, update, delete on public.whoisai_rooms to service_role;
