insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('smartcast-private','smartcast-private',false,10000000,array['application/pdf','image/png','image/jpeg']);

-- Match the complete object key against visible metadata. No listing across patients,
-- overwrite, delete, arbitrary path or anonymous read grants.
create policy sc_sample_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'smartcast-private' and exists (
    select 1 from public.sc_records r where r.kind = 'document' and smartcast_private.owns(r.patient)
      and name = r.patient::text || '/' || r.id::text || '/' || r.title
  )
);
create policy sc_sample_read on storage.objects for select to authenticated using (
  bucket_id = 'smartcast-private' and exists (
    select 1 from public.sc_records r where r.kind = 'document'
      and name = r.patient::text || '/' || r.id::text || '/' || r.title
  )
);

-- One RLS-scoped snapshot per request. Export requires all the preview permissions plus export.
create function public.sc_report(target uuid, exporting boolean) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  grants text[];
begin
  select permissions into strict grants from public.sc_assignments where patient = target;
  if exporting is null or not ('reports' = any(grants)) or (exporting and not ('export' = any(grants))) then
    raise exception 'Denied';
  end if;
  return jsonb_build_object(
    'patient', (select name from public.sc_accounts where id = target),
    'permissions', grants,
    'records', coalesce((select jsonb_agg(r order by created_at) from public.sc_records r
      where patient = target and not draft and kind <> 'document'), '[]'::jsonb),
    'cases', coalesce((select jsonb_agg(c order by created_at) from public.sc_cases c
      where patient = target), '[]'::jsonb)
  );
end
$$;
revoke all on function public.sc_report(uuid,boolean) from public, anon, authenticated;
grant execute on function public.sc_report(uuid,boolean) to authenticated;
