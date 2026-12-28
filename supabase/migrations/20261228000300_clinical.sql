create table public.sc_cases (
  id uuid primary key default gen_random_uuid(),
  patient uuid not null references public.sc_accounts(id),
  doctor uuid not null references public.sc_accounts(id),
  kind text not null check (kind in ('appointments','alerts')),
  body text not null check (length(btrim(body)) between 1 and 600),
  starts_at timestamptz,
  state text not null,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  check ((kind = 'appointments' and starts_at is not null and state in ('requested','confirmed','declined','cancelled','completed'))
    or (kind = 'alerts' and starts_at is null and state in ('received','acknowledged','reviewed','escalated','resolved')))
);
-- A slot is a single start time. Requests do not reserve it.
create unique index sc_doctor_slot on public.sc_cases(doctor,starts_at) where state in ('confirmed','completed');
create unique index sc_patient_slot on public.sc_cases(patient,starts_at) where state in ('confirmed','completed');
create index sc_cases_patient on public.sc_cases(patient,created_at desc);
create table public.sc_notices (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.sc_cases(id),
  recipient uuid not null references public.sc_accounts(id),
  author uuid not null references public.sc_accounts(id),
  state text not null,
  revision integer not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique(case_id,revision)
);
create index sc_recipient on public.sc_notices(recipient,created_at desc);
alter table public.sc_cases enable row level security;
alter table public.sc_notices enable row level security;
revoke all on public.sc_cases,public.sc_notices from public, anon, authenticated;
grant select on public.sc_cases,public.sc_notices to authenticated;
create policy sc_case_read on public.sc_cases for select to authenticated using (
  smartcast_private.owns(patient) or (doctor = auth.uid() and smartcast_private.allowed(patient,kind))
);
create policy sc_notice_read on public.sc_notices for select to authenticated using (
  recipient = auth.uid() and exists (select 1 from public.sc_cases c where c.id = case_id)
);

-- The only mutation path. Explicit checks are required because the function owner bypasses RLS.
create function public.sc_change(target uuid, action text, expected integer, item uuid, message text, slot timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  doctor_id uuid;
  current_case public.sc_cases;
  next_state text;
  category text;
  clinician boolean := coalesce(smartcast_private.actor_role() = 'doctor',false);
begin
  if actor is null or target is null or expected is null or action is null then raise exception 'Denied'; end if;
  if item is null then
    if expected <> 0 or action not in ('request','confirm','receive') then raise exception 'Denied'; end if;
    category := case when action = 'receive' then 'alerts' else 'appointments' end;
    if clinician and action <> 'request' and smartcast_private.allowed(target,category) then
      doctor_id := actor;
    elsif smartcast_private.owns(target) and action = 'request' then
      select a.doctor into strict doctor_id from public.sc_assignments a
        join public.sc_accounts d on d.id = a.doctor and d.role = 'doctor' and d.status = 'active'
        where a.patient = target and a.active and category = any(a.permissions);
    else raise exception 'Denied'; end if;
    if category = 'appointments' and (slot is null or slot <= now() or not isfinite(slot)) then
      raise exception 'Invalid slot';
    end if;
    insert into public.sc_cases(patient,doctor,kind,body,starts_at,state)
      values(target,doctor_id,category,message,slot,
        case action when 'request' then 'requested' when 'confirm' then 'confirmed' else 'received' end)
      returning * into current_case;
  else
    select * into strict current_case from public.sc_cases
      where id = item and patient = target and (revision = expected or action = 'read')
      and ((actor = doctor and smartcast_private.allowed(target,kind)) or smartcast_private.owns(target))
      for update;
    if action = 'read' then
      update public.sc_notices set read_at = coalesce(read_at,now())
        where case_id = item and recipient = actor and revision = expected;
      if not found then raise exception 'Denied'; end if;
      return item;
    end if;
    if clinician then
      next_state := case
        when current_case.state = 'requested' and action = 'confirm' and current_case.starts_at > now() then 'confirmed'
        when current_case.state = 'requested' and action = 'decline' then 'declined'
        when current_case.state = 'confirmed' and action = 'complete' and current_case.starts_at <= now() then 'completed'
        when current_case.state = 'received' and action = 'acknowledge' then 'acknowledged'
        when current_case.state = 'acknowledged' and action = 'review' then 'reviewed'
        when current_case.state = 'reviewed' and action = 'escalate' then 'escalated'
        when current_case.state in ('reviewed','escalated') and action = 'resolve' then 'resolved' end;
    end if;
    if action = 'cancel' and current_case.state in ('requested','confirmed') and current_case.starts_at > now() then
      next_state := 'cancelled';
    end if;
    if next_state is null then raise exception 'Denied'; end if;
    update public.sc_cases set state = next_state, revision = revision + 1
      where id = item returning * into current_case;
  end if;
  insert into public.sc_notices(case_id,recipient,author,state,revision)
    values(current_case.id,case when clinician then target else current_case.doctor end,
      actor,current_case.state,current_case.revision);
  return current_case.id;
end
$$;
revoke all on function public.sc_change(uuid,text,integer,uuid,text,timestamptz) from public, anon, authenticated;
grant execute on function public.sc_change(uuid,text,integer,uuid,text,timestamptz) to authenticated;
