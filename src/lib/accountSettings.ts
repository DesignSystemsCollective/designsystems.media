// Shared logic for the change-password and change-email forms on
// /account/settings/. Both ask for the current password first (checked
// with signInWithPassword, not stored or compared locally) before calling
// supabase.auth.updateUser() - see ADR 0020.

export const NEW_PASSWORD_MIN = 8;

// Returns a message for the first problem found, or null when the new
// password is acceptable.
export function validateNewPassword(
  password: string,
  confirmation: string
): string | null {
  if (password.length < NEW_PASSWORD_MIN) {
    return `New password must be at least ${NEW_PASSWORD_MIN} characters long.`;
  }
  if (password !== confirmation) {
    return "The two new passwords don't match.";
  }
  return null;
}

// Turns a Supabase error from the current-password check, or from
// updateUser(), into a message a person can act on.
export function describeAccountChangeError(error: {
  status?: number;
  message?: string;
}): string {
  const message = (error.message ?? "").toLowerCase();

  if (error.status === 429 || message.includes("rate limit")) {
    return "Too many attempts. Wait a few minutes and try again.";
  }
  if (message.includes("invalid login credentials")) {
    return "That password is incorrect.";
  }
  if (message.includes("should be different from the old password")) {
    return "That's your current password. Choose a different one.";
  }
  if (
    message.includes("already registered") ||
    message.includes("already been registered") ||
    message.includes("already in use")
  ) {
    return "That email is already in use.";
  }
  if (message.includes("unable to validate email") || message.includes("invalid email")) {
    return "That doesn't look like a valid email address.";
  }
  return "Couldn't make that change. Nothing was changed. Try again in a moment.";
}
