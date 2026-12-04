import test from "node:test";
import assert from "node:assert/strict";
import { safeLocalPath } from "../../lib/safeRedirect.ts";

const ORIGIN = "https://designsystems.media";
const FALLBACK = "/account/profile/";

test("safeLocalPath keeps a normal local path", () => {
  assert.equal(
    safeLocalPath("/video/some-talk/", ORIGIN, FALLBACK),
    "/video/some-talk/"
  );
});

test("safeLocalPath keeps the query string and hash of a local path", () => {
  assert.equal(
    safeLocalPath("/search?topic=tokens#results", ORIGIN, FALLBACK),
    "/search?topic=tokens#results"
  );
});

test("safeLocalPath only accepts paths, even for a same-origin absolute URL", () => {
  // Callers only ever build "?redirect=" from window.location.pathname, so
  // an absolute URL is never legitimate and is not worth special handling.
  assert.equal(
    safeLocalPath("https://designsystems.media/about/", ORIGIN, FALLBACK),
    FALLBACK
  );
});

test("safeLocalPath uses the fallback for empty, null, and undefined values", () => {
  assert.equal(safeLocalPath("", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath(null, ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath(undefined, ORIGIN, FALLBACK), FALLBACK);
});

test("safeLocalPath rejects protocol-relative URLs", () => {
  assert.equal(safeLocalPath("//evil.com", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath("//evil.com/path", ORIGIN, FALLBACK), FALLBACK);
});

test("safeLocalPath rejects a backslash that browsers read as a slash", () => {
  assert.equal(safeLocalPath("/\\evil.com", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath("/\\/evil.com", ORIGIN, FALLBACK), FALLBACK);
});

test("safeLocalPath rejects tabs and newlines that the URL parser strips", () => {
  assert.equal(safeLocalPath("/\t/evil.com", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath("/\n/evil.com", ORIGIN, FALLBACK), FALLBACK);
});

test("safeLocalPath rejects absolute URLs on another origin", () => {
  assert.equal(safeLocalPath("https://evil.com/x", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(
    safeLocalPath("https://designsystems.media.evil.com/", ORIGIN, FALLBACK),
    FALLBACK
  );
});

test("safeLocalPath rejects non-http schemes and relative values", () => {
  assert.equal(safeLocalPath("javascript:alert(1)", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath("data:text/html,x", ORIGIN, FALLBACK), FALLBACK);
  assert.equal(safeLocalPath("account/profile", ORIGIN, FALLBACK), FALLBACK);
});

test("safeLocalPath keeps an encoded backslash as part of the path", () => {
  assert.equal(
    safeLocalPath("/%5Cevil.com", ORIGIN, FALLBACK),
    "/%5Cevil.com"
  );
});
