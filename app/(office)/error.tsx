"use client";

import { useStaleBuildRecovery } from "@/components/stale-build-recovery";
import { hardReload, isStaleBuildError } from "@/lib/stale-build";

export default function OfficeError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const recovering = useStaleBuildRecovery(error);
  if (recovering) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="text-xl font-semibold text-navy">Updating the planner</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">This phone had an old copy of the page. Loading the latest one.</p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-lg py-10">
      <h1 className="text-xl font-semibold text-navy">The planner could not load this page</h1>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">{error.message}</p>
      <button
        type="button"
        onClick={() => (isStaleBuildError(error) ? hardReload() : reset())}
        className="mt-5 h-11 rounded-md bg-primary px-4 text-sm font-medium text-white"
      >
        Try again
      </button>
    </div>
  );
}
