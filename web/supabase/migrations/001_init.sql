-- Profiles extend Supabase auth.users
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  credits integer not null default 0 check (credits >= 0),
  created_at timestamptz default now()
);

do $$ begin
  create type job_status as enum (
    'queued',
    'directing',
    'generating_audio',
    'rendering',
    'stitching',
    'completed',
    'failed'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  screenplay text not null,
  storyboard_json jsonb,
  status job_status not null default 'queued',
  progress integer not null default 0 check (progress between 0 and 100),
  video_url text,
  blend_url text,
  error_message text,
  render_seconds numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  amount integer not null,
  reason text not null,
  stripe_session_id text unique,
  job_id uuid references public.jobs(id),
  created_at timestamptz default now()
);

create index if not exists jobs_user_created_idx on public.jobs (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.credit_transactions enable row level security;

create policy "profiles self read" on public.profiles
  for select using (auth.uid() = id);
create policy "jobs self read" on public.jobs
  for select using (auth.uid() = user_id);
create policy "credits self read" on public.credit_transactions
  for select using (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, credits)
  values (new.id, coalesce(new.email, ''), 0)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Deduct one credit before a render. Row lock prevents double-spend.
create or replace function public.deduct_credit(p_user_id uuid, p_job_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  bal integer;
begin
  select credits into bal from public.profiles where id = p_user_id for update;
  if bal is null or bal < 1 then
    return false;
  end if;
  update public.profiles set credits = credits - 1 where id = p_user_id;
  insert into public.credit_transactions (user_id, amount, reason, job_id)
  values (p_user_id, -1, 'render', p_job_id);
  return true;
end;
$$;

-- Refund is idempotent per job so a retried failure webhook cannot credit twice.
create or replace function public.refund_credit(p_user_id uuid, p_job_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  already integer;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  select count(*) into already
    from public.credit_transactions
    where job_id = p_job_id and reason = 'refund';
  if already > 0 then
    return false;
  end if;
  update public.profiles set credits = credits + 1 where id = p_user_id;
  insert into public.credit_transactions (user_id, amount, reason, job_id)
  values (p_user_id, 1, 'refund', p_job_id);
  return true;
end;
$$;

create or replace function public.fulfill_credit_pack(
  p_user_id uuid,
  p_credits integer,
  p_stripe_session_id text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_credits <= 0 then
    raise exception 'credit pack must be positive';
  end if;
  perform 1 from public.profiles where id = p_user_id for update;
  insert into public.credit_transactions (user_id, amount, reason, stripe_session_id)
  values (p_user_id, p_credits, 'purchase', p_stripe_session_id);
  update public.profiles set credits = credits + p_credits where id = p_user_id;
  return true;
exception
  when unique_violation then
    return false;
end;
$$;

alter publication supabase_realtime add table public.jobs;
