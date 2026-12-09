"use client";

import { useEffect, useState } from "react";
import { isStaleBuildError, reloadOnceForStaleBuild } from "@/lib/stale-build";

export function useStaleBuildRecovery(error: unknown): boolean {
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    if (isStaleBuildError(error) && reloadOnceForStaleBuild()) setRecovering(true);
  }, [error]);
  return recovering;
}
