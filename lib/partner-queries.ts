import { all, get, run } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import type { PartnerAccount, PartnerActivity, PartnerIssue, PartnerUpdate, PartnerWeek } from "@/lib/partner-types";
import { ISSUE_STATUSES } from "@/lib/partner-types";

type SqlRow = Record<string, unknown>;

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function mapPartner(row: SqlRow): PartnerAccount {
  return {
    id: text(row.id),
    name: text(row.name),
    username: text(row.username),
    project: text(row.project),
    province: text(row.province),
    focal: text(row.focal),
    email: text(row.email),
    active: Number(row.active) === 1,
    sessionVersion: Number(row.session_version ?? 1),
    sort: Number(row.sort_order ?? 0),
  };
}

export async function listPartners(): Promise<PartnerAccount[]> {
  const rows = await all<SqlRow>("SELECT * FROM partners ORDER BY sort_order, name");
  return rows.map(mapPartner);
}

export async function getPartner(id: string): Promise<PartnerAccount | undefined> {
  const row = await get<SqlRow>("SELECT * FROM partners WHERE id = ?", [id]);
  return row ? mapPartner(row) : undefined;
}

export async function getPartnerByUsername(username: string): Promise<(PartnerAccount & { passwordHash: string }) | undefined> {
  const row = await get<SqlRow>("SELECT * FROM partners WHERE username = ? COLLATE NOCASE", [username.trim()]);
  if (!row) return undefined;
  return { ...mapPartner(row), passwordHash: text(row.password_hash) };
}

export async function checkPartnerPassword(username: string, password: string): Promise<PartnerAccount | null> {
  const partner = await getPartnerByUsername(username);
  if (!partner || !partner.active) return null;
  if (!(await verifyPassword(password, partner.passwordHash))) return null;
  return partner;
}

export async function listWeeks(): Promise<PartnerWeek[]> {
  const rows = await all<SqlRow>("SELECT * FROM partner_weeks ORDER BY ending");
  return rows.map((row) => ({ ending: text(row.ending), label: text(row.label), biweekly: Number(row.biweekly) === 1 }));
}

export async function activitiesFor(partnerId: string): Promise<PartnerActivity[]> {
  const rows = await all<SqlRow>(
    "SELECT * FROM partner_activities WHERE partner_id = ? AND active = 1 ORDER BY sort_order, name",
    [partnerId],
  );
  return rows.map((row) => ({
    id: text(row.id),
    partnerId: text(row.partner_id),
    name: text(row.name),
    sort: Number(row.sort_order ?? 0),
  }));
}

export async function updatesFor(partnerId: string, weekEnding: string): Promise<PartnerUpdate[]> {
  const rows = await all<SqlRow>(
    `SELECT u.* FROM partner_updates u
     JOIN partner_activities a ON a.id = u.activity_id
     WHERE a.partner_id = ? AND u.week_ending = ?`,
    [partnerId, weekEnding],
  );
  return rows.map(mapUpdate);
}

function mapUpdate(row: SqlRow): PartnerUpdate {
  return {
    activityId: text(row.activity_id),
    weekEnding: text(row.week_ending),
    updates: text(row.updates),
    plan: text(row.plan),
    issues: text(row.issues),
    discussion: text(row.discussion),
    addToLog: Number(row.add_to_log) === 1,
  };
}

async function ownActivity(partnerId: string, activityId: string): Promise<PartnerActivity | undefined> {
  const row = await get<SqlRow>("SELECT * FROM partner_activities WHERE id = ? AND partner_id = ? AND active = 1", [activityId, partnerId]);
  if (!row) return undefined;
  return { id: text(row.id), partnerId: text(row.partner_id), name: text(row.name), sort: Number(row.sort_order ?? 0) };
}

export async function savePartnerActivity(partnerId: string, input: { id?: string; name: string }): Promise<string> {
  const name = input.name.trim().slice(0, 500);
  if (!name) throw new Error("name");
  if (input.id) {
    const existing = await ownActivity(partnerId, input.id);
    if (!existing) throw new Error("forbidden");
    await run("UPDATE partner_activities SET name = ? WHERE id = ? AND partner_id = ?", [name, input.id, partnerId]);
    return input.id;
  }
  const count = await get<SqlRow>("SELECT COUNT(*) AS n FROM partner_activities WHERE partner_id = ?", [partnerId]);
  const id = `act-${partnerId}-${crypto.randomUUID().slice(0, 8)}`;
  await run("INSERT INTO partner_activities (id, partner_id, name, sort_order, active) VALUES (?, ?, ?, ?, 1)", [
    id,
    partnerId,
    name,
    Number(count?.n ?? 0) + 1,
  ]);
  return id;
}

export async function savePartnerUpdate(
  partnerId: string,
  input: { activityId: string; weekEnding: string; updates: string; plan: string; issues: string; discussion: string; addToLog: boolean },
): Promise<void> {
  const activity = await ownActivity(partnerId, input.activityId);
  if (!activity) throw new Error("forbidden");
  const week = await get<SqlRow>("SELECT ending, biweekly FROM partner_weeks WHERE ending = ?", [input.weekEnding]);
  if (!week) throw new Error("week");
  const partner = await getPartner(partnerId);
  if (!partner) throw new Error("forbidden");
  const now = new Date().toISOString();
  const discussion = Number(week.biweekly) === 1 ? input.discussion.slice(0, 8000) : "";
  await run(
    `INSERT INTO partner_updates (activity_id, week_ending, updates, plan, issues, discussion, add_to_log, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(activity_id, week_ending) DO UPDATE SET
       updates = excluded.updates,
       plan = excluded.plan,
       issues = excluded.issues,
       discussion = excluded.discussion,
       add_to_log = excluded.add_to_log,
       updated_at = excluded.updated_at`,
    [
      activity.id,
      input.weekEnding,
      input.updates.slice(0, 8000),
      input.plan.slice(0, 8000),
      input.issues.slice(0, 8000),
      discussion,
      input.addToLog ? 1 : 0,
      now,
    ],
  );
  const issueId = `log:${activity.id}:${input.weekEnding}`;
  if (input.addToLog) {
    await run(
      `INSERT INTO partner_issues
        (id, activity_id, week_ending, partner_id, project, activity_name, issue, status, action_by, remarks, source, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', '', '', 'auto', ?)
       ON CONFLICT(id) DO UPDATE SET
         issue = excluded.issue,
         activity_name = excluded.activity_name,
         project = excluded.project,
         updated_at = excluded.updated_at`,
      [issueId, activity.id, input.weekEnding, partnerId, partner.project, activity.name, input.issues.slice(0, 8000), now],
    );
  }
}

export async function issuesForPartner(partnerId: string): Promise<PartnerIssue[]> {
  return listIssues({ partnerId });
}

export async function listIssues(filters: { partnerId?: string; status?: string; week?: string }): Promise<PartnerIssue[]> {
  const clauses = ["(i.source = 'manual' OR u.add_to_log = 1)"];
  const args: string[] = [];
  if (filters.partnerId) {
    clauses.push("i.partner_id = ?");
    args.push(filters.partnerId);
  }
  if (filters.status) {
    clauses.push("i.status = ?");
    args.push(filters.status);
  }
  if (filters.week) {
    clauses.push("i.week_ending = ?");
    args.push(filters.week);
  }
  const rows = await all<SqlRow>(
    `SELECT i.*, p.name AS partner_name
     FROM partner_issues i
     JOIN partners p ON p.id = i.partner_id
     LEFT JOIN partner_updates u ON u.activity_id = i.activity_id AND u.week_ending = i.week_ending
     WHERE ${clauses.join(" AND ")}
     ORDER BY i.week_ending DESC, p.sort_order, i.activity_name`,
    args,
  );
  return rows.map((row) => ({
    id: text(row.id),
    activityId: row.activity_id ? text(row.activity_id) : null,
    weekEnding: text(row.week_ending),
    partnerId: text(row.partner_id),
    partnerName: text(row.partner_name),
    project: text(row.project),
    activityName: text(row.activity_name),
    issue: text(row.issue),
    status: text(row.status),
    actionBy: text(row.action_by),
    remarks: text(row.remarks),
    source: text(row.source),
  }));
}

export async function saveIssueFields(id: string, input: { status: string; actionBy: string; remarks: string }): Promise<void> {
  if (!ISSUE_STATUSES.includes(input.status as (typeof ISSUE_STATUSES)[number])) throw new Error("status");
  const existing = await get<SqlRow>("SELECT id FROM partner_issues WHERE id = ?", [id]);
  if (!existing) throw new Error("missing");
  await run("UPDATE partner_issues SET status = ?, action_by = ?, remarks = ?, updated_at = ? WHERE id = ?", [
    input.status,
    input.actionBy.slice(0, 200),
    input.remarks.slice(0, 4000),
    new Date().toISOString(),
    id,
  ]);
}

export async function addManualIssue(input: { partnerId: string; weekEnding: string; activityName: string; issue: string }): Promise<void> {
  const partner = await getPartner(input.partnerId);
  const week = await get<SqlRow>("SELECT ending FROM partner_weeks WHERE ending = ?", [input.weekEnding]);
  if (!partner || !week || !input.issue.trim()) throw new Error("invalid");
  await run(
    `INSERT INTO partner_issues
      (id, activity_id, week_ending, partner_id, project, activity_name, issue, status, action_by, remarks, source, updated_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, 'Open', '', '', 'manual', ?)`,
    [
      `manual:${crypto.randomUUID()}`,
      input.weekEnding,
      partner.id,
      partner.project,
      input.activityName.trim().slice(0, 300) || "Manual issue",
      input.issue.trim().slice(0, 8000),
      new Date().toISOString(),
    ],
  );
}

export async function addPartnerWeek(ending: string, biweekly: boolean): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ending)) throw new Error("week");
  const label = `Week ending ${ending}`;
  await run("INSERT OR IGNORE INTO partner_weeks (ending, label, biweekly) VALUES (?, ?, ?)", [ending, label, biweekly ? 1 : 0]);
}

export async function setPartnerPassword(id: string, password: string): Promise<void> {
  if (!password) throw new Error("password");
  const hash = await hashPassword(password);
  await run("UPDATE partners SET password_hash = ?, session_version = session_version + 1 WHERE id = ?", [hash, id]);
}

export async function setPartnerActive(id: string, active: boolean): Promise<void> {
  await run("UPDATE partners SET active = ?, session_version = session_version + 1 WHERE id = ?", [active ? 1 : 0, id]);
}

export async function addPartnerAccount(input: { name: string; username: string; project: string; province: string; focal: string; password: string }): Promise<void> {
  const username = input.username.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const name = input.name.trim();
  if (!username || !name || !input.password) throw new Error("invalid");
  const hash = await hashPassword(input.password);
  const sort = await get<SqlRow>("SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM partners");
  await run(
    `INSERT INTO partners (id, name, username, project, province, focal, email, password_hash, session_version, active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, '', ?, 1, 1, ?)`,
    [username, name, username, input.project.trim(), input.province.trim(), input.focal.trim(), hash, Number(sort?.n ?? 1)],
  );
}

export async function consolidatedUpdates(filters: { partnerId?: string; project?: string; province?: string; week: string }) {
  const clauses = ["a.active = 1"];
  const args: string[] = [filters.week];
  if (filters.partnerId) {
    clauses.push("p.id = ?");
    args.push(filters.partnerId);
  }
  if (filters.project) {
    clauses.push("p.project = ?");
    args.push(filters.project);
  }
  if (filters.province) {
    clauses.push("p.province = ?");
    args.push(filters.province);
  }
  const rows = await all<SqlRow>(
    `SELECT p.id AS partner_id, p.name AS partner_name, p.project, p.province, p.focal,
            a.id AS activity_id, a.name AS activity_name, a.sort_order,
            u.updates, u.plan, u.issues, u.discussion, u.add_to_log
     FROM partners p
     JOIN partner_activities a ON a.partner_id = p.id
     LEFT JOIN partner_updates u ON u.activity_id = a.id AND u.week_ending = ?
     WHERE ${clauses.join(" AND ")}
     ORDER BY p.sort_order, a.sort_order`,
    args,
  );
  return rows.map((row) => ({
    partnerId: text(row.partner_id),
    partnerName: text(row.partner_name),
    project: text(row.project),
    province: text(row.province),
    focal: text(row.focal),
    activityId: text(row.activity_id),
    activityName: text(row.activity_name),
    updates: text(row.updates),
    plan: text(row.plan),
    issues: text(row.issues),
    discussion: text(row.discussion),
    addToLog: Number(row.add_to_log) === 1,
  }));
}
