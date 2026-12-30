// Profile field rules, shared by the profile form and the public profile
// route. The database enforces the same rules with check constraints (see
// supabase/migrations/20261204011500_profile_constraints.sql) - the browser
// checks here only give faster, friendlier feedback and are not a security
// boundary. Keep the numbers and the reserved list in sync with that file;
// profile.test.ts fails if the reserved list drifts.

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;
export const DISPLAY_NAME_MAX = 60;
export const BIO_MAX = 280;

// Lowercase letters, digits and hyphens; starts and ends with a letter or
// digit. The default handle given at sign-up ("user-" + 8 hex characters)
// matches this.
export const HANDLE_PATTERN = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

// For the HTML `pattern` attribute. Browsers compile it with the `v` flag,
// where an unescaped "-" inside a character class is a syntax error (the
// browser then silently ignores the whole pattern), so the hyphen is escaped.
export const HANDLE_PATTERN_ATTR = "[a-z0-9][a-z0-9\\-]{1,28}[a-z0-9]";

export const RESERVED_HANDLES = [
  "about",
  "account",
  "accounts",
  "admin",
  "administrator",
  "api",
  "contact",
  "designsystems",
  "designsystems-media",
  "designsystemsmedia",
  "email",
  "help",
  "login",
  "logout",
  "mail",
  "moderator",
  "null",
  "official",
  "privacy",
  "profile",
  "root",
  "security",
  "settings",
  "sign-in",
  "sign-up",
  "signin",
  "signup",
  "staff",
  "support",
  "system",
  "team",
  "terms",
  "undefined",
  "www",
] as const;

export function normalizeHandle(raw: string): string {
  return raw.trim().toLowerCase();
}

// Returns a message for the first problem found, or null when the handle
// is acceptable. Expects an already-normalized handle.
export function validateHandle(handle: string): string | null {
  if (handle.length < HANDLE_MIN || handle.length > HANDLE_MAX) {
    return `Handles must be ${HANDLE_MIN} to ${HANDLE_MAX} characters long.`;
  }
  if (!HANDLE_PATTERN.test(handle)) {
    return "Handles can use lowercase letters, numbers, and hyphens, and must start and end with a letter or number.";
  }
  if ((RESERVED_HANDLES as readonly string[]).includes(handle)) {
    return "That handle is reserved. Choose another one.";
  }
  return null;
}

// Turns a Supabase/Postgres error from a profile update into a message a
// person can act on, instead of showing the raw database text.
export function describeProfileError(error: {
  code?: string;
  message?: string;
}): string {
  const message = error.message ?? "";
  if (error.code === "23505" || message.includes("profiles_handle_key")) {
    return "That handle is already taken. Choose another one.";
  }
  if (message.includes("profiles_handle_not_reserved")) {
    return "That handle is reserved. Choose another one.";
  }
  if (message.includes("profiles_handle_format")) {
    return "Handles can use lowercase letters, numbers, and hyphens, and must start and end with a letter or number.";
  }
  if (message.includes("profiles_display_name_length")) {
    return `Display name must be ${DISPLAY_NAME_MAX} characters or fewer.`;
  }
  if (message.includes("profiles_bio_length")) {
    return `Bio must be ${BIO_MAX} characters or fewer.`;
  }
  return "Couldn't save your profile. Try again in a moment.";
}
