import { NextResponse } from "next/server";
import { crossSiteWrite, getOptionalPartner, partnerWriteStatus } from "@/lib/partner-auth";
import { savePartnerUpdate } from "@/lib/partner-queries";

export async function POST(request: Request) {
  if (crossSiteWrite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const partner = await getOptionalPartner();
  const denied = partnerWriteStatus(partner?.id ?? null, partner?.id ?? "");
  if (!partner || denied !== 200) return NextResponse.json({ error: "unauthorized" }, { status: denied === 200 ? 401 : denied });
  const form = await request.formData();
  const week = String(form.get("week") ?? "");
  try {
    await savePartnerUpdate(partner.id, {
      activityId: String(form.get("activityId") ?? ""),
      weekEnding: week,
      updates: String(form.get("updates") ?? ""),
      plan: String(form.get("plan") ?? ""),
      issues: String(form.get("issues") ?? ""),
      discussion: String(form.get("discussion") ?? ""),
      addToLog: form.get("addToLog") === "yes",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "forbidden" ? 403 : 400;
    return NextResponse.json({ error: message || "rejected" }, { status });
  }
  return NextResponse.redirect(new URL(`/partner?week=${encodeURIComponent(week)}&notice=saved`, request.url), 303);
}
