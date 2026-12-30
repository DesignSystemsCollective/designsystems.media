-- Row-level security on public.watch_later.
--
-- Two users, A and B. B owns a watch_later row. A is signed in as A, never
-- as B. Every assertion proves A cannot read, insert, update, or delete
-- B's row - only ever touching A's own.
--
-- auth.uid() reads the "sub" claim from request.jwt.claims (see
-- auth.uid()'s definition), so "set local role authenticated" plus
-- "set local request.jwt.claims" simulates being signed in as a given
-- user for the rest of this transaction, the same way PostgREST does per
-- request.

begin;

create extension if not exists pgtap;

select plan(5);

insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222');

-- Seeded as postgres (bypasses RLS) so the row's existence doesn't depend
-- on the policy under test.
insert into public.watch_later (user_id, content_type, content_slug)
values ('22222222-2222-2222-2222-222222222222', 'media', 'some-video');

-- Now act as user A.
set local role authenticated;
set local request.jwt.claims to
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select count(*)::int from public.watch_later
    where user_id = '22222222-2222-2222-2222-222222222222'),
  0,
  'user A cannot read user B''s watch_later row'
);

select throws_like(
  $$insert into public.watch_later (user_id, content_type, content_slug)
    values ('22222222-2222-2222-2222-222222222222', 'media', 'planted-by-a')$$,
  '%row-level security%',
  'user A cannot insert a watch_later row for user B'
);

-- Under RLS, an UPDATE/DELETE whose USING clause matches no row for this
-- session simply affects zero rows - it does not raise an error. The
-- assertions below confirm B's row to still be there, unchanged.
update public.watch_later set content_slug = 'renamed-by-a'
  where user_id = '22222222-2222-2222-2222-222222222222';

delete from public.watch_later
  where user_id = '22222222-2222-2222-2222-222222222222';

reset role;

select is(
  (select content_slug from public.watch_later
    where user_id = '22222222-2222-2222-2222-222222222222'),
  'some-video',
  'user A''s update did not change user B''s row'
);

select is(
  (select count(*)::int from public.watch_later
    where user_id = '22222222-2222-2222-2222-222222222222'),
  1,
  'user A''s delete did not remove user B''s row'
);

select is(
  (select count(*)::int from public.watch_later),
  1,
  'exactly one watch_later row exists after the attack attempts'
);

select * from finish();

rollback;
