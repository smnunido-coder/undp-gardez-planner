import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getCurrentUser } from "@/lib/auth";
import { ISSUE_STATUSES } from "@/lib/partner-types";
import { listIssues, listPartners, listWeeks } from "@/lib/partner-queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Issue log" };

export default function IssuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm">Loading the issue log…</p>}>
      <Issues searchParams={searchParams} />
    </Suspense>
  );
}

async function Issues({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  await getCurrentUser();
  const params = await searchParams;
  const partnerId = one(params.partner);
  const status = one(params.status);
  const week = one(params.week);
  const [issues, partners, weeks] = await Promise.all([
    listIssues({ partnerId, status, week }),
    listPartners(),
    listWeeks(),
  ]);
  const back = `/partners/issues?${new URLSearchParams({ partner: partnerId, status, week }).toString()}`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Issue log</h1>
          <p className="text-sm text-muted-foreground">Issues stay attached to the activity and week they were flagged on.</p>
        </div>
        <Button asChild variant="outline" size="sm"><Link href="/partners">Weekly updates</Link></Button>
      </div>
      <Card className="p-3">
        <form className="grid gap-3 sm:grid-cols-4">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Partner</span>
            <select className={fieldClass} name="partner" defaultValue={partnerId}>
              <option value="">All partners</option>
              {partners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Status</span>
            <select className={fieldClass} name="status" defaultValue={status}>
              <option value="">All statuses</option>
              {ISSUE_STATUSES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Week</span>
            <select className={fieldClass} name="week" defaultValue={week}>
              <option value="">All weeks</option>
              {weeks.map((item) => <option key={item.ending} value={item.ending}>{item.label}</option>)}
            </select>
          </label>
          <div className="flex items-end"><Button type="submit">Filter</Button></div>
        </form>
      </Card>
      <div className="space-y-3">
        {issues.map((issue) => (
          <Card key={issue.id} className="p-4">
            <p className="text-xs text-muted-foreground">{issue.weekEnding} · {issue.partnerName} · {issue.project} · {issue.activityName}</p>
            <p className="mt-1 text-sm">{issue.issue || "No description"}</p>
            <form action="/api/partners/issues" method="post" className="mt-3 grid gap-2 sm:grid-cols-2">
              <input type="hidden" name="id" value={issue.id} />
              <input type="hidden" name="back" value={back} />
              <label className="text-sm">
                <span className="mb-1 block font-medium">Status</span>
                <select className={fieldClass} name="status" defaultValue={issue.status}>
                  {ISSUE_STATUSES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block font-medium">Action by</span>
                <input className={fieldClass} name="actionBy" defaultValue={issue.actionBy} />
              </label>
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block font-medium">Remarks</span>
                <Textarea name="remarks" defaultValue={issue.remarks} rows={2} />
              </label>
              <Button type="submit" size="sm">Save issue</Button>
            </form>
          </Card>
        ))}
        {issues.length === 0 ? <p className="text-sm text-muted-foreground">No issues match these filters.</p> : null}
      </div>
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Add an issue</h2>
        <form action="/api/partners/issues" method="post" className="mt-3 grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="intent" value="manual" />
          <input type="hidden" name="back" value={back} />
          <label className="text-sm">
            <span className="mb-1 block font-medium">Partner</span>
            <select className={fieldClass} name="partnerId" required defaultValue={partners[0]?.id ?? ""}>
              {partners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Week</span>
            <select className={fieldClass} name="week" required defaultValue={weeks[0]?.ending ?? ""}>
              {weeks.map((item) => <option key={item.ending} value={item.ending}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Activity</span>
            <input className={fieldClass} name="activityName" />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Issue</span>
            <Textarea name="issue" required rows={3} />
          </label>
          <Button type="submit">Add issue</Button>
        </form>
      </Card>
    </div>
  );
}
