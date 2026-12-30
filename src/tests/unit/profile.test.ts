import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  HANDLE_PATTERN_ATTR,
  RESERVED_HANDLES,
  describeProfileError,
  normalizeHandle,
  validateHandle,
} from "../../lib/profile.ts";

test("validateHandle accepts ordinary handles", () => {
  for (const handle of ["frank", "frank-c", "a1b", "design-systems-fan", "x".repeat(30)]) {
    assert.equal(validateHandle(handle), null, handle);
  }
});

test("validateHandle accepts the default handle given at sign-up", () => {
  assert.equal(validateHandle("user-1a2b3c4d"), null);
});

test("validateHandle rejects handles that are too short or too long", () => {
  assert.match(validateHandle("ab") ?? "", /3 to 30/);
  assert.match(validateHandle("x".repeat(31)) ?? "", /3 to 30/);
  assert.match(validateHandle("") ?? "", /3 to 30/);
});

test("validateHandle rejects bad characters and hyphen placement", () => {
  for (const handle of ["Frank", "fr ank", "frank_c", "-frank", "frank-", "fr@nk", "frånk"]) {
    assert.notEqual(validateHandle(handle), null, handle);
  }
});

test("validateHandle rejects reserved handles", () => {
  assert.match(validateHandle("admin") ?? "", /reserved/);
  assert.match(validateHandle("designsystems") ?? "", /reserved/);
});

test("normalizeHandle trims and lowercases", () => {
  assert.equal(normalizeHandle("  Frank-C "), "frank-c");
});

test("the HTML pattern attribute escapes the hyphen for the v flag", () => {
  // Compiles under the same flag browsers use for the pattern attribute.
  const regex = new RegExp(`^(?:${HANDLE_PATTERN_ATTR})$`, "v");
  assert.ok(regex.test("frank-c"));
  assert.ok(!regex.test("Frank"));
  assert.ok(!regex.test("-frank"));
});

test("the reserved list matches the database migration", () => {
  const sql = fs.readFileSync(
    new URL(
      "../../../supabase/migrations/20261204011500_profile_constraints.sql",
      import.meta.url
    ),
    "utf8"
  );
  for (const handle of RESERVED_HANDLES) {
    assert.ok(sql.includes(`'${handle}'`), `${handle} missing from migration`);
  }
  const listed = [...sql.matchAll(/'([a-z0-9-]+)'/g)]
    .map((match) => match[1])
    .filter((value) => (RESERVED_HANDLES as readonly string[]).includes(value));
  assert.equal(new Set(listed).size, RESERVED_HANDLES.length);
});

test("describeProfileError maps database errors to plain messages", () => {
  assert.match(describeProfileError({ code: "23505", message: "duplicate key" }), /already taken/);
  assert.match(
    describeProfileError({ code: "23514", message: 'violates check constraint "profiles_handle_format"' }),
    /lowercase letters/
  );
  assert.match(
    describeProfileError({ message: 'violates check constraint "profiles_handle_not_reserved"' }),
    /reserved/
  );
  assert.match(
    describeProfileError({ message: 'violates check constraint "profiles_bio_length"' }),
    /280/
  );
  assert.match(
    describeProfileError({ message: 'violates check constraint "profiles_display_name_length"' }),
    /60/
  );
});

test("describeProfileError never exposes raw database text", () => {
  const text = describeProfileError({ message: "relation \"profiles\" internal detail" });
  assert.ok(!text.includes("relation"));
});
