import type { Site } from "@/lib/types";

const SHORT: Record<string, string> = {
  "REVIVE II": "REVIVE II",
  "STFA REEP": "REEP",
  "JICA WE-ACT-II / ABADEI": "JICA Phase II",
  SESEHA: "SESEHA",
  "ABADEI-II": "ABADEI-II",
  "TRAC II": "TRAC II",
  "JICA Phase I": "JICA Phase I",
  "JSB 2023": "JSB 2023",
};

function label(programme: string): string {
  if (!programme) return "Other";
  return SHORT[programme] ?? programme;
}

function countLine(sites: Site[]): string {
  const counts = new Map<string, number>();
  for (const site of sites) {
    const key = site.status || "unspecified status";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([status, count]) => `${count} ${status.toLowerCase()}`).join(", ");
}

function placeLine(sites: Site[]): string {
  const byProvince = new Map<string, Set<string>>();
  for (const site of sites) {
    if (!site.province) continue;
    const set = byProvince.get(site.province) ?? new Set<string>();
    if (site.district) set.add(site.district);
    byProvince.set(site.province, set);
  }
  return [...byProvince.entries()]
    .map(([province, districts]) => `${province}${districts.size ? ` (${[...districts].slice(0, 4).join(", ")})` : ""}`)
    .join("; ");
}

function progressLine(sites: Site[]): string {
  const recorded = sites.filter((site) => site.progress.trim());
  if (!recorded.length) return "";
  const grouped = new Map<string, number>();
  for (const site of recorded) grouped.set(site.progress.trim(), (grouped.get(site.progress.trim()) ?? 0) + 1);
  const top = [...grouped.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!top) return "";
  return `${top[1]} of ${sites.length} have progress recorded${top[1] > 1 ? `, including ${top[1]} at ${top[0]}` : ` at ${top[0]}`}.`;
}

function filledLine(sites: Site[], pick: (site: Site) => string): string {
  const notes = [...new Set(sites.map(pick).map((value) => value.trim()).filter(Boolean))];
  return notes[0] ?? "";
}

export function keyUpdateParagraph(programme: string, sites: Site[]): string {
  if (!sites.length) return `${label(programme)} – No sites are recorded yet.`;
  const sentences = [
    `${countLine(sites)} across ${placeLine(sites) || "the South-East"}.`,
    progressLine(sites),
    filledLine(sites, (site) => site.nextStep),
    filledLine(sites, (site) => site.risk) ? `Risk: ${filledLine(sites, (site) => site.risk)}` : "",
  ].filter(Boolean);
  return `${label(programme)} – ${sentences.join(" ")}`;
}

export function keyUpdates(sites: Site[]): { programme: string; text: string }[] {
  const groups = new Map<string, Site[]>();
  for (const site of sites) {
    const key = site.programme || "";
    const list = groups.get(key) ?? [];
    list.push(site);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([programme, rows]) => ({ programme: programme || "Other (programme not confirmed)", text: keyUpdateParagraph(programme, rows) }));
}
