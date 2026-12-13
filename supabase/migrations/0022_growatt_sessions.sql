-- 0022_growatt_sessions: the user's Growatt session (the JSESSIONID cookie
-- from its login), encrypted in the app like the credentials, so requests
-- share one login instead of each logging in. Growatt ends a session about
-- 15 minutes after the login; the app only reuses one for 12. Deleted when
-- the Growatt details are saved or removed, and with the account.
create table private.growatt_sessions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ciphertext bytea not null,
  iv bytea not null check (octet_length(iv) = 12),
  auth_tag bytea not null check (octet_length(auth_tag) = 16),
  key_version smallint not null,
  saved_at timestamptz not null default now()
);

revoke all on private.growatt_sessions from public, anon, authenticated;

alter table private.growatt_sessions enable row level security;
alter table private.growatt_sessions force row level security;

grant select, insert, update, delete on private.growatt_sessions to app_server;

create policy own_rows on private.growatt_sessions to app_server
  using (user_id = private.current_user_id())
  with check (user_id = private.current_user_id());
