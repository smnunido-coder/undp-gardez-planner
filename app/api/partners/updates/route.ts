import { NextResponse } from "next/server";
import { crossSiteWrite, getOptionalPartner, partnerWriteStatus } from "@/lib/partner-auth";
import { savePartnerActivity, savePartnerUpdate } from "@/lib/partner-queries";

export async function POST(request: Request) {
  if (crossSiteWrite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const partner = await getOptionalPartner();
  const denied = partnerWriteStatus(partner?.id ?? null, partner?.id ?? "");
  if (!partner || denied !== 200) return NextResponse.json({ error: "unauthorized" }, { status: denied === 200 ? 401 : denied });
  const form = await request.formData();
  const week = String(form.get("week") ?? "");
  const ids = [...new Set(form.getAll("activityId").map(String).filter(Boolean))];
  try {
    for (const activityId of ids) {
      const batched = form.has(`updates:${activityId}`) || form.has(`target:${activityId}`);
      const target = String(form.get(`target:${activityId}`) ?? "");
      if (target.trim()) await savePartnerActivity(partner.id, { id: activityId, name: target });
      await savePartnerUpdate(partner.id, {
        activityId,
        weekEnding: week,
        updates: String(form.get(batched ? `updates:${activityId}` : "updates") ?? ""),
        plan: String(form.get(batched ? `plan:${activityId}` : "plan") ?? ""),
        issues: String(form.get(batched ? `issues:${activityId}` : "issues") ?? ""),
        discussion: String(form.get(batched ? `discussion:${activityId}` : "discussion") ?? ""),
        addToLog: form.get(batched ? `addToLog:${activityId}` : "addToLog") === "yes",
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = message === "forbidden" ? 403 : 400;
    return NextResponse.json({ error: message || "rejected" }, { status });
  }
  return NextResponse.redirect(new URL(`/partner?week=${encodeURIComponent(week)}&notice=saved`, request.url), 303);
}
