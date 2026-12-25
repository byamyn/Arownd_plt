begin;

-- A store offer is the social post. The same catalog product sold by two stores
-- has independent reactions and a separate comment thread for each offer.
create table public.offer_likes (
  offer_id uuid not null references public.store_offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (offer_id, user_id)
);

create index offer_likes_user_created_idx
  on public.offer_likes (user_id, created_at desc);

create table public.offer_comments (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.store_offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  status text not null default 'published'
    check (status in ('published', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint offer_comments_body_check
    check (char_length(btrim(body)) between 1 and 2000)
);

create index offer_comments_offer_created_idx
  on public.offer_comments (offer_id, created_at desc)
  where status = 'published';
create index offer_comments_user_created_idx
  on public.offer_comments (user_id, created_at desc);

-- Tables are private to server-owned RPCs. This prevents clients from
-- enumerating user IDs or bypassing the atomic like/comment validation.
alter table public.offer_likes enable row level security;
alter table public.offer_comments enable row level security;
revoke all on public.offer_likes, public.offer_comments from public, anon, authenticated;

create or replace function public.get_offer_like_state(_offer_id uuid)
returns table (is_liked boolean, like_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (
    select 1
    from public.store_offers so
    join public.stores s on s.id = so.store_id
    left join public.profiles p on p.user_id = auth.uid()
    where so.id = _offer_id
      and (
        p.browsing_country_code = s.country_code
        or s.owner_id = actor_id
        or private.is_store_team_member(s.id)
      )
  ) then
    raise exception 'offer_not_found';
  end if;

  return query
  select exists (
    select 1 from public.offer_likes ol
    where ol.offer_id = _offer_id and ol.user_id = actor_id
  ), (
    select count(*) from public.offer_likes ol
    where ol.offer_id = _offer_id
  );
end;
$function$;

create or replace function public.toggle_offer_like(_offer_id uuid)
returns table (is_liked boolean, like_count bigint)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (
    select 1
    from public.store_offers so
    join public.stores s on s.id = so.store_id
    left join public.profiles p on p.user_id = actor_id
    where so.id = _offer_id
      and (
        p.browsing_country_code = s.country_code
        or s.owner_id = actor_id
        or private.is_store_team_member(s.id)
      )
  ) then
    raise exception 'offer_not_found';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(_offer_id::text || ':' || actor_id::text || ':offer-like', 0)
  );

  delete from public.offer_likes ol
  where ol.offer_id = _offer_id and ol.user_id = actor_id;

  if not found then
    insert into public.offer_likes (offer_id, user_id)
    values (_offer_id, actor_id)
    on conflict (offer_id, user_id) do nothing;
  end if;

  return query
  select exists (
    select 1 from public.offer_likes ol
    where ol.offer_id = _offer_id and ol.user_id = actor_id
  ), (
    select count(*) from public.offer_likes ol
    where ol.offer_id = _offer_id
  );
end;
$function$;

create or replace function private.guard_offer_comment_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  recent_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.user_id::text || ':offer-comment-rate', 0)
  );

  select count(*)::integer into recent_count
  from public.offer_comments oc
  where oc.user_id = new.user_id
    and oc.created_at > now() - interval '1 minute';

  if recent_count >= 5 then
    raise exception 'comment_rate_limited';
  end if;
  return new;
end;
$function$;

revoke all on function private.guard_offer_comment_rate() from public, anon, authenticated;
create trigger offer_comments_rate_guard
before insert on public.offer_comments
for each row execute function private.guard_offer_comment_rate();

create or replace function public.get_offer_comments(_offer_id uuid)
returns table (id uuid, body text, created_at timestamptz, is_mine boolean)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (
    select 1
    from public.store_offers so
    join public.stores s on s.id = so.store_id
    left join public.profiles p on p.user_id = auth.uid()
    where so.id = _offer_id
      and (
        p.browsing_country_code = s.country_code
        or s.owner_id = auth.uid()
        or private.is_store_team_member(s.id)
      )
  ) then
    raise exception 'offer_not_found';
  end if;

  return query
  select oc.id, oc.body, oc.created_at, (oc.user_id = auth.uid())
  from public.offer_comments oc
  where oc.offer_id = _offer_id
    and oc.status = 'published'
  order by oc.created_at desc
  limit 100;
end;
$function$;

create or replace function public.create_offer_comment(_offer_id uuid, _body text)
returns table (id uuid, body text, created_at timestamptz, is_mine boolean)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  normalized_body text := btrim(coalesce(_body, ''));
  created_comment public.offer_comments%rowtype;
begin
  if actor_id is null then
    raise exception 'not_authenticated';
  end if;
  if char_length(normalized_body) not between 1 and 2000 then
    raise exception 'invalid_comment';
  end if;
  if not exists (
    select 1
    from public.store_offers so
    join public.stores s on s.id = so.store_id
    left join public.profiles p on p.user_id = actor_id
    where so.id = _offer_id
      and (
        p.browsing_country_code = s.country_code
        or s.owner_id = actor_id
        or private.is_store_team_member(s.id)
      )
  ) then
    raise exception 'offer_not_found';
  end if;

  insert into public.offer_comments (offer_id, user_id, body)
  values (_offer_id, actor_id, normalized_body)
  returning * into created_comment;

  return query select created_comment.id, created_comment.body, created_comment.created_at, true;
end;
$function$;

create or replace function public.delete_offer_comment(_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  delete from public.offer_comments oc
  where oc.id = _comment_id
    and oc.user_id = auth.uid();

  if not found then
    raise exception 'comment_not_found';
  end if;
end;
$function$;

revoke all on function public.get_offer_like_state(uuid) from public, anon;
revoke all on function public.toggle_offer_like(uuid) from public, anon;
revoke all on function public.get_offer_comments(uuid) from public, anon;
revoke all on function public.create_offer_comment(uuid, text) from public, anon;
revoke all on function public.delete_offer_comment(uuid) from public, anon;
grant execute on function public.get_offer_like_state(uuid) to authenticated;
grant execute on function public.toggle_offer_like(uuid) to authenticated;
grant execute on function public.get_offer_comments(uuid) to authenticated;
grant execute on function public.create_offer_comment(uuid, text) to authenticated;
grant execute on function public.delete_offer_comment(uuid) to authenticated;

commit;
