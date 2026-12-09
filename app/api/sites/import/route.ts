import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { upsertTracker } from "@/lib/site-queries";
import { readTrackerSheet } from "@/lib/xlsx-read";
import type { TrackerRow } from "@/lib/tracker";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user.isAdmin) return NextResponse.redirect(new URL("/sites", request.url), 303);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.redirect(new URL("/sites?error=project", request.url), 303);
  const rows = await readTrackerSheet(new Uint8Array(await file.arrayBuffer()));
  await upsertTracker(rows as unknown as TrackerRow[]);
  return NextResponse.redirect(new URL("/sites?notice=site", request.url), 303);
}
