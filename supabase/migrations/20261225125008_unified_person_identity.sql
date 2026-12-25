-- Unify Arownd identity: account capabilities are attached to one auth user.
-- This migration preserves existing auth IDs, profiles, stores, offers, orders, and team memberships.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  requested_country_code text;
  requested_username text;
begin
  requested_country_code := upper(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'country_code'), ''),
    'DZ'
  ));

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

  -- Backward compatibility: older mobile releases may omit username.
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
    user_id, username, full_name, country_code, browsing_country_code
  )
  values (
    new.id,
    requested_username,
    coalesce(
      requested_username,
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), '')
    ),
    requested_country_code,
    requested_country_code
  );

  -- Buying is the default capability for every person.
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer'::public.app_role)
  on conflict (user_id, role) do nothing;

  return new;
end;
$function$;

create or replace function public.create_my_store(
  _store_name text,
  _slug text,
  _phone text,
  _whatsapp text,
  _wilaya_id integer,
  _commune text,
  _address_line text,
  _latitude double precision,
  _longitude double precision,
  _opening_hours jsonb,
  _category text default null::text,
  _subcategories text[] default '{}'::text[]
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  current_country_code text;
  selected_region_id bigint;
  created_store_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  if nullif(btrim(_store_name), '') is null
     or nullif(btrim(_slug), '') is null
     or _wilaya_id is null
     or _opening_hours is null
     or jsonb_typeof(_opening_hours) <> 'object'
     or nullif(_opening_hours ->> 'open', '') is null
     or nullif(_opening_hours ->> 'close', '') is null then
    raise exception 'invalid_store_input';
  end if;

  if _category is not null and not exists (
    select 1 from public.categories c
    where c.id = _category and c.parent_id is null and c.is_active = true
  ) then raise exception 'invalid_store_category'; end if;

  if exists (
    select 1 from unnest(coalesce(_subcategories, '{}'::text[])) selected(id)
    where not exists (
      select 1 from public.categories c
      where c.id = selected.id and c.parent_id = _category and c.is_active = true
    )
  ) then raise exception 'invalid_store_subcategory'; end if;

  select p.country_code into current_country_code
  from public.profiles p
  where p.user_id = auth.uid()
  for update;

  if not found then raise exception 'profile_not_found'; end if;

  select r.id into selected_region_id
  from public.country_regions r
  join public.countries c on c.code = r.country_code
  where r.country_code = current_country_code
    and r.legacy_wilaya_id = _wilaya_id
    and r.region_type = 'wilaya'
    and r.is_enabled
    and c.is_enabled;

  if selected_region_id is null then
    raise exception 'store_region_not_available_for_account_country';
  end if;

  if exists (select 1 from public.stores s where s.owner_id = auth.uid()) then
    raise exception 'store_already_exists';
  end if;

  insert into public.stores (
    owner_id, name, slug, phone, whatsapp, wilaya_id,
    country_code, region_id, commune, address_line, latitude,
    longitude, opening_hours, category, subcategories
  ) values (
    auth.uid(), btrim(_store_name), btrim(_slug),
    nullif(btrim(_phone), ''), nullif(btrim(_whatsapp), ''),
    _wilaya_id, current_country_code, selected_region_id,
    nullif(btrim(_commune), ''), nullif(btrim(_address_line), ''),
    _latitude, _longitude, _opening_hours,
    nullif(btrim(_category), ''), coalesce(_subcategories, '{}'::text[])
  ) returning id into created_store_id;

  -- Grant store capability only after the store insert succeeds.
  insert into public.user_roles (user_id, role)
  values (auth.uid(), 'merchant'::public.app_role)
  on conflict (user_id, role) do nothing;

  return created_store_id;
end;
$function$;

create or replace function public.create_my_store_for_account(
  _store_name text,
  _slug text,
  _phone text,
  _whatsapp text,
  _region_id bigint,
  _secondary_region_id bigint,
  _commune text,
  _address_line text,
  _latitude double precision,
  _longitude double precision,
  _opening_hours jsonb,
  _category text,
  _subcategories text[]
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  current_country_code text;
  current_calling_code text;
  created_store_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  if not exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null
  ) then
    raise exception 'email_not_confirmed';
  end if;

  if nullif(btrim(_store_name), '') is null
     or nullif(btrim(_slug), '') is null
     or nullif(btrim(_phone), '') is null
     or _region_id is null
     or nullif(btrim(_commune), '') is null
     or nullif(btrim(_address_line), '') is null
     or _opening_hours is null
     or jsonb_typeof(_opening_hours) <> 'object'
     or nullif(_opening_hours ->> 'open', '') is null
     or nullif(_opening_hours ->> 'close', '') is null then
    raise exception 'invalid_store_input';
  end if;

  select p.country_code, c.calling_code
    into current_country_code, current_calling_code
  from public.profiles p
  join public.countries c on c.code = p.country_code
  where p.user_id = auth.uid()
  for update of p;

  if not found then raise exception 'profile_not_found'; end if;

  if current_calling_code is null
     or _phone !~ '^\+[1-9][0-9]{7,14}$'
     or left(_phone, length(current_calling_code)) <> current_calling_code then
    raise exception 'invalid_country_phone';
  end if;

  if nullif(btrim(_whatsapp), '') is not null and (
    _whatsapp !~ '^\+[1-9][0-9]{7,14}$'
    or left(_whatsapp, length(current_calling_code)) <> current_calling_code
  ) then
    raise exception 'invalid_country_whatsapp';
  end if;

  if _category is not null and not exists (
    select 1 from public.categories c
    where c.id = _category and c.parent_id is null and c.is_active = true
  ) then raise exception 'invalid_store_category'; end if;

  if exists (
    select 1 from unnest(coalesce(_subcategories, '{}'::text[])) selected(id)
    where not exists (
      select 1 from public.categories c
      where c.id = selected.id and c.parent_id = _category and c.is_active = true
    )
  ) then raise exception 'invalid_store_subcategory'; end if;

  if exists (select 1 from public.stores s where s.owner_id = auth.uid()) then
    raise exception 'store_already_exists';
  end if;

  insert into public.stores (
    owner_id, name, slug, phone, whatsapp, wilaya_id,
    country_code, region_id, secondary_region_id, commune, address_line,
    latitude, longitude, opening_hours, category, subcategories
  ) values (
    auth.uid(), btrim(_store_name), btrim(_slug),
    btrim(_phone), nullif(btrim(_whatsapp), ''), null,
    current_country_code, _region_id, _secondary_region_id,
    btrim(_commune), btrim(_address_line),
    _latitude, _longitude, _opening_hours,
    nullif(btrim(_category), ''), coalesce(_subcategories, '{}'::text[])
  ) returning id into created_store_id;

  insert into public.user_roles (user_id, role)
  values (auth.uid(), 'merchant'::public.app_role)
  on conflict (user_id, role) do nothing;

  return created_store_id;
end;
$function$;

create or replace function private.guard_merchant_product_metadata_update()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  actor_id uuid := auth.uid();
  offer_count bigint;
begin
  if new.name is not distinct from old.name
     and new.description is not distinct from old.description
     and new.brand is not distinct from old.brand
     and new.category is not distinct from old.category then
    return new;
  end if;

  if actor_id is null
     or new.created_by is distinct from actor_id
     or not exists (
       select 1 from public.user_roles ur
       where ur.user_id = actor_id
         and ur.role = 'merchant'::public.app_role
     ) then
    raise exception 'merchant_product_update_forbidden';
  end if;

  if nullif(btrim(new.name), '') is null
     or char_length(btrim(new.name)) > 120
     or char_length(coalesce(new.brand, '')) > 80
     or char_length(coalesce(new.description, '')) > 3000
     or not exists (
       select 1 from public.categories c
       where c.id = new.category and c.is_active = true
     ) then
    raise exception 'invalid_merchant_product_details';
  end if;

  new.name := btrim(new.name);
  new.brand := nullif(btrim(coalesce(new.brand, '')), '');
  new.description := nullif(btrim(coalesce(new.description, '')), '');

  perform 1 from public.products p where p.id = old.id for update;
  if not found then raise exception 'merchant_product_not_found'; end if;

  select count(*) into offer_count
  from public.store_offers so
  where so.product_id = old.id;

  if offer_count <> 1 or not exists (
    select 1
    from public.store_offers so
    join public.stores s on s.id = so.store_id
    where so.product_id = old.id and s.owner_id = actor_id
  ) then
    raise exception 'merchant_product_shared';
  end if;

  return new;
end;
$function$;

create or replace function private.sync_public_personal_profile()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if tg_op = 'DELETE' then
    delete from private.public_personal_profiles
    where user_id = old.user_id;
    return old;
  end if;

  if new.is_public is true then
    insert into private.public_personal_profiles (
      user_id, full_name, avatar_url, wilaya_id, commune, username, updated_at
    )
    values (
      new.user_id, new.full_name, new.avatar_url, new.wilaya_id,
      new.commune, new.username, now()
    )
    on conflict (user_id) do update
    set full_name = excluded.full_name,
        avatar_url = excluded.avatar_url,
        wilaya_id = excluded.wilaya_id,
        commune = excluded.commune,
        username = excluded.username,
        updated_at = now();
  else
    delete from private.public_personal_profiles
    where user_id = new.user_id;
  end if;

  return new;
end;
$function$;

create or replace function public.set_my_profile_visibility(_is_public boolean)
returns void
language plpgsql
security definer
set search_path to ''
set row_security to 'off'
as $function$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  perform 1 from public.profiles p
  where p.user_id = auth.uid()
  for update;

  if not found then raise exception 'profile_not_found'; end if;

  update public.profiles
  set is_public = coalesce(_is_public, false)
  where user_id = auth.uid();
end;
$function$;

-- Store-media policies keep their existing path, ownership, and merchant checks.
drop policy if exists "Store owners upload store media" on storage.objects;
create policy "Store owners upload store media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
      and name like ((select auth.uid())::text || '/stores/%')
      and array_length(string_to_array(name, '/'), 1) = 3
  )
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
)
  )
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
)
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
)
  )
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
)
  )
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
)
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
)
  )
);

drop policy if exists "Store owners update store media" on storage.objects;
create policy "Store owners update store media"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
)
with check (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

drop policy if exists "Store owners delete store media" on storage.objects;
create policy "Store owners delete store media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.user_id
    join public.stores s on s.owner_id = p.user_id
    where p.user_id = (select auth.uid())
      and ur.role = 'merchant'::public.app_role
  )
);

-- Backfill buyer capability without removing merchant roles or team permissions.
insert into public.user_roles (user_id, role)
select p.user_id, 'customer'::public.app_role
from public.profiles p
on conflict (user_id, role) do nothing;

-- Remove the legacy classifier after replacing all known active dependencies.
drop function if exists public.get_my_account_type();
alter table public.profiles drop column account_type;
drop type public.account_type;
