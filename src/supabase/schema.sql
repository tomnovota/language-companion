-- Language Companion: database and photo storage.
--
-- Run this once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- It is safe to run again: every statement checks whether its object already exists.
--
-- Every table belongs to one user (auth.users) and is removed with the account. Row level
-- security lets a signed-in user read and write only their own rows and photos.

-- ---------------------------------------------------------------- tables

-- The profile settings and the user's own history categories.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  categories text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- One saved translation, follow-up chat or Talk conversation. `data` holds the whole Encounter
-- of app/contract.ts, so new fields there need no database change.
create table if not exists public.encounters (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  created_at bigint not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- One flashcard of the Learn screen and how the learner last marked it.
create table if not exists public.cards (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  target text not null,
  meaning text not null default '',
  pronunciation text not null default '',
  context text not null default '',
  status text check (status in ('got-it', 'again')),
  marked_at bigint,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- AI requests per user and day, for the daily limit. Written only by count_request() below.
create table if not exists public.usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  requests integer not null default 0,
  primary key (user_id, day)
);

-- ---------------------------------------------------------------- row level security

alter table public.profiles enable row level security;
alter table public.encounters enable row level security;
alter table public.cards enable row level security;
alter table public.usage enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own encounters" on public.encounters;
create policy "own encounters" on public.encounters for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own cards" on public.cards;
create policy "own cards" on public.cards for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Users may see their own usage, but not change it.
drop policy if exists "read own usage" on public.usage;
create policy "read own usage" on public.usage for select to authenticated
  using ((select auth.uid()) = user_id);

-- Counts one AI request of the signed-in user and returns today's count. The API route compares
-- it with DAILY_REQUEST_LIMIT. Calling it directly only uses up the caller's own allowance.
create or replace function public.count_request()
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.usage (user_id, day, requests)
  values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set requests = public.usage.requests + 1
  returning requests;
$$;
revoke execute on function public.count_request() from public, anon;
grant execute on function public.count_request() to authenticated;

-- ---------------------------------------------------------------- photo storage

-- Private bucket; each user's photos live in a folder named after their user id:
-- photos/<user id>/<random id>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "read own photos" on storage.objects;
create policy "read own photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "upload own photos" on storage.objects;
create policy "upload own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "delete own photos" on storage.objects;
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- ---------------------------------------------------------------- Learn agent

-- The agent's memory of each learner (app/api/agent): the activity queue, the notebook and the
-- memories, with the same rules as above: removed with the account, own rows only.

-- Everything the user does in the app, as short plain facts ("Build: 多少錢 wrong twice",
-- "lesson removed: already know it"). A queue for the agent: it reads the rows and deletes them.
create table if not exists public.activity (
  user_id uuid not null references auth.users (id) on delete cascade,
  id bigint generated always as identity,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('lesson', 'warmup', 'simulation', 'translate', 'talk', 'tutor', 'wish', 'deck')),
  text text not null check (char_length(text) <= 500),
  primary key (user_id, id)
);

-- A short summary of the user, written by the agent and sent with every AI request.
-- `consolidated_on` is the day of the last daily run ("first app open of the day").
create table if not exists public.notebook (
  user_id uuid primary key references auth.users (id) on delete cascade,
  text text not null default '' check (char_length(text) <= 2000),
  consolidated_on date,
  updated_at timestamptz not null default now()
);

-- Long-term memories the agent chose to keep, plus translations and lesson results.
-- `embedding` holds the text-embedding-3-small vector (512 numbers); the server compares
-- them itself, so pgvector is not needed. `source_id` points to an encounter, if any.
create table if not exists public.memories (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('note', 'encounter', 'lesson')),
  text text not null check (char_length(text) <= 500),
  embedding real[] not null,
  source_id text,
  primary key (user_id, id)
);

-- Agent runs per day, for the daily limit, next to the request count.
alter table public.usage add column if not exists agent_runs integer not null default 0;

-- Row level security: as for the other tables, users touch only their own rows.
alter table public.activity enable row level security;
alter table public.notebook enable row level security;
alter table public.memories enable row level security;

drop policy if exists "own activity" on public.activity;
create policy "own activity" on public.activity for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The user reads and edits the notebook and the memories on the "What the app knows about you" screen.
drop policy if exists "own notebook" on public.notebook;
create policy "own notebook" on public.notebook for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own memories" on public.memories;
create policy "own memories" on public.memories for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Counts one agent run of the signed-in user and returns today's count, like count_request().
create or replace function public.count_agent_run()
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.usage (user_id, day, agent_runs)
  values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set agent_runs = public.usage.agent_runs + 1
  returning agent_runs;
$$;
revoke execute on function public.count_agent_run() from public, anon;
grant execute on function public.count_agent_run() to authenticated;

-- ---------------------------------------------------------------- removed columns

-- The daily practice count is no longer kept (the Learn screen stopped showing it). Run this only
-- after the app version without it is deployed; an older version still writes these columns.
alter table public.profiles drop column if exists reviewed;
alter table public.profiles drop column if exists reviewed_date;
