import Link from "next/link";
import { Suspense } from "react";
import { CopyUpdates } from "@/components/copy-updates";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { keyUpdates } from "@/lib/key-updates";
import { listSites } from "@/lib/site-queries";
import type { Site } from "@/lib/types";

export const metadata = { title: "Management summary" };

export default function SummaryPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading the summary…</p>}>
      <Summary />
    </Suspense>
  );
}

function tally(sites: Site[], pick: (site: Site) => string) {
  const counts = new Map<string, number>();
  for (const site of sites) {
    const key = pick(site).trim() || "Not set";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function average(sites: Site[]): string {
  const numbers = sites
    .map((site) => site.progress.trim())
    .filter(Boolean)
    .map((value) => Number(value.replace("%", "")))
    .filter((value) => Number.isFinite(value));
  if (!numbers.length) return "Not entered";
  return `${Math.round((numbers.reduce((sum, value) => sum + value, 0) / numbers.length) * 10) / 10}%`;
}

function budgetOf(sites: Site[]): string {
  const numbers = sites.map((site) => Number(site.budget.replace(/[^0-9.]/g, ""))).filter((value) => value > 0);
  if (!numbers.length) return "Not entered";
  return `$${Math.round(numbers.reduce((sum, value) => sum + value, 0)).toLocaleString("en-US")}`;
}

async function Summary() {
  await getCurrentUser();
  const sites = (await listSites()).filter((site) => site.active);
  const updates = keyUpdates(sites);
  const programmes = tally(sites, (site) => site.programme || "Other (programme not confirmed)");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Management summary</h1>
          <p className="text-sm text-muted-foreground">South-East ongoing and planned work. {sites.length} sites.</p>
        </div>
        <Link href="/api/sites/export" className="text-sm font-medium text-primary">
          Download Excel
        </Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sites" value={String(sites.length)} />
        <Stat label="Programmes" value={String(new Set(sites.map((site) => site.programme).filter(Boolean)).size)} />
        <Stat label="Provinces" value={String(new Set(sites.map((site) => site.province).filter(Boolean)).size)} />
        <Stat label="Districts" value={String(new Set(sites.map((site) => `${site.province}|${site.district}`).filter((key) => !key.endsWith("|"))).size)} />
      </div>
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Key updates for SMT</h2>
        <p className="mt-1 text-sm text-muted-foreground">Built from the site list. Empty progress stays unstated.</p>
        <div className="mt-3">
          <CopyUpdates text={updates.map((item) => item.text).join(" ")} />
        </div>
      </Card>
      <div className="grid gap-3 lg:grid-cols-2">
        <CountCard title="By programme" rows={programmes} />
        <CountCard title="By status" rows={tally(sites, (site) => site.status)} />
        <CountCard title="By sector" rows={tally(sites, (site) => site.sector)} />
        <CountCard title="By province" rows={tally(sites, (site) => site.province)} />
        <CountCard title="By district" rows={tally(sites, (site) => (site.district ? `${site.district}, ${site.province}` : ""))} />
        <CountCard title="RAG" rows={tally(sites, (site) => site.rag)} />
      </div>
      <Card className="overflow-x-auto p-4">
        <h2 className="font-semibold text-navy">Programme progress and budget</h2>
        <table className="mt-3 w-full min-w-[36rem] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2">Programme</th>
              <th>Sites</th>
              <th>Average progress</th>
              <th>Budget</th>
            </tr>
          </thead>
          <tbody>
            {programmes.map(([name]) => {
              const rows = sites.filter((site) => (site.programme || "Other (programme not confirmed)") === name);
              return (
                <tr key={name} className="border-t border-border">
                  <td className="py-2 pr-2">{name}</td>
                  <td>{rows.length}</td>
                  <td>{average(rows)}</td>
                  <td>{budgetOf(rows)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
    </Card>
  );
}

function CountCard({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <Card className="p-4">
      <h2 className="font-semibold text-navy">{title}</h2>
      <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto text-sm">
        {rows.map(([name, count]) => (
          <li key={name} className="flex justify-between gap-3">
            <span>{name}</span>
            <span className="font-medium text-navy">{count}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
