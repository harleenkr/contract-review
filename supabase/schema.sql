-- Contract Review: feedback and chat history. No login, so there is no user_id.
begin;

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  rating smallint not null check (rating between 1 and 5),
  feedback text not null check (char_length(btrim(feedback)) between 1 and 2000),
  name text check (char_length(name) <= 100),
  email text check (char_length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  created_at timestamptz not null default now()
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  contract_name text not null check (char_length(btrim(contract_name)) between 1 and 300),
  question text not null check (char_length(question) <= 20000),
  response text not null check (char_length(response) <= 100000),
  citation text[],
  reasoning text,
  created_at timestamptz not null default now()
);

create index chat_messages_contract_created_idx
  on public.chat_messages (contract_name, created_at);

alter table public.feedback enable row level security;
alter table public.chat_messages enable row level security;

-- Take away the default table rights, then grant only what the app needs.
revoke all on public.feedback, public.chat_messages from anon, authenticated;

-- id and created_at are left out so the database always sets them.
grant insert (rating, feedback, name, email) on public.feedback to anon;
grant insert (contract_name, question, response, citation, reasoning) on public.chat_messages to anon;
grant select on public.chat_messages to anon;

create policy "anyone can send feedback" on public.feedback
  for insert to anon with check (true);
create policy "anyone can save a chat message" on public.chat_messages
  for insert to anon with check (true);
create policy "anyone can read chat messages" on public.chat_messages
  for select to anon using (true);

commit;
