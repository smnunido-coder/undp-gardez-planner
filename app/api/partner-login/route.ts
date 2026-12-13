import { NextResponse } from "next/server";
import { crossSiteWrite, partnerSessionCookie } from "@/lib/partner-auth";
import { checkPartnerPassword } from "@/lib/partner-queries";

export async function POST(request: Request) {
  if (crossSiteWrite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const form = await request.formData();
  const partner = await checkPartnerPassword(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
  if (!partner) return NextResponse.redirect(new URL("/partners/login?error=password", request.url), 303);
  const cookie = partnerSessionCookie(partner.id, partner.sessionVersion);
  const response = NextResponse.redirect(new URL("/partner", request.url), 303);
  response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}
