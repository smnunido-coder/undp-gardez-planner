import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { getCurrentUser } from "@/lib/auth";
import { consolidatedUpdates, listIssues, listWeeks } from "@/lib/partner-queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Biweekly meeting" };

export default function MeetingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm">Loading the meeting view…</p>}>
      <Meeting searchParams={searchParams} />
    </Suspense>
  );
}

async function Meeting({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  await getCurrentUser();
  const params = await searchParams;
  const weeks = (await listWeeks()).filter((week) => week.biweekly);
  const week = weeks.find((item) => item.ending === one(params.week)) ?? weeks[0];
  const rows = week ? await consolidatedUpdates({ week: week.ending }) : [];
  const issues = week ? await listIssues({ week: week.ending }) : [];
  const openIssues = issues.filter((issue) => issue.status !== "Resolved");
  const partners = [...new Set(rows.map((row) => row.partnerName))];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Biweekly meeting</h1>
          <p className="text-sm text-muted-foreground">Discussion points, updates, and open issues.</p>
        </div>
        <Button asChild variant="outline" size="sm"><Link href="/partners">All weeks</Link></Button>
      </div>
      <form>
        <label className="text-sm">
          <span className="mb-1 block font-medium">Meeting week</span>
          <select className={fieldClass} name="week" defaultValue={week?.ending ?? ""}>
            {weeks.map((item) => <option key={item.ending} value={item.ending}>{item.label}</option>)}
          </select>
        </label>
        <Button type="submit" className="mt-2" variant="outline" size="sm">Show</Button>
      </form>
      {partners.map((name) => {
        const items = rows.filter((row) => row.partnerName === name && (row.discussion || row.updates || row.issues));
        if (!items.length) return null;
        return (
          <Card key={name} className="p-4">
            <h2 className="font-semibold text-navy">{name}</h2>
            <ul className="mt-2 space-y-3 text-sm">
              {items.map((row) => (
                <li key={row.activityId}>
                  <p className="font-medium">{row.activityName}</p>
                  {row.updates ? <p className="text-muted-foreground">Update: {row.updates}</p> : null}
                  {row.discussion ? <p>Discussion: {row.discussion}</p> : null}
                  {row.issues ? <p className="text-muted-foreground">Issue: {row.issues}</p> : null}
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Open issues this week</h2>
        {openIssues.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">None.</p> : (
          <ul className="mt-2 space-y-2 text-sm">
            {openIssues.map((issue) => (
              <li key={issue.id}>{issue.partnerName}: {issue.issue} <span className="text-muted-foreground">· {issue.status}</span></li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
