import type { Client } from "@libsql/client/http";
import seed from "@/data/seed/partners-weekly.json";
import { PARTNER_PASSWORD_HASHES } from "@/data/seed/partner-hashes";

type SqlStatement = { sql: string; args: (string | number | null)[] };

export async function ensurePartners(client: Client): Promise<void> {
  const now = new Date().toISOString();
  const statements: SqlStatement[] = [];
  for (const partner of seed.partners) {
    statements.push({
      sql: `INSERT OR IGNORE INTO partners
        (id, name, username, project, province, focal, email, password_hash, session_version, active, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
      args: [
        partner.id,
        partner.name,
        partner.username,
        partner.project,
        partner.province,
        partner.focal,
        partner.email,
        PARTNER_PASSWORD_HASHES[partner.id] ?? "",
        partner.sort,
      ],
    });
    const hash = PARTNER_PASSWORD_HASHES[partner.id];
    if (hash) {
      statements.push({
        sql: "UPDATE partners SET password_hash = ? WHERE id = ? AND password_hash = ''",
        args: [hash, partner.id],
      });
    }
  }
  for (const week of seed.weeks) {
    statements.push({
      sql: "INSERT OR IGNORE INTO partner_weeks (ending, label, biweekly) VALUES (?, ?, ?)",
      args: [week.ending, week.label, week.biweekly ? 1 : 0],
    });
  }
  for (const activity of seed.activities) {
    statements.push({
      sql: "INSERT OR IGNORE INTO partner_activities (id, partner_id, name, sort_order, active) VALUES (?, ?, ?, ?, 1)",
      args: [activity.id, activity.partnerId, activity.name, activity.sort],
    });
  }
  for (const update of seed.updates) {
    statements.push({
      sql: `INSERT OR IGNORE INTO partner_updates
        (activity_id, week_ending, updates, plan, issues, discussion, add_to_log, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        update.activityId,
        update.week,
        update.updates,
        update.plan,
        update.issues,
        update.discussion,
        update.addToLog ? 1 : 0,
        now,
      ],
    });
    if (!update.addToLog && !update.issues) continue;
    const activity = seed.activities.find((item) => item.id === update.activityId);
    const partner = seed.partners.find((item) => item.id === activity?.partnerId);
    if (!activity || !partner) continue;
    statements.push({
      sql: `INSERT OR IGNORE INTO partner_issues
        (id, activity_id, week_ending, partner_id, project, activity_name, issue, status, action_by, remarks, source, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'Open', '', '', 'auto', ?)`,
      args: [
        `log:${update.activityId}:${update.week}`,
        update.activityId,
        update.week,
        partner.id,
        partner.project,
        activity.name,
        update.issues,
        now,
      ],
    });
  }
  const size = 40;
  for (let index = 0; index < statements.length; index += size) {
    await client.batch(statements.slice(index, index + size), "write");
  }
}
