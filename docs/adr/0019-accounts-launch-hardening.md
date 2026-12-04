# ADR 0019: Accounts launch hardening - redirects, profile rules, password reset, deletion

## Status

Accepted

## Context

User accounts (PR #105) ship behind `ACCOUNTS_ENABLED`. A review before turning the flag on found gaps that would affect real users:

1. **No way back into an account.** There was no password reset, so a forgotten password meant a lost account. There was also no way to delete an account.
2. **An open redirect on sign-in.** `?redirect=` was checked with `startsWith("/") && !startsWith("//")`. Browsers read a backslash as a slash, so `/\evil.com` passed the check and navigated to another site.
3. **Profile rules lived only in the browser.** The handle `pattern` was an HTML attribute (and the old value, `[a-z0-9-]+`, is a syntax error under the `v` flag browsers now use, so browsers ignored it). Anyone with the public anon key could store any handle, in any case, with no length limits on name or bio.
4. **Profile pages could be indexed, and failed badly.** `/u/<handle>` and the account pages had no `noindex` (`BaseLayout` did not pass the `noindex` prop through to `Metadata`). The profile route also ignored Supabase errors, so an outage answered 404 for profiles that exist.

## Decision

**Redirects.** `src/lib/safeRedirect.ts` resolves the value with the `URL` parser and accepts it only when the result is on our own origin. Only paths starting with `/` are accepted.

**Profile rules in the database.** Migration `20261204011500_profile_constraints.sql` adds check constraints: handle format (3 to 30 characters, lowercase letters, digits and hyphens, starting and ending with a letter or digit), a reserved-handle list, display name up to 60 characters, and bio up to 280 characters. Because handles are lowercase-only, the existing unique constraint is case-insensitive in effect. `src/lib/profile.ts` mirrors the rules for instant feedback and maps database errors to plain messages. A unit test fails if the reserved list in TypeScript and in the migration differ.

**Password reset.** `/account/forgot-password/` calls `resetPasswordForEmail` and shows the same message whether or not the address has an account. `/account/reset-password/` waits for Supabase's `PASSWORD_RECOVERY` event, then calls `updateUser`, then ends other sessions. A branded recovery email template sits next to the confirmation one.

**Account deletion through a database function, not a server endpoint.** Migration `20261204011600_delete_my_account.sql` adds `public.delete_my_account()` (`security definer`). It deletes only the row for `auth.uid()`, which cascades to `profiles` and `watch_later`. Execute is granted to `authenticated` only. The alternative was a Netlify function using the service-role key. That would put an all-powerful key in the hosting environment and add a route to secure, so it was not chosen. `/account/settings/` asks the person to type "delete" before the button enables.

**Indexing.** `BaseLayout` now forwards `noindex`. Every account page and `/u/<handle>` sends `noindex`, and the sitemap excludes `/account/` and `/u/`.

**Profile route behavior.** A lookup error returns 503 with `Retry-After` and `no-store`. A missing or impossible handle returns 404 with `no-store`. A found profile is cached at the CDN for 60 seconds (plus 60 seconds stale-while-revalidate) through `Netlify-CDN-Cache-Control`, and browsers always revalidate.

**Password length.** Local config now requires 8 characters, matching the sign-up form.

## Consequences

- A deleted or edited profile can stay visible for up to about two minutes because of CDN caching.
- A deleted user's access token stays valid until it expires (1 hour) but no longer matches any user, so row-level security denies it everything.
- The constraint migration fails if an existing row breaks a rule. That is intentional: fix the row, then run it again.
- `supabase/config.toml` only configures the local stack. These settings must be applied to the hosted project in the Supabase dashboard before turning the flag on:
  - Authentication > URL Configuration: add `https://designsystems.media/**` to the redirect allow-list (and the deploy-preview pattern if previews are tested).
  - Authentication > Email Templates: paste the contents of `supabase/templates/recovery.html` and set the subject to "Reset your password".
  - Authentication > Policies (or Sign In / Providers): minimum password length 8.
  - Run both new migrations on the production project.

## Not included

Change email, change password while signed in, a privacy policy and terms pages, bot protection (CAPTCHA), and an opt-in public profile setting are separate follow-ups.
