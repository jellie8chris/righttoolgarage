-- RightToolGarage: My Garage sync table and account deletion.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.

create table if not exists public.garage_cars (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null check (char_length(id) <= 40),
  vid        text not null check (char_length(vid) <= 80),
  name       text check (char_length(name) <= 80),
  year       int  check (year between 1950 and 2100),
  eng        text check (char_length(eng) <= 80),
  nick       text check (char_length(nick) <= 30),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.garage_cars enable row level security;

drop policy if exists "Read own garage" on public.garage_cars;
drop policy if exists "Add to own garage" on public.garage_cars;
drop policy if exists "Edit own garage" on public.garage_cars;
drop policy if exists "Remove from own garage" on public.garage_cars;
create policy "Read own garage" on public.garage_cars for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add to own garage" on public.garage_cars for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit own garage" on public.garage_cars for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Remove from own garage" on public.garage_cars for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.garage_cars from anon;
grant select, insert, update, delete on public.garage_cars to authenticated;

-- Lets a signed-in person delete their own account (their garage rows go with it).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
