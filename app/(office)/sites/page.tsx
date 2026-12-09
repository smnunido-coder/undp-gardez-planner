import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { statusClass } from "@/lib/labels";
import { getCurrentUser } from "@/lib/auth";
import { listProgrammes, listSites } from "@/lib/site-queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Sites" };

export default function SitesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading sites…</p>}>
      <Sites searchParams={searchParams} />
    </Suspense>
  );
}

async function Sites({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const [sites, programmes] = await Promise.all([listSites(), listProgrammes()]);
  const programme = one(params.programme);
  const province = one(params.province);
  const status = one(params.status);
  const rag = one(params.rag);
  const q = one(params.q).toLowerCase();
  const filtered = sites.filter((site) => {
    if (programme && site.programme !== programme) return false;
    if (province && site.province !== province) return false;
    if (status && site.status !== status) return false;
    if (rag && site.rag !== rag) return false;
    if (q && !`${site.id} ${site.activity} ${site.district} ${site.villages} ${site.partner}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const query = new URLSearchParams();
  if (programme) query.set("programme", programme);
  if (province) query.set("province", province);
  if (status) query.set("status", status);
  if (rag) query.set("rag", rag);
  const provinces = [...new Set(sites.map((site) => site.province).filter(Boolean))].sort();
  const statuses = [...new Set(sites.map((site) => site.status).filter(Boolean))].sort();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Sites</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} of {sites.length} activities from the SER tracker.</p>
        </div>
        <div className="flex gap-3 text-sm font-medium">
          <Link href="/sites/new" className="text-primary">Add a site</Link>
          <Link href={`/api/sites/export?${query.toString()}`} className="text-primary">Download Excel</Link>
        </div>
      </div>
      <Card className="p-3">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input className={fieldClass} name="q" defaultValue={one(params.q)} placeholder="Search" aria-label="Search sites" />
          <select className={fieldClass} name="programme" defaultValue={programme} aria-label="Programme">
            <option value="">All programmes</option>
            {programmes.map((item) => (
              <option key={item.name}>{item.name}</option>
            ))}
          </select>
          <select className={fieldClass} name="province" defaultValue={province} aria-label="Province">
            <option value="">All provinces</option>
            {provinces.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select className={fieldClass} name="status" defaultValue={status} aria-label="Status">
            <option value="">All statuses</option>
            {statuses.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select className={fieldClass} name="rag" defaultValue={rag} aria-label="RAG">
            <option value="">All RAG</option>
            <option>Green</option>
            <option>Amber</option>
            <option>Red</option>
          </select>
          <Button type="submit">Filter</Button>
        </form>
      </Card>
      {user.isAdmin ? (
        <Card className="p-4">
          <h2 className="font-semibold text-navy">Replace tracker rows from Excel</h2>
          <p className="mt-1 text-sm text-muted-foreground">Upload the Tracker workbook. Rows match on ID. Empty progress and update cells keep what staff already saved.</p>
          <form action="/api/sites/import" method="post" encType="multipart/form-data" className="mt-3 flex flex-wrap items-center gap-3">
            <input type="file" name="file" accept=".xlsx" required className="text-sm" />
            <Button type="submit">Import</Button>
          </form>
        </Card>
      ) : null}
      <div className="space-y-2">
        {filtered.slice(0, 80).map((site) => (
          <Card key={site.id} className="p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{site.id} · {site.programme || "Programme not set"} · {site.district}, {site.province}</p>
                <Link href={`/sites/${site.id}`} className="font-semibold text-navy hover:underline">{site.activity}</Link>
                <p className="text-sm text-muted-foreground">{[site.villages, site.partner, site.contractRef].filter(Boolean).join(" · ")}</p>
              </div>
              <Badge className={statusClass(site.status)}>{site.status || "No status"}</Badge>
            </div>
          </Card>
        ))}
        {filtered.length > 80 ? <p className="text-sm text-muted-foreground">Showing the first 80. Filter to narrow the list.</p> : null}
      </div>
    </div>
  );
}
