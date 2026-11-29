-- Assemble the service-only account dashboard from Auth and delegated roles.
-- Return the requested page alongside totals, recent sign-ins, and daily activity across all accounts.
create function public.get_prep_studio_admin_dashboard(
  p_page integer,
  p_page_size integer,
  p_query text,
  p_super_admin_email text,
  p_bootstrap_ids uuid[]
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  -- Keep one consistent role interpretation for search results and aggregate metrics.
  with accounts as materialized (
    select u.id, u.email, u.created_at, u.last_sign_in_at,
      case
        when u.email_confirmed_at is not null and lower(btrim(u.email)) = p_super_admin_email then 'super_admin'
        when u.id = any(p_bootstrap_ids) or r.role = 'admin' then 'admin'
        else 'user'
      end as role,
      coalesce(u.id = any(p_bootstrap_ids) or lower(btrim(u.email)) = p_super_admin_email, false) as protected,
      coalesce(u.id = any(p_bootstrap_ids), false) as bootstrap
    from auth.users as u
    left join public.user_roles as r on r.user_id = u.id
    where not coalesce(u.is_anonymous, false)
  ), page_settings as (
    select greatest(1, least(p_page, 99999)) as page,
      greatest(1, least(p_page_size, 100)) as page_size
  ), results as (
    -- Read one extra account to tell the UI when another results page is available.
    select * from accounts
    where coalesce(p_query, '') = ''
      or strpos(lower(coalesce(email, '')), lower(p_query)) > 0
      or strpos(id::text, lower(p_query)) > 0
    order by created_at desc, id
    limit (select page_size + 1 from page_settings)
    offset (select (page - 1) * page_size from page_settings)
  ), recent as (
    select id, email, last_sign_in_at from accounts
    where last_sign_in_at is not null
    order by last_sign_in_at desc, id
    limit 5
  ), calendar as (
    -- Generate the complete UTC date range, including days with no account activity.
    select (now() at time zone 'UTC')::date - days.ago as day
    from generate_series(0, 13) as days(ago)
  ), new_by_day as (
    select (created_at at time zone 'UTC')::date as day, count(*) as count
    from accounts
    where created_at >= ((select min(day) from calendar)::timestamp at time zone 'UTC')
    group by 1
  ), signed_in_by_day as (
    select (last_sign_in_at at time zone 'UTC')::date as day, count(*) as count
    from accounts
    where last_sign_in_at >= ((select min(day) from calendar)::timestamp at time zone 'UTC')
    group by 1
  )
  select jsonb_build_object(
    'page', (select page from page_settings),
    'hasMore', (select count(*) from results) > (select page_size from page_settings),
    'users', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'email', email, 'role', role, 'protected', protected, 'bootstrap', bootstrap,
      'createdAt', created_at, 'lastSignInAt', last_sign_in_at
    ) order by created_at desc, id) from (
      select * from results order by created_at desc, id limit (select page_size from page_settings)
    ) as page_accounts), '[]'::jsonb),
    'metrics', (select jsonb_build_object(
      'users', count(*),
      'signedIn7d', count(*) filter (where last_sign_in_at >= now() - interval '7 days'),
      'new30d', count(*) filter (where created_at >= now() - interval '30 days'),
      'admins', count(*) filter (where role in ('admin', 'super_admin'))
    ) from accounts),
    'recentSignIns', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'email', email, 'lastSignInAt', last_sign_in_at
    ) order by last_sign_in_at desc, id) from recent), '[]'::jsonb),
    'activity', (select jsonb_agg(jsonb_build_object(
      'day', calendar.day,
      'signups', coalesce(new_by_day.count, 0),
      'lastSignIns', coalesce(signed_in_by_day.count, 0)
    ) order by calendar.day)
      from calendar
      left join new_by_day using (day)
      left join signed_in_by_day using (day))
  );
$$;

revoke all on function public.get_prep_studio_admin_dashboard(integer, integer, text, text, uuid[])
  from public, anon, authenticated, service_role;
grant execute on function public.get_prep_studio_admin_dashboard(integer, integer, text, text, uuid[])
  to service_role;
