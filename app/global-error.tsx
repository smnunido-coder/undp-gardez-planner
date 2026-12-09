"use client";

import { useStaleBuildRecovery } from "@/components/stale-build-recovery";
import { hardReload, isStaleBuildError } from "@/lib/stale-build";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const recovering = useStaleBuildRecovery(error);
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "sans-serif", background: "#f4f7fb", color: "#1c2834" }}>
        <main style={{ maxWidth: 32 * 16, margin: "0 auto", padding: "4rem 1rem" }}>
          <h1 style={{ fontSize: "1.25rem", color: "#003865" }}>{recovering ? "Updating the planner" : "The planner could not load this page"}</h1>
          <p style={{ marginTop: "0.75rem", fontSize: "0.875rem", lineHeight: 1.5, color: "#5c6b7a" }}>
            {recovering ? "This phone had an old copy of the page. Loading the latest one." : error.message}
          </p>
          {recovering ? null : (
            <button
              type="button"
              onClick={() => (isStaleBuildError(error) ? hardReload() : reset())}
              style={{ marginTop: "1.25rem", height: "2.75rem", border: 0, borderRadius: 6, background: "#0468b1", color: "#fff", padding: "0 1rem" }}
            >
              Try again
            </button>
          )}
        </main>
      </body>
    </html>
  );
}
