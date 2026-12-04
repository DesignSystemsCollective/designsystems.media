# Accounts launch: deploy-preview test plan

A manual checklist for a Netlify deploy preview, on a throwaway branch with
`ACCOUNTS_ENABLED` set to `true` (see `src/lib/flags.ts`), run against the
hosted Supabase project once Phase 6 of ADR 0020 is applied there. Do not
run this against the production `main` branch while the flag is `false`.

## Netlify environment variables the preview build needs

Set these on the deploy-preview build (Site configuration > Environment
variables > scope to "Deploy previews", or a branch-specific override if
the throwaway branch is used repeatedly):

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`
- `PUBLIC_TURNSTILE_SITE_KEY`

These are also the three needed for a normal production deploy once the
flag is turned on there, plus whatever Netlify already sets for the rest of
the build (content aggregator keys are not needed at build time for this
flow).

## Checklist

For each step, note pass/fail and anything the error message got wrong or
left unclear - this is as much a copy review as a function check.

- [ ] **Sign up.** `/account/sign-up/` with a real inbox. Turnstile widget
      renders and must be solved before submit succeeds.
- [ ] **Email confirmation.** The confirmation email arrives, uses the
      branded template, and its link signs the account in.
- [ ] **Sign in.** `/account/sign-in/` with the confirmed account. Turnstile
      again required.
- [ ] **Rejected handle.** On `/account/profile/`, try a handle that's too
      short, one with an uppercase letter or a leading hyphen, and a
      reserved word (e.g. `admin`). Each is rejected with a plain message,
      both before submit (client-side) and if the client check is bypassed
      (confirms the database constraint is also doing its job).
- [ ] **Public profile.** Turn "Make my profile public" on, save, and
      confirm `/u/<handle>/` now loads (in a private/incognito window, so
      it's not just your own session's access). Turn it back off and
      confirm the same URL now 404s.
- [ ] **Forgot password.** `/account/forgot-password/` with the account's
      email. Same confirmation message appears for an email that has no
      account, too (try one).
- [ ] **Reset password.** The reset email's link lands on
      `/account/reset-password/` and lets a new password be set. Sign in
      again with the new password (and confirm the old one no longer
      works).
- [ ] **Change password.** `/account/settings/`: wrong current password is
      rejected with a plain message and changes nothing; correct current
      password plus a new one succeeds; sign out and back in with the new
      password.
- [ ] **Change email.** `/account/settings/`: wrong current password is
      rejected; correct current password starts the change, and the page
      explains that both the old and new address need to confirm it.
      Confirm from both inboxes, then sign in with the new email.
- [ ] **Delete account.** `/account/settings/`: the delete button stays
      disabled until "delete" is typed. After deleting, you're signed out
      and sent to sign-in with a notice.
- [ ] **`/u/<handle>` for a deleted user.** The handle that belonged to the
      deleted account now 404s, the same as a handle nobody has ever used.

## Not covered here

CAPTCHA is exercised implicitly (every form above requires solving it), but
there is no separate test for Turnstile's always-blocks or
force-challenge dummy keys - that's a Cloudflare-side behavior, not this
app's.
