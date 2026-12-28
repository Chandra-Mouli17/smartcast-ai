-- Append-only records. One current profile and one treatment chain per patient.
create table public.sc_records (
  id uuid primary key default gen_random_uuid(),
  patient uuid not null references public.sc_accounts(id),
  author uuid not null default auth.uid() references public.sc_accounts(id),
  kind text not null check (kind in ('details','history','vitals','diary','document','treatment','note')),
  previous uuid unique references public.sc_records(id),
  created_at timestamptz not null default now(),
  observed_at timestamptz not null default now(),
  title text not null default '' check (length(title) <= 120),
  body text not null default '' check (length(body) <= 2000),
  value numeric,
  diastolic numeric,
  pain smallint check (pain between 0 and 10),
  draft boolean not null default false,
  check (kind = 'note' or not draft),
  check (kind = 'diary' or pain is null),
  check (kind = 'vitals' or (value is null and diastolic is null)),
  check (kind <> 'vitals' or (
    title in ('heartRate','bloodPressure','temperature','oxygen','respiratoryRate','height','weight')
    and value is not null and value > 0 and value < 'Infinity'::numeric
    and (title = 'bloodPressure') = (diastolic is not null)
    and (diastolic is null or (diastolic > 0 and diastolic < 'Infinity'::numeric))
  )),
  check (kind <> 'diary' or (title in ('','none','swelling','itching','numbness','tingling','discomfort','skin-irritation','other')
    and (pain is not null or title <> '' or btrim(body) <> ''))),
  check (kind <> 'document' or (title in ('scan','lab','prescription') and btrim(body) <> '')),
  check (kind <> 'history' or title in ('history','injuries','hospitalisations','conditions','surgeries','allergies','medications')),
  check (kind <> 'vitals' or title <> 'oxygen' or value <= 100),
  check (kind not in ('note','treatment','history') or btrim(body) <> ''),
  check (kind <> 'details' or btrim(title) <> ''),
  check (previous is null or kind in ('details','treatment','note'))
);
create unique index sc_record_root on public.sc_records(patient,kind)
  where previous is null and kind in ('details','treatment');
create index sc_record_patient on public.sc_records(patient,created_at desc);
alter table public.sc_records enable row level security;
revoke all on public.sc_records from public, anon, authenticated;
grant select on public.sc_records to authenticated;
grant insert (id,patient,kind,previous,observed_at,title,body,value,diastolic,pain,draft) on public.sc_records to authenticated;

create function smartcast_private.record_scope(kind text) returns text
language sql immutable set search_path = '' as $$
  select case kind when 'document' then 'records' when 'note' then 'notes'
    when 'treatment' then 'treatment' when 'diary' then 'diary'
    when 'details' then 'medical' when 'history' then 'medical' when 'vitals' then 'medical' end
$$;
revoke all on function smartcast_private.record_scope(text) from public, anon, authenticated;
grant execute on function smartcast_private.record_scope(text) to authenticated;

create policy sc_record_read on public.sc_records for select to authenticated using (
  (smartcast_private.owns(patient) and kind <> 'note') or
  (smartcast_private.allowed(patient,smartcast_private.record_scope(kind)) and (not draft or author = auth.uid()))
);
create policy sc_record_add on public.sc_records for insert to authenticated with check (
  author = auth.uid() and (
    (smartcast_private.owns(patient) and kind in ('details','history','vitals','diary','document')) or
    (kind in ('note','treatment') and smartcast_private.allowed(patient,smartcast_private.record_scope(kind)))
  )
);
create function smartcast_private.check_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.observed_at > now() or not isfinite(new.observed_at) then
    raise exception 'Invalid observation time';
  end if;
  if new.previous is not null and not exists (
    select 1 from public.sc_records r where r.id = new.previous and r.kind = new.kind
      and r.patient = new.patient and r.author = new.author
      and (new.kind <> 'note' or r.draft or not new.draft)
  ) then raise exception 'Invalid revision'; end if;
  return new;
end
$$;
revoke all on function smartcast_private.check_record() from public, anon, authenticated;
create trigger sc_check_record before insert on public.sc_records
  for each row execute function smartcast_private.check_record();
