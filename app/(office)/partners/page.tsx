import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { getCurrentUser } from "@/lib/auth";
import { consolidatedUpdates, listPartners, listWeeks } from "@/lib/partner-queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Partner updates" };

export default function PartnersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm">Loading partner updates…</p>}>
      <Consolidated searchParams={searchParams} />
    </Suspense>
  );
}

async function Consolidated({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const user = await getCurrentUser();
  const params = await searchParams;
  const [partners, weeks] = await Promise.all([listPartners(), listWeeks()]);
  const week = weeks.find((item) => item.ending === one(params.week)) ?? weeks[0];
  const partnerId = one(params.partner);
  const project = one(params.project);
  const province = one(params.province);
  const rows = week ? await consolidatedUpdates({ week: week.ending, partnerId, project, province }) : [];
  const projects = [...new Set(partners.map((item) => item.project).filter(Boolean))];
  const provinces = [...new Set(partners.map((item) => item.province).filter(Boolean))];
  const query = new URLSearchParams();
  if (week) query.set("week", week.ending);
  if (project) query.set("project", project);
  if (province) query.set("province", province);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Partner updates</h1>
          <p className="text-sm text-muted-foreground">Weekly notes from the 12 implementing partners.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm"><Link href="/partners/meeting">Biweekly meeting</Link></Button>
          <Button asChild variant="outline" size="sm"><Link href="/partners/issues">Issue log</Link></Button>
          {user.isAdmin ? <Button asChild variant="outline" size="sm"><Link href="/partners/accounts">Partner accounts</Link></Button> : null}
          <Button asChild size="sm"><a href={`/api/partners/export?${query.toString()}`}>Export</a></Button>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Filter href={`/partners?${filterQuery(week?.ending, "", project, province)}`} active={!partnerId}>All partners</Filter>
        {partners.map((partner) => (
          <Filter key={partner.id} href={`/partners?${filterQuery(week?.ending, partner.id, project, province)}`} active={partnerId === partner.id}>
            {partner.username.toUpperCase()}
          </Filter>
        ))}
      </div>
      <Card className="p-3">
        <form className="grid gap-3 sm:grid-cols-4">
          {partnerId ? <input type="hidden" name="partner" value={partnerId} /> : null}
          <label className="text-sm">
            <span className="mb-1 block font-medium">Week</span>
            <select className={fieldClass} name="week" defaultValue={week?.ending ?? ""}>
              {weeks.map((item) => <option key={item.ending} value={item.ending}>{item.label}{item.biweekly ? " · biweekly" : ""}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Project</span>
            <select className={fieldClass} name="project" defaultValue={project}>
              <option value="">All projects</option>
              {projects.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Province</span>
            <select className={fieldClass} name="province" defaultValue={province}>
              <option value="">All provinces</option>
              {provinces.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <div className="flex items-end"><Button type="submit">Apply</Button></div>
        </form>
      </Card>
      <div className="space-y-3">
        {rows.map((row) => (
          <Card key={row.activityId} className="p-4 text-sm">
            <p className="text-xs text-muted-foreground">{row.partnerName} · {row.project} · {row.province}</p>
            <h2 className="font-semibold text-navy">{row.activityName}</h2>
            <p className="mt-2"><span className="font-medium">Updates: </span>{row.updates || "—"}</p>
            <p className="mt-1"><span className="font-medium">Plan: </span>{row.plan || "—"}</p>
            {week?.biweekly ? <p className="mt-1"><span className="font-medium">Discussion: </span>{row.discussion || "—"}</p> : null}
            <p className="mt-1"><span className="font-medium">Issues: </span>{row.issues || "—"}{row.addToLog ? " · In the issue log" : ""}</p>
          </Card>
        ))}
        {rows.length === 0 ? <p className="text-sm text-muted-foreground">No activities match these filters.</p> : null}
      </div>
    </div>
  );
}

function filterQuery(week: string | undefined, partner: string, project: string, province: string): string {
  const params = new URLSearchParams();
  if (week) params.set("week", week);
  if (partner) params.set("partner", partner);
  if (project) params.set("project", project);
  if (province) params.set("province", province);
  return params.toString();
}

function Filter({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link href={href} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${active ? "bg-navy text-white" : "bg-slate-100 text-navy"}`}>
      {children}
    </Link>
  );
}
