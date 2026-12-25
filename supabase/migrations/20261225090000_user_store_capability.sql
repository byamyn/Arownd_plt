create table public.user_capabilities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  capability text not null check (capability ~ '^[a-z][a-z0-9_]{1,63}$'),
  country_code text not null references public.countries(code) on delete restrict,
  status text not null check (
    status in ('setup_required', 'active', 'pending_review', 'suspended', 'rejected', 'unavailable')
  ),
  requested_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, capability, country_code),
  check ((status = 'active') = (activated_at is not null))
);

create index user_capabilities_user_status_idx
  on public.user_capabilities (user_id, status);

alter table public.user_capabilities enable row level security;

revoke all on public.user_capabilities from public, anon, authenticated;
grant select on public.user_capabilities to authenticated;

create policy "Users read own capabilities"
  on public.user_capabilities
  for select
  to authenticated
  using (user_id = (select auth.uid()));

insert into public.user_capabilities (
  user_id,
  capability,
  country_code,
  status,
  activated_at
)
select
  p.user_id,
  'manage_store',
  p.country_code,
  case
    when exists (
      select 1
      from public.stores s
      where s.owner_id = p.user_id
    ) then 'active'
    else 'setup_required'
  end,
  case
    when exists (
      select 1
      from public.stores s
      where s.owner_id = p.user_id
    ) then now()
    else null
  end
from public.profiles p
where p.account_type::text = 'merchant'
   or exists (
     select 1
     from public.user_roles ur
     where ur.user_id = p.user_id
       and ur.role::text = 'merchant'
   )
on conflict (user_id, capability, country_code) do nothing;

do $migration$
declare
  definition text;
  activation_sql text := $activation$
  insert into public.user_capabilities as existing_capability (
    user_id, capability, country_code, status, requested_at, activated_at
  )
  values (
    auth.uid(), 'manage_store', current_country_code, 'active', now(), now()
  )
  on conflict (user_id, capability, country_code)
  do update
  set status = 'active',
      requested_at = coalesce(existing_capability.requested_at, now()),
      activated_at = coalesce(existing_capability.activated_at, now()),
      updated_at = now()
  where existing_capability.status in ('setup_required', 'active');
  if not found then
    raise exception 'store_capability_unavailable';
  end if;
$activation$;
begin
  select pg_get_functiondef(
    'public.create_my_store_for_account(text,text,text,text,bigint,bigint,text,text,double precision,double precision,jsonb,text,text[])'::regprocedure
  )
  into definition;

  if position('public.user_capabilities' in definition) > 0 then
    return;
  end if;

  if position('  return created_store_id;' in definition) = 0 then
    raise exception 'create_my_store_for_account_definition_does_not_match_expected_source';
  end if;

  definition := replace(
    definition,
    '  return created_store_id;',
    activation_sql || E'\n  return created_store_id;'
  );
  execute definition;
end
$migration$;
