-- Task 1 review follow-ups.
-- This migration is intentionally committed for review only; it has NOT been applied
-- to any Supabase project. It removes client-controlled merchant elevation and fixes
-- store-media policy name resolution across production and staging Supabase projects.

begin;

-- In an EXISTS subquery that joins public.stores, the unqualified "name" resolves
-- ambiguously to the joined relation. Qualify the storage object column explicitly.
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
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and p.account_type::text = 'merchant'
      and ur.role::text = 'merchant'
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
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and p.account_type::text = 'merchant'
      and ur.role::text = 'merchant'
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(storage.objects.name))[1] = (select auth.uid())::text
  and storage.objects.name ~ ('^' || (select auth.uid())::text || '/stores/[^/]+$')
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and p.account_type::text = 'merchant'
      and ur.role::text = 'merchant'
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
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and p.account_type::text = 'merchant'
      and ur.role::text = 'merchant'
  )
);

-- Signup metadata is untrusted. Every new auth user starts as personal/customer.
-- Merchant access must be granted only by trusted store-creation/team RPCs.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  requested_country_code text;
  requested_username text;
begin
  requested_country_code := upper(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'country_code'), ''),
      'DZ'
    )
  );

  if not exists (
    select 1 from public.countries c
    where c.code = requested_country_code and c.is_enabled = true
  ) then
    raise exception 'country_not_available';
  end if;

  requested_username := nullif(
    lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', ''))),
    ''
  );

  -- Backward compatibility: older mobile releases send full_name but do not
  -- know about username yet. Keep those signups working and let the user claim
  -- an immutable Latin username later from the profile screen.
  if requested_username is not null then
    if char_length(requested_username) not between 3 and 30
       or requested_username !~ '^[a-z0-9]+([._-][a-z0-9]+)*$' then
      raise exception 'username_invalid';
    end if;

    if requested_username in (
      'admin', 'administrator', 'api', 'auth', 'console', 'help',
      'login', 'logout', 'profile', 'register', 'settings', 'signup',
      'support', 'store', 'stores', 'www', 'null'
    ) then
      raise exception 'username_reserved';
    end if;
  end if;

  insert into public.profiles (
    user_id, username, full_name, account_type, country_code, browsing_country_code
  )
  values (
    new.id,
    requested_username,
    coalesce(
      requested_username,
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
    ),
    'personal'::public.account_type,
    requested_country_code,
    requested_country_code
  );

  insert into public.user_roles (user_id, role)
  values (new.id, 'customer'::public.app_role)
  on conflict (user_id, role) do nothing;

  return new;
end;
$function$;

-- Keep storage URLs constrained to Supabase project hosts, but do not pin the
-- constraint to the production project ref. This permits separate staging
-- projects and the standard local Supabase development endpoint.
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
