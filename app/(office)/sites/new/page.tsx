import Link from "next/link";
import { Suspense } from "react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { saveProgrammeAction, saveSiteAction } from "@/lib/actions";
import { PROVINCES } from "@/lib/labels";
import { listProgrammes } from "@/lib/site-queries";
import { SITE_STAGES } from "@/lib/tracker";
import { one } from "@/lib/utils";

export const metadata = { title: "Add a site" };

export default function NewSitePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <NewSite searchParams={searchParams} />
    </Suspense>
  );
}

async function NewSite({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const programmes = await listProgrammes();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/sites" className="text-sm font-medium text-primary">All sites</Link>
      <h1 className="text-2xl font-semibold text-navy">Add a site or programme</h1>
      <Banner notice={one(params.notice)} error={one(params.error)} />
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Programme</h2>
        <p className="mt-1 text-sm text-muted-foreground">TRAC II, JICA Phase I and JSB 2023 are already on the list. Add another if a new award starts.</p>
        <form action={saveProgrammeAction} className="mt-3 grid gap-3 sm:grid-cols-2">
          <input className={fieldClass} name="name" required placeholder="Programme name" aria-label="Programme name" />
          <input className={fieldClass} name="donor" placeholder="Donor" aria-label="Donor" />
          <input className={`${fieldClass} sm:col-span-2`} name="note" placeholder="Note, e.g. where it works" aria-label="Note" />
          <Button type="submit">Save programme</Button>
        </form>
      </Card>
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Site</h2>
        <form action={saveSiteAction} className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Activity</span>
            <input className={fieldClass} name="activity" required />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Programme</span>
            <input className={fieldClass} name="programme" list="programmes" required />
            <datalist id="programmes">
              {programmes.map((item) => <option key={item.name} value={item.name} />)}
            </datalist>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Sector</span>
            <input className={fieldClass} name="sector" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Province</span>
            <select className={fieldClass} name="province" defaultValue="Paktya">
              {PROVINCES.map((province) => <option key={province}>{province}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">District</span>
            <input className={fieldClass} name="district" />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium">Villages / site</span>
            <input className={fieldClass} name="villages" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Partner</span>
            <input className={fieldClass} name="partner" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Donor</span>
            <input className={fieldClass} name="donor" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Contract / grant no.</span>
            <input className={fieldClass} name="contractRef" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Status</span>
            <input className={fieldClass} name="status" defaultValue="Planned" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Stage</span>
            <select className={fieldClass} name="stage" defaultValue="Planned">
              <option value="">Not set</option>
              {SITE_STAGES.map((stage) => <option key={stage}>{stage}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Focal person</span>
            <input className={fieldClass} name="focal" />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit">Save site</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
