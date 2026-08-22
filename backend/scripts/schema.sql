-- LegalLens schema + RLS (default-deny). Phase 1: Auth/Profile/Verification/LegalLearn.
-- Safe to re-run.

create extension if not exists pgcrypto;

-- ============ Tables ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  username text unique not null,
  email text unique not null,
  phone text unique not null,
  dob date,
  gender text,
  identity text check (identity in ('general_public','law_student','lawyer','organization')),
  bio text,
  languages text[] default '{}',
  country text, state text, city text,
  avatar_url text,
  profile_completed boolean default false,
  is_superadmin boolean default false,
  is_instructor boolean default false,
  instructor_status text default 'none' check (instructor_status in ('none','pending','under_review','approved','rejected','resubmission_required')),
  is_banned boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.student_details (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  college text not null, course text not null, current_year text not null,
  roll_number text, student_id text, graduation_year int, linkedin text
);

create table if not exists public.lawyer_details (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  state_bar_council text not null,
  enrollment_number text unique not null,
  practice_status text not null,
  experience int, practice_areas text[] default '{}', courts text[] default '{}',
  chamber text, website text, linkedin text
);

create table if not exists public.organization_details (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  org_name text not null, org_type text not null,
  identifier_type text not null check (identifier_type in ('CIN','LLPIN','GSTIN')),
  registration_number text unique not null,
  rep_designation text not null,
  website text, address text, city text, state text
);

create table if not exists public.verifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','pending','under_review','approved','rejected','resubmission_required','revoked')),
  submitted_data jsonb default '{}',
  document_url text,
  review_note text,
  reviewer_id uuid,
  is_current boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.verification_history (
  id uuid primary key default gen_random_uuid(),
  verification_id uuid references public.verifications(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  from_status text, to_status text not null,
  actor_id uuid, note text,
  created_at timestamptz default now()
);

create table if not exists public.instructor_applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  description text not null,
  resume_url text,
  prefilled jsonb default '{}',
  status text not null default 'pending' check (status in ('pending','under_review','approved','rejected','resubmission_required')),
  review_note text,
  is_current boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.course_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text unique not null, description text, color text default '#0B6B53',
  created_at timestamptz default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, description text,
  category_id uuid references public.course_categories(id) on delete set null,
  difficulty text default 'beginner' check (difficulty in ('beginner','intermediate','advanced')),
  duration text, language text default 'English',
  thumbnail_url text,
  access_type text not null default 'restricted' check (access_type in ('free_open','restricted')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  rating_avg numeric default 0, rating_count int default 0, student_count int default 0,
  created_at timestamptz default now(), updated_at timestamptz default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null, order_index int default 0,
  video_url text, notes text, resources jsonb default '[]',
  created_at timestamptz default now()
);

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  title text not null, passing_percentage int default 60,
  created_at timestamptz default now()
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  question text not null, options jsonb not null default '[]',
  correct_index int not null default 0, order_index int default 0
);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  progress numeric default 0,
  enrolled_at timestamptz default now(),
  unique(user_id, course_id)
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  completed boolean default false, completed_at timestamptz,
  unique(user_id, lesson_id)
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  score numeric not null, passed boolean not null, answers jsonb default '[]',
  created_at timestamptz default now()
);

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  cert_id text unique not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  student_name text not null, course_title text not null, instructor_name text,
  completion_date date not null default current_date,
  created_at timestamptz default now(),
  unique(user_id, course_id)
);

create table if not exists public.course_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  course_id uuid not null references public.courses(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  review text,
  created_at timestamptz default now(),
  unique(user_id, course_id)
);

create table if not exists public.library_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null, slug text unique not null, color text default '#1D4ED8',
  created_at timestamptz default now()
);

create table if not exists public.library_books (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.library_categories(id) on delete set null,
  title text not null, author text, description text,
  cover_url text, file_url text,
  created_at timestamptz default now()
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_type text not null, item_id text not null,
  created_at timestamptz default now(),
  unique(user_id, item_type, item_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null, title text not null, body text, link text,
  read boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid, action text not null, target_type text, target_id text,
  detail jsonb default '{}', created_at timestamptz default now()
);

-- ============ Helper functions (SECURITY DEFINER to avoid RLS recursion) ============
create or replace function public.is_superadmin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_superadmin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.owns_course(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.courses c where c.id = cid and c.instructor_id = auth.uid());
$$;

-- ============ Enable RLS (default-deny) on every table ============
do $$
declare t text;
begin
  for t in select unnest(array[
    'profiles','student_details','lawyer_details','organization_details',
    'verifications','verification_history','instructor_applications',
    'course_categories','courses','lessons','quizzes','quiz_questions',
    'enrollments','lesson_progress','quiz_attempts','certificates','course_ratings',
    'library_categories','library_books','bookmarks','notifications','admin_audit'
  ]) loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
  end loop;
end $$;

-- Drop existing policies for idempotency, then recreate
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname='public' loop
    execute format('drop policy if exists %I on public.%I;', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles: authenticated can read; owner updates own; superadmin all
create policy p_profiles_read on public.profiles for select using (auth.role() = 'authenticated');
create policy p_profiles_ins on public.profiles for insert with check (auth.uid() = id or public.is_superadmin());
create policy p_profiles_upd on public.profiles for update using (auth.uid() = id or public.is_superadmin());

-- detail tables: owner + superadmin
create policy p_student_all on public.student_details for all using (profile_id = auth.uid() or public.is_superadmin()) with check (profile_id = auth.uid() or public.is_superadmin());
create policy p_lawyer_all on public.lawyer_details for all using (profile_id = auth.uid() or public.is_superadmin()) with check (profile_id = auth.uid() or public.is_superadmin());
create policy p_org_all on public.organization_details for all using (profile_id = auth.uid() or public.is_superadmin()) with check (profile_id = auth.uid() or public.is_superadmin());

-- verifications: owner + superadmin (updates restricted to superadmin at app layer)
create policy p_verif_sel on public.verifications for select using (profile_id = auth.uid() or public.is_superadmin());
create policy p_verif_ins on public.verifications for insert with check (profile_id = auth.uid());
create policy p_verif_upd on public.verifications for update using (public.is_superadmin());
create policy p_verifh_sel on public.verification_history for select using (profile_id = auth.uid() or public.is_superadmin());

-- instructor applications: owner + superadmin
create policy p_instapp_sel on public.instructor_applications for select using (profile_id = auth.uid() or public.is_superadmin());
create policy p_instapp_ins on public.instructor_applications for insert with check (profile_id = auth.uid());
create policy p_instapp_upd on public.instructor_applications for update using (public.is_superadmin());

-- categories: authenticated read, superadmin write
create policy p_ccat_sel on public.course_categories for select using (auth.role() = 'authenticated');
create policy p_ccat_w on public.course_categories for all using (public.is_superadmin()) with check (public.is_superadmin());
create policy p_lcat_sel on public.library_categories for select using (auth.role() = 'authenticated');
create policy p_lcat_w on public.library_categories for all using (public.is_superadmin()) with check (public.is_superadmin());

-- courses: read published (any authenticated) or own or superadmin; write owning instructor
create policy p_course_sel on public.courses for select using (status = 'published' or instructor_id = auth.uid() or public.is_superadmin());
create policy p_course_ins on public.courses for insert with check (instructor_id = auth.uid());
create policy p_course_upd on public.courses for update using (instructor_id = auth.uid() or public.is_superadmin());
create policy p_course_del on public.courses for delete using (instructor_id = auth.uid() or public.is_superadmin());

-- lessons/quizzes/questions: authenticated read; owning instructor writes
create policy p_lesson_sel on public.lessons for select using (auth.role() = 'authenticated');
create policy p_lesson_w on public.lessons for all using (public.owns_course(course_id) or public.is_superadmin()) with check (public.owns_course(course_id) or public.is_superadmin());
create policy p_quiz_sel on public.quizzes for select using (auth.role() = 'authenticated');
create policy p_quiz_w on public.quizzes for all using (public.owns_course(course_id) or public.is_superadmin()) with check (public.owns_course(course_id) or public.is_superadmin());
create policy p_qq_sel on public.quiz_questions for select using (auth.role() = 'authenticated');
create policy p_qq_w on public.quiz_questions for all using (exists(select 1 from public.quizzes q where q.id = quiz_id and (public.owns_course(q.course_id) or public.is_superadmin()))) with check (exists(select 1 from public.quizzes q where q.id = quiz_id and (public.owns_course(q.course_id) or public.is_superadmin())));

-- enrollments/progress/attempts/certs: owner only (+superadmin read)
create policy p_enr_all on public.enrollments for all using (user_id = auth.uid() or public.is_superadmin()) with check (user_id = auth.uid());
create policy p_lp_all on public.lesson_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy p_qa_all on public.quiz_attempts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy p_cert_sel on public.certificates for select using (user_id = auth.uid() or public.is_superadmin());
create policy p_cert_ins on public.certificates for insert with check (user_id = auth.uid());

-- ratings: authenticated read; owner writes own
create policy p_rate_sel on public.course_ratings for select using (auth.role() = 'authenticated');
create policy p_rate_w on public.course_ratings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- library books: authenticated read, superadmin write
create policy p_book_sel on public.library_books for select using (auth.role() = 'authenticated');
create policy p_book_w on public.library_books for all using (public.is_superadmin()) with check (public.is_superadmin());

-- bookmarks/notifications: owner only
create policy p_bm_all on public.bookmarks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy p_notif_all on public.notifications for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- audit: superadmin only
create policy p_audit_all on public.admin_audit for all using (public.is_superadmin()) with check (public.is_superadmin());
