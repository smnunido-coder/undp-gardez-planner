import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getOptionalUser } from "@/lib/auth";
import { getOptionalPartner } from "@/lib/partner-auth";
import { ERRORS } from "@/lib/messages";
import { matchStaff } from "@/lib/names";
import { listStaff } from "@/lib/queries";
import { one } from "@/lib/utils";

export const metadata = { title: "Sign in" };
export const instant = false;

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Loading sign-in…</p>}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const user = await getOptionalUser();
  if (user) redirect("/");
  const partner = await getOptionalPartner();
  if (partner) redirect("/partner");
  const params = await searchParams;
  const error = one(params.error);
  const partnerError = one(params.partnerError);
  const choose = one(params.choose);
  const draft = one(params.name) || choose;
  const message = ERRORS[error];
  const matches = choose ? matchStaff(await listStaff(), choose) : [];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col justify-center px-4 py-10">
      <p className="text-sm font-medium text-primary">UNDP South-East · Gardez</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy">Sign in</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
      <Card className="p-4">
        <h2 className="text-lg font-semibold text-navy">UNDP staff</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">Last name and password. Ahmadi and Samoon sign in with those last names.</p>
        {message ? (
          <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">
            {message}
          </p>
        ) : null}
        {matches.length > 1 ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">More than one colleague uses that last name. Choose yours.</p>
            <form action="/api/login" method="post" className="space-y-3">
              <input type="hidden" name="lastName" value={choose} />
              {matches.map((person) => (
                <label key={person.id} className="flex items-start gap-2 rounded-md border border-border px-3 py-3">
                  <input type="radio" name="staffId" value={person.id} required className="mt-1 size-4 accent-primary" />
                  <span>
                    <span className="block font-medium">{person.fullName}</span>
                    {person.role ? <span className="block text-sm text-muted-foreground">{person.role}</span> : null}
                  </span>
                </label>
              ))}
              <div className="space-y-1.5">
                <Label htmlFor="choose-password">Password</Label>
                <Input
                  id="choose-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </div>
              <Button type="submit" size="lg" className="w-full">
                Continue
              </Button>
            </form>
          </div>
        ) : (
          <form action="/api/login" method="post" className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last name</Label>
              <Input
                id="lastName"
                name="lastName"
                defaultValue={draft}
                autoFocus
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="username"
                placeholder="Durani"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
              />
            </div>
            <Button type="submit" size="lg" className="w-full">
              Continue
            </Button>
          </form>
        )}
      </Card>
      <Card className="p-4">
        <h2 className="text-lg font-semibold text-navy">Partner</h2>
        <p className="mt-1 text-sm text-muted-foreground">Username and password from UNDP for your organisation.</p>
        <form action="/api/partner-login" method="post" className="mt-4 space-y-4">
          {partnerError ? (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">
              That username or password was not accepted.
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="username">Username</Label>
            <Input id="username" name="username" autoComplete="username" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="partner-password">Password</Label>
            <Input id="partner-password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <Button type="submit" size="lg" className="w-full">
            Sign in
          </Button>
        </form>
      </Card>
      </div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Samoon sets each password and can change it. Changing a password signs that person out of other phones. This phone remembers you for 60 days.
      </p>
    </main>
  );
}
