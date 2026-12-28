-- Apply after security_hardening_and_emails.sql. Reruns preserve all switch positions.
create table if not exists public.site_settings (
  id integer primary key default 1 check(id=1),
  secretariat_apps_open boolean not null default true,
  chapter2_committees_live boolean not null default false,
  delegate_apps_open boolean not null default false,
  chapter2_edition_live boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.site_settings(id) values(1) on conflict do nothing;
alter table public.site_settings enable row level security;
revoke all on public.site_settings from public,anon,authenticated;
grant select on public.site_settings to anon,authenticated;
grant update(secretariat_apps_open,chapter2_committees_live,delegate_apps_open,chapter2_edition_live) on public.site_settings to authenticated;
drop policy if exists one_row on public.site_settings;
create policy one_row on public.site_settings for select to anon,authenticated using(id=1);
drop policy if exists control on public.site_settings;
create policy control on public.site_settings for update to authenticated
 using((select tnts_private.is_admin())) with check((select tnts_private.is_admin()));
create or replace function tnts_private.launch_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 new.updated_at:=clock_timestamp();
 if tg_table_name='site_settings' then new.updated_by:=auth.uid(); end if;
 return new;
end $$;
revoke all on function tnts_private.launch_stamp() from public,anon,authenticated;
create or replace trigger launch_stamp before update on public.site_settings
for each row execute function tnts_private.launch_stamp();

drop policy if exists season_intake on public.secretariat_applications;
create policy season_intake on public.secretariat_applications as restrictive for insert to anon,authenticated
 with check((select secretariat_apps_open from public.site_settings where id=1));

create table if not exists public.chapter2_competitions (
 id uuid primary key default gen_random_uuid(),
 slug text unique not null check(length(slug)<=80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 name text not null check(length(btrim(name)) between 1 and 130),
 short_code text not null check(length(btrim(short_code)) between 1 and 24),
 format text not null check(format in ('mun','bp_debate','moot_court','youth_parliament','organic_debate')),
 agenda text not null default '' check(length(agenda)<=2000),
 description text not null default '' check(length(description)<=3000),
 team_size_min integer not null default 1 check(team_size_min>=1),
 team_size_max integer not null default 1 check(team_size_max between team_size_min and 50),
 capacity integer check(capacity>0), fee_inr integer check(fee_inr>=0),
 background_guide_url text check(length(background_guide_url)<=500 and background_guide_url ~ '^https://[A-Za-z0-9.-]+(/[^[:space:]]*)?$'),
 display_order integer not null default 0,
 status text not null default 'draft' check(status in ('draft','published')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create or replace trigger launch_stamp before update on public.chapter2_competitions
for each row execute function tnts_private.launch_stamp();
alter table public.chapter2_competitions enable row level security;
revoke all on public.chapter2_competitions from public,anon,authenticated;
grant select on public.chapter2_competitions to anon,authenticated;
grant insert,update,delete on public.chapter2_competitions to authenticated;
drop policy if exists released on public.chapter2_competitions;
create policy released on public.chapter2_competitions for select to anon,authenticated
 using(status='published' and (select chapter2_committees_live from public.site_settings where id=1));
drop policy if exists curate on public.chapter2_competitions;
create policy curate on public.chapter2_competitions for all to authenticated
 using((select tnts_private.is_admin())) with check((select tnts_private.is_admin()));

create table if not exists public.delegate_registrations (
 id uuid primary key default gen_random_uuid(),
 registration_code text unique not null check(registration_code ~ '^TNTS-DEL-[A-F0-9]{14}$'),
 full_name text not null check(length(full_name) between 2 and 80),
 email text not null check(email=lower(btrim(email)) and length(email)<=254),
 phone_whatsapp text not null check(phone_whatsapp ~ '^[+]?[1-9][0-9]{7,14}$'),
 institution text not null check(length(institution) between 2 and 140),
 city_state text not null check(length(city_state) between 2 and 140),
 format text not null check(format in ('mun','bp_debate','moot_court','youth_parliament','organic_debate')),
 primary_competition_id uuid not null references public.chapter2_competitions(id),
 preference_2_id uuid references public.chapter2_competitions(id),
 preference_3_id uuid references public.chapter2_competitions(id),
 experience_summary text not null check(length(experience_summary) between 2 and 1800),
 team_members jsonb not null default '[]' check(jsonb_typeof(team_members)='array'),
 payment_reference text check(length(payment_reference) between 4 and 64),
 payment_status text not null default 'unpaid' check(payment_status in ('unpaid','pending_verification','verified')),
 allotment_status text not null default 'pending' check(allotment_status in ('pending','allotted','waitlisted','cancelled')),
 allotted_portfolio text check(length(allotted_portfolio) between 1 and 200),
 last_emailed_status text, last_emailed_at timestamptz,
 receipt_delivery text, allotment_delivery text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(allotment_status<>'allotted' or allotted_portfolio is not null),
 check(primary_competition_id<>preference_2_id and primary_competition_id<>preference_3_id and preference_2_id<>preference_3_id),
 check(preference_3_id is null or preference_2_id is not null),
 check(format in ('mun','youth_parliament') or preference_2_id is null)
);
create unique index if not exists delegate_entry on public.delegate_registrations(primary_competition_id,email) where allotment_status<>'cancelled';
create index if not exists delegate_order on public.delegate_registrations(created_at desc,id);
create index if not exists delegate_pref2 on public.delegate_registrations(preference_2_id);
create index if not exists delegate_pref3 on public.delegate_registrations(preference_3_id);
create or replace trigger launch_stamp before update on public.delegate_registrations
for each row execute function tnts_private.launch_stamp();

-- Lock the primary competition for the capacity check. Capacity counts people including partners.
create or replace function tnts_private.check_entry() returns trigger
language plpgsql security definer set search_path='' as $$
declare c public.chapter2_competitions%rowtype; people integer:=1+jsonb_array_length(new.team_members); used integer;
begin
 -- BEFORE triggers run ahead of RLS. Check the gateway before touching hidden rows.
 if current_setting('role') in ('anon','authenticated') and not tnts_private.is_admin() then
   if not tnts_private.gateway() or not exists(select from public.site_settings
     where id=1 and delegate_apps_open and chapter2_committees_live) then raise insufficient_privilege; end if;
 end if;
 select * into c from public.chapter2_competitions where id=new.primary_competition_id for update;
 if not found or c.status<>'published' or c.format<>new.format or people not between c.team_size_min and c.team_size_max
   or exists(select from unnest(array[new.preference_2_id,new.preference_3_id]) p where p is not null and not exists(
     select from public.chapter2_competitions where id=p and status='published' and format=new.format and people between team_size_min and team_size_max))
 then raise check_violation; end if;
 if c.capacity is not null and new.allotment_status<>'cancelled' then
   select coalesce(sum(1+jsonb_array_length(team_members)),0) into used from public.delegate_registrations
     where primary_competition_id=c.id and allotment_status<>'cancelled' and id<>new.id;
   if used+people>c.capacity then raise exception using errcode='P0001',message='Capacity reached'; end if;
 end if;
 if tg_op='INSERT' and new.payment_reference is not null and new.payment_status='unpaid' then
   new.payment_status:='pending_verification';
 end if;
 return new;
end $$;
revoke all on function tnts_private.check_entry() from public,anon,authenticated;
create or replace trigger validate_delegate before insert or update of primary_competition_id,team_members,format,preference_2_id,preference_3_id
 on public.delegate_registrations for each row execute function tnts_private.check_entry();
create or replace trigger restore_delegate before update of allotment_status on public.delegate_registrations
 for each row when(old.allotment_status='cancelled' and new.allotment_status<>'cancelled') execute function tnts_private.check_entry();

alter table public.delegate_registrations enable row level security;
revoke all on public.delegate_registrations from public,anon,authenticated;
grant insert(id,registration_code,full_name,email,phone_whatsapp,institution,city_state,format,primary_competition_id,
 preference_2_id,preference_3_id,experience_summary,team_members,payment_reference) on public.delegate_registrations to anon;
grant select,insert,update,delete on public.delegate_registrations to authenticated;
drop policy if exists apply_delegate on public.delegate_registrations;
create policy apply_delegate on public.delegate_registrations for insert to anon,authenticated with check(
 (select tnts_private.gateway()) and (select delegate_apps_open and chapter2_committees_live from public.site_settings where id=1)
 and allotment_status='pending' and payment_status in ('unpaid','pending_verification') and allotted_portfolio is null
 and last_emailed_status is null and last_emailed_at is null and receipt_delivery is null and allotment_delivery is null);
drop policy if exists manage_delegates on public.delegate_registrations;
create policy manage_delegates on public.delegate_registrations for all to authenticated
 using((select tnts_private.is_admin())) with check((select tnts_private.is_admin()));

-- A claim persists before SMTP. Only an authenticated admin can create an allotment.
create or replace function tnts_private.delegate_mail(proof text,op text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.delegate_registrations%rowtype; kind text:=payload->>'kind'; outcome text:=payload->>'outcome'; label text;
begin
 if not exists(select from tnts_private.mail_config where digest=sha256(convert_to(proof,'UTF8'))) then raise insufficient_privilege; end if;
 if kind is null or kind not in ('delegate','allotment') or (kind='allotment' and not tnts_private.is_admin()) then raise insufficient_privilege; end if;
 select * into r from public.delegate_registrations where id=(payload->>'id')::uuid for update;
 if not found then return '{"state":"conflict"}'; end if;
 if op='finish' and outcome in ('sent','failed','uncertain') then
   if kind='delegate' then
     update public.delegate_registrations set receipt_delivery=outcome where id=r.id and receipt_delivery='sending';
   else
     update public.delegate_registrations set allotment_delivery=outcome,
      last_emailed_status=case when outcome='sent' then 'allotted' else last_emailed_status end,
      last_emailed_at=case when outcome='sent' then now() else last_emailed_at end
      where id=r.id and allotment_delivery='sending';
   end if;
   if not found then return '{"state":"uncertain"}'; end if;
   return jsonb_build_object('state',outcome);
 elsif kind='delegate' and op='claim' then
   if r.receipt_delivery is not null then return '{"state":"duplicate"}'; end if;
 elsif kind='allotment' and op='decision' then
   if r.updated_at is distinct from (payload->>'version')::timestamptz or r.allotment_delivery='sending' then return '{"state":"conflict"}'; end if;
   update public.delegate_registrations set payment_status=payload->>'payment',
     allotment_status=payload->>'status',allotted_portfolio=nullif(btrim(payload->>'portfolio'),'')
     where id=r.id returning * into r;
   if r.allotment_status<>'allotted' or (payload->>'send')::boolean is not true then return '{"state":"saved"}'; end if;
   if r.allotment_delivery in ('sent','uncertain') then return '{"state":"duplicate"}'; end if;
 else raise insufficient_privilege; end if;
 outcome:=case when payload->>'ready' is distinct from 'true' then 'configuration'
   when tnts_private.reserve_slot(case when kind='delegate' then 'receipt' else 'allotment' end) then 'sending' else 'limited' end;
 if kind='delegate' then update public.delegate_registrations set receipt_delivery=outcome where id=r.id;
 else update public.delegate_registrations set allotment_delivery=outcome where id=r.id; end if;
 if outcome<>'sending' then return jsonb_build_object('state',outcome); end if;
 select name into label from public.chapter2_competitions where id=r.primary_competition_id;
 return jsonb_build_object('state','sending','id',r.id,'name',r.full_name,'email',r.email,
  'code',r.registration_code,'competition',label,'portfolio',r.allotted_portfolio);
end $$;
create or replace function public.delegate_mail(proof text,op text,payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select tnts_private.delegate_mail(proof,op,payload)
$$;
revoke all on function public.delegate_mail(text,text,jsonb),tnts_private.delegate_mail(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.delegate_mail(text,text,jsonb),tnts_private.delegate_mail(text,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
