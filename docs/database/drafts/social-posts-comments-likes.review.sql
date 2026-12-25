-- REVIEW DRAFT ONLY — do not apply to any database yet.
-- Social publishing foundation for Arownd.
-- This draft intentionally supports public/private posts only. "followers"
-- visibility must wait until a verified follow/block graph exists.
--
-- Assumptions verified against the current foundation branch:
--   public.profiles(user_id, is_public)
--   public.stores(id, owner_id)
--   private.is_store_team_member(uuid)
--   public.products(id), public.store_offers(id)
--
-- Re-check every assumption against the exact migration base before generating
-- a CLI-created migration. This file is not in supabase/migrations.

begin;

create table public.social_posts (
  id uuid primary key default gen_random_uuid(),
  author_user_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid references public.stores(id) on delete cascade,
  body text,
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint social_posts_content_required
    check (nullif(btrim(coalesce(body, '')), '') is not null)
);

create index social_posts_public_created_idx
  on public.social_posts (created_at desc, id desc)
  where visibility = 'public';
create index social_posts_author_created_idx
  on public.social_posts (author_user_id, created_at desc);
create index social_posts_store_created_idx
  on public.social_posts (store_id, created_at desc)
  where store_id is not null;

create table public.social_post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  storage_path text not null unique,
  media_kind text not null check (media_kind in ('image', 'video')),
  mime_type text not null,
  alt_text text,
  position smallint not null default 0 check (position between 0 and 9),
  created_at timestamptz not null default now(),
  constraint social_post_media_mime_check check (
    (media_kind = 'image' and mime_type in
      ('image/jpeg','image/png','image/webp','image/heic','image/heif','image/avif'))
    or
    (media_kind = 'video' and mime_type in
      ('video/mp4','video/quicktime','video/webm'))
  )
);

create table public.social_post_references (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  reference_kind text not null check (reference_kind in ('store','product','offer','brand')),
  reference_id uuid not null,
  created_at timestamptz not null default now(),
  unique (post_id, reference_kind, reference_id)
);

create table public.social_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (
    char_length(btrim(body)) between 1 and 2000
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index social_post_comments_post_created_idx
  on public.social_post_comments (post_id, created_at asc, id asc);

create table public.social_post_likes (
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index social_post_likes_user_created_idx
  on public.social_post_likes (user_id, created_at desc);

alter table public.social_posts enable row level security;
alter table public.social_post_media enable row level security;
alter table public.social_post_references enable row level security;
alter table public.social_post_comments enable row level security;
alter table public.social_post_likes enable row level security;

revoke all on public.social_posts, public.social_post_media,
  public.social_post_references, public.social_post_comments,
  public.social_post_likes from public, anon, authenticated;

grant select on public.social_posts, public.social_post_media,
  public.social_post_references, public.social_post_comments,
  public.social_post_likes to anon, authenticated;
grant insert, update, delete on public.social_posts,
  public.social_post_media, public.social_post_references,
  public.social_post_comments, public.social_post_likes to authenticated;
grant all on public.social_posts, public.social_post_media,
  public.social_post_references, public.social_post_comments,
  public.social_post_likes to service_role;

-- Public personal posts are visible only when the author opted into public
-- profile visibility. Store posts inherit the store's public catalog presence.
create policy "Social posts visible by author or public audience"
on public.social_posts for select to anon, authenticated
using (
  author_user_id = (select auth.uid())
  or (
    visibility = 'public'
    and (
      (store_id is not null and exists (
        select 1 from public.stores s where s.id = social_posts.store_id
      ))
      or (store_id is null and exists (
        select 1 from public.profiles p
        where p.user_id = social_posts.author_user_id and p.is_public is true
      ))
    )
  )
);

create policy "Users create own social posts"
on public.social_posts for insert to authenticated
with check (
  author_user_id = (select auth.uid())
  and (
    (store_id is null and (
      visibility = 'private'
      or exists (
        select 1 from public.profiles p
        where p.user_id = (select auth.uid()) and p.is_public is true
      )
    ))
    or (
      store_id is not null
      and (select private.is_store_team_member(store_id))
    )
  )
);

create policy "Authors update own social posts"
on public.social_posts for update to authenticated
using (
  author_user_id = (select auth.uid())
  or (store_id is not null and (select private.is_store_team_member(store_id)))
)
with check (
  author_user_id = (select auth.uid())
  and (
    store_id is null
    or (select private.is_store_team_member(store_id))
  )
);

create policy "Authors delete own social posts"
on public.social_posts for delete to authenticated
using (
  author_user_id = (select auth.uid())
  or (store_id is not null and (select private.is_store_team_member(store_id)))
);

create policy "Post media follows post visibility"
on public.social_post_media for select to anon, authenticated
using (exists (
  select 1 from public.social_posts p
  where p.id = social_post_media.post_id
));

create policy "Authors manage post media"
on public.social_post_media for all to authenticated
using (exists (
  select 1 from public.social_posts p
  where p.id = social_post_media.post_id
    and (p.author_user_id = (select auth.uid())
      or (p.store_id is not null and private.is_store_team_member(p.store_id)))
))
with check (exists (
  select 1 from public.social_posts p
  where p.id = social_post_media.post_id
    and (p.author_user_id = (select auth.uid())
      or (p.store_id is not null and private.is_store_team_member(p.store_id)))
));

create policy "Post references follow post visibility"
on public.social_post_references for select to anon, authenticated
using (exists (
  select 1 from public.social_posts p
  where p.id = social_post_references.post_id
));

create policy "Authors manage post references"
on public.social_post_references for all to authenticated
using (exists (
  select 1 from public.social_posts p
  where p.id = social_post_references.post_id
    and (p.author_user_id = (select auth.uid())
      or (p.store_id is not null and private.is_store_team_member(p.store_id)))
))
with check (exists (
  select 1 from public.social_posts p
  where p.id = social_post_references.post_id
    and (p.author_user_id = (select auth.uid())
      or (p.store_id is not null and private.is_store_team_member(p.store_id)))
));

create policy "Comments visible with public posts or to post author"
on public.social_post_comments for select to anon, authenticated
using (exists (
  select 1 from public.social_posts p
  where p.id = social_post_comments.post_id
    and (
      p.author_user_id = (select auth.uid())
      or (p.visibility = 'public' and (
        (p.store_id is not null)
        or exists (
          select 1 from public.profiles pr
          where pr.user_id = p.author_user_id and pr.is_public is true
        )
      ))
    )
));

create policy "Authenticated users comment on public posts"
on public.social_post_comments for insert to authenticated
with check (
  author_user_id = (select auth.uid())
  and exists (
    select 1 from public.social_posts p
    where p.id = social_post_comments.post_id
      and p.visibility = 'public'
      and (
        p.store_id is not null
        or exists (
          select 1 from public.profiles pr
          where pr.user_id = p.author_user_id and pr.is_public is true
        )
      )
  )
);

create policy "Comment authors update own comments"
on public.social_post_comments for update to authenticated
using (author_user_id = (select auth.uid()))
with check (author_user_id = (select auth.uid()));

create policy "Comment authors delete own comments"
on public.social_post_comments for delete to authenticated
using (author_user_id = (select auth.uid()));

create policy "Likes visible with public posts or to post author"
on public.social_post_likes for select to anon, authenticated
using (exists (
  select 1 from public.social_posts p
  where p.id = social_post_likes.post_id
    and (
      p.author_user_id = (select auth.uid())
      or (p.visibility = 'public' and (
        p.store_id is not null
        or exists (
          select 1 from public.profiles pr
          where pr.user_id = p.author_user_id and pr.is_public is true
        )
      ))
    )
));

create policy "Authenticated users like public posts"
on public.social_post_likes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.social_posts p
    where p.id = social_post_likes.post_id
      and p.visibility = 'public'
      and (
        p.store_id is not null
        or exists (
          select 1 from public.profiles pr
          where pr.user_id = p.author_user_id and pr.is_public is true
        )
      )
  )
);

create policy "Users remove own post likes"
on public.social_post_likes for delete to authenticated
using (user_id = (select auth.uid()));

-- Storage bucket/policies are deliberately not included yet. The media upload
-- path must be integrated with the existing upload validators and verified
-- against the actual Storage bucket configuration before enabling uploads.

commit;
