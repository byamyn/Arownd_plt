-- REVIEW DRAFT ONLY — do not apply to a live database.
-- Social reactions and discussion belong to a specific store offer (the Feed post),
-- not to the shared catalog product. Two stores selling the same product therefore
-- keep independent likes and comments.

begin;

create table if not exists public.store_offer_likes (
  offer_id uuid not null references public.store_offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (offer_id, user_id)
);

create index if not exists store_offer_likes_user_created_idx
  on public.store_offer_likes (user_id, created_at desc);

create table if not exists public.store_offer_comments (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.store_offers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint store_offer_comments_body_length
    check (char_length(btrim(body)) between 1 and 1000)
);

create index if not exists store_offer_comments_offer_created_idx
  on public.store_offer_comments (offer_id, created_at desc);

alter table public.store_offer_likes enable row level security;
alter table public.store_offer_comments enable row level security;

revoke all on public.store_offer_likes from public, anon, authenticated;
revoke all on public.store_offer_comments from public, anon, authenticated;

grant select on public.store_offer_likes to anon, authenticated;
grant insert, delete on public.store_offer_likes to authenticated;
grant select on public.store_offer_comments to anon, authenticated;
grant insert, delete on public.store_offer_comments to authenticated;

drop policy if exists "Offer likes are publicly readable" on public.store_offer_likes;
create policy "Offer likes are publicly readable"
  on public.store_offer_likes for select to anon, authenticated
  using (true);

drop policy if exists "Users like offers as themselves" on public.store_offer_likes;
create policy "Users like offers as themselves"
  on public.store_offer_likes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.store_offers so where so.id = offer_id)
  );

drop policy if exists "Users remove their own offer likes" on public.store_offer_likes;
create policy "Users remove their own offer likes"
  on public.store_offer_likes for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Offer comments are publicly readable" on public.store_offer_comments;
create policy "Offer comments are publicly readable"
  on public.store_offer_comments for select to anon, authenticated
  using (true);

drop policy if exists "Users comment as themselves on offers" on public.store_offer_comments;
create policy "Users comment as themselves on offers"
  on public.store_offer_comments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and char_length(btrim(body)) between 1 and 1000
    and exists (select 1 from public.store_offers so where so.id = offer_id)
  );

drop policy if exists "Users delete their own offer comments" on public.store_offer_comments;
create policy "Users delete their own offer comments"
  on public.store_offer_comments for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
