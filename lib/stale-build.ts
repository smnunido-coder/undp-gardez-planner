const RELOAD_KEY = "gardez-stale-reload";
const RELOAD_WINDOW_MS = 20_000;

export function isStaleBuildError(error: unknown): boolean {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const digest = error && typeof error === "object" && "digest" in error ? String((error as { digest?: unknown }).digest ?? "") : "";
  const text = `${name}\n${message}\n${digest}`;
  return (
    name === "ChunkLoadError" ||
    name === "UnrecognizedActionError" ||
    /failed-to-find-server-action/i.test(text) ||
    /Server Action .+ was not found on the server/i.test(text) ||
    /Failed to find Server Action/i.test(text) ||
    /Loading chunk [\w-]+ failed/i.test(text) ||
    /Loading CSS chunk [\w-]+ failed/i.test(text) ||
    /Failed to fetch dynamically imported module/i.test(text) ||
    /error loading dynamically imported module/i.test(text) ||
    /Importing a module script failed/i.test(text)
  );
}

export function hardReload(): void {
  if (typeof window === "undefined") return;
  const go = () => window.location.reload();
  if ("caches" in window) {
    window.caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => window.caches.delete(key))))
      .finally(go);
    return;
  }
  go();
}

/** Reloads at most once per 20 seconds so a repeated failure cannot loop. */
export function reloadOnceForStaleBuild(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const previous = window.sessionStorage.getItem(RELOAD_KEY);
    const now = Date.now();
    if (previous && now - Number(previous) < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  hardReload();
  return true;
}
