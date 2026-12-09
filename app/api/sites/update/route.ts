import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { addSiteUpdate, getSite } from "@/lib/site-queries";

function textOf(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim().slice(0, 8000) : "";
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const form = await request.formData();
  const id = textOf(form.get("id")).slice(0, 40);
  const site = id ? await getSite(id) : undefined;
  if (!site) return NextResponse.redirect(new URL("/sites", request.url), 303);
  const file = [form.get("photo"), form.get("photoCamera")].find((entry) => entry instanceof File && entry.size > 0);
  let photo: { name: string; bytes: Uint8Array; caption: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith("image/") || file.size > 2_000_000) {
      return NextResponse.redirect(new URL(`/sites/${id}?error=photo`, request.url), 303);
    }
    photo = { name: file.name.slice(0, 120) || "photo.jpg", bytes: new Uint8Array(await file.arrayBuffer()), caption: textOf(form.get("caption")) };
  }
  await addSiteUpdate({
    siteId: id,
    progress: textOf(form.get("progress")).slice(0, 20),
    latestUpdate: textOf(form.get("latestUpdate")),
    nextStep: textOf(form.get("nextStep")),
    risk: textOf(form.get("risk")),
    rag: textOf(form.get("rag")).slice(0, 20),
    stage: textOf(form.get("stage")).slice(0, 40),
    status: textOf(form.get("status")).slice(0, 80) || site.status,
    authorId: user.id,
    source: "form",
    photo,
  });
  return NextResponse.redirect(new URL(`/sites/${id}?notice=site-updated`, request.url), 303);
}
