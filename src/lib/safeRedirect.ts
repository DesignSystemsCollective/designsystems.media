// Redirect targets arrive in the query string (?redirect=...), so they are
// untrusted. A prefix check such as startsWith("/") && !startsWith("//") is
// not enough: browsers treat a backslash like a slash (and strip tabs and
// newlines), so "/\evil.com" resolves to "//evil.com", which is another site.
//
// Instead, resolve the value with the same URL parser the browser uses and
// accept it only when the result is on our own origin. The return value is
// always a local path (pathname + search + hash), never an absolute URL.
export function safeLocalPath(
  raw: string | null | undefined,
  origin: string,
  fallback: string
): string {
  if (!raw || !raw.startsWith("/")) return fallback;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
