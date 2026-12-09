import { all, get, run, transaction } from "@/lib/db";
import { prepareTrackerRows, programmeStatements, siteUpsertStatements, type TrackerRow } from "@/lib/tracker";
import type { Programme, Site, SiteUpdate } from "@/lib/types";

type SqlRow = Record<string, unknown>;

function text(value: unknown): string {
  if (value == null) return "";
  return String(value);
}

function flag(value: unknown): boolean {
  return Number(value) === 1;
}

export function mapSite(row: SqlRow): Site {
  return {
    id: text(row.id),
    activity: text(row.activity),
    sector: text(row.sector),
    programme: text(row.programme),
    donor: text(row.donor),
    partner: text(row.partner),
    contractRef: text(row.contract_ref),
    province: text(row.province),
    district: text(row.district),
    villages: text(row.villages),
    units: text(row.units),
    status: text(row.status),
    stage: text(row.stage),
    startDate: row.start_date ? text(row.start_date) : null,
    endDate: row.end_date ? text(row.end_date) : null,
    progress: text(row.progress),
    budget: text(row.budget),
    latestUpdate: text(row.latest_update),
    updateDate: row.update_date ? text(row.update_date) : null,
    nextStep: text(row.next_step),
    risk: text(row.risk),
    rag: text(row.rag),
    focal: text(row.focal),
    dataNote: text(row.data_note),
    projectId: row.project_id ? text(row.project_id) : null,
    lat: Number(row.lat ?? 0),
    lng: Number(row.lng ?? 0),
    active: flag(row.active),
  };
}

export async function listSites(): Promise<Site[]> {
  const rows = await all<SqlRow>("SELECT * FROM sites ORDER BY programme, province, district, id");
  return rows.map(mapSite);
}

export async function getSite(id: string): Promise<Site | undefined> {
  const row = await get<SqlRow>("SELECT * FROM sites WHERE id = ?", [id]);
  return row ? mapSite(row) : undefined;
}

export async function listProgrammes(): Promise<Programme[]> {
  const rows = await all<SqlRow>("SELECT * FROM programmes ORDER BY name COLLATE NOCASE");
  return rows.map((row) => ({
    name: text(row.name),
    donor: text(row.donor),
    note: text(row.note),
    active: flag(row.active),
  }));
}

export async function saveProgramme(input: { name: string; donor: string; note: string }): Promise<void> {
  await run(
    `INSERT INTO programmes (name, donor, note, active, created_at) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(name) DO UPDATE SET donor = excluded.donor, note = excluded.note, active = 1`,
    [input.name, input.donor, input.note, new Date().toISOString()],
  );
}

export async function listSiteUpdates(siteId: string): Promise<SiteUpdate[]> {
  const rows = await all<SqlRow>(
    `SELECT u.*, s.full_name FROM site_updates u
     LEFT JOIN staff s ON s.id = u.author_id
     WHERE u.site_id = ? ORDER BY u.created_at DESC`,
    [siteId],
  );
  return rows.map((row) => ({
    id: text(row.id),
    siteId: text(row.site_id),
    progress: text(row.progress),
    latestUpdate: text(row.latest_update),
    nextStep: text(row.next_step),
    risk: text(row.risk),
    rag: text(row.rag),
    stage: text(row.stage),
    status: text(row.status),
    authorId: row.author_id ? text(row.author_id) : null,
    authorName: text(row.full_name),
    source: text(row.source),
    createdAt: text(row.created_at),
  }));
}

export async function listSitePhotoMeta(siteId: string): Promise<{ id: string; name: string; caption: string; createdAt: string }[]> {
  const rows = await all<SqlRow>(
    "SELECT id, name, caption, created_at FROM site_photos WHERE site_id = ? ORDER BY created_at DESC",
    [siteId],
  );
  return rows.map((row) => ({
    id: text(row.id),
    name: text(row.name),
    caption: text(row.caption),
    createdAt: text(row.created_at),
  }));
}

export async function getSitePhoto(id: string): Promise<{ mime: string; bytes: Uint8Array } | undefined> {
  const row = await get<SqlRow>("SELECT mime, bytes FROM site_photos WHERE id = ?", [id]);
  if (!row) return undefined;
  const bytes = row.bytes instanceof Uint8Array ? row.bytes : new Uint8Array();
  return { mime: text(row.mime) || "image/jpeg", bytes };
}

export async function addSiteUpdate(input: {
  siteId: string;
  progress: string;
  latestUpdate: string;
  nextStep: string;
  risk: string;
  rag: string;
  stage: string;
  status: string;
  authorId: string;
  source: string;
  photo?: { name: string; bytes: Uint8Array; caption: string } | null;
}): Promise<void> {
  const now = new Date().toISOString();
  const updateId = crypto.randomUUID();
  const today = now.slice(0, 10);
  await transaction(async (tx) => {
    await tx.execute({
      sql: `INSERT INTO site_updates
        (id, site_id, progress, latest_update, next_step, risk, rag, stage, status, author_id, source, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        updateId,
        input.siteId,
        input.progress,
        input.latestUpdate,
        input.nextStep,
        input.risk,
        input.rag,
        input.stage,
        input.status,
        input.authorId,
        input.source,
        now,
      ],
    });
    await tx.execute({
      sql: `UPDATE sites SET progress = ?, latest_update = ?, next_step = ?, risk = ?, rag = ?, stage = ?, status = ?,
        update_date = ?, updated_at = ? WHERE id = ?`,
      args: [
        input.progress,
        input.latestUpdate,
        input.nextStep,
        input.risk,
        input.rag,
        input.stage,
        input.status,
        today,
        now,
        input.siteId,
      ],
    });
    if (input.photo && input.photo.bytes.length) {
      await tx.execute({
        sql: `INSERT INTO site_photos (id, site_id, update_id, name, mime, bytes, caption, created_by, created_at)
          VALUES (?, ?, ?, ?, 'image/jpeg', ?, ?, ?, ?)`,
        args: [
          crypto.randomUUID(),
          input.siteId,
          updateId,
          input.photo.name,
          input.photo.bytes,
          input.photo.caption,
          input.authorId,
          now,
        ],
      });
    }
  });
}

export async function saveNewSite(input: Site & { authorId: string }): Promise<void> {
  const now = new Date().toISOString();
  await run(
    `INSERT INTO sites (
      id, activity, sector, programme, donor, partner, contract_ref, province, district, villages, units,
      status, stage, start_date, end_date, progress, budget, latest_update, update_date, next_step, risk, rag,
      focal, data_note, project_id, lat, lng, active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, '', NULL, '', '', '', ?, '', NULL, ?, ?, 1, ?, ?)`,
    [
      input.id,
      input.activity,
      input.sector,
      input.programme,
      input.donor,
      input.partner,
      input.contractRef,
      input.province,
      input.district,
      input.villages,
      input.units,
      input.status,
      input.stage,
      input.startDate,
      input.endDate,
      input.budget,
      input.focal,
      input.lat,
      input.lng,
      now,
      now,
    ],
  );
}

export async function upsertTracker(rows: TrackerRow[]): Promise<number> {
  const projects = await all<SqlRow>("SELECT id, ref FROM projects");
  const prepared = prepareTrackerRows(
    rows,
    projects.map((row) => ({ id: text(row.id), ref: text(row.ref) })),
  );
  const now = new Date().toISOString();
  const names = [...new Set(prepared.map((site) => site.programme).filter(Boolean))].map((name) => ({
    name,
    donor: prepared.find((site) => site.programme === name)?.donor ?? "",
    note: "",
  }));
  await transaction(async (tx) => {
    for (const statement of programmeStatements(names, now)) {
      await tx.execute({ sql: statement.sql, args: statement.args });
    }
    for (const statement of siteUpsertStatements(prepared, now)) {
      await tx.execute({ sql: statement.sql, args: statement.args });
    }
  });
  return prepared.length;
}

export async function applyReportToSites(input: {
  siteIds: string[];
  findings: string;
  recommendations: string;
  challenges: string;
  authorId: string;
  photo?: { name: string; bytes: Uint8Array; caption: string } | null;
}): Promise<void> {
  if (!input.findings.trim() && !input.photo) return;
  for (const siteId of input.siteIds) {
    const site = await getSite(siteId);
    if (!site) continue;
    await addSiteUpdate({
      siteId,
      progress: site.progress,
      latestUpdate: input.findings.trim() || site.latestUpdate,
      nextStep: input.recommendations.trim() || site.nextStep,
      risk: input.challenges.trim() || site.risk,
      rag: site.rag,
      stage: site.stage,
      status: site.status,
      authorId: input.authorId,
      source: "mission",
      photo: input.photo,
    });
  }
}
