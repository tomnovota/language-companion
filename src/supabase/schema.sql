-- Language Companion: database and photo storage.
--
-- Run this once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- It is safe to run again: every statement checks whether its object already exists.
--
-- Every table belongs to one user (auth.users) and is removed with the account. Row level
-- security lets a signed-in user read and write only their own rows and photos.

-- ---------------------------------------------------------------- tables

-- The profile settings, the user's own history categories and today's practice count.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  categories text[] not null default '{}',
  reviewed integer not null default 0,
  reviewed_date text not null default '',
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
