"use client";

import { useEffect, useState } from "react";
import { enqueueForm, listQueued, syncQueued } from "@/lib/offline-queue";

export function Pwa() {
  const [pending, setPending] = useState(0);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((registration) => registration.update()).catch(() => undefined);
    }
    const refresh = () => listQueued().then((items) => setPending(items.length)).catch(() => undefined);
    const sync = () => syncQueued().then(setPending).catch(() => undefined);
    refresh();
    sync();
    window.addEventListener("online", sync);
    const onSubmit = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || navigator.onLine) return;
      const action = form.getAttribute("action") || "";
      if (!action.includes("/api/sites/update") && !action.includes("/api/btor")) return;
      event.preventDefault();
      const body = new FormData(form);
      const siteId = String(body.get("id") || "");
      const missionId = String(body.get("missionId") || "");
      void enqueueForm(new URL(action, window.location.origin).toString(), body).then(() => {
        const next = siteId ? `/sites/${siteId}?notice=pending` : missionId ? `/missions/${missionId}/btor?notice=pending` : "/sites?notice=pending";
        window.location.href = next;
      });
    };
    document.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("online", sync);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  if (!pending) return null;
  return (
    <p className="fixed inset-x-3 bottom-3 z-[1100] rounded-md bg-navy px-3 py-2 text-center text-sm text-white shadow-lg">
      {pending} update{pending === 1 ? "" : "s"} pending sync
    </p>
  );
}
