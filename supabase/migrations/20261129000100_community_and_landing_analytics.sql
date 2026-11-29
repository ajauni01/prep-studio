create schema if not exists prep_studio_private;
revoke all on schema prep_studio_private from public, anon, authenticated, service_role;

create table if not exists public.community_categories (
  slug text primary key,
  name text not null unique,
  description text not null,
  position smallint not null unique
);

insert into public.community_categories (slug, name, description, position) values
  ('software-engineering', 'Software engineering', 'Backend, frontend, full-stack, and platform engineering interviews.', 1),
  ('data-and-analytics', 'Data and analytics', 'Data science, analytics, machine learning, and data engineering interviews.', 2),
  ('product-and-design', 'Product and design', 'Product management, UX, UI, and research interviews.', 3),
  ('security-and-it', 'Security and IT', 'Cybersecurity, systems, networking, and IT interviews.', 4),
  ('cloud-and-devops', 'Cloud and DevOps', 'Infrastructure, reliability, cloud, and DevOps interviews.', 5),
  ('gis-and-geospatial', 'GIS and geospatial', 'GIS, remote sensing, surveying, and geospatial interviews.', 6),
  ('business-and-operations', 'Business and operations', 'Operations, consulting, finance, and business interviews.', 7),
  ('health-and-science', 'Health and science', 'Healthcare, laboratory, and scientific interviews.', 8),
  ('other', 'Other', 'Interview experiences that do not fit another category.', 9)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  position = excluded.position;

create table if not exists public.community_guideline_acceptance (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now()
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  category_slug text not null references public.community_categories(slug),
  company text not null check (char_length(company) between 2 and 120),
  job_title text not null check (char_length(job_title) between 2 and 120),
  industry text not null default '' check (char_length(industry) <= 80),
  interview_month date,
  experience_level text not null check (experience_level in ('intern', 'entry', 'mid', 'senior', 'lead', 'executive')),
  interview_format text not null check (interview_format in ('video', 'phone', 'onsite', 'panel', 'take-home', 'mixed', 'other')),
  interview_stages text[] not null default '{}',
  difficulty text not null check (difficulty in ('manageable', 'moderate', 'challenging', 'very_challenging')),
  technical_topics text[] not null default '{}',
  behavioral_topics text[] not null default '{}',
  coding_topics text[] not null default '{}',
  experience text not null check (char_length(experience) between 50 and 4000),
  preparation_advice text not null default '' check (char_length(preparation_advice) <= 3000),
  do_differently text not null default '' check (char_length(do_differently) <= 2000),
  outcome text check (outcome in ('offer', 'rejected', 'pending', 'prefer_not_to_disclose')),
  anonymous boolean not null default true,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'removed')),
  research_visible boolean not null default false,
  search_vector tsvector generated always as (
    to_tsvector('simple'::regconfig, concat_ws(' ', company, job_title, industry, experience, preparation_advice, do_differently))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (interview_month is null or extract(day from interview_month) = 1),
  check (not anonymous or display_name is null)
);

create index if not exists community_posts_public_recent on public.community_posts (created_at desc) where status = 'approved';
create index if not exists community_posts_company_role on public.community_posts (lower(company), lower(job_title)) where status = 'approved';
create index if not exists community_posts_search on public.community_posts using gin (search_vector) where status = 'approved';
create index if not exists community_posts_author on public.community_posts (author_id, created_at desc);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  parent_id uuid references public.community_comments(id) on delete set null,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 1200),
  anonymous boolean not null default true,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not anonymous or display_name is null)
);
create index if not exists community_comments_post on public.community_comments (post_id, created_at) where status = 'approved';
create index if not exists community_comments_author on public.community_comments (author_id, created_at desc);

create table if not exists public.community_helpful_votes (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.community_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.community_posts(id) on delete cascade,
  comment_id uuid references public.community_comments(id) on delete cascade,
  reason text not null check (reason in ('personal_information', 'confidential_content', 'harassment', 'spam', 'inaccurate_or_harmful', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  check ((post_id is not null and comment_id is null) or (post_id is null and comment_id is not null))
);
create unique index if not exists community_reports_post_once on public.community_reports (reporter_id, post_id) where post_id is not null;
create unique index if not exists community_reports_comment_once on public.community_reports (reporter_id, comment_id) where comment_id is not null;
create index if not exists community_reports_open on public.community_reports (created_at) where status in ('open', 'reviewing');

create table if not exists public.community_moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null references auth.users(id) on delete restrict,
  target_type text not null check (target_type in ('post', 'comment', 'account', 'report')),
  target_id uuid not null,
  action text not null check (action in ('approve', 'reject', 'remove', 'restore', 'research_approve', 'restrict', 'unrestrict', 'report_review', 'report_resolve', 'report_dismiss')),
  note text not null default '' check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.community_restrictions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  moderator_id uuid not null references auth.users(id) on delete restrict,
  reason text not null check (char_length(reason) between 3 and 1000),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.community_categories enable row level security;
alter table public.community_guideline_acceptance enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_helpful_votes enable row level security;
alter table public.community_bookmarks enable row level security;
alter table public.community_reports enable row level security;
alter table public.community_moderation_actions enable row level security;
alter table public.community_restrictions enable row level security;

drop policy if exists "Community categories are publicly readable" on public.community_categories;
create policy "Community categories are publicly readable" on public.community_categories
  for select to anon, authenticated using (true);

revoke all on public.community_categories, public.community_guideline_acceptance, public.community_posts,
  public.community_comments, public.community_helpful_votes, public.community_bookmarks,
  public.community_reports, public.community_moderation_actions, public.community_restrictions
  from public, anon, authenticated;
grant select on public.community_categories to anon, authenticated;
grant all on public.community_guideline_acceptance, public.community_posts, public.community_comments,
  public.community_helpful_votes, public.community_bookmarks, public.community_reports,
  public.community_moderation_actions, public.community_restrictions to service_role;

create or replace view public.community_public_posts
with (security_barrier = true, security_invoker = false) as
select
  p.id, p.category_slug, c.name as category_name, p.company, p.job_title, p.industry,
  p.interview_month, p.experience_level, p.interview_format, p.interview_stages,
  p.difficulty, p.technical_topics, p.behavioral_topics, p.coding_topics,
  p.experience, p.preparation_advice, p.do_differently, p.outcome,
  p.anonymous,
  case when p.anonymous then 'Anonymous candidate' else coalesce(nullif(p.display_name, ''), 'Community member') end as author_label,
  p.research_visible, p.search_vector, p.created_at, p.updated_at,
  (select count(*)::integer from public.community_helpful_votes v where v.post_id = p.id) as helpful_count,
  (select count(*)::integer from public.community_comments cm where cm.post_id = p.id and cm.status = 'approved') as comment_count
from public.community_posts p
join public.community_categories c on c.slug = p.category_slug
where p.status = 'approved';

create or replace view public.community_public_comments
with (security_barrier = true, security_invoker = false) as
select
  c.id, c.post_id, c.parent_id, c.body,
  case when c.anonymous then 'Anonymous candidate' else coalesce(nullif(c.display_name, ''), 'Community member') end as author_label,
  c.created_at, c.updated_at
from public.community_comments c
join public.community_posts p on p.id = c.post_id and p.status = 'approved'
left join public.community_comments parent on parent.id = c.parent_id and parent.post_id = c.post_id and parent.status = 'approved'
where c.status = 'approved' and (c.parent_id is null or parent.id is not null);

grant select on public.community_public_posts, public.community_public_comments to anon, authenticated;

create table if not exists prep_studio_private.landing_event_totals (
  event_day date not null,
  event_name text not null,
  event_count bigint not null default 0 check (event_count >= 0),
  primary key (event_day, event_name)
);
alter table prep_studio_private.landing_event_totals enable row level security;
revoke all on prep_studio_private.landing_event_totals from public, anon, authenticated, service_role;

create or replace function public.record_prep_studio_landing_event(p_event text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_event is null or p_event not in (
    'landing_view', 'plan_started', 'plan_created', 'demo_opened', 'duration_selected',
    'practice_started', 'mock_started', 'community_view', 'community_posted', 'community_helpful'
  ) then
    return false;
  end if;
  insert into prep_studio_private.landing_event_totals (event_day, event_name, event_count)
  values ((now() at time zone 'UTC')::date, p_event, 1)
  on conflict (event_day, event_name) do update
    set event_count = prep_studio_private.landing_event_totals.event_count + 1;
  return true;
end;
$$;
revoke all on function public.record_prep_studio_landing_event(text) from public, anon, authenticated, service_role;
grant execute on function public.record_prep_studio_landing_event(text) to service_role;

create or replace function public.moderate_prep_studio_community_item(
  p_moderator_id uuid,
  p_target_type text,
  p_target_id uuid,
  p_action text,
  p_note text default '',
  p_expires_at timestamptz default null
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  changed_rows integer;
begin
  if p_moderator_id is null or p_target_id is null or p_target_type is null or p_target_type not in ('post', 'comment', 'report', 'account')
     or p_action is null or char_length(coalesce(p_note, '')) > 1000 then
    return false;
  end if;

  if p_target_type = 'post' then
    if p_action = 'approve' then
      update public.community_posts set status = 'approved', research_visible = false, updated_at = now() where id = p_target_id;
    elsif p_action = 'reject' then
      update public.community_posts set status = 'rejected', research_visible = false, updated_at = now() where id = p_target_id;
    elsif p_action = 'remove' then
      update public.community_posts set status = 'removed', research_visible = false, updated_at = now() where id = p_target_id;
    elsif p_action = 'restore' then
      update public.community_posts set status = 'pending', research_visible = false, updated_at = now() where id = p_target_id;
    elsif p_action = 'research_approve' then
      update public.community_posts set research_visible = true, updated_at = now() where id = p_target_id and status = 'approved';
    else
      return false;
    end if;
  elsif p_target_type = 'comment' then
    if p_action = 'approve' then
      update public.community_comments set status = 'approved', updated_at = now() where id = p_target_id;
    elsif p_action = 'reject' then
      update public.community_comments set status = 'rejected', updated_at = now() where id = p_target_id;
    elsif p_action = 'remove' then
      update public.community_comments set status = 'removed', updated_at = now() where id = p_target_id;
    elsif p_action = 'restore' then
      update public.community_comments set status = 'pending', updated_at = now() where id = p_target_id;
    else
      return false;
    end if;
  elsif p_target_type = 'report' then
    if p_action = 'report_review' then
      update public.community_reports set status = 'reviewing' where id = p_target_id and status = 'open';
    elsif p_action = 'report_resolve' then
      update public.community_reports set status = 'resolved' where id = p_target_id and status in ('open', 'reviewing');
    elsif p_action = 'report_dismiss' then
      update public.community_reports set status = 'dismissed' where id = p_target_id and status in ('open', 'reviewing');
    else
      return false;
    end if;
  else
    if p_target_id = p_moderator_id then
      return false;
    elsif p_action = 'restrict' and char_length(coalesce(p_note, '')) >= 3
          and (p_expires_at is null or p_expires_at > now()) then
      insert into public.community_restrictions (user_id, moderator_id, reason, expires_at)
      values (p_target_id, p_moderator_id, p_note, p_expires_at)
      on conflict (user_id) do update set moderator_id = excluded.moderator_id,
        reason = excluded.reason, expires_at = excluded.expires_at, created_at = now();
    elsif p_action = 'unrestrict' then
      delete from public.community_restrictions where user_id = p_target_id;
    else
      return false;
    end if;
  end if;

  if p_target_type <> 'account' then
    get diagnostics changed_rows = row_count;
    if changed_rows = 0 then return false; end if;
  end if;
  insert into public.community_moderation_actions (moderator_id, target_type, target_id, action, note)
  values (p_moderator_id, p_target_type, p_target_id, p_action, coalesce(p_note, ''));
  return true;
end;
$$;
revoke all on function public.moderate_prep_studio_community_item(uuid, text, uuid, text, text, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.moderate_prep_studio_community_item(uuid, text, uuid, text, text, timestamptz) to service_role;

create or replace function public.consume_prep_studio_daily_limit(p_identifier text, p_kind text, p_limit integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_bucket date := (now() at time zone 'UTC')::date;
  updated_count integer;
begin
  if p_identifier is null or length(p_identifier) not between 1 and 160
     or p_kind is null or p_kind not in ('generate', 'feedback', 'execute', 'audio', 'community', 'analytics')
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

  if random() < 0.01 and pg_try_advisory_xact_lock(608272652) then
    delete from prep_studio_private.daily_rate_limits where bucket_day < current_bucket - 7;
  end if;
  return updated_count is not null;
end;
$$;
revoke all on function public.consume_prep_studio_daily_limit(text, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.consume_prep_studio_daily_limit(text, text, integer) to service_role;

create or replace function public.consume_my_prep_studio_daily_limit(p_kind text, p_limit integer)
returns boolean language sql security definer set search_path = '' as $$
  select case when auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false'
    then public.consume_prep_studio_daily_limit('user:' || auth.uid()::text, p_kind, p_limit)
    else false end;
$$;
revoke all on function public.consume_my_prep_studio_daily_limit(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.consume_my_prep_studio_daily_limit(text, integer) to authenticated;
