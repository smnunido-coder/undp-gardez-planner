import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { getOptionalPartner } from "@/lib/partner-auth";
import { one } from "@/lib/utils";

export const metadata = { title: "Partner sign in" };

export default function PartnerLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm">Loading sign-in…</p>}>
      <Form searchParams={searchParams} />
    </Suspense>
  );
}

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const partner = await getOptionalPartner();
  if (partner) redirect("/partner");
  const params = await searchParams;
  const error = one(params.error);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <p className="text-sm font-medium text-primary">UNDP South-East</p>
      <h1 className="mt-1 text-3xl font-semibold text-navy">Partner weekly update</h1>
      <p className="mt-2 text-sm text-muted-foreground">Sign in with the username UNDP gave your organisation.</p>
      <Card className="mt-6 p-4">
        <form action="/api/partner-login" method="post" className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Username</span>
            <input className={fieldClass} name="username" autoComplete="username" required />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Password</span>
            <input className={fieldClass} name="password" type="password" autoComplete="current-password" required />
          </label>
          {error ? <p className="text-sm text-red-700">That username or password was not accepted.</p> : null}
          <Button type="submit" className="w-full">Sign in</Button>
        </form>
      </Card>
      <Link href="/login" className="mt-4 text-sm font-medium text-primary">UNDP staff sign in</Link>
    </main>
  );
}
