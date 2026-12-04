# ADR 0020: Accounts launch readiness - RLS proof, public profiles, legal pages, CAPTCHA, account changes

## Status

Accepted

## Context

ADR 0019 closed the gaps a pre-launch review found: no way back into an
account, an open redirect, profile rules living only in the browser, and
profile pages that could be indexed or fail badly during an outage. It
explicitly left out six things: proof that row-level security actually
holds, an opt-in public profile setting, a privacy policy and terms, bot
protection, change password, and change email. This ADR covers all six,
plus applying the result to the hosted Supabase project.

## Decision

**Row-level security has pgTAP proof, not just code review.**
`supabase/tests/database/` has three files, run with `supabase test db`
against the local stack: two signed-in users, A and B, never the same
session. The assertions prove A cannot read, insert, update, or delete B's
`watch_later` rows, cannot update B's profile, and - once Phase 2 below
lands - cannot read B's profile unless it is public. A separate file
proves `anon` has no execute grant on `delete_my_account()`, and that since
the function takes no argument, `authenticated` can only ever delete its
own account. Update/delete policy violations do not raise an error; they
simply match zero rows, so those assertions check the *other* user's row
is untouched after the attempt, not that the attempt failed loudly.

**Profiles are private by default; a profile opts in to being public.**
Migration `20261204020000_profile_is_public.sql` adds
`profiles.is_public boolean not null default false` and replaces the
"profiles are publicly readable" policy with one that allows `select` when
`is_public` is true or the row belongs to the caller. The local database
had zero existing profile rows at the time this was written, so there was
no real migration-time choice to make about legacy data - defaulting
everyone to private was the only reasonable default regardless. `/u/<handle>`
needed no code change: it already queries with the anon key, so RLS alone
makes a private profile come back exactly like a handle nobody has taken
(`{ data: null, error: null }`), which was already the 404 branch. The
profile form gained an "is_public" checkbox and only shows the `/u/...`
link while it's on.

**Privacy policy and terms are a disclosed draft, not a compliance claim.**
`/privacy/` and `/terms/` are static pages, linked from the footer and the
sign-up form, each headed by a visible notice that the text has not had a
legal review. The privacy page lists what's stored (email; handle, display
name, bio, watch later list - all private unless the profile is made
public; no payment or government ID data), names Supabase and Resend as
processors, and discloses Google Analytics running on every page,
including pages that need no account. The privacy page's link to account
settings is conditional on `ACCOUNTS_ENABLED` - as plain text while the
flag is off, since the page itself 404s and the smoke test's link checker
correctly flags a link to a 404 as broken.

**Google Analytics does not load until the visitor accepts it.**
Asked about explicitly, and the answer was to build a consent prompt, not
just disclose GA in the privacy policy. `astro-google-analytics`'s
`<GoogleAnalytics>` component (previously in `Metadata.astro`, loaded
unconditionally in `<head>` on every page) is gone; `AnalyticsConsent.astro`
replaces it, rendered in `BaseLayout.astro`'s `<body>` instead, since its
banner is visible UI and `<head>` is the wrong place for that. It checks
`localStorage` for a prior decision: "accepted" loads `gtag.js` and fires
the same `gtag('js', ...)` / `gtag('config', ...)` calls the old component
did; "declined" or no decision yet loads nothing and, in the no-decision
case, shows a bottom banner with Accept/Decline. Declining is remembered,
so a visitor who declines is not asked again and never causes GA to load
regardless of pages visited afterward. One real bug surfaced while
verifying this in a browser: Astro's scoped-style attribute raises
`.consent-banner`'s selector specificity enough to beat the browser's own
`[hidden] { display: none }` default once the component also sets
`display: flex`, so the banner stayed visible after `hidden = true` was
set - fixed with an explicit `.consent-banner[hidden] { display: none }`
rule.

**Cloudflare Turnstile gates sign-up, forgot-password, and sign-in.**
`src/components/Turnstile.astro` renders the widget implicitly (a
`data-sitekey` div - no explicit JS API needed) and is dropped into all
three forms, since sign-in reusing the same component turned out to add
close to no code. Each form's script reads the `cf-turnstile-response`
hidden input Cloudflare's script drops in once solved, and passes it as
`options.captchaToken` to the matching `supabase.auth` call.
`supabase/config.toml` gets `[auth.captcha]` with `provider = "turnstile"`
and `secret = "env(TURNSTILE_SECRET)"` - never a committed value. Local
testing uses Cloudflare's published always-passes test pair (site key
`1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`),
documented in `.env.example`. The real pair is created in the Cloudflare
dashboard; see Consequences for exactly what to create and where it goes.

**Change password and change email both re-check the current password
first.** Both live on `/account/settings/`, above the existing delete
section. Neither trusts a locally-stored password; both call
`signInWithPassword` with the typed current password as the actual check,
since that is the one call that verifies it server-side. Only on success
does the form call `supabase.auth.updateUser()`. The email form's success
message says plainly that both the old and new address must confirm the
change, matching `double_confirm_changes = true` already set in
`supabase/config.toml`. Shared validation and error-message logic (new
password length and match, mapping Supabase errors to plain text) lives in
`src/lib/accountSettings.ts`, covered by
`src/tests/unit/accountSettings.test.ts`.

**The three new migrations (constraints from ADR 0019 plus `is_public`,
and `delete_my_account`) were pushed to the hosted project on 2026-12-04.**
`DesignSystems.media` (ref `stvnxlqiarfhsiajgune`) is the only active
Supabase project in its organization - there being no separate staging
project, and after confirming this with the person doing the work, the
dashboard checks and dry-run push targeted it directly rather than a
staging copy. Before pushing: the three dashboard SQL checks (handle/length
rule violations, the existing profile count) came back clean - 0 rows
breaking any rule, 6 existing profiles, all of which default to private
under the new `is_public` column, same as the local database's result.
`supabase db push --remote --dry-run` listed exactly those three
migrations and nothing else; after approval, the real push applied them.
Post-push, `pg_constraint` confirms all four new check constraints exist
on `public.profiles`, and `has_function_privilege()` confirms `anon` still
cannot execute `delete_my_account()` while `authenticated` can.

## Consequences

- `supabase/config.toml` only configures the local stack (same caveat as
  ADR 0019). The hosted project needs, in addition to ADR 0019's list:
  - Authentication > Attack Protection (or wherever Turnstile is
    configured in this project's dashboard version): provider Turnstile,
    secret from the real Cloudflare pair, not the local dummy one.
  - Authentication > Emails: confirm "Secure email change" (the dashboard
    name for `double_confirm_changes`) is on.
  - A Cloudflare Turnstile widget must exist (dashboard: Turnstile > Add
    site) for `designsystems.media` before `PUBLIC_TURNSTILE_SITE_KEY` and
    the real secret exist to put anywhere.
- The constraint migration pattern from ADR 0019 continues: `is_public`
  has no check constraint, so this migration cannot fail on existing data
  the way the handle/length migration could.
- Change password and change email add no new database objects - both are
  plain `supabase-js` calls against existing GoTrue endpoints - so there is
  nothing new to grant or migrate for them.
