-- Run after upgrade_secretariat_applications.sql. Existing applicants stay untouched.
-- Install only a SHA-256 digest of the independent server key (see README).
create or replace function tnts_private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.profiles where id=auth.uid() and role='admin')
$$;
revoke all on function tnts_private.is_admin() from public,anon;
grant execute on function tnts_private.is_admin() to authenticated;

create or replace function tnts_private.lock_profile_role() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.role is distinct from old.role and current_user not in ('postgres','service_role','supabase_admin') then
    raise insufficient_privilege;
  end if;
  return new;
end $$;
revoke all on function tnts_private.lock_profile_role() from public,anon,authenticated;
create or replace trigger lock_profile_role before update on public.profiles
for each row execute function tnts_private.lock_profile_role();
alter table public.profiles enable row level security;
revoke all on public.profiles from public,anon;
revoke insert,delete,update,update(role,committee_id,id,email,created_at) on public.profiles from authenticated;
grant update(full_name) on public.profiles to authenticated;
alter policy own_or_admin_profiles on public.profiles using (id=(select auth.uid()) or (select tnts_private.is_admin()));
alter policy edit_name on public.profiles using (id=(select auth.uid())) with check(id=(select auth.uid()));

alter table public.waitlist
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists welcome_delivery text;
alter table public.secretariat_applications
  add column if not exists receipt_delivery text,
  add column if not exists accepted_delivery text,
  add column if not exists rejected_delivery text,
  add column if not exists accepted_department public.secretariat_department,
  add column if not exists last_emailed_status public.secretariat_status,
  add column if not exists last_emailed_at timestamptz;
create table if not exists public.waitlist_broadcasts (
  id uuid primary key,
  created_at timestamptz not null default now(),
  created_by uuid not null,
  subject text not null check(length(subject) between 1 and 150 and subject !~ '[[:cntrl:]]'),
  body text not null check(length(body) between 1 and 6000),
  fingerprint bytea not null unique
);
create table if not exists public.waitlist_broadcast_logs (
  broadcast_id uuid references public.waitlist_broadcasts on delete cascade,
  waitlist_id uuid references public.waitlist on delete cascade,
  state text not null default 'queued' check(state in ('queued','sending','sent','failed','uncertain','skipped')),
  attempted_at timestamptz,
  sent_at timestamptz,
  primary key(broadcast_id,waitlist_id)
);
create index if not exists mail_queue on public.waitlist_broadcast_logs(broadcast_id,state,waitlist_id);
create index if not exists recipient_queue on public.waitlist_broadcast_logs(waitlist_id);
alter table public.waitlist enable row level security;
alter table public.secretariat_applications enable row level security;
revoke select,update,delete,truncate,references,trigger on public.waitlist, public.secretariat_applications from public,anon;
revoke update on public.waitlist,public.secretariat_applications from authenticated;
grant update(status) on public.secretariat_applications to authenticated;
grant update(unsubscribed_at) on public.waitlist to authenticated;
grant insert(id) on public.waitlist,public.secretariat_applications to anon, authenticated;
alter policy read_waitlist_admin on public.waitlist using ((select tnts_private.is_admin()));
alter policy delete_waitlist_admin on public.waitlist using ((select tnts_private.is_admin()));
drop policy if exists update_waitlist_admin on public.waitlist;
create policy update_waitlist_admin on public.waitlist for update to authenticated
 using ((select tnts_private.is_admin())) with check ((select tnts_private.is_admin()) and unsubscribed_at is not null);
alter policy read_applications_admin on public.secretariat_applications using ((select tnts_private.is_admin()));
alter policy delete_applications_admin on public.secretariat_applications using ((select tnts_private.is_admin()));
alter policy review_applications_admin on public.secretariat_applications using ((select tnts_private.is_admin())) with check ((select tnts_private.is_admin()));
alter table public.waitlist_broadcasts enable row level security;
alter table public.waitlist_broadcast_logs enable row level security;
revoke all on public.waitlist_broadcasts,public.waitlist_broadcast_logs from public,anon,authenticated;
-- Only the checked dispatcher may write history. Admins cannot reset a sent row to queued.
grant select on public.waitlist_broadcasts, public.waitlist_broadcast_logs to authenticated;
drop policy if exists admin_only on public.waitlist_broadcasts;
create policy admin_only on public.waitlist_broadcasts to authenticated
 using ((select tnts_private.is_admin())) with check ((select tnts_private.is_admin()));
drop policy if exists admin_only on public.waitlist_broadcast_logs;
create policy admin_only on public.waitlist_broadcast_logs to authenticated
 using ((select tnts_private.is_admin())) with check ((select tnts_private.is_admin()));

create table if not exists tnts_private.mail_config (
  singleton boolean primary key default true check(singleton),
  digest bytea not null check(octet_length(digest)=32),
  enforce_gateway boolean not null default true
);
create table if not exists tnts_private.intake_limits (
  bucket text primary key, expires_at timestamptz not null, hits integer not null
);
create table if not exists tnts_private.mail_meter (
  id uuid primary key default gen_random_uuid(), kind text not null,
  reserved_at timestamptz not null default clock_timestamp()
);
create index if not exists mail_clock on tnts_private.mail_meter(reserved_at);
revoke all on tnts_private.mail_config,tnts_private.intake_limits,tnts_private.mail_meter from public,anon,authenticated;
alter table tnts_private.mail_config enable row level security;
alter table tnts_private.intake_limits enable row level security;
alter table tnts_private.mail_meter enable row level security;

-- Prevent direct REST writes bypassing validation. Temporarily disabled only during the first cutover.
create or replace function tnts_private.gateway() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from tnts_private.mail_config where not enforce_gateway or
    digest=sha256(convert_to(current_setting('request.headers',true)::jsonb->>'x-tnts-intake','UTF8')))
$$;
revoke all on function tnts_private.gateway() from public;
grant execute on function tnts_private.gateway() to anon,authenticated;
drop policy if exists through_server on public.waitlist;
create policy through_server on public.waitlist as restrictive for insert to anon,authenticated
 with check((select tnts_private.gateway()));
drop policy if exists through_server on public.secretariat_applications;
create policy through_server on public.secretariat_applications as restrictive for insert to anon,authenticated
 with check((select tnts_private.gateway()));

create or replace function tnts_private.intake_hit(k text, ceiling integer) returns boolean
language plpgsql set search_path='' as $$
declare n integer;
begin
 insert into tnts_private.intake_limits as t values(k,now()+interval '15 minutes',1)
 on conflict(bucket) do update set hits=case when t.expires_at<=now() then 1 else t.hits+1 end,
 expires_at=case when t.expires_at<=now() then excluded.expires_at else t.expires_at end
 returning hits into n;
 return n<=ceiling;
end $$;
revoke all on function tnts_private.intake_hit(text,integer) from public,anon,authenticated;

-- Advisory lock serialises quota reservations across serverless instances. Never hold it during SMTP.
create or replace function tnts_private.reserve_slot(k text) returns boolean
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(270027);
 delete from tnts_private.mail_meter where reserved_at<=clock_timestamp()-interval '24 hours';
 if (select count(*) from tnts_private.mail_meter)>=450
   or (k='broadcast' and (select count(*) from tnts_private.mail_meter where kind='broadcast')>=350)
   or (k in ('welcome','receipt') and (select count(*) from tnts_private.mail_meter where kind in ('welcome','receipt'))>=380)
 then return false; end if;
 insert into tnts_private.mail_meter(kind) values(k);
 return true;
end $$;
revoke all on function tnts_private.reserve_slot(text) from public,anon,authenticated;

-- The only elevated operations available to the mail server. No arbitrary SQL, recipient lookup
-- or role updates. Admin operations also require the user's verified Supabase session.
create or replace function tnts_private.mail_dispatch(proof text, op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  rid uuid := (payload->>'id')::uuid;
  cid uuid := (payload->>'campaign')::uuid;
  kind text := payload->>'kind';
  outcome text := payload->>'outcome';
  app public.secretariat_applications%rowtype;
  w public.waitlist%rowtype;
  campaign public.waitlist_broadcasts%rowtype;
  prior text;
  result jsonb;
  amount integer;
begin
 if not exists(select from tnts_private.mail_config where digest=sha256(convert_to(proof,'UTF8'))) then
   raise insufficient_privilege;
 end if;
 if op='limit' then
   delete from tnts_private.intake_limits where expires_at<now();
   if not tnts_private.intake_hit('ip:'||(payload->>'ip'),20) or
      not tnts_private.intake_hit('email:'||(payload->>'email'),4)
     then return '{"state":"limited"}'; end if;
   return '{"state":"ok"}';
 elsif op='unsubscribe' then
   update public.waitlist set unsubscribed_at=now() where id=rid and unsubscribed_at is null;
   update public.waitlist_broadcast_logs set state='skipped' where waitlist_id=rid and state='queued';
   return '{"state":"ok"}';
 end if;
 if op not in ('claim','finish') or kind is null or kind not in ('receipt','welcome') then
   if not tnts_private.is_admin() then raise insufficient_privilege; end if;
 end if;
 if op='create' then
   insert into public.waitlist_broadcasts(id,created_by,subject,body,fingerprint)
   values(cid,auth.uid(),payload->>'subject',payload->>'body',
      sha256(convert_to((payload->>'subject')||chr(10)||(payload->>'body'),'UTF8')))
   on conflict do nothing;
   if not found then return '{"state":"duplicate"}'; end if;
   insert into public.waitlist_broadcast_logs(broadcast_id,waitlist_id)
   select cid,id from public.waitlist where unsubscribed_at is null;
   get diagnostics amount=row_count;
   if amount<>(payload->>'expected')::int then raise exception 'Audience changed'; end if;
   return '{"state":"queued"}';
 elsif op='test' then
   return jsonb_build_object('state',case when tnts_private.reserve_slot('test') then 'sending' else 'limited' end);
 elsif op='decision' then
   select * into app from public.secretariat_applications where id=rid for update;
   if not found or app.updated_at is distinct from (payload->>'version')::timestamptz
      or app.accepted_delivery='sending' or app.rejected_delivery='sending' then return '{"state":"conflict"}'; end if;
   if kind='accepted' and ((payload->>'department') is null or (payload->>'department') not in
     (app.primary_department::text,app.secondary_department::text) or
     (app.accepted_delivery in ('sent','uncertain') and app.accepted_department::text is distinct from payload->>'department'))
     then return '{"state":"conflict"}'; end if;
   update public.secretariat_applications set status=kind::public.secretariat_status,
      accepted_department=case when kind='accepted' then (payload->>'department')::public.secretariat_department else accepted_department end
      where id=rid returning * into app;
   if kind not in ('accepted','rejected') or (payload->>'send')::boolean is not true then return '{"state":"saved"}'; end if;
   prior:=case when kind='accepted' then app.accepted_delivery else app.rejected_delivery end;
   if prior in ('sent','uncertain') then return '{"state":"duplicate"}'; end if;
 elsif op='claim' and kind='receipt' then
   select * into app from public.secretariat_applications where id=rid and receipt_delivery is null for update;
   if not found then return '{"state":"duplicate"}'; end if;
 elsif op='claim' and kind='welcome' then
   select * into w from public.waitlist where id=rid and unsubscribed_at is null and welcome_delivery is null for update;
   if not found then return '{"state":"duplicate"}'; end if;
 elsif op='claim' and kind='broadcast' then
   select * into campaign from public.waitlist_broadcasts where id=cid for update;
   if not found then return '{"state":"missing"}'; end if;
   update public.waitlist_broadcast_logs l set state='skipped' from public.waitlist s
     where l.broadcast_id=cid and l.state='queued' and l.waitlist_id=s.id and s.unsubscribed_at is not null;
   select s.* into w from public.waitlist_broadcast_logs l join public.waitlist s on s.id=l.waitlist_id
     where l.broadcast_id=cid and l.state='queued' and s.unsubscribed_at is null
     order by l.waitlist_id limit 1 for update of l,s skip locked;
   if not found then return '{"state":"complete"}'; end if;
   rid:=w.id;
 elsif op='finish' and outcome in ('failed','sent','uncertain') then
   if kind='broadcast' then
     update public.waitlist_broadcast_logs set state=outcome,sent_at=case when outcome='sent' then now() end
       where broadcast_id=cid and waitlist_id=rid and state='sending';
   elsif kind='welcome' then
     update public.waitlist set welcome_delivery=outcome where id=rid and welcome_delivery='sending';
   elsif kind in ('receipt','accepted','rejected') then
     update public.secretariat_applications set
       receipt_delivery=case when kind='receipt' then outcome else receipt_delivery end,
       accepted_delivery=case when kind='accepted' then outcome else accepted_delivery end,
       rejected_delivery=case when kind='rejected' then outcome else rejected_delivery end,
       last_emailed_status=case when kind<>'receipt' and outcome='sent' then kind::public.secretariat_status else last_emailed_status end,
       last_emailed_at=case when kind<>'receipt' and outcome='sent' then now() else last_emailed_at end
       where id=rid and (case kind when 'accepted' then accepted_delivery when 'rejected' then rejected_delivery else receipt_delivery end)='sending';
   else raise insufficient_privilege; end if;
   if not found then return '{"state":"uncertain"}'; end if;
   return jsonb_build_object('state',outcome);
 else raise insufficient_privilege;
 end if;

 outcome:=case when payload->>'ready' is distinct from 'true' then 'configuration'
   when tnts_private.reserve_slot(kind) then 'sending' else 'limited' end;
 if kind='broadcast' then
   if outcome='sending' then
     update public.waitlist_broadcast_logs set state='sending',attempted_at=clock_timestamp()
       where broadcast_id=cid and waitlist_id=rid;
   end if;
 elsif kind='welcome' then
   update public.waitlist set welcome_delivery=outcome where id=rid;
 else
   update public.secretariat_applications set
     receipt_delivery=case when kind='receipt' then outcome else receipt_delivery end,
     accepted_delivery=case when kind='accepted' then outcome else accepted_delivery end,
     rejected_delivery=case when kind='rejected' then outcome else rejected_delivery end
     where id=rid;
 end if;
 if outcome<>'sending' then return jsonb_build_object('state',outcome); end if;
 return jsonb_build_object('state',outcome,'id',rid,'name',coalesce(w.full_name,app.full_name),
    'email',coalesce(w.email,app.email),'code',app.application_code,
    'department',case when kind='accepted' then app.accepted_department else app.primary_department end,
    'subject',campaign.subject,'body',campaign.body);
end $$;
create or replace function public.mail_dispatch(proof text, op text, payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select tnts_private.mail_dispatch(proof,op,payload)
$$;
revoke all on function public.mail_dispatch(text,text,jsonb),tnts_private.mail_dispatch(text,text,jsonb) from public,anon,authenticated;
grant usage on schema tnts_private to anon;
grant execute on function public.mail_dispatch(text,text,jsonb),tnts_private.mail_dispatch(text,text,jsonb) to anon,authenticated;

create or replace function public.mail_overview() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
 if not tnts_private.is_admin() then raise insufficient_privilege; end if;
 return jsonb_build_object('audience',(select count(*) from public.waitlist where unsubscribed_at is null),
 'campaigns',coalesce((select jsonb_agg(to_jsonb(b) order by created_at desc) from (
    select c.id,c.subject,c.created_at,count(l.waitlist_id) as total,
      count(*) filter(where state='queued') as queued,
      count(*) filter(where state='sent') as sent,
      count(*) filter(where state='skipped') as skipped,
      count(*) filter(where state='failed') as failed,
      count(*) filter(where state in ('sending','uncertain')) as unresolved
    from public.waitlist_broadcasts c left join public.waitlist_broadcast_logs l on c.id=l.broadcast_id
    group by c.id
 ) b),'[]'::jsonb));
end $$;
revoke all on function public.mail_overview() from public,anon;
grant execute on function public.mail_overview() to authenticated;
notify pgrst,'reload schema';
