import test from "node:test";
import assert from "node:assert/strict";
import {
  NEW_PASSWORD_MIN,
  describeAccountChangeError,
  validateNewPassword,
} from "../../lib/accountSettings.ts";

test("validateNewPassword accepts a long-enough matching pair", () => {
  assert.equal(validateNewPassword("correct-horse", "correct-horse"), null);
});

test("validateNewPassword rejects a password shorter than the minimum", () => {
  assert.match(
    validateNewPassword("short", "short") ?? "",
    new RegExp(String(NEW_PASSWORD_MIN))
  );
});

test("validateNewPassword rejects a mismatched confirmation", () => {
  assert.equal(
    validateNewPassword("correct-horse", "different-horse"),
    "The two new passwords don't match."
  );
});

test("validateNewPassword checks length before the confirmation match", () => {
  // Both problems apply to ("short", "other") - length is reported first.
  assert.match(validateNewPassword("short", "other") ?? "", /8 characters/);
});

test("describeAccountChangeError maps a rate limit", () => {
  assert.equal(
    describeAccountChangeError({ status: 429, message: "" }),
    "Too many attempts. Wait a few minutes and try again."
  );
});

test("describeAccountChangeError maps a wrong current password", () => {
  assert.equal(
    describeAccountChangeError({ message: "Invalid login credentials" }),
    "That password is incorrect."
  );
});

test("describeAccountChangeError maps reusing the old password", () => {
  assert.equal(
    describeAccountChangeError({
      message: "New password should be different from the old password.",
    }),
    "That's your current password. Choose a different one."
  );
});

test("describeAccountChangeError maps an email already in use", () => {
  assert.equal(
    describeAccountChangeError({
      message: "A user with this email address has already been registered",
    }),
    "That email is already in use."
  );
});

test("describeAccountChangeError maps an invalid email", () => {
  assert.equal(
    describeAccountChangeError({ message: "Unable to validate email address: invalid format" }),
    "That doesn't look like a valid email address."
  );
});

test("describeAccountChangeError falls back to a generic message", () => {
  assert.equal(
    describeAccountChangeError({ message: "exploded" }),
    "Couldn't make that change. Nothing was changed. Try again in a moment."
  );
});

test("describeAccountChangeError never exposes raw database or server text", () => {
  const message = describeAccountChangeError({ message: "duplicate key value violates unique constraint" });
  assert.doesNotMatch(message, /constraint|duplicate key/);
});
