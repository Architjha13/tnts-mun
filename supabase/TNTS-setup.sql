-- TNTS MUN | Run once in the SQL Editor of a new Supabase project.
-- A failed run rolls back. Keep the private schema out of the exposed schemas.
begin;
create schema if not exists tnts_private;
revoke all on schema tnts_private from public, anon, authenticated;
grant usage on schema tnts_private to authenticated;

create type public.portal_role as enum ('delegate','executive_board','secretariat','admin');
create type public.application_status as enum ('submitted','changes_requested','approved','allotted');

create table public.committees (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 2 and 90),
  agenda text not null check (char_length(btrim(agenda)) between 3 and 1000),
  guide_url text check (guide_url ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]]*)?$' and length(guide_url) <= 500),
  accepting boolean not null default false
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 80 and full_name !~ '[[:cntrl:]<>]'),
  role public.portal_role not null default 'delegate',
  committee_id uuid references public.committees,
  created_at timestamptz not null default now(),
  check (role = 'executive_board' or committee_id is null)
);
create table public.registrations (
  user_id uuid primary key default auth.uid() references public.profiles on delete cascade,
  institution text not null check (char_length(btrim(institution)) between 2 and 140 and institution !~ '[[:cntrl:]<>]'),
  experience text not null check (experience in ('First conference','1 to 3 conferences','4 or more conferences')),
  first_choice uuid not null references public.committees,
  second_choice uuid references public.committees,
  preference text not null check (char_length(btrim(preference)) between 2 and 90 and preference !~ '[[:cntrl:]<>]'),
  status public.application_status not null default 'submitted',
  review_note text check (char_length(btrim(review_note)) between 2 and 400),
  allotted_committee uuid references public.committees,
  portfolio text check (char_length(btrim(portfolio)) between 2 and 90 and portfolio !~ '[[:cntrl:]<>]'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (second_choice is distinct from first_choice),
  check ((status='changes_requested') = (review_note is not null)),
  check ((status='allotted') = (portfolio is not null) and (status='allotted') = (allotted_committee is not null))
);
create unique index unique_seat on public.registrations
  (allotted_committee, lower(regexp_replace(btrim(portfolio),'[[:space:]]+',' ','g')))
  where status='allotted';
create index board_committee on public.profiles (committee_id);
create index first_committee on public.registrations (first_choice);
create index second_committee on public.registrations (second_choice);
create index seats_by_committee on public.registrations (allotted_committee);
create index registration_queue on public.registrations (created_at desc, user_id);
create table public.itinerary (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  venue text not null check (char_length(btrim(venue)) between 2 and 120)
);
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  assignee uuid not null references public.profiles on delete cascade,
  kind text not null check(kind in ('Training','Task')),
  department text not null check(char_length(btrim(department)) between 2 and 70),
  title text not null check(char_length(btrim(title)) between 2 and 120),
  instructions text not null check(char_length(btrim(instructions)) between 3 and 2000),
  due date not null,
  completed boolean not null default false
);
create index staff_work on public.assignments (assignee,due);

-- No metadata, including role or email, can set a privilege.
create function tnts_private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='INSERT' then
    insert into public.profiles(id,email,full_name,role,created_at)
    values (new.id,new.email,btrim(new.raw_user_meta_data->>'full_name'),'delegate',new.created_at);
  else
    update public.profiles set email=new.email where id=new.id;
  end if;
  return new;
end $$;
revoke all on function tnts_private.sync_profile() from public,anon,authenticated;
create trigger create_portal_profile after insert on auth.users
  for each row execute function tnts_private.sync_profile();
create trigger update_portal_email after update of email on auth.users
  for each row execute function tnts_private.sync_profile();

-- Read the protected table, never a claim supplied in user metadata.
create function tnts_private.my_role() returns public.portal_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id=(select auth.uid())
$$;
revoke all on function tnts_private.my_role() from public,anon,authenticated;
grant execute on function tnts_private.my_role() to authenticated;

-- This trigger applies even to direct Data API requests.
create function tnts_private.guard_application() returns trigger
language plpgsql set search_path = '' as $$
declare actor public.portal_role := tnts_private.my_role();
begin
  if actor='delegate' and new.user_id=auth.uid() then
    if tg_op='UPDATE' and (old.status not in ('submitted','changes_requested') or
      new.status is distinct from old.status or new.review_note is distinct from old.review_note or
      new.portfolio is distinct from old.portfolio or new.allotted_committee is distinct from old.allotted_committee)
    then raise exception 'Review fields are protected' using errcode='42501'; end if;
    if not exists (select from public.committees c where c.id=new.first_choice and c.accepting)
       or (new.second_choice is not null and not exists
           (select from public.committees c where c.id=new.second_choice and c.accepting))
    then raise exception 'Committee closed' using errcode='23514'; end if;
    new.status:='submitted';
    new.review_note:=null;
    new.allotted_committee:=null;
    new.portfolio:=null;
  elsif actor='admin' and tg_op='UPDATE' then
    if row(new.institution,new.experience,new.first_choice,new.second_choice,new.preference)
       is distinct from row(old.institution,old.experience,old.first_choice,old.second_choice,old.preference)
       or not ((old.status='submitted' and new.status in ('approved','changes_requested')) or
               (old.status='approved' and new.status in ('allotted','changes_requested')) or
               (old.status='allotted' and new.status in ('allotted','approved')))
    then raise exception 'Invalid review' using errcode='42501'; end if;
  else raise exception 'No access' using errcode='42501';
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;
revoke all on function tnts_private.guard_application() from public,anon,authenticated;
create trigger validate_application before insert or update on public.registrations
for each row execute function tnts_private.guard_application();

alter table public.profiles enable row level security;
alter table public.registrations enable row level security;
alter table public.committees enable row level security;
alter table public.itinerary enable row level security;
alter table public.assignments enable row level security;
revoke all on public.profiles, public.registrations, public.committees, public.itinerary,
 public.assignments from public,anon,authenticated;
grant select on public.profiles, public.registrations, public.committees, public.itinerary, public.assignments to authenticated;
-- Never grant table-wide UPDATE on profiles. Role changes happen in SQL Editor only.
grant update(full_name) on public.profiles to authenticated;
grant insert(institution,experience,first_choice,second_choice,preference) on public.registrations to authenticated;
grant update(institution,experience,first_choice,second_choice,preference,status,review_note,allotted_committee,portfolio)
  on public.registrations to authenticated;
grant insert,update,delete on public.committees,public.itinerary to authenticated;
grant insert,delete,update(completed) on public.assignments to authenticated;

create policy own_or_admin_profiles on public.profiles for select to authenticated
using (id=(select auth.uid()) or (select tnts_private.my_role())='admin');
create policy edit_name on public.profiles for update to authenticated
using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy application_visibility on public.registrations for select to authenticated
using ((user_id=(select auth.uid()) and (select tnts_private.my_role())='delegate')
  or (select tnts_private.my_role())='admin');
create policy apply_as_self on public.registrations for insert to authenticated
with check (user_id=(select auth.uid()) and (select tnts_private.my_role())='delegate' and status='submitted');
create policy edit_own_application on public.registrations for update to authenticated
using (user_id=(select auth.uid()) and (select tnts_private.my_role())='delegate' and status in ('submitted','changes_requested'))
with check (user_id=(select auth.uid()) and (select tnts_private.my_role())='delegate' and status='submitted');
create policy review_applications on public.registrations for update to authenticated
using ((select tnts_private.my_role())='admin') with check ((select tnts_private.my_role())='admin');
create policy view_committees on public.committees for select to authenticated using (true);
create policy view_itinerary on public.itinerary for select to authenticated using (true);
create policy manage_committees on public.committees for all to authenticated
using ((select tnts_private.my_role())='admin') with check ((select tnts_private.my_role())='admin');
create policy manage_itinerary on public.itinerary for all to authenticated
using ((select tnts_private.my_role())='admin') with check ((select tnts_private.my_role())='admin');
create policy manage_assignments on public.assignments for all to authenticated
using ((select tnts_private.my_role())='admin')
with check ((select tnts_private.my_role())='admin' and exists
(select from public.profiles p where p.id=assignee and p.role='secretariat'));
create policy see_own_work on public.assignments for select to authenticated
using (assignee=(select auth.uid()) and (select tnts_private.my_role())='secretariat');
create policy mark_own_work on public.assignments for update to authenticated
using (assignee=(select auth.uid()) and (select tnts_private.my_role())='secretariat')
with check (assignee=(select auth.uid()) and (select tnts_private.my_role())='secretariat');

-- A board member sees only allotted names and portfolios in their own committee.
create function tnts_private.board_roster() returns table(delegate_name text, seat text)
language sql stable security definer set search_path = '' as $$
  select d.full_name,r.portfolio from public.profiles b
  join public.registrations r on r.allotted_committee=b.committee_id and r.status='allotted'
  join public.profiles d on d.id=r.user_id
  where b.id=auth.uid() and b.role='executive_board' order by r.portfolio
$$;
revoke all on function tnts_private.board_roster() from public,anon,authenticated;
grant execute on function tnts_private.board_roster() to authenticated;
create function public.board_roster() returns table(delegate_name text, seat text)
language sql stable security invoker set search_path = '' as $$
  select * from tnts_private.board_roster()
$$;
revoke all on function public.board_roster() from public,anon,authenticated;
grant execute on function public.board_roster() to authenticated;

-- A single snapshot includes sign-ups without a registration, beyond the REST row cap.
create function public.export_signups() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if tnts_private.my_role() is distinct from 'admin' then
    raise exception 'No access' using errcode='42501';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.signed_up,x.id),'[]'::jsonb)
    from (select p.id,p.full_name,p.email,p.role,p.committee_id as board_committee_id,p.created_at as signed_up,
          r.institution,r.experience,r.first_choice,c.name as first_committee,r.second_choice,c2.name as second_committee,
          r.preference,r.status,r.review_note,r.allotted_committee,a.name as committee,r.portfolio,
          r.created_at as registered,r.updated_at
          from public.profiles p left join public.registrations r on p.id=r.user_id
          left join public.committees c on c.id=r.first_choice
          left join public.committees c2 on c2.id=r.second_choice
          left join public.committees a on a.id=r.allotted_committee) x);
end $$;
revoke all on function public.export_signups() from public,anon,authenticated;
grant execute on function public.export_signups() to authenticated;

-- Anonymous liveness probe. No table privileges or participant data.
create function public.health_check() returns integer
language sql stable security invoker set search_path = '' as $$ select 1 $$;
revoke all on function public.health_check() from public;
grant execute on function public.health_check() to anon,authenticated;
notify pgrst, 'reload schema';
commit;
