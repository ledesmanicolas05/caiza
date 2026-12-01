-- Households: a couple shares one household (two partner slots).
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nuestro hogar',
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  partner_slot text not null check (partner_slot in ('p1', 'p2')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (household_id, partner_slot),
  unique (user_id) -- one household per account
);

-- Every synced record (expense, card, income, goal, contribution, partner) is one row.
-- Last-write-wins per row; deletes are soft so the other phone learns about them.
create table public.items (
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null check (kind in ('partner', 'income', 'expense', 'card', 'goal', 'contribution')),
  id text not null check (char_length(id) between 1 and 64),
  data jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (household_id, kind, id)
);

create index items_household_updated_idx on public.items (household_id, updated_at);

-- Server clock decides ordering (phones' clocks can't be trusted).
create or replace function public.touch_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create trigger items_touch
before insert or update on public.items
for each row execute function public.touch_item();

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.items enable row level security;

-- Create a household; the creator takes slot p1.
create or replace function public.create_household(p_name text default 'Nuestro hogar')
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  h public.households;
  code text;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if exists (select 1 from public.household_members where user_id = uid) then
    raise exception 'already_in_household';
  end if;
  loop
    code := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from public.households where invite_code = code);
  end loop;
  insert into public.households (name, invite_code)
    values (coalesce(nullif(trim(p_name), ''), 'Nuestro hogar'), code)
    returning * into h;
  insert into public.household_members (household_id, user_id, partner_slot)
    values (h.id, uid, 'p1');
  return h;
end;
$$;

-- Join with an invite code; the second person takes slot p2.
create or replace function public.join_household(p_code text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  h public.households;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if exists (select 1 from public.household_members where user_id = uid) then
    raise exception 'already_in_household';
  end if;
  select * into h from public.households where invite_code = upper(trim(p_code));
  if h.id is null then
    raise exception 'invalid_code';
  end if;
  if (select count(*) from public.household_members where household_id = h.id) >= 2 then
    raise exception 'household_full';
  end if;
  insert into public.household_members (household_id, user_id, partner_slot)
    values (h.id, uid, 'p2');
  return h;
end;
$$;

-- These two RPCs are the only way to create/join a household (intentionally callable
-- by signed-in users; they check auth.uid() themselves).
revoke execute on function public.create_household(text) from public, anon;
revoke execute on function public.join_household(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text) to authenticated;

-- Live updates to the other phone.
alter publication supabase_realtime add table public.items;
