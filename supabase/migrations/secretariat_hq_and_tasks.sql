-- Apply after chapter2_launch_control.sql. No launch flags or existing roles are reset.
create table if not exists public.secretariat_roster (
 id uuid primary key default gen_random_uuid(),
 email text unique not null check(email=lower(btrim(email)) and length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+$'),
 user_id uuid unique references auth.users(id) on delete set null,
 full_name text not null check(length(btrim(full_name)) between 2 and 100),
 department text not null check(length(btrim(department)) between 2 and 100 and upper(department)<>'ALL'),
 designation text not null check(length(btrim(designation)) between 2 and 100),
 active boolean not null default true, granted_by uuid default auth.uid(),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 welcome_at timestamptz
);
create sequence if not exists tnts_private.hq_codes;
create table if not exists public.secretariat_tasks (
 id uuid primary key default gen_random_uuid(),task_code text unique not null,
 title text not null check(length(btrim(title)) between 2 and 140 and title !~ '[[:cntrl:]]'),
 description text not null check(length(btrim(description)) between 2 and 4000),
 department text not null check(length(btrim(department)) between 2 and 100),
 assignee_roster_id uuid references public.secretariat_roster(id) on delete cascade,
 priority text not null default 'normal' check(priority in ('low','normal','urgent')),
 status text not null default 'assigned' check(status in ('assigned','in_progress','in_review','completed')),
 due_at timestamptz,
 deliverable_url text check(length(deliverable_url)<=1500 and deliverable_url ~ '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?([/?#][^[:space:]<>]*)?$'),
 member_note text check(length(member_note)<=2000),
 admin_feedback text check(length(admin_feedback)<=2000),
 last_notified_at timestamptz,created_by uuid default auth.uid(),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(status<>'in_review' or deliverable_url is not null)
);
create table if not exists public.hq_notices (
 id uuid primary key default gen_random_uuid(), title text not null check(length(btrim(title)) between 2 and 140),
 body text not null check(length(btrim(body)) between 2 and 4000),
 department text not null default 'ALL' check(length(btrim(department)) between 2 and 100),
 pinned boolean not null default false,created_by uuid default auth.uid(),created_at timestamptz not null default now()
);
create index if not exists hq_tasks_target on public.secretariat_tasks(assignee_roster_id,department,created_at desc);
create index if not exists hq_notice_board on public.hq_notices(department,pinned desc,created_at desc);
create index if not exists hq_active_team on public.secretariat_roster(department) where active;

-- Bind only to the confirmed address in Auth. Ignore submitted IDs and user metadata.
create or replace function tnts_private.hq_bind() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.updated_at:=clock_timestamp();
 if tg_op='UPDATE' and new.email<>old.email then raise check_violation; end if;
 if tg_op='UPDATE' and old.user_id is not null and new.user_id is null then new.active:=false; end if;
 new.user_id:=null;
 if new.active then
   select u.id into new.user_id from auth.users u join public.profiles p on p.id=u.id
    where lower(u.email)=new.email and u.email_confirmed_at is not null and p.role in ('delegate','secretariat');
 end if;
 if tg_op='INSERT' or (new.active and not old.active) then new.granted_by:=auth.uid(); end if;
 return new;
end $$;
create or replace function tnts_private.hq_role() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' and (tg_op='DELETE' or old.user_id is distinct from new.user_id) then
   update public.profiles set role='delegate' where id=old.user_id and role='secretariat';
 end if;
 if tg_op<>'DELETE' and new.active and new.user_id is not null then
   update public.profiles set role='secretariat' where id=new.user_id and role='delegate';
 end if;
 return null;
end $$;
create or replace function tnts_private.hq_sync() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.secretariat_roster set active=false where user_id=new.id and
   (new.email_confirmed_at is null or email is distinct from lower(new.email));
 if new.email_confirmed_at is not null then
   update public.secretariat_roster set active=true where email=lower(new.email) and active and user_id is null;
 end if;
 return null;
end $$;
revoke all on function tnts_private.hq_bind(),tnts_private.hq_role(),tnts_private.hq_sync() from public,anon,authenticated;
create or replace trigger hq_bind before insert or update on public.secretariat_roster for each row execute function tnts_private.hq_bind();
create or replace trigger hq_role after insert or update or delete on public.secretariat_roster for each row execute function tnts_private.hq_role();
-- Sort after create_portal_profile and update_portal_email.
create or replace trigger zz_hq_sync after insert or update of email,email_confirmed_at,last_sign_in_at on auth.users
 for each row execute function tnts_private.hq_sync();

create or replace function tnts_private.hq_number() returns trigger language plpgsql security definer set search_path='' as $$
declare n text;
begin
 n:=nextval('tnts_private.hq_codes')::text;
 new.task_code:='TSK-'||lpad(n,greatest(length(n),3),'0');
 return new;
end $$;
revoke all on function tnts_private.hq_number() from public,anon,authenticated;
create or replace trigger hq_number before insert on public.secretariat_tasks for each row execute function tnts_private.hq_number();

-- Both staff and admins use the authenticated Postgres role. Compare every protected column.
create or replace function tnts_private.hq_guard() returns trigger language plpgsql set search_path='' as $$
declare allowed text[]:=array['status','deliverable_url','member_note'];
begin
 if current_user not in ('postgres','service_role','supabase_admin') and not tnts_private.is_admin() then
   if old.status not in ('assigned','in_progress') or new.status not in ('in_progress','in_review')
     or (to_jsonb(new)-allowed) is distinct from (to_jsonb(old)-allowed)
   then raise insufficient_privilege; end if;
 end if;
 new.updated_at:=clock_timestamp();
 return new;
end $$;
revoke all on function tnts_private.hq_guard() from public,anon,authenticated;
create or replace trigger hq_guard before update on public.secretariat_tasks for each row execute function tnts_private.hq_guard();

do $$
declare t text;
begin
 foreach t in array array['secretariat_roster','secretariat_tasks','hq_notices'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select,insert,update,delete on public.%I to authenticated',t);
   execute format('drop policy if exists hq_admin on public.%I',t);
   execute format('create policy hq_admin on public.%I for all to authenticated using ((select tnts_private.is_admin())) with check ((select tnts_private.is_admin()))',t);
 end loop;
end $$;
drop policy if exists hq_self on public.secretariat_roster;
create policy hq_self on public.secretariat_roster for select to authenticated using
 (active and user_id=(select auth.uid()) and (select tnts_private.my_role())='secretariat');
drop policy if exists hq_read on public.secretariat_tasks;
create policy hq_read on public.secretariat_tasks for select to authenticated using
 (exists(select from public.secretariat_roster r where r.active and r.user_id=(select auth.uid())
 and (r.id=assignee_roster_id or (assignee_roster_id is null and r.department=secretariat_tasks.department))));
drop policy if exists hq_submit on public.secretariat_tasks;
create policy hq_submit on public.secretariat_tasks for update to authenticated using
 (status in ('assigned','in_progress') and exists(select from public.secretariat_roster r
 where r.active and r.user_id=(select auth.uid()) and (r.id=assignee_roster_id or
 (assignee_roster_id is null and r.department=secretariat_tasks.department))))
 with check (status in ('in_progress','in_review') and exists(select from public.secretariat_roster r
 where r.active and r.user_id=(select auth.uid()) and (r.id=assignee_roster_id or
 (assignee_roster_id is null and r.department=secretariat_tasks.department))));
drop policy if exists hq_board on public.hq_notices;
create policy hq_board on public.hq_notices for select to authenticated using
 (exists(select from public.secretariat_roster r where r.active and r.user_id=(select auth.uid())
 and (hq_notices.department='ALL' or r.department=hq_notices.department)));

-- Lock the target, enforce the cooldown and reserve the entire audience atomically.
create or replace function tnts_private.hq_claim(proof text, target uuid, kind text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.secretariat_tasks%rowtype; r public.secretariat_roster%rowtype; recipients jsonb:='[]'; n integer;
begin
 if not tnts_private.is_admin() or not exists(select from tnts_private.mail_config where digest=sha256(convert_to(proof,'UTF8'))) then raise insufficient_privilege; end if;
 if kind='access' then
   select * into r from public.secretariat_roster where id=target and active for update;
   if not found or r.welcome_at>now()-interval '1 hour' then return '{"state":"cooldown"}'; end if;
   recipients:=jsonb_build_array(jsonb_build_object('email',r.email,'name',r.full_name));
 elsif kind in ('assignment','reminder') then
   select * into t from public.secretariat_tasks where id=target for update;
   if not found or t.status='completed' or t.last_notified_at>now()-interval '1 hour'
      or (kind='assignment' and t.last_notified_at is not null) then return '{"state":"cooldown"}'; end if;
   select coalesce(jsonb_agg(jsonb_build_object('email',m.email,'name',m.full_name)),'[]') into recipients
    from public.secretariat_roster m where m.active and (m.id=t.assignee_roster_id or (t.assignee_roster_id is null and m.department=t.department));
 else raise insufficient_privilege; end if;
 if jsonb_array_length(recipients)=0 then return '{"state":"empty"}'; end if;
 for n in 1..jsonb_array_length(recipients) loop
   if not tnts_private.reserve_slot('hq') then raise exception using errcode='P0001'; end if;
 end loop;
 if kind='access' then update public.secretariat_roster set welcome_at=now() where id=target;
 else update public.secretariat_tasks set last_notified_at=now() where id=target; end if;
 return jsonb_build_object('state','sending','recipients',recipients,'code',t.task_code,'subject',t.title,
  'body',left(t.description,550),'priority',t.priority,'due',t.due_at);
exception when raise_exception then return '{"state":"limited"}';
end $$;
create or replace function public.hq_claim(proof text,target uuid,kind text) returns jsonb language sql security invoker set search_path='' as $$
 select tnts_private.hq_claim(proof,target,kind)
$$;
revoke all on function tnts_private.hq_claim(text,uuid,text), public.hq_claim(text,uuid,text) from public,anon,authenticated;
grant execute on function tnts_private.hq_claim(text,uuid,text),public.hq_claim(text,uuid,text) to authenticated;
notify pgrst,'reload schema';
