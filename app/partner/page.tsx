import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requirePartner } from "@/lib/partner-auth";
import { activitiesFor, issuesForPartner, listWeeks, updatesFor } from "@/lib/partner-queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Weekly update" };

export default function PartnerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="px-4 py-8 text-sm">Loading your updates…</p>}>
      <Workspace searchParams={searchParams} />
    </Suspense>
  );
}

async function Workspace({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const partner = await requirePartner();
  const params = await searchParams;
  const [weeks, activities, issues] = await Promise.all([listWeeks(), activitiesFor(partner.id), issuesForPartner(partner.id)]);
  const requested = one(params.week);
  const week = weeks.find((item) => item.ending === requested) ?? weeks[0];
  const updates = week ? await updatesFor(partner.id, week.ending) : [];
  const byActivity = new Map(updates.map((update) => [update.activityId, update]));
  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-primary">UNDP South-East · Weekly update</p>
          <h1 className="mt-1 text-2xl font-semibold text-navy">{partner.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{[partner.project, partner.province, partner.focal].filter(Boolean).join(" · ")}</p>
        </div>
        <form action="/api/partner-logout" method="post">
          <Button type="submit" variant="outline" size="sm">Sign out</Button>
        </form>
      </div>
      {one(params.notice) === "saved" ? <p className="mt-4 rounded-md bg-emerald-50 px-3 py-2 text-sm">Saved.</p> : null}
      {week ? (
        <form className="mt-4" method="get">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Week</span>
            <select className={fieldClass} name="week" defaultValue={week.ending} onChange={undefined}>
              {weeks.map((item) => (
                <option key={item.ending} value={item.ending}>
                  {item.label}{item.biweekly ? " · biweekly meeting" : ""}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" className="mt-2" variant="outline" size="sm">Show week</Button>
        </form>
      ) : <p className="mt-4 text-sm">No weeks are open yet.</p>}
      <div className="mt-4 space-y-4">
        {week ? activities.map((activity) => {
          const update = byActivity.get(activity.id);
          return (
            <Card key={activity.id} className="space-y-3 p-4">
              <form action="/api/partners/activities" method="post" className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={activity.id} />
                <input type="hidden" name="week" value={week.ending} />
                <label className="min-w-0 flex-1 text-sm">
                  <span className="mb-1 block font-medium">Activity</span>
                  <input className={fieldClass} name="name" defaultValue={activity.name} required />
                </label>
                <Button type="submit" variant="outline" size="sm">Rename</Button>
              </form>
              <form action="/api/partners/updates" method="post" className="space-y-3">
                <input type="hidden" name="activityId" value={activity.id} />
                <input type="hidden" name="week" value={week.ending} />
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Updates from last week</span>
                  <Textarea name="updates" defaultValue={update?.updates ?? ""} rows={4} />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Plan for next week</span>
                  <Textarea name="plan" defaultValue={update?.plan ?? ""} rows={3} />
                </label>
                {week.biweekly ? (
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium">Discussion points for the biweekly meeting</span>
                    <Textarea name="discussion" defaultValue={update?.discussion ?? ""} rows={3} />
                  </label>
                ) : null}
                <label className="block text-sm">
                  <span className="mb-1 block font-medium">Issues / challenges</span>
                  <Textarea name="issues" defaultValue={update?.issues ?? ""} rows={3} />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="addToLog" value="yes" defaultChecked={update?.addToLog ?? false} className="size-5 accent-primary" />
                  Add to Issue Log
                </label>
                <Button type="submit">Save this activity</Button>
              </form>
            </Card>
          );
        }) : null}
      </div>
      <Card className="mt-4 p-4">
        <h2 className="font-semibold text-navy">Add activity</h2>
        <form action="/api/partners/activities" method="post" className="mt-3 flex flex-wrap items-end gap-2">
          {week ? <input type="hidden" name="week" value={week.ending} /> : null}
          <label className="min-w-0 flex-1 text-sm">
            <span className="mb-1 block font-medium">Activity name</span>
            <input className={fieldClass} name="name" required />
          </label>
          <Button type="submit">Add activity</Button>
        </form>
      </Card>
      <section className="mt-6">
        <h2 className="font-semibold text-navy">Your issue log</h2>
        {issues.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No issues are flagged yet.</p> : (
          <ul className="mt-3 space-y-3">
            {issues.map((issue) => (
              <li key={issue.id} className="rounded-md border border-border p-3 text-sm">
                <p className="text-xs text-muted-foreground">{issue.weekEnding} · {issue.activityName}</p>
                <p className="mt-1">{issue.issue || "No description"}</p>
                <p className="mt-1 text-xs font-medium">{issue.status}{issue.actionBy ? ` · ${issue.actionBy}` : ""}{issue.remarks ? ` · ${issue.remarks}` : ""}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
