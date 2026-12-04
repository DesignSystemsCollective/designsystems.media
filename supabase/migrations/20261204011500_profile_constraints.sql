-- Server-side rules for profile fields.
--
-- The profile form's HTML attributes only give faster feedback; anyone can
-- call the REST API directly with the public anon key and skip them, so the
-- rules must also live in the database. The same rules are mirrored for the
-- browser in src/lib/profile.ts (src/tests/unit/profile.test.ts fails if the
-- reserved list below drifts from it).
--
-- Handles are restricted to lowercase letters, digits and hyphens, so the
-- existing unique constraint is already case-insensitive in effect: "Frank"
-- cannot be stored next to "frank". The default handle assigned at sign-up
-- ('user-' + 8 hex characters) satisfies every rule below.
--
-- This migration fails if an existing row breaks a rule. That is deliberate:
-- fix or remove the row, then run it again.

alter table public.profiles
  add constraint profiles_handle_format
    check (handle ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  add constraint profiles_handle_not_reserved
    check (handle <> all (array[
    'about',
    'account',
    'accounts',
    'admin',
    'administrator',
    'api',
    'contact',
    'designsystems',
    'designsystems-media',
    'designsystemsmedia',
    'email',
    'help',
    'login',
    'logout',
    'mail',
    'moderator',
    'null',
    'official',
    'privacy',
    'profile',
    'root',
    'security',
    'settings',
    'sign-in',
    'sign-up',
    'signin',
    'signup',
    'staff',
    'support',
    'system',
    'team',
    'terms',
    'undefined',
    'www'
    ])),
  add constraint profiles_display_name_length
    check (display_name is null or char_length(display_name) <= 60),
  add constraint profiles_bio_length
    check (bio is null or char_length(bio) <= 280);
