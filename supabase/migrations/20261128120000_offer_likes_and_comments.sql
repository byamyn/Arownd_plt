begin;

-- Social reactions belong to a store offer (the actual product post), not the
-- shared catalog product. Two stores selling the same product have separate
-- like and comment threads.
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

alter table public.offer_likes enable row level security;
alter table public.offer_comments enable row level security;

revoke all on public.offer_likes, public.offer_comments from public, anon;
grant select on public.offer_likes to authenticated;
grant select on public.offer_comments to authenticated;
grant insert (offer_id, user_id, body) on public.offer_comments to authenticated;
grant update (body, updated_at) on public.offer_comments to authenticated;
grant delete on public.offer_comments to authenticated;

create policy offer_likes_read_authenticated
  on public.offer_likes for select to authenticated
  using (true);

create policy offer_comments_read_published
  on public.offer_comments for select to authenticated
  using (status = 'published' or user_id = (select auth.uid()));

create policy offer_comments_insert_own
  on public.offer_comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'published'
    and char_length(btrim(body)) between 1 and 2000
    and exists (
      select 1 from public.store_offers so
      where so.id = offer_id and so.is_available = true
    )
  );

create policy offer_comments_update_own
  on public.offer_comments for update to authenticated
  using (user_id = (select auth.uid()) and status = 'published')
  with check (
    user_id = (select auth.uid())
    and status = 'published'
    and char_length(btrim(body)) between 1 and 2000
  );

create policy offer_comments_delete_own
  on public.offer_comments for delete to authenticated
  using (user_id = (select auth.uid()));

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
    select 1 from public.store_offers so
    where so.id = _offer_id and so.is_available = true
  ) then
    raise exception 'offer_not_available';
  end if;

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

revoke all on function public.toggle_offer_like(uuid) from public, anon;
grant execute on function public.toggle_offer_like(uuid) to authenticated;

commit;
