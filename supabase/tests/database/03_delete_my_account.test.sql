-- public.delete_my_account(): anon has no execute grant at all, and
-- authenticated has no way to target anyone but itself - the function
-- takes no argument and always deletes auth.uid(), not an id it is given.

begin;

create extension if not exists pgtap;

select plan(6);

insert into auth.users (id) values
  ('55555555-5555-5555-5555-555555555555'),
  ('66666666-6666-6666-6666-666666666666');

insert into public.watch_later (user_id, content_type, content_slug)
values ('55555555-5555-5555-5555-555555555555', 'media', 'a-video');

set local role anon;

select throws_like(
  $$select public.delete_my_account()$$,
  '%permission denied%',
  'anon cannot call delete_my_account()'
);

reset role;

-- Signed in as A only - there is no id argument to pass, so this can only
-- ever delete A's own account.
set local role authenticated;
set local request.jwt.claims to
  '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select lives_ok(
  $$select public.delete_my_account()$$,
  'authenticated can call delete_my_account() for itself'
);

reset role;

select is(
  (select count(*)::int from auth.users
    where id = '55555555-5555-5555-5555-555555555555'),
  0,
  'deleting an account removes its auth.users row'
);

select is(
  (select count(*)::int from public.profiles
    where id = '55555555-5555-5555-5555-555555555555'),
  0,
  'deleting an account removes its profile row'
);

select is(
  (select count(*)::int from public.watch_later
    where user_id = '55555555-5555-5555-5555-555555555555'),
  0,
  'deleting an account removes its watch_later rows'
);

select is(
  (select count(*)::int from auth.users
    where id = '66666666-6666-6666-6666-666666666666'),
  1,
  'the other user''s account is untouched'
);

select * from finish();

rollback;
