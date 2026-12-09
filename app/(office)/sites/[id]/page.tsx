import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/dates";
import { getProject } from "@/lib/queries";
import { getSite, listSitePhotoMeta, listSiteUpdates } from "@/lib/site-queries";
import { RAGS, SITE_STAGES } from "@/lib/tracker";
import { one } from "@/lib/utils";

export const metadata = { title: "Site" };

export default function SitePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading the site…</p>}>
      <SiteDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SiteDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const site = await getSite(id);
  if (!site) notFound();
  const [updates, photos, project] = await Promise.all([
    listSiteUpdates(id),
    listSitePhotoMeta(id),
    site.projectId ? getProject(site.projectId) : Promise.resolve(undefined),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <Link href="/sites" className="text-sm font-medium text-primary">All sites</Link>
        <h1 className="mt-2 text-2xl font-semibold text-navy">{site.activity}</h1>
        <p className="text-sm text-muted-foreground">
          {site.id} · {site.programme || "Programme not set"} · {[site.villages, site.district, site.province].filter(Boolean).join(", ")}
        </p>
        {project ? <p className="mt-1 text-sm">Part of {project.shortName}</p> : null}
        <a className="mt-2 inline-block text-sm font-medium text-primary" href={`https://www.openstreetmap.org/directions?to=${site.lat}%2C${site.lng}`} target="_blank" rel="noopener">
          Directions
        </a>
      </div>
      <Banner notice={one(query.notice)} error={one(query.error)} />
      <Card className="grid gap-2 p-4 text-sm sm:grid-cols-2">
        <p><span className="text-muted-foreground">Sector · </span>{site.sector || "—"}</p>
        <p><span className="text-muted-foreground">Status · </span>{site.status || "—"}</p>
        <p><span className="text-muted-foreground">Stage · </span>{site.stage || "—"}</p>
        <p><span className="text-muted-foreground">Partner · </span>{site.partner || "—"}</p>
        <p><span className="text-muted-foreground">Contract · </span>{site.contractRef || "—"}</p>
        <p><span className="text-muted-foreground">Donor · </span>{site.donor || "—"}</p>
        <p><span className="text-muted-foreground">Progress · </span>{site.progress || "Not entered"}</p>
        <p><span className="text-muted-foreground">Budget · </span>{site.budget || "Not entered"}</p>
        <p className="sm:col-span-2"><span className="text-muted-foreground">Latest update · </span>{site.latestUpdate || "Not entered"}</p>
        <p className="sm:col-span-2"><span className="text-muted-foreground">Next step · </span>{site.nextStep || "Not entered"}</p>
        <p className="sm:col-span-2"><span className="text-muted-foreground">Risk · </span>{site.risk || "Not entered"}</p>
        {site.dataNote ? <p className="sm:col-span-2 text-muted-foreground">{site.dataNote}</p> : null}
      </Card>
      {photos.length ? (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((photo) => (
            <figure key={photo.id}>
              <img src={`/api/sites/photo/${photo.id}`} alt={photo.caption || photo.name} className="h-28 w-full rounded border border-border object-cover" />
              {photo.caption ? <figcaption className="mt-1 text-xs text-muted-foreground">{photo.caption}</figcaption> : null}
            </figure>
          ))}
        </div>
      ) : null}
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Add an update</h2>
        <form action="/api/sites/update" method="post" encType="multipart/form-data" className="mt-3 space-y-3">
          <input type="hidden" name="id" value={site.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Progress %</span>
              <input className={fieldClass} name="progress" defaultValue={site.progress} placeholder="Leave blank if unknown" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">RAG</span>
              <select className={fieldClass} name="rag" defaultValue={site.rag}>
                <option value="">Not set</option>
                {RAGS.map((rag) => <option key={rag}>{rag}</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Contract / MoU stage</span>
              <select className={fieldClass} name="stage" defaultValue={site.stage}>
                <option value="">Not set</option>
                {SITE_STAGES.map((stage) => <option key={stage}>{stage}</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Status</span>
              <input className={fieldClass} name="status" defaultValue={site.status} />
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Latest update</span>
            <Textarea name="latestUpdate" defaultValue={site.latestUpdate} rows={4} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Next step</span>
            <Textarea name="nextStep" defaultValue={site.nextStep} rows={3} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Risk / issue</span>
            <Textarea name="risk" defaultValue={site.risk} rows={3} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Photo</span>
            <span className="flex flex-col gap-2">
              <span>Choose a photo<input type="file" name="photo" accept="image/*" className="mt-1 block text-sm" /></span>
              <span>Take a photo<input type="file" name="photoCamera" accept="image/*" capture="environment" className="mt-1 block text-sm" /></span>
            </span>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Photo caption</span>
            <input className={fieldClass} name="caption" />
          </label>
          <Button type="submit">Save update</Button>
        </form>
      </Card>
      <Card className="p-4">
        <h2 className="font-semibold text-navy">History</h2>
        {updates.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No updates yet.</p> : (
          <ol className="mt-3 space-y-3">
            {updates.map((update) => (
              <li key={update.id} className="border-t border-border pt-2 text-sm">
                <p className="text-xs text-muted-foreground">{formatDate(update.createdAt.slice(0, 10))} · {update.authorName || "Staff"} · {update.source}</p>
                <p className="mt-1">{update.latestUpdate || "No narrative"}</p>
                <p className="text-muted-foreground">{[update.progress && `${update.progress} progress`, update.stage, update.rag && `RAG ${update.rag}`].filter(Boolean).join(" · ")}</p>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
