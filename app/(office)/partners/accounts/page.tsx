import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { requireAdmin } from "@/lib/auth";
import { listPartners, listWeeks } from "@/lib/partner-queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Partner accounts" };

export default function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm">Loading partner accounts…</p>}>
      <Accounts searchParams={searchParams} />
    </Suspense>
  );
}

async function Accounts({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const user = await requireAdmin();
  if (!user.isAdmin) redirect("/");
  const params = await searchParams;
  const [partners, weeks] = await Promise.all([listPartners(), listWeeks()]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Partner accounts</h1>
          <p className="text-sm text-muted-foreground">Usernames only. Passwords are stored as hashes.</p>
        </div>
        <Button asChild variant="outline" size="sm"><Link href="/partners">Weekly updates</Link></Button>
      </div>
      {one(params.notice) === "saved" ? <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm">Saved.</p> : null}
      <div className="space-y-3">
        {partners.map((partner) => (
          <Card key={partner.id} className="space-y-3 p-4">
            <div>
              <h2 className="font-semibold text-navy">{partner.name}</h2>
              <p className="text-sm text-muted-foreground">Username {partner.username} · {partner.active ? "Active" : "Disabled"} · {partner.project}</p>
            </div>
            <form action="/api/partners/accounts" method="post" className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="intent" value="password" />
              <input type="hidden" name="id" value={partner.id} />
              <label className="text-sm">
                <span className="mb-1 block font-medium">New password</span>
                <input className={fieldClass} name="password" type="text" autoComplete="off" required />
              </label>
              <Button type="submit" size="sm">Set password</Button>
            </form>
            <form action="/api/partners/accounts" method="post">
              <input type="hidden" name="intent" value="active" />
              <input type="hidden" name="id" value={partner.id} />
              <input type="hidden" name="active" value={partner.active ? "no" : "yes"} />
              <Button type="submit" variant="outline" size="sm">{partner.active ? "Disable sign-in" : "Enable sign-in"}</Button>
            </form>
          </Card>
        ))}
      </div>
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Add a partner</h2>
        <form action="/api/partners/accounts" method="post" className="mt-3 grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="intent" value="partner" />
          <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Name</span><input className={fieldClass} name="name" required /></label>
          <label className="text-sm"><span className="mb-1 block font-medium">Username</span><input className={fieldClass} name="username" required /></label>
          <label className="text-sm"><span className="mb-1 block font-medium">Password</span><input className={fieldClass} name="password" required /></label>
          <label className="text-sm"><span className="mb-1 block font-medium">Project</span><input className={fieldClass} name="project" /></label>
          <label className="text-sm"><span className="mb-1 block font-medium">Province</span><input className={fieldClass} name="province" /></label>
          <label className="text-sm sm:col-span-2"><span className="mb-1 block font-medium">Focal person</span><input className={fieldClass} name="focal" /></label>
          <Button type="submit">Add partner</Button>
        </form>
      </Card>
      <Card className="p-4">
        <h2 className="font-semibold text-navy">Add a week</h2>
        <p className="mt-1 text-sm text-muted-foreground">{weeks.length} weeks are already open, from {weeks[0]?.ending} to {weeks.at(-1)?.ending}.</p>
        <form action="/api/partners/accounts" method="post" className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="intent" value="week" />
          <label className="text-sm">
            <span className="mb-1 block font-medium">Thursday week ending</span>
            <input className={fieldClass} type="date" name="ending" required />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="biweekly" value="yes" className="size-5 accent-primary" />
            Biweekly meeting week
          </label>
          <Button type="submit">Add week</Button>
        </form>
      </Card>
    </div>
  );
}
