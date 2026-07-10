function hasControlCharacters(value: string) {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code <= 0x1f || code === 0x7f;
  });
}

export function sanitizeNextPath(input: string | null | undefined) {
  if (!input || !input.startsWith("/") || input.startsWith("//")) {
    return null;
  }

  const baseUrl = new URL("https://tripplanner.invalid");
  let candidate = input;
  let parsedInput: URL | null = null;

  const maximumDecodeDepth = 5;
  for (let depth = 0; depth <= maximumDecodeDepth; depth += 1) {
    if (candidate.includes("\\") || hasControlCharacters(candidate)) {
      return null;
    }

    let parsed: URL;
    try {
      parsed = new URL(candidate, baseUrl);
    } catch {
      return null;
    }

    if (parsed.origin !== baseUrl.origin || parsed.pathname.startsWith("//")) {
      return null;
    }

    parsedInput ??= parsed;
    if (!candidate.includes("%")) {
      break;
    }

    try {
      const decoded = decodeURIComponent(candidate);
      if (decoded === candidate) {
        break;
      }
      if (depth === maximumDecodeDepth) {
        return null;
      }
      candidate = decoded;
    } catch {
      return null;
    }
  }

  if (!parsedInput) {
    return null;
  }

  return `${parsedInput.pathname}${parsedInput.search}${parsedInput.hash}`;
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

export function getAuthBaseUrl(contextUrl: URL) {
  if (import.meta.env.DEV && !["localhost", "127.0.0.1", "::1"].includes(contextUrl.hostname)) {
    return "http://localhost:4321";
  }

  return contextUrl.origin;
}
