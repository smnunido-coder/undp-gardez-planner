"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export type WeekRow = {
  id: string;
  partner?: string;
  target: string;
  achieved: string;
  plan: string;
  issues: string;
  discussion: string;
  addToLog: boolean;
};

const TABS = [
  { id: "target", label: "Target" },
  { id: "achieved", label: "Achieved" },
  { id: "plan", label: "Plan" },
  { id: "issues", label: "Issues / risks" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function PartnerWeekGrid({
  week,
  biweekly,
  rows,
  readOnly = false,
}: {
  week: string;
  biweekly: boolean;
  rows: WeekRow[];
  readOnly?: boolean;
}) {
  const [tab, setTab] = useState<TabId>("target");
  const withPartner = rows.some((row) => row.partner);
  const columns = withPartner
    ? "md:grid-cols-[minmax(9rem,0.7fr)_repeat(4,minmax(0,1fr))]"
    : "md:grid-cols-4";
  const body = (
    <>
      <div className="mb-3 flex gap-1 overflow-x-auto md:hidden">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${tab === item.id ? "bg-navy text-white" : "bg-slate-100 text-navy"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className={`hidden md:grid md:gap-2 md:text-xs md:font-semibold md:text-navy ${columns}`}>
        {withPartner ? <span>Partner</span> : null}
        {TABS.map((item) => <span key={item.id}>{item.label}</span>)}
      </div>
      <div className="mt-2 space-y-3 md:mt-1">
        {rows.map((row) => (
          <div key={row.id} className={`rounded-md border border-border p-2 md:grid md:items-start md:gap-2 md:border-0 md:border-t md:border-border md:p-2 ${columns}`}>
            {withPartner ? <p className="mb-1 text-xs font-medium text-navy md:mb-0 md:pt-2">{row.partner}</p> : null}
            {tab !== "target" ? <p className="mb-1 text-sm font-medium text-navy md:hidden">{row.target || "Activity"}</p> : null}
            {!readOnly ? <input type="hidden" name="activityId" value={row.id} /> : null}
            <Cell show={tab === "target"} readOnly={readOnly} name={`target:${row.id}`} label="Target" value={row.target} />
            <Cell show={tab === "achieved"} readOnly={readOnly} name={`updates:${row.id}`} label="Achieved" value={row.achieved} />
            <div className={tab === "plan" ? "block" : "hidden md:block"}>
              <Cell show name={`plan:${row.id}`} label="Plan" value={row.plan} readOnly={readOnly} />
              {biweekly ? <Cell show name={`discussion:${row.id}`} label="Discussion for the meeting" value={row.discussion} readOnly={readOnly} compact /> : null}
            </div>
            <div className={tab === "issues" ? "block" : "hidden md:block"}>
              <Cell show name={`issues:${row.id}`} label="Issues / risks" value={row.issues} readOnly={readOnly} />
              {readOnly ? (
                row.addToLog ? <p className="mt-1 text-[11px] text-muted-foreground">In the issue log</p> : null
              ) : (
                <label className="mt-1 flex items-center gap-2 text-xs">
                  <input type="checkbox" name={`addToLog:${row.id}`} value="yes" defaultChecked={row.addToLog} className="size-4 accent-primary" />
                  Add to Issue Log
                </label>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  );
  if (readOnly) return <div>{body}</div>;
  return (
    <form action="/api/partners/updates" method="post">
      <input type="hidden" name="week" value={week} />
      {body}
      <Button type="submit" className="mt-4">Save this week</Button>
    </form>
  );
}

function Cell({
  show,
  name,
  label,
  value,
  readOnly,
  compact = false,
}: {
  show: boolean;
  name: string;
  label: string;
  value: string;
  readOnly: boolean;
  compact?: boolean;
}) {
  return (
    <label className={`block text-sm ${show ? "" : "hidden md:block"}`}>
      <span className="mb-1 block text-xs font-medium text-muted-foreground md:sr-only">{label}</span>
      {readOnly ? (
        <p className="min-h-10 whitespace-pre-wrap rounded-md bg-slate-50 px-2 py-1.5 text-sm">{value || "—"}</p>
      ) : (
        <textarea name={name} defaultValue={value} rows={compact ? 2 : 3} className="w-full rounded-md border border-input bg-white px-2 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      )}
    </label>
  );
}
