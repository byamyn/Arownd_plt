-- Harden store media authorization after the unified-person migration.
-- Explicitly qualify storage.objects.name to avoid resolving "name" to stores.name.
-- Keep owner + merchant-role authorization; do not depend on the removed account_type.

begin;

drop policy if exists "Store owners upload store media" on storage.objects;
drop policy if exists "Store owners update store media" on storage.objects;
drop policy if exists "Store owners delete store media" on storage.objects;

create policy "Store owners upload store media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'store-media'
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and storage.objects.name ~ ('^' || (select auth.uid())::text || '/stores/[^/]+$')
  and exists (
    select 1
    from public.user_roles ur
    join public.stores s on s.owner_id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and storage.objects.name ~ ('^' || (select auth.uid())::text || '/stores/[^/]+$')
  and exists (
    select 1
    from public.user_roles ur
    join public.stores s on s.owner_id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and storage.objects.name ~ ('^' || (select auth.uid())::text || '/stores/[^/]+$')
  and exists (
    select 1
    from public.user_roles ur
    join public.stores s on s.owner_id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and storage.objects.name ~ ('^' || (select auth.uid())::text || '/stores/[^/]+$')
  and exists (
    select 1
    from public.user_roles ur
    join public.stores s on s.owner_id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Allow the same strict Supabase Storage URL shape in production, staging,
-- and local development rather than hard-coding one production project ref.
alter table public.stores
  drop constraint if exists stores_logo_url_storage_only_check,
  drop constraint if exists stores_cover_url_storage_only_check;

alter table public.stores
  add constraint stores_logo_url_storage_only_check
  check (
    logo_url is null
    or logo_url ~ '^https://[a-z0-9-]+\\.supabase\\.co/storage/v1/object/(public|sign)/store-media/[A-Za-z0-9._~/-]+(\\?token=[A-Za-z0-9._-]+)?$'
    or logo_url ~ '^http://(localhost|127\\.0\\.0\\.1)(:54321)?/storage/v1/object/(public|sign)/store-media/[A-Za-z0-9._~/-]+(\\?token=[A-Za-z0-9._-]+)?$'
  ),
  add constraint stores_cover_url_storage_only_check
  check (
    cover_url is null
    or cover_url ~ '^https://[a-z0-9-]+\\.supabase\\.co/storage/v1/object/(public|sign)/store-media/[A-Za-z0-9._~/-]+(\\?token=[A-Za-z0-9._-]+)?$'
    or cover_url ~ '^http://(localhost|127\\.0\\.0\\.1)(:54321)?/storage/v1/object/(public|sign)/store-media/[A-Za-z0-9._~/-]+(\\?token=[A-Za-z0-9._-]+)?$'
  );

commit;
