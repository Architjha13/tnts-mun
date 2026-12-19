-- TNTS Edition II. Run once after TNTS-setup.sql, as a single migration.
-- The existing tnts_private.my_role() reads the protected profiles table.
create type public.secretariat_status as enum ('pending', 'shortlisted', 'accepted', 'rejected');
create type public.secretariat_department as enum (
  'Delegate Affairs', 'Executive Board Coordination', 'Tech & Web', 'Design & Creative',
  'Marketing & PR', 'Sponsorships & Finance', 'Logistics & Operations', 'Content & Media'
);

create table public.secretariat_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 2 and 80 and full_name !~ '[[:cntrl:]<>]'),
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]<>]+@[^@[:space:]<>]+[.][a-zA-Z]{2,}$' and email !~ '[[:cntrl:]]'),
  phone text not null check (phone ~ '^[+]?[1-9][0-9]{7,14}$'),
  institution text not null check (length(btrim(institution)) between 2 and 140 and institution !~ '[[:cntrl:]<>]'),
  class_year text not null check (length(btrim(class_year)) between 1 and 60 and class_year !~ '[[:cntrl:]<>]'),
  primary_department public.secretariat_department not null,
  secondary_department public.secretariat_department not null,
  experience text not null check (length(experience) <= 2000 and length(btrim(experience, E' \r\n\t')) >= 2 and experience !~ '[<>]' and translate(experience, E'\r\n\t', '') !~ '[[:cntrl:]]'),
  portfolio_url text check (length(portfolio_url) <= 500 and portfolio_url ~ '^https://[a-zA-Z0-9-]+([.][a-zA-Z0-9-]+)+([/?#][^[:space:]<>]*)?$' and portfolio_url !~ '[[:cntrl:]]'),
  pitch text not null check (length(pitch) <= 1000 and length(btrim(pitch, E' \r\n\t')) >= 10 and pitch !~ '[<>]' and translate(pitch, E'\r\n\t','') !~ '[[:cntrl:]]'),
  status public.secretariat_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (primary_department <> secondary_department)
);
create unique index secretariat_email_once on public.secretariat_applications (lower(email));
create index secretariat_by_date on public.secretariat_applications (created_at desc, id);
create index secretariat_by_status on public.secretariat_applications (status, created_at desc, id);

create function tnts_private.stamp_secretariat_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
revoke all on function tnts_private.stamp_secretariat_review() from public, anon, authenticated;
create trigger stamp_review before update on public.secretariat_applications
  for each row execute function tnts_private.stamp_secretariat_review();

alter table public.secretariat_applications enable row level security;
revoke all on public.secretariat_applications from public, anon, authenticated;
grant insert (full_name,email,phone,institution,class_year,primary_department,secondary_department,experience,portfolio_url,pitch)
  on public.secretariat_applications to anon, authenticated;
grant select, update(status), delete on public.secretariat_applications to authenticated;
create policy submit_pending on public.secretariat_applications for insert to anon, authenticated
  with check (status = 'pending');
create policy read_applications_admin on public.secretariat_applications for select to authenticated
  using ((select tnts_private.my_role()) = 'admin');
create policy review_applications_admin on public.secretariat_applications for update to authenticated
  using ((select tnts_private.my_role()) = 'admin')
  with check ((select tnts_private.my_role()) = 'admin');
create policy delete_applications_admin on public.secretariat_applications for delete to authenticated
  using ((select tnts_private.my_role()) = 'admin');

-- Return a single snapshot even if the number of applications exceeds the REST row limit.
create function public.export_secretariat_applications() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if tnts_private.my_role() is distinct from 'admin' then
    raise insufficient_privilege;
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at, a.id), '[]'::jsonb)
          from public.secretariat_applications a);
end $$;
revoke all on function public.export_secretariat_applications() from public, anon, authenticated;
grant execute on function public.export_secretariat_applications() to authenticated;

-- Season pause. Existing records, staff accounts and admin reviews remain available.
-- Remove just these two restrictive policies when reopening delegate registration.
create policy season_pause_new on public.registrations as restrictive
  for insert to authenticated with check (false);
create policy season_pause_edits on public.registrations as restrictive
  for update to authenticated using ((select tnts_private.my_role()) = 'admin')
  with check ((select tnts_private.my_role()) = 'admin');

notify pgrst, 'reload schema';
