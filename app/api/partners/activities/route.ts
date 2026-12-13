import { NextResponse } from "next/server";
import { crossSiteWrite, getOptionalPartner } from "@/lib/partner-auth";
import { savePartnerActivity } from "@/lib/partner-queries";

export async function POST(request: Request) {
  if (crossSiteWrite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const partner = await getOptionalPartner();
  if (!partner) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await request.formData();
  const week = String(form.get("week") ?? "");
  try {
    await savePartnerActivity(partner.id, { id: String(form.get("id") ?? "") || undefined, name: String(form.get("name") ?? "") });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return NextResponse.json({ error: message || "rejected" }, { status: message === "forbidden" ? 403 : 400 });
  }
  const next = week ? `/partner?week=${encodeURIComponent(week)}&notice=saved` : "/partner?notice=saved";
  return NextResponse.redirect(new URL(next, request.url), 303);
}
