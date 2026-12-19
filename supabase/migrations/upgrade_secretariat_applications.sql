-- Run after create_secretariat_applications.sql. Retain the original answers for review.
-- Expand first, keeping the previous form usable until the new release is ready.
alter table public.secretariat_applications
  add column if not exists application_code text not null default ('TNTS-27-' || upper(left(replace(gen_random_uuid()::text,'-',''),14))),
  add column if not exists dob date,
  add column if not exists gender text,
  add column if not exists city text,
  add column if not exists state text,
  add column if not exists institution text,
  add column if not exists grade_year text,
  add column if not exists strongest_area text,
  add column if not exists why_join text,
  add column if not exists department_strengths text,
  add column if not exists commitment_level text,
  add column if not exists willing_to_travel text,
  add column if not exists was_referred boolean,
  add column if not exists referred_by text,
  add column if not exists declaration_accepted boolean,
  add column if not exists standards_agreed boolean,
  alter column class_year drop not null,
  alter column pitch drop not null,
  alter column experience drop not null;

create unique index if not exists secretariat_reference_once on public.secretariat_applications(application_code);
alter table public.secretariat_applications enable row level security;
grant insert(application_code,dob,gender,city,state,grade_year,strongest_area,why_join,department_strengths,
 commitment_level,willing_to_travel,was_referred,referred_by,declaration_accepted,standards_agreed)
 on public.secretariat_applications to anon,authenticated;

-- Existing read, status update and delete policies stay admin-only.
-- Apply the same validation to direct Data API inserts. Old submissions are never rewritten.
create or replace function tnts_private.validate_secretariat_dossier() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.dob is null and new.class_year is not null and new.experience is not null and new.pitch is not null then
    return new; -- transitional path for the old release, disabled at cutover below
  end if;
  if (
    new.application_code ~ '^TNTS-27-[A-F0-9]{14}$'
    and new.dob between date '1900-01-01' and (now() at time zone 'Asia/Kolkata')::date
    and new.phone ~ '^[+]91[0-9]{10}$'
    and new.gender in ('Male', 'Female', 'Non-Binary', 'Prefer not to say')
    and new.state in ('Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi (NCT)', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry')
    and length(btrim(new.city)) between 1 and 90 and new.city !~ '[<>[:cntrl:]]'
    and length(btrim(new.grade_year)) between 1 and 60 and new.grade_year !~ '[<>[:cntrl:]]'
    and new.strongest_area in ('Academics', 'Operations', 'Outreach', 'Design', 'Crisis', 'Tech & Web', 'Content & Media', 'Sponsorships & Finance', 'Hospitality & Logistics')
    and new.commitment_level in ('All-In', 'Highly Committed', 'Balanced', 'Limited Pre-Summit')
    and length(btrim(new.why_join,E' \r\n\t')) between 10 and 2000 and length(new.why_join)<=2000
    and translate(new.why_join,E'\r\n\t','') !~ '[<>[:cntrl:]]'
    and length(btrim(new.department_strengths,E' \r\n\t')) between 10 and 2000 and length(new.department_strengths)<=2000
    and translate(new.department_strengths,E'\r\n\t','') !~ '[<>[:cntrl:]]'
    and case when new.state='Delhi (NCT)' or new.city ilike '%delhi%'
      then new.willing_to_travel is null
      else new.willing_to_travel in ('Yes, fully available & ready to travel', 'Available, pending exact dates confirmation', 'No, unable to travel to Delhi') end
    and new.was_referred is not null
    and case when new.was_referred then length(btrim(new.referred_by)) between 2 and 80 and new.referred_by !~ '[<>[:cntrl:]]'
      else new.referred_by is null end
    and new.declaration_accepted is true and new.standards_agreed is true
  ) is not true then
    raise exception using errcode='23514',message='Incomplete or invalid dossier';
  end if;
  return new;
end $$;
revoke all on function tnts_private.validate_secretariat_dossier() from public,anon,authenticated;
create or replace trigger validate_secretariat_dossier before insert on public.secretariat_applications
  for each row execute function tnts_private.validate_secretariat_dossier();
notify pgrst, 'reload schema';

-- Cutover: require complete dossiers on every new public insert.
revoke insert(class_year,experience,pitch) on public.secretariat_applications from anon,authenticated;
alter policy submit_pending on public.secretariat_applications
 with check (status='pending' and dob is not null and declaration_accepted is true and standards_agreed is true
  and class_year is null and experience is null and pitch is null);
notify pgrst, 'reload schema';
