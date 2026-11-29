create schema if not exists prep_studio_private;
revoke all on schema prep_studio_private from public, anon, authenticated, service_role;

create table if not exists prep_studio_private.daily_rate_limits (
  identifier_hash bytea not null,
  request_kind text not null,
  bucket_day date not null,
  requests integer not null check (requests > 0),
  primary key (identifier_hash, request_kind)
);
create index if not exists daily_rate_limits_by_day on prep_studio_private.daily_rate_limits(bucket_day);
alter table prep_studio_private.daily_rate_limits enable row level security;
revoke all on prep_studio_private.daily_rate_limits from public, anon, authenticated, service_role;

-- Consume one request from a UTC daily quota, keyed by a hashed identity and request type.
-- Return false once the daily budget is spent. The upsert also resets the counter on a new day.
create or replace function public.consume_prep_studio_daily_limit(p_identifier text, p_kind text, p_limit integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_bucket date := (now() at time zone 'UTC')::date;
  updated_count integer;
begin
  if p_identifier is null or length(p_identifier) not between 1 and 160
     or p_kind is null or p_kind not in ('generate', 'feedback', 'execute', 'audio')
     or p_limit is null or p_limit not between 1 and 1000 then
    return false;
  end if;
  insert into prep_studio_private.daily_rate_limits as limits
    (identifier_hash, request_kind, bucket_day, requests)
  values (sha256(convert_to(p_identifier, 'UTF8')), p_kind, current_bucket, 1)
  on conflict (identifier_hash, request_kind) do update
    set bucket_day = excluded.bucket_day,
        requests = case when limits.bucket_day = current_bucket then limits.requests + 1 else 1 end
    where limits.bucket_day < current_bucket or (limits.bucket_day = current_bucket and limits.requests < p_limit)
  returning requests into updated_count;

  -- Occasionally remove inactive buckets. Keep the hot path free of full-table scans.
  if random() < 0.01 and pg_try_advisory_xact_lock(608272652) then
    delete from prep_studio_private.daily_rate_limits where bucket_day < current_bucket - 7;
  end if;
  return updated_count is not null;
end;
$$;
revoke all on function public.consume_prep_studio_daily_limit(text, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.consume_prep_studio_daily_limit(text, text, integer) to service_role;

-- Let a signed-in, non-anonymous account charge its own quota using the caller ID from Auth.
create or replace function public.consume_my_prep_studio_daily_limit(p_kind text, p_limit integer)
returns boolean language sql security definer set search_path = '' as $$
  select case when auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'
    then public.consume_prep_studio_daily_limit('user:' || auth.uid()::text, p_kind, p_limit)
    else false end;
$$;
revoke all on function public.consume_my_prep_studio_daily_limit(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.consume_my_prep_studio_daily_limit(text, integer) to authenticated;
