import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { crossSiteWrite } from "@/lib/partner-auth";
import { addManualIssue, saveIssueFields } from "@/lib/partner-queries";

export async function POST(request: Request) {
  if (crossSiteWrite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await getOptionalUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await request.formData();
  const back = String(form.get("back") ?? "/partners/issues");
  try {
    if (form.get("intent") === "manual") {
      await addManualIssue({
        partnerId: String(form.get("partnerId") ?? ""),
        weekEnding: String(form.get("week") ?? ""),
        activityName: String(form.get("activityName") ?? ""),
        issue: String(form.get("issue") ?? ""),
      });
    } else {
      await saveIssueFields(String(form.get("id") ?? ""), {
        status: String(form.get("status") ?? ""),
        actionBy: String(form.get("actionBy") ?? ""),
        remarks: String(form.get("remarks") ?? ""),
      });
    }
  } catch {
    return NextResponse.json({ error: "rejected" }, { status: 400 });
  }
  return NextResponse.redirect(new URL(back.startsWith("/partners") ? back : "/partners/issues", request.url), 303);
}
