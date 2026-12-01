-- RLS helper kept out of the exposed API schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_household_member(hid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = (select auth.uid())
  );
$$;

revoke execute on function private.is_household_member(uuid) from public, anon;
grant execute on function private.is_household_member(uuid) to authenticated;

-- Members only see and write their own household. No deletes: records are soft-deleted.
create policy "members read their household"
  on public.households for select to authenticated
  using ((select private.is_household_member(id)));

create policy "members read their household members"
  on public.household_members for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy "members read items"
  on public.items for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy "members insert items"
  on public.items for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy "members update items"
  on public.items for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create index items_updated_by_idx on public.items (updated_by);
