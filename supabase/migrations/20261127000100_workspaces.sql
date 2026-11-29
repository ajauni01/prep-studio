-- Workspace schema; apply the matching versioned migration through Supabase CLI.
create table if not exists public.workspaces (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists workspaces_user_idx on public.workspaces(user_id, updated_at desc);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.workspaces to authenticated;
drop policy if exists "Read own workspaces" on public.workspaces;
create policy "Read own workspaces" on public.workspaces for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Insert own workspaces" on public.workspaces;
create policy "Insert own workspaces" on public.workspaces for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Update own workspaces" on public.workspaces;
create policy "Update own workspaces" on public.workspaces for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Delete own workspaces" on public.workspaces;
create policy "Delete own workspaces" on public.workspaces for delete to authenticated using ((select auth.uid()) = user_id);

-- Sync a batch under the authenticated caller's identity. Keep the newer copy when devices disagree.
create or replace function public.sync_prep_workspaces(p_workspaces jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  signed_in_user uuid := auth.uid();
begin
  if signed_in_user is null then
    raise exception 'Sign in to sync workspaces' using errcode = '42501';
  end if;
  if jsonb_typeof(p_workspaces) is distinct from 'array' or jsonb_array_length(p_workspaces) > 100 then
    raise exception 'Expected up to 100 workspaces' using errcode = '22023';
  end if;
  -- Assign ownership from the session and let the workspace policies govern the upsert.
  insert into public.workspaces (id, user_id, title, data, updated_at)
  select item.id, signed_in_user, item.title, item.data, item.updated_at
  from jsonb_to_recordset(p_workspaces) as item(id uuid, title text, data jsonb, updated_at timestamptz)
  on conflict (id) do update set title = excluded.title, data = excluded.data, updated_at = excluded.updated_at
  where public.workspaces.updated_at < excluded.updated_at;
end;
$$;
revoke all on function public.sync_prep_workspaces(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.sync_prep_workspaces(jsonb) to authenticated;
