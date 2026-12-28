-- Requires security_hardening_and_emails.sql for is_admin and the shared mail quota.
create table if not exists public.password_reset_otps(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 email text not null check(email=lower(btrim(email))),
 code_hash text not null check(code_hash ~ '^[0-9a-f]{64}$'),
 salt text not null check(length(salt)>=32),
 attempts integer not null default 0 check(attempts between 0 and 5),
 expires_at timestamptz not null,used_at timestamptz,
 created_at timestamptz not null default clock_timestamp()
);
create index if not exists reset_history on public.password_reset_otps(email,created_at desc);
create unique index if not exists reset_active on public.password_reset_otps(email) where used_at is null;
create index if not exists reset_account on public.password_reset_otps(user_id);
create table if not exists public.admin_audit_logs(
 id uuid primary key default gen_random_uuid(),admin_id uuid not null,action text not null,
 target_email text,metadata jsonb,created_at timestamptz not null default now()
);
create table if not exists tnts_private.reset_meter(
 bucket text not null,at_time timestamptz not null default clock_timestamp()
);
create index if not exists reset_meter_index on tnts_private.reset_meter(bucket,at_time);
alter table public.password_reset_otps enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table tnts_private.reset_meter enable row level security;
revoke all on public.password_reset_otps,public.admin_audit_logs,tnts_private.reset_meter from public,anon,authenticated;
grant select,insert,update,delete on public.password_reset_otps to service_role;
grant select,insert,update on public.admin_audit_logs to service_role;
grant select on public.admin_audit_logs to authenticated;
drop policy if exists read_admin_log on public.admin_audit_logs;
create policy read_admin_log on public.admin_audit_logs for select to authenticated using((select tnts_private.is_admin()));

create or replace function public.get_auth_user_id_by_email(p_email text)
returns uuid language sql stable security definer set search_path='' as $$
 select id from auth.users where lower(email)=lower(trim(p_email)) and deleted_at is null and not is_sso_user
$$;
revoke all on function public.get_auth_user_id_by_email(text) from public,anon,authenticated;
grant execute on function public.get_auth_user_id_by_email(text) to service_role;

-- Only the trusted server can report the result of its constant-time comparison.
create or replace function public.recovery_step(op text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare addr text:=lower(trim(p->>'email')); r public.password_reset_otps%rowtype;
 bucket_id text; ceiling integer; user_key uuid;
begin
 if op in ('request','verify','manual') then
   bucket_id:=op||':'||(p->>'ip');
   ceiling:=case op when 'request' then 10 when 'manual' then 20 else 30 end;
   perform pg_advisory_xact_lock(hashtextextended(bucket_id,1));
   delete from tnts_private.reset_meter where at_time<=clock_timestamp()-interval '15 minutes';
   if (select count(*) from tnts_private.reset_meter where bucket=bucket_id)>=ceiling then return '"limited"'; end if;
   insert into tnts_private.reset_meter(bucket) values(bucket_id);
   if op='request' then
     bucket_id:='mail:'||(p->>'fingerprint');
     perform pg_advisory_xact_lock(hashtextextended(bucket_id,2));
     if (select count(*) from tnts_private.reset_meter where bucket=bucket_id)>=3 then return '"limited"'; end if;
     insert into tnts_private.reset_meter(bucket) values(bucket_id);
   end if;
   return '"ok"';
 end if;
 if op='notice' then return to_jsonb(tnts_private.reserve_slot('recovery')); end if;
 perform pg_advisory_xact_lock(hashtextextended(addr,3));
 if op in ('issue','cancel') then
   user_key:=public.get_auth_user_id_by_email(addr);
   if user_key is null or user_key is distinct from (p->>'uid')::uuid then return '"invalid"'; end if;
   if op='issue' and not tnts_private.reserve_slot('recovery') then return '"limited"'; end if;
   update public.password_reset_otps set used_at=clock_timestamp() where (email=addr or user_id=user_key) and used_at is null;
   if op='issue' then
     insert into public.password_reset_otps(user_id,email,salt,code_hash,expires_at)
       values(user_key,addr,p->>'salt',p->>'hash',clock_timestamp()+interval '15 minutes');
     delete from public.password_reset_otps where expires_at<now()-interval '1 day';
   end if;
   return '"ok"';
 end if;
 select * into r from public.password_reset_otps where email=addr and expires_at>clock_timestamp()
 order by created_at desc limit 1 for update;
 if not found then return '"invalid"'; end if;
 if r.attempts>=5 then
   update public.password_reset_otps set used_at=coalesce(used_at,clock_timestamp()) where id=r.id;
   return '"locked"';
 end if;
 if r.used_at is not null then return '"invalid"'; end if;
 if op='read' then return jsonb_build_object('id',r.id,'salt',r.salt,'hash',r.code_hash); end if;
 if r.id is distinct from (p->>'id')::uuid then return '"invalid"'; end if;
 if op='miss' then
   update public.password_reset_otps set attempts=attempts+1,used_at=case when attempts>=4 then clock_timestamp() end where id=r.id;
   return case when r.attempts>=4 then '"locked"'::jsonb else '"invalid"'::jsonb end;
 end if;
 if op='consume' and public.get_auth_user_id_by_email(addr)=r.user_id then
   update public.password_reset_otps set used_at=clock_timestamp() where id=r.id;
   return jsonb_build_object('uid',r.user_id);
 end if;
 return '"invalid"';
end $$;
revoke all on function public.recovery_step(text,jsonb) from public,anon,authenticated;
grant execute on function public.recovery_step(text,jsonb) to service_role;
notify pgrst,'reload schema';
