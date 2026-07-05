export function sanitizeNextPath(input: string | null | undefined) {
  if (!input || !input.startsWith("/") || input.startsWith("//")) {
    return null;
  }

  return input;
}

export function withNext(path: string, nextPath: string | null | undefined) {
  const sanitized = sanitizeNextPath(nextPath);
  if (!sanitized) {
    return path;
  }

  const url = new URL(path, "http://local");
  url.searchParams.set("next", sanitized);
  return `${url.pathname}${url.search}`;
}
