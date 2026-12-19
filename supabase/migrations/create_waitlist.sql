-- First-Drop list. Run once after TNTS-setup.sql.
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(btrim(full_name)) between 2 and 80 and full_name !~ '[[:cntrl:]<>]'),
  email text not null unique check (
    length(email) <= 254 and email = lower(email) and
    email ~ '^[^@[:space:]<>]+@[^@[:space:]<>]+[.][a-z]{2,}$' and email !~ '[[:cntrl:]]'
  ),
  whatsapp_number text check (whatsapp_number ~ '^[+]?[1-9][0-9]{7,14}$'),
  created_at timestamptz not null default now()
);
create index waitlist_order on public.waitlist (created_at desc, id);
create function tnts_private.normalize_waitlist() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := lower(btrim(new.email));
  new.full_name := btrim(new.full_name);
  return new;
end $$;
revoke all on function tnts_private.normalize_waitlist() from public, anon, authenticated;
create trigger normalize_waitlist before insert on public.waitlist
  for each row execute function tnts_private.normalize_waitlist();

alter table public.waitlist enable row level security;
revoke all on public.waitlist from public, anon, authenticated;
grant insert (full_name, email, whatsapp_number) on public.waitlist to anon, authenticated;
grant select, delete on public.waitlist to authenticated;
create policy join_waitlist on public.waitlist for insert to anon, authenticated
  with check (true);
create policy read_waitlist_admin on public.waitlist for select to authenticated
  using ((select tnts_private.my_role()) = 'admin');
create policy delete_waitlist_admin on public.waitlist for delete to authenticated
  using ((select tnts_private.my_role()) = 'admin');

-- Literal search, a stable sort and one snapshot for both counts and this page.
create function public.waitlist_page(term text, page_number integer) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if tnts_private.my_role() is distinct from 'admin' then
    raise insufficient_privilege;
  end if;
  if term is null or length(term)>254 or page_number is null or page_number not between 1 and 1000000 then
    raise invalid_parameter_value;
  end if;
  return (
    with matched as (
      select * from public.waitlist where term = ''
        or strpos(lower(full_name), lower(term)) > 0
        or strpos(email, lower(term)) > 0
        or strpos(whatsapp_number, term) > 0
    ), batch as (
      select * from matched order by created_at desc, id limit 25 offset ((page_number - 1) * 25)
    )
    select jsonb_build_object(
      'total', (select count(*) from public.waitlist),
      'matches', (select count(*) from matched),
      'rows', coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from batch b), '[]'::jsonb)
    )
  );
end $$;

-- A single snapshot avoids the PostgREST row limit when exporting the whole list.
create function public.export_waitlist() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if tnts_private.my_role() is distinct from 'admin' then
    raise insufficient_privilege;
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(w) order by w.created_at, w.id),'[]'::jsonb)
    from public.waitlist w);
end $$;
revoke all on function public.waitlist_page(text, integer), public.export_waitlist() from public, anon, authenticated;
grant execute on function public.waitlist_page(text, integer), public.export_waitlist() to authenticated;
notify pgrst, 'reload schema';
