import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { crossSiteWrite } from "@/lib/partner-auth";
import { addPartnerAccount, addPartnerWeek, setPartnerActive, setPartnerPassword } from "@/lib/partner-queries";

export async function POST(request: Request) {
  if (crossSiteWrite(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await getOptionalUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  try {
    if (intent === "password") await setPartnerPassword(String(form.get("id") ?? ""), String(form.get("password") ?? ""));
    else if (intent === "active") await setPartnerActive(String(form.get("id") ?? ""), form.get("active") === "yes");
    else if (intent === "week") await addPartnerWeek(String(form.get("ending") ?? ""), form.get("biweekly") === "yes");
    else if (intent === "partner") {
      await addPartnerAccount({
        name: String(form.get("name") ?? ""),
        username: String(form.get("username") ?? ""),
        project: String(form.get("project") ?? ""),
        province: String(form.get("province") ?? ""),
        focal: String(form.get("focal") ?? ""),
        password: String(form.get("password") ?? ""),
      });
    } else return NextResponse.json({ error: "rejected" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "rejected" }, { status: 400 });
  }
  const back = intent === "week" ? "/partners" : "/partners/accounts";
  return NextResponse.redirect(new URL(`${back}?notice=saved`, request.url), 303);
}
