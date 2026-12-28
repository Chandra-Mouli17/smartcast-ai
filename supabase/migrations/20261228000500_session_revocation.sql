-- A valid but signed-out access token must not reopen a workspace.
-- Keep Auth internals behind the existing owner-only role resolver.
create or replace function smartcast_private.actor_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role from public.sc_accounts a
  join auth.sessions s on s.user_id = a.id and s.id::text = auth.jwt()->>'session_id'
  where a.id = auth.uid() and a.status = 'active'
    and (s.not_after is null or s.not_after > now())
    and (a.role = 'patient' or (
      a.verified_at is not null and auth.jwt()->>'aal' = 'aal2' and s.aal = 'aal2'
      and exists (select 1 from auth.mfa_factors f
        where f.user_id = a.id and f.status = 'verified' and f.factor_type = 'totp')
    ))
$$;
alter policy sc_self on public.sc_accounts using (
  id = auth.uid() and smartcast_private.actor_role() = role
);
