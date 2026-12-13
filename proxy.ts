import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PARTNER_API = ["/api/partner-login", "/api/partner-logout", "/api/partners/workspace", "/api/partners/activities", "/api/partners/updates"];

export function partnerBlockedFromInternalApi(path: string, hasPartner: boolean, hasStaff: boolean): boolean {
  if (!path.startsWith("/api/")) return false;
  if (PARTNER_API.includes(path)) return false;
  return hasPartner && !hasStaff;
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const partner = request.cookies.get("gardez_partner")?.value;
  const staff = request.cookies.get("gardez_session")?.value;
  if (partnerBlockedFromInternalApi(path, Boolean(partner), Boolean(staff))) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*"] };
