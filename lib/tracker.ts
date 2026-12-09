import sitesJson from "@/data/seed/sites.json";
import { sitePoint } from "@/lib/districts";

export const SITE_STAGES = [
  "Planned",
  "Under procurement",
  "Awarded",
  "MoU pending",
  "MoU signed",
  "Ongoing",
  "Completed",
  "On hold",
] as const;

export const RAGS = ["Green", "Amber", "Red"] as const;

export const EXTRA_PROGRAMMES = [
  { name: "TRAC II", donor: "", note: "Paktia WASH solarization" },
  { name: "JICA Phase I", donor: "JICA", note: "HARAKAT, Logar" },
  { name: "JSB 2023", donor: "", note: "RNCC, Bolol, Paktika" },
] as const;

export type TrackerRow = {
  ID: string;
  Activity: string;
  Sector: string;
  "Project/Programme": string;
  Donor: string;
  "Implementing Partner": string;
  "Contract/Grant No.": string;
  Province: string;
  District: string;
  "Target villages / Site": string;
  Units: string;
  Status: string;
  "Start date": string;
  "End date": string;
  "Progress %": string;
  "Budget (USD)": string;
  "Latest update": string;
  "Update date": string;
  "Latest photo (link)": string;
  "Photo date": string;
  "Photo caption": string;
  "Next step": string;
  "Risk / Issue": string;
  RAG: string;
  "Focal person": string;
  "Data note": string;
};

export const TRACKER_ROWS = sitesJson as TrackerRow[];

export type SiteInput = {
  id: string;
  activity: string;
  sector: string;
  programme: string;
  donor: string;
  partner: string;
  contractRef: string;
  province: string;
  district: string;
  villages: string;
  units: string;
  status: string;
  stage: string;
  startDate: string | null;
  endDate: string | null;
  progress: string;
  budget: string;
  latestUpdate: string;
  updateDate: string | null;
  nextStep: string;
  risk: string;
  rag: string;
  focal: string;
  dataNote: string;
  projectId: string | null;
  lat: number;
  lng: number;
};

export type SiteSymbol = "infrastructure" | "livelihood" | "solar";

/** Productive assets such as greenhouses, dryers, cold stores, and processing centres count as livelihood. */
export function siteSymbol(activity: string, sector: string): SiteSymbol {
  const text = `${activity} ${sector}`.toLowerCase();
  if (/greenhouse|solar dryer|cold storage|process(?:ing)? cent(?:re|er)|agro-?process/.test(text)) return "livelihood";
  if (sector.trim().toLowerCase() === "livelihood") return "livelihood";
  if (text.includes("solar") || sector.toLowerCase().includes("renewable")) return "solar";
  return "infrastructure";
}

export function stageFromStatus(status: string): string {
  const value = status.trim().toLowerCase();
  if (value === "ongoing") return "Ongoing";
  if (value === "planned") return "Planned";
  if (value === "under procurement") return "Under procurement";
  return "";
}

export function toSiteInput(row: TrackerRow, indexInDistrict: number, projectId: string | null): SiteInput {
  const point = sitePoint(row.Province, row.District, indexInDistrict);
  const date = (value: string) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);
  return {
    id: row.ID.trim(),
    activity: row.Activity.trim(),
    sector: row.Sector.trim(),
    programme: row["Project/Programme"].trim(),
    donor: row.Donor.trim(),
    partner: row["Implementing Partner"].trim(),
    contractRef: row["Contract/Grant No."].trim(),
    province: row.Province.trim(),
    district: row.District.trim(),
    villages: row["Target villages / Site"].trim(),
    units: row.Units.trim(),
    status: row.Status.trim(),
    stage: stageFromStatus(row.Status),
    startDate: date(row["Start date"]),
    endDate: date(row["End date"]),
    progress: row["Progress %"].trim(),
    budget: row["Budget (USD)"].trim(),
    latestUpdate: row["Latest update"].trim(),
    updateDate: date(row["Update date"]),
    nextStep: row["Next step"].trim(),
    risk: row["Risk / Issue"].trim(),
    rag: row.RAG.trim(),
    focal: row["Focal person"].trim(),
    dataNote: row["Data note"].trim(),
    projectId,
    lat: point.lat,
    lng: point.lng,
  };
}

export function linkProjectId(contractRef: string, projects: { id: string; ref: string }[]): string | null {
  const key = contractRef.trim().toLowerCase();
  if (!key) return null;
  return projects.find((project) => project.ref.trim().toLowerCase() === key)?.id ?? null;
}

export function prepareTrackerRows(rows: TrackerRow[], projects: { id: string; ref: string }[]): SiteInput[] {
  const seen = new Map<string, number>();
  return rows
    .filter((row) => row.ID.trim())
    .map((row) => {
      const bucket = `${row.Province}|${row.District}`;
      const index = seen.get(bucket) ?? 0;
      seen.set(bucket, index + 1);
      return toSiteInput(row, index, linkProjectId(row["Contract/Grant No."] ?? "", projects));
    });
}

type SqlStatement = { sql: string; args: (string | number | null)[] };

const UPSERT = `INSERT INTO sites (
  id, activity, sector, programme, donor, partner, contract_ref, province, district, villages, units,
  status, stage, start_date, end_date, progress, budget, latest_update, update_date, next_step, risk, rag,
  focal, data_note, project_id, lat, lng, active, created_at, updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  activity = excluded.activity,
  sector = excluded.sector,
  programme = excluded.programme,
  donor = excluded.donor,
  partner = excluded.partner,
  contract_ref = excluded.contract_ref,
  province = excluded.province,
  district = excluded.district,
  villages = excluded.villages,
  units = excluded.units,
  status = excluded.status,
  start_date = excluded.start_date,
  end_date = excluded.end_date,
  budget = CASE WHEN excluded.budget <> '' THEN excluded.budget ELSE sites.budget END,
  progress = CASE WHEN excluded.progress <> '' THEN excluded.progress ELSE sites.progress END,
  latest_update = CASE WHEN excluded.latest_update <> '' THEN excluded.latest_update ELSE sites.latest_update END,
  update_date = CASE WHEN excluded.update_date IS NOT NULL THEN excluded.update_date ELSE sites.update_date END,
  next_step = CASE WHEN excluded.next_step <> '' THEN excluded.next_step ELSE sites.next_step END,
  risk = CASE WHEN excluded.risk <> '' THEN excluded.risk ELSE sites.risk END,
  rag = CASE WHEN excluded.rag <> '' THEN excluded.rag ELSE sites.rag END,
  stage = CASE WHEN excluded.stage <> '' THEN excluded.stage ELSE sites.stage END,
  focal = excluded.focal,
  data_note = excluded.data_note,
  project_id = excluded.project_id,
  lat = excluded.lat,
  lng = excluded.lng,
  updated_at = excluded.updated_at`;

export function siteUpsertStatements(rows: SiteInput[], now: string): SqlStatement[] {
  return rows.map((site) => ({
    sql: UPSERT,
    args: [
      site.id,
      site.activity,
      site.sector,
      site.programme,
      site.donor,
      site.partner,
      site.contractRef,
      site.province,
      site.district,
      site.villages,
      site.units,
      site.status,
      site.stage,
      site.startDate,
      site.endDate,
      site.progress,
      site.budget,
      site.latestUpdate,
      site.updateDate,
      site.nextStep,
      site.risk,
      site.rag,
      site.focal,
      site.dataNote,
      site.projectId,
      site.lat,
      site.lng,
      now,
      now,
    ],
  }));
}

export function programmeStatements(names: { name: string; donor: string; note: string }[], now: string): SqlStatement[] {
  return names
    .filter((item) => item.name.trim())
    .map((item) => ({
      sql: `INSERT OR IGNORE INTO programmes (name, donor, note, active, created_at) VALUES (?, ?, ?, 1, ?)`,
      args: [item.name.trim(), item.donor, item.note, now],
    }));
}
