-- Lets a signed-in user delete their own account.
--
-- Deleting a row in auth.users needs elevated rights, which the browser's
-- anon/authenticated roles do not have. This function runs with its
-- owner's rights (security definer) but only ever deletes the caller's own
-- row, identified by auth.uid() from the verified JWT - there is no
-- argument to pass another user's id. Using a database function keeps the
-- service-role key out of the Netlify environment entirely.
--
-- Deleting the auth.users row cascades to public.profiles and
-- public.watch_later (both declared "on delete cascade"), and to Supabase's
-- own sessions and identities.
--
-- An existing access token stays valid until it expires (jwt_expiry, 1 hour)
-- but points at a user that no longer exists, so database policies deny it
-- everything. The client clears its local session right after this call.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  delete from auth.users where id = caller;
end;
$$;

revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;
