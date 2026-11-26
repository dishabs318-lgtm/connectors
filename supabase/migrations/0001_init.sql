-- Connector initial schema. Safe to run more than once.
create extension if not exists pgcrypto;

-- Profiles -------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  company text not null default '',
  role text not null default '',
  timezone text not null default 'UTC',
  icp jsonb not null default '{}'::jsonb,
  tone text not null default 'professional',
  product_description text not null default '',
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Core CRM -------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  title text,
  company text,
  email text,
  phone text,
  linkedin_url text,
  location text,
  industry text,
  source text not null default 'manual',
  provider text not null default 'manual',
  status text not null default 'new',
  score integer,
  insight text,
  enrichment jsonb not null default '{}'::jsonb,
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_user_created_idx on public.leads(user_id, created_at desc);
create index if not exists leads_user_status_idx on public.leads(user_id, status);
create index if not exists leads_user_email_idx on public.leads(user_id, lower(email));

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  goal text not null default '',
  status text not null default 'draft',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists campaigns_user_idx on public.campaigns(user_id, created_at desc);

create table if not exists public.campaign_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  step_order integer not null,
  subject text not null,
  body text not null,
  delay_days integer not null default 0,
  channel text not null default 'email',
  created_at timestamptz not null default now()
);
create index if not exists campaign_steps_campaign_idx on public.campaign_steps(campaign_id, step_order);

create table if not exists public.campaign_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  status text not null default 'active',
  current_step integer not null default 0,
  next_send_at timestamptz not null default now(),
  gmail_thread_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(campaign_id, lead_id)
);
create index if not exists enrollments_due_idx on public.campaign_enrollments(status, next_send_at);
create index if not exists enrollments_thread_idx on public.campaign_enrollments(user_id, gmail_thread_id);

create table if not exists public.emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  enrollment_id uuid references public.campaign_enrollments(id) on delete cascade,
  direction text not null default 'outbound',
  from_email text,
  to_email text,
  subject text,
  body text,
  gmail_message_id text,
  gmail_thread_id text,
  provider text not null default 'gmail',
  status text not null default 'sent',
  error text,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists emails_user_sent_idx on public.emails(user_id, sent_at desc);

create table if not exists public.inbound_replies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  email_id uuid references public.emails(id) on delete set null,
  gmail_message_id text,
  gmail_thread_id text,
  from_email text,
  subject text,
  body text not null,
  received_at timestamptz not null default now(),
  ai_intent text,
  sentiment text,
  confidence numeric,
  suggested_reply text,
  meeting_intent boolean not null default false,
  processed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists replies_user_received_idx on public.inbound_replies(user_id, received_at desc);
create unique index if not exists replies_gmail_message_unique on public.inbound_replies(user_id, gmail_message_id) where gmail_message_id is not null;

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  title text not null,
  description text not null default '',
  due_at timestamptz,
  status text not null default 'pending',
  source text not null default 'manual',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  type text not null default 'info',
  href text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  title text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  attendee_email text not null,
  google_event_id text,
  meet_link text,
  status text not null default 'scheduled',
  source text not null default 'manual',
  created_at timestamptz not null default now()
);
create index if not exists meetings_user_start_idx on public.meetings(user_id, start_at desc);

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  email text,
  access_token_enc text,
  refresh_token_enc text,
  scopes text,
  expires_at timestamptz,
  status text not null default 'disconnected',
  last_error text,
  updated_at timestamptz not null default now(),
  unique(user_id, provider)
);

create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  kind text not null,
  severity text not null default 'medium',
  title text not null,
  detail text not null default '',
  action jsonb not null default '{}'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists recommendations_user_idx on public.ai_recommendations(user_id, status, created_at desc);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  name text not null,
  path text not null,
  mime_type text,
  size bigint not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activities_user_idx on public.activities(user_id, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null,
  filters jsonb not null default '{}'::jsonb,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Row level security ---------------------------------------------------------
do $$
declare t text;
begin
  for t in select unnest(array[
    'profiles','leads','campaigns','campaign_steps','campaign_enrollments','emails',
    'inbound_replies','tasks','notifications','meetings','integrations',
    'ai_recommendations','files','activities','reports'
  ]) loop
    execute format('alter table public.%I enable row level security', t);
    if t = 'profiles' then
      execute format('drop policy if exists "own %I" on public.%I', t, t);
      execute format('create policy "own %I" on public.%I for all using (id = auth.uid()) with check (id = auth.uid())', t, t);
    else
      execute format('drop policy if exists "own %I" on public.%I', t, t);
      execute format('create policy "own %I" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
    end if;
  end loop;
end $$;

-- Auto-profile + timestamps ---------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists touch_leads on public.leads;
create trigger touch_leads before update on public.leads for each row execute function public.touch_updated_at();
drop trigger if exists touch_campaigns on public.campaigns;
create trigger touch_campaigns before update on public.campaigns for each row execute function public.touch_updated_at();
drop trigger if exists touch_enrollments on public.campaign_enrollments;
create trigger touch_enrollments before update on public.campaign_enrollments for each row execute function public.touch_updated_at();

-- User-specific secure storage ------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('user-files', 'user-files', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "own files read" on storage.objects;
create policy "own files read" on storage.objects for select
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own files insert" on storage.objects;
create policy "own files insert" on storage.objects for insert
  with check (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own files delete" on storage.objects;
create policy "own files delete" on storage.objects for delete
  using (bucket_id = 'user-files' and (storage.foldername(name))[1] = auth.uid()::text);
