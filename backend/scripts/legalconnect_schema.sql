-- LegalConnect module schema + RLS (default-deny, participant-based).
-- Isolated migration: only creates NEW tables, only drops/recreates its OWN policies.
-- Safe to re-run.

create extension if not exists pgcrypto;

-- ============ Tables ============
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);

create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  check (blocker_id <> blocked_id),
  unique (blocker_id, blocked_id)
);

create table if not exists public.affiliations (
  id uuid primary key default gen_random_uuid(),
  lawyer_id uuid not null references public.profiles(id) on delete cascade,
  firm_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  check (lawyer_id <> firm_id),
  unique (lawyer_id, firm_id)
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  requirements text,
  location text,
  employment_type text,
  deadline date,
  eligible_applicants text not null default 'both' check (eligible_applicants in ('lawyer_only','student_only','both')),
  status text not null default 'draft' check (status in ('draft','published','closed','expired')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Applications survive job deletion: job_id -> set null, snapshot kept.
create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs(id) on delete set null,
  job_title_snapshot text,
  poster_id uuid references public.profiles(id) on delete set null,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  description text,
  resume_url text,
  status text not null default 'applied' check (status in ('applied','under_review','shortlisted','rejected','accepted')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (job_id, applicant_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  read boolean default false,
  created_at timestamptz default now(),
  check (sender_id <> recipient_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text,
  image_url text,
  image_urls text[] default '{}',
  created_at timestamptz default now()
);

-- (idempotent) ensure the multi-image column exists on pre-existing installs
alter table public.posts add column if not exists image_urls text[] default '{}';
-- (idempotent) cached rich link preview (og:title/description/image + site)
alter table public.posts add column if not exists link_preview jsonb;

create table if not exists public.post_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique (post_id, user_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

-- ============ Helper: current-user participation checks (SECURITY DEFINER) ============
create or replace function public.lc_connected(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.connections c
    where c.status = 'accepted'
      and ((c.requester_id = a and c.addressee_id = b) or (c.requester_id = b and c.addressee_id = a)));
$$;

-- ============ Enable RLS (default-deny) on every new table ============
do $$
declare t text;
begin
  for t in select unnest(array[
    'connections','blocks','affiliations','jobs','job_applications',
    'messages','posts','post_likes','post_comments'
  ]) loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
  end loop;
end $$;

-- Drop only THIS module's policies (prefixed lc_) for idempotency.
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname='public' and policyname like 'lc\_%' escape '\' loop
    execute format('drop policy if exists %I on public.%I;', r.policyname, r.tablename);
  end loop;
end $$;

-- connections: only the two participants (or superadmin) can see/act
create policy lc_conn_sel on public.connections for select using (requester_id = auth.uid() or addressee_id = auth.uid() or public.is_superadmin());
create policy lc_conn_ins on public.connections for insert with check (requester_id = auth.uid());
create policy lc_conn_upd on public.connections for update using (requester_id = auth.uid() or addressee_id = auth.uid()) with check (requester_id = auth.uid() or addressee_id = auth.uid());
create policy lc_conn_del on public.connections for delete using (requester_id = auth.uid() or addressee_id = auth.uid());

-- blocks: owner (blocker) only
create policy lc_block_sel on public.blocks for select using (blocker_id = auth.uid() or public.is_superadmin());
create policy lc_block_ins on public.blocks for insert with check (blocker_id = auth.uid());
create policy lc_block_del on public.blocks for delete using (blocker_id = auth.uid());

-- affiliations: the lawyer or the firm involved
create policy lc_aff_sel on public.affiliations for select using (lawyer_id = auth.uid() or firm_id = auth.uid() or public.is_superadmin());
create policy lc_aff_ins on public.affiliations for insert with check (lawyer_id = auth.uid());
create policy lc_aff_upd on public.affiliations for update using (lawyer_id = auth.uid() or firm_id = auth.uid()) with check (lawyer_id = auth.uid() or firm_id = auth.uid());
create policy lc_aff_del on public.affiliations for delete using (lawyer_id = auth.uid() or firm_id = auth.uid());

-- jobs: published readable by any authenticated; drafts only by owner; owner writes
create policy lc_job_sel on public.jobs for select using (status = 'published' or status = 'closed' or status = 'expired' or poster_id = auth.uid() or public.is_superadmin());
create policy lc_job_ins on public.jobs for insert with check (poster_id = auth.uid());
create policy lc_job_upd on public.jobs for update using (poster_id = auth.uid() or public.is_superadmin()) with check (poster_id = auth.uid() or public.is_superadmin());
create policy lc_job_del on public.jobs for delete using (poster_id = auth.uid() or public.is_superadmin());

-- applications: only the applicant and the job's poster (resume never public)
create policy lc_app_sel on public.job_applications for select using (applicant_id = auth.uid() or poster_id = auth.uid() or public.is_superadmin());
create policy lc_app_ins on public.job_applications for insert with check (applicant_id = auth.uid());
create policy lc_app_upd on public.job_applications for update using (poster_id = auth.uid() or applicant_id = auth.uid()) with check (poster_id = auth.uid() or applicant_id = auth.uid());

-- messages: only sender or recipient
create policy lc_msg_sel on public.messages for select using (sender_id = auth.uid() or recipient_id = auth.uid() or public.is_superadmin());
create policy lc_msg_ins on public.messages for insert with check (sender_id = auth.uid());
create policy lc_msg_upd on public.messages for update using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- feed posts: readable by any authenticated (public feed); author writes/deletes
create policy lc_post_sel on public.posts for select using (auth.role() = 'authenticated');
create policy lc_post_ins on public.posts for insert with check (author_id = auth.uid());
create policy lc_post_del on public.posts for delete using (author_id = auth.uid() or public.is_superadmin());

-- likes: authenticated read; owner writes own
create policy lc_like_sel on public.post_likes for select using (auth.role() = 'authenticated');
create policy lc_like_ins on public.post_likes for insert with check (user_id = auth.uid());
create policy lc_like_del on public.post_likes for delete using (user_id = auth.uid());

-- comments: authenticated read; owner writes; owner or post-author deletes
create policy lc_cmt_sel on public.post_comments for select using (auth.role() = 'authenticated');
create policy lc_cmt_ins on public.post_comments for insert with check (user_id = auth.uid());
create policy lc_cmt_del on public.post_comments for delete using (user_id = auth.uid() or public.is_superadmin());
