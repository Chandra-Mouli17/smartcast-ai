-- Accounts are provisioned by a trusted operator after Auth enrollment.
-- No role is inferred from user metadata, email or a client-selected portal.
create schema smartcast_private;
revoke all on schema smartcast_private from public, anon, authenticated;
grant usage on schema smartcast_private to authenticated;

create table public.sc_accounts (
  id uuid primary key references auth.users(id),
  name text not null check (length(btrim(name)) between 1 and 80),
  role text not null check (role in ('patient','doctor')),
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  registration text,
  verified_at timestamptz,
  check (role = 'patient' or status <> 'active' or
    (verified_at is not null and registration is not null and length(btrim(registration)) between 1 and 80))
);
create table public.sc_assignments (
  doctor uuid references public.sc_accounts(id),
  patient uuid references public.sc_accounts(id),
  active boolean not null default false,
  permissions text[] not null default '{}',
  primary key (doctor,patient),
  check (doctor <> patient),
  check (permissions <@ array['medical','diary','records','treatment','notes','appointments','alerts','reports','export'])
);
create index sc_assignments_patient on public.sc_assignments(patient);
alter table public.sc_accounts enable row level security;
alter table public.sc_assignments enable row level security;
revoke all on public.sc_accounts, public.sc_assignments from public, anon, authenticated;
grant select on public.sc_accounts, public.sc_assignments to authenticated;

-- Owner-only lookups avoid recursive account policies. No caller-supplied actor.
create function smartcast_private.actor_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.sc_accounts
  where id = auth.uid() and status = 'active'
    and (role = 'patient' or (verified_at is not null and auth.jwt()->>'aal' = 'aal2'))
$$;

create function smartcast_private.allowed(target uuid, permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sc_assignments a
    join public.sc_accounts p on p.id = a.patient and p.role = 'patient' and p.status = 'active'
    where a.doctor = auth.uid() and a.patient = target and a.active
    and smartcast_private.actor_role() = 'doctor'
    and (permission = 'roster' or permission = any(a.permissions))
  )
$$;

create function smartcast_private.owns(target uuid) returns boolean
language sql stable set search_path = '' as $$
  select auth.uid() = target and smartcast_private.actor_role() = 'patient'
$$;
revoke all on all functions in schema smartcast_private from public, anon, authenticated;
grant execute on all functions in schema smartcast_private to authenticated;

create policy sc_self on public.sc_accounts for select to authenticated using (id = auth.uid());
create policy sc_roster on public.sc_accounts for select to authenticated
  using (smartcast_private.allowed(id, 'roster'));
create policy sc_links on public.sc_assignments for select to authenticated
  using (doctor = auth.uid() and smartcast_private.allowed(patient, 'roster'));

-- A verified doctor can see their own account before MFA, but no clinical data.
create function public.sc_identity() returns table(id uuid, name text, role text, status text, authorized boolean)
language sql stable security invoker set search_path = '' as $$
  select a.id, a.name, a.role, a.status, coalesce(smartcast_private.actor_role() = a.role,false)
  from public.sc_accounts a where a.id = auth.uid()
$$;
revoke all on function public.sc_identity() from public, anon, authenticated;
grant execute on function public.sc_identity() to authenticated;
