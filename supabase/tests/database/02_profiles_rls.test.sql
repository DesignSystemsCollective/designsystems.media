-- Row-level security on public.profiles: a user can read every profile
-- (ADR 0019 era - Phase 2 of ADR 0020 narrows select to public-or-own and
-- extends this file), but can only ever update their own row.

begin;

create extension if not exists pgtap;

select plan(3);

insert into auth.users (id) values
  ('33333333-3333-3333-3333-333333333333'),
  ('44444444-4444-4444-4444-444444444444');

update public.profiles set display_name = 'Original Name'
  where id = '44444444-4444-4444-4444-444444444444';

set local role authenticated;
set local request.jwt.claims to
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

-- Matches zero rows under RLS rather than raising - the same shape as the
-- watch_later update/delete checks.
update public.profiles set display_name = 'Hacked by A'
  where id = '44444444-4444-4444-4444-444444444444';

reset role;

select is(
  (select display_name from public.profiles
    where id = '44444444-4444-4444-4444-444444444444'),
  'Original Name',
  'user A cannot update user B''s profile'
);

select is(
  (select display_name from public.profiles
    where id = '33333333-3333-3333-3333-333333333333'),
  null,
  'user A''s own profile was never touched by the attempt (sanity check)'
);

select is(
  (select count(*)::int from public.profiles
    where id in (
      '33333333-3333-3333-3333-333333333333',
      '44444444-4444-4444-4444-444444444444'
    )),
  2,
  'both profiles still exist'
);

select * from finish();

rollback;
