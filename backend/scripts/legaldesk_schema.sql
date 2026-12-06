-- LegalDesk module schema + RLS (default-deny, owner-only). Safe to re-run.
-- No is_superadmin() policies: SuperAdmin can never read LegalDesk content.
create extension if not exists pgcrypto;
create extension if not exists vector;

create table if not exists public.desk_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New chat',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.desk_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.desk_chats(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz default now()
);

create table if not exists public.desk_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  filename text not null,
  mime text,
  size_bytes integer,
  storage_path text,
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  error text,
  created_at timestamptz default now()
);

create table if not exists public.desk_doc_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.desk_documents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding vector(768)
);

create table if not exists public.desk_chat_documents (
  chat_id uuid not null references public.desk_chats(id) on delete cascade,
  document_id uuid not null references public.desk_documents(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (chat_id, document_id)
);

-- Platform knowledge (service role only). source_type is plain text so 'news' (LegalEyes) can be added later.
create table if not exists public.desk_knowledge (
  id uuid primary key default gen_random_uuid(),
  source_type text not null,
  source_id text not null,
  course_id uuid,
  chunk_index integer not null default 0,
  title text,
  content text not null,
  embedding vector(768),
  updated_at timestamptz default now(),
  unique (source_type, source_id, chunk_index)
);

-- (idempotent) per-message metadata, e.g. suggested course cards
alter table public.desk_messages add column if not exists meta jsonb;

-- Per-user LegalDesk preferences (answer language).
create table if not exists public.desk_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  language text not null default 'en' check (language in ('en','hi','hinglish')),
  updated_at timestamptz default now()
);

create table if not exists public.desk_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  count integer not null default 0,
  primary key (user_id, day)
);

create index if not exists desk_chats_user_idx on public.desk_chats(user_id, updated_at desc);
create index if not exists desk_messages_chat_idx on public.desk_messages(chat_id, created_at);
create index if not exists desk_documents_user_idx on public.desk_documents(user_id, created_at desc);
create index if not exists desk_doc_chunks_doc_idx on public.desk_doc_chunks(document_id, chunk_index);
create index if not exists desk_knowledge_course_idx on public.desk_knowledge(course_id);
create index if not exists desk_doc_chunks_emb_idx on public.desk_doc_chunks using hnsw (embedding vector_cosine_ops);
create index if not exists desk_knowledge_emb_idx on public.desk_knowledge using hnsw (embedding vector_cosine_ops);

-- ============ RLS: enable + force on every table ============
do $$
declare t text;
begin
  for t in select unnest(array['desk_chats','desk_messages','desk_documents','desk_doc_chunks','desk_chat_documents','desk_knowledge','desk_usage','desk_prefs']) loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
  end loop;
end $$;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname='public' and policyname like 'desk\_%' escape '\' loop
    execute format('drop policy if exists %I on public.%I;', r.policyname, r.tablename);
  end loop;
end $$;

create policy desk_chats_own on public.desk_chats for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy desk_messages_own on public.desk_messages for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy desk_documents_own on public.desk_documents for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy desk_doc_chunks_own on public.desk_doc_chunks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy desk_chat_documents_own on public.desk_chat_documents for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy desk_usage_own_sel on public.desk_usage for select using (user_id = auth.uid());
create policy desk_prefs_own on public.desk_prefs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- desk_knowledge: RLS on, NO policies (service role only).

-- ============ Vector search (allowed-ids passed in; invoker rights) ============
create or replace function public.desk_match_knowledge(
  query_embedding vector(768), allowed_course_ids uuid[], open_types text[], match_count int, min_similarity float)
returns table (id uuid, source_type text, source_id text, course_id uuid, title text, content text, similarity float)
language sql stable set search_path = public as $$
  select k.id, k.source_type, k.source_id, k.course_id, k.title, k.content,
         1 - (k.embedding <=> query_embedding) as similarity
  from public.desk_knowledge k
  where k.embedding is not null
    and ((k.course_id is null and k.source_type = any(open_types))
         or (k.course_id is not null and k.course_id = any(allowed_course_ids)))
    and 1 - (k.embedding <=> query_embedding) >= min_similarity
  order by k.embedding <=> query_embedding
  limit match_count;
$$;

create or replace function public.desk_match_doc_chunks(
  query_embedding vector(768), owner_id uuid, allowed_doc_ids uuid[], match_count int, min_similarity float)
returns table (id uuid, document_id uuid, chunk_index int, content text, similarity float)
language sql stable set search_path = public as $$
  select c.id, c.document_id, c.chunk_index, c.content, 1 - (c.embedding <=> query_embedding) as similarity
  from public.desk_doc_chunks c
  where c.user_id = owner_id and c.document_id = any(allowed_doc_ids) and c.embedding is not null
    and 1 - (c.embedding <=> query_embedding) >= min_similarity
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- Atomic daily-cap consume: returns new count, or -1 when the cap is reached.
create or replace function public.desk_consume(p_user uuid, p_limit int)
returns int language plpgsql set search_path = public as $$
declare c int;
begin
  insert into public.desk_usage(user_id, day, count)
  values (p_user, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (user_id, day) do update set count = public.desk_usage.count + 1
    where public.desk_usage.count < p_limit
  returning count into c;
  if c is null or c > p_limit then return -1; end if;
  return c;
end $$;

create or replace function public.desk_refund(p_user uuid)
returns void language sql set search_path = public as $$
  update public.desk_usage set count = greatest(count - 1, 0)
  where user_id = p_user and day = (now() at time zone 'Asia/Kolkata')::date;
$$;

revoke execute on function public.desk_match_knowledge(vector, uuid[], text[], int, float) from public, anon, authenticated;
revoke execute on function public.desk_match_doc_chunks(vector, uuid, uuid[], int, float) from public, anon, authenticated;
revoke execute on function public.desk_consume(uuid, int) from public, anon, authenticated;
revoke execute on function public.desk_refund(uuid) from public, anon, authenticated;
grant execute on function public.desk_match_knowledge(vector, uuid[], text[], int, float) to service_role;
grant execute on function public.desk_match_doc_chunks(vector, uuid, uuid[], int, float) to service_role;
grant execute on function public.desk_consume(uuid, int) to service_role;
grant execute on function public.desk_refund(uuid) to service_role;
