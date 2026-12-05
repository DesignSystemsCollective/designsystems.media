-- Opt-in public profiles.
--
-- Profiles default to private. A profile is only readable by anyone other
-- than its owner once the owner turns is_public on; ADR 0020 has the
-- reasoning. Defaulting new and existing rows alike to false means no
-- profile becomes visible to anyone as a side effect of this migration.

alter table public.profiles
  add column is_public boolean not null default false;

drop policy "profiles are publicly readable" on public.profiles;

create policy "profiles are readable when public or by their owner"
  on public.profiles for select
  using (is_public or auth.uid() = id);
