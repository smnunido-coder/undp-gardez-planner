import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getPartner } from "@/lib/partner-queries";
import type { PartnerAccount } from "@/lib/partner-types";

const COOKIE = "gardez_partner";
const MAX_AGE_SECONDS = 60 * 24 * 60 * 60;

type PartnerSession = { partnerId: string; exp: number; v: number };

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error("Set SESSION_SECRET before running the planner in production.");
  return "gardez-dev-session-secret-change-me";
}

function cookieBase() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export function partnerSessionCookie(partnerId: string, sessionVersion: number) {
  const body = Buffer.from(
    JSON.stringify({ partnerId, exp: Date.now() + MAX_AGE_SECONDS * 1000, v: sessionVersion } satisfies PartnerSession),
    "utf8",
  ).toString("base64url");
  const signature = createHmac("sha256", secret()).update(body).digest("base64url");
  return {
    name: COOKIE,
    value: `${body}.${signature}`,
    options: { ...cookieBase(), maxAge: MAX_AGE_SECONDS },
  };
}

function readToken(token: string, now: number): PartnerSession | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PartnerSession;
    if (!parsed.partnerId || typeof parsed.exp !== "number" || parsed.exp < now || typeof parsed.v !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function crossSiteWrite(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  return Boolean(site && site !== "same-origin" && site !== "none");
}

/** A partner session may only touch this partner's records. */
export function partnerMayAccess(actorPartnerId: string, recordPartnerId: string): boolean {
  return actorPartnerId === recordPartnerId;
}

export function partnerWriteStatus(actorPartnerId: string | null, recordPartnerId: string): 401 | 403 | 200 {
  if (!actorPartnerId) return 401;
  if (!partnerMayAccess(actorPartnerId, recordPartnerId)) return 403;
  return 200;
}

export async function getOptionalPartner(): Promise<PartnerAccount | null> {
  await connection();
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const session = readToken(token, Date.now());
  if (!session) return null;
  const partner = await getPartner(session.partnerId);
  if (!partner || !partner.active || partner.sessionVersion !== session.v) return null;
  return partner;
}

export async function requirePartner(): Promise<PartnerAccount> {
  const partner = await getOptionalPartner();
  if (!partner) redirect("/partners/login");
  return partner;
}
