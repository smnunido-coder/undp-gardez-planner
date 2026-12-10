import Link from "next/link";
import { Suspense } from "react";
import { BarList } from "@/components/bars";
import { Banner } from "@/components/banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fieldClass } from "@/components/ui/input";
import { getCurrentUser } from "@/lib/auth";
import { addDays, formatDate, formatDayShort, formatWeekRange, kabulToday, weekDates, weekStartFor } from "@/lib/dates";
import { hrefWith, matchingDays, visibleStaff, type WeekFilters } from "@/lib/filters";
import { chipClass } from "@/lib/labels";
import type { Mission } from "@/lib/types";
import { missionsOnDay, withMissionDays } from "@/lib/mission-week";
import { byLastName } from "@/lib/names";
import { getWorkDays, listMissions, listProjects, listStaff } from "@/lib/queries";
import { one } from "@/lib/utils";
import { connection } from "next/server";

export const metadata = { title: "Dashboard" };

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading this week…</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

function weeksWithMissions(missions: Mission[], workDays: number[]): string[] {
  const starts = new Set<string>();
  for (const mission of missions) {
    if (!mission.startDate || !mission.endDate || mission.startDate > mission.endDate) continue;
    let cursor = weekStartFor(mission.startDate, workDays);
    const last = weekStartFor(mission.endDate, workDays);
    while (cursor <= last) {
      starts.add(cursor);
      cursor = addDays(cursor, 7);
    }
  }
  return [...starts].sort().reverse();
}

async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  await connection();
  await getCurrentUser();
  const workDays = await getWorkDays();
  const today = kabulToday(new Date());
  const requested = one(params.on) || one(params.week) || today;
  const weekStart = weekStartFor(requested, workDays);
  const dates = weekDates(weekStart, workDays);
  const filters: WeekFilters = {
    staffId: one(params.staff),
    projectId: one(params.project),
    programme: one(params.programme),
    province: one(params.province),
  };
  const [staff, projects, missions] = await Promise.all([listStaff(), listProjects(), listMissions()]);
  const ordered = byLastName(staff);
  const weekPlans = withMissionDays([], missions, dates, projects);
  const todayPlans = withMissionDays([], missions, [today], projects);
  const matched = matchingDays(weekPlans, filters);
  const rows = visibleStaff(ordered, matched, filters, weekPlans);
  const byStaffDay = new Map(matched.map((day) => [`${day.staffId}:${day.day}`, day]));
  const out = new Set(matched.map((day) => day.staffId));
  const projectCounts = new Map<string, { label: string; value: number }>();
  const provinceCounts = new Map<string, number>();
  for (const day of matched) {
    const province = day.province || "Not set";
    provinceCounts.set(province, (provinceCounts.get(province) ?? 0) + 1);
    for (const project of day.projects) {
      const current = projectCounts.get(project.id) ?? { label: project.shortName, value: 0 };
      current.value += 1;
      projectCounts.set(project.id, current);
    }
  }
  const fieldToday = matchingDays(todayPlans, filters);
  const todayMissions = missions.filter((mission) => mission.startDate <= today && mission.endDate >= today);
  const programmes = [...new Set(projects.map((project) => project.programme))];
  const provinces = [...new Set(projects.flatMap((project) => project.provinces))].sort();
  const history = weeksWithMissions(missions, workDays);
  const query = {
    week: weekStart,
    staff: filters.staffId,
    project: filters.projectId,
    programme: filters.programme,
    province: filters.province,
  };
  const staffById = new Map(staff.map((person) => [person.id, person]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">This week</h1>
          <p className="text-sm text-muted-foreground">{formatWeekRange(dates)}</p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={hrefWith("/", { ...query, week: addDays(weekStart, -7) })}>Previous</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/">This week</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={hrefWith("/", { ...query, week: addDays(weekStart, 7) })}>Next</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/missions/new">Add mission</Link>
          </Button>
        </div>
      </div>

      <Card className="no-print p-3">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Week of</span>
            <input className={fieldClass} type="date" name="on" defaultValue={weekStart} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Staff</span>
            <select className={fieldClass} name="staff" defaultValue={filters.staffId}>
              <option value="">Everyone</option>
              {ordered.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.fullName}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Project</span>
            <select className={fieldClass} name="project" defaultValue={filters.projectId}>
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.shortName}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Programme</span>
            <select className={fieldClass} name="programme" defaultValue={filters.programme}>
              <option value="">All programmes</option>
              {programmes.map((programme) => (
                <option key={programme}>{programme}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Province</span>
            <select className={fieldClass} name="province" defaultValue={filters.province}>
              <option value="">All provinces</option>
              {provinces.map((province) => (
                <option key={province}>{province}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <Button type="submit">Apply</Button>
            <Button asChild variant="outline">
              <Link href="/">Clear</Link>
            </Button>
          </div>
        </form>
        <div className="mt-3 flex gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={hrefWith("/api/export", { ...query, format: "csv" })}>CSV</a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={hrefWith("/api/export", { ...query, format: "xls" })}>Excel</a>
          </Button>
        </div>
      </Card>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="People on a mission" value={String(out.size)} />
        <Metric label="Mission-days" value={String(matched.length)} />
        <Metric label="On a mission today" value={String(fieldToday.length)} />
        <Metric label="Projects touched" value={String(projectCounts.size)} />
      </section>

      <Card className="p-4">
        <h2 className="font-semibold text-navy">On a mission today · {formatDate(today)}</h2>
        {fieldToday.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No mission covers today.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {fieldToday.map((day) => (
              <li key={day.id} className="py-2 text-sm">
                <span className="font-medium">{staffById.get(day.staffId)?.fullName}</span>
                <span className="block text-muted-foreground">
                  {[day.province, day.location].filter(Boolean).join(" · ") || "Location not set"}
                  {" · "}
                  {day.projects.map((project) => project.shortName).join(", ") || "No project"}
                </span>
                {missionsOnDay(missions, day.staffId, today).map((mission) => (
                  <span key={mission.id} className="mt-0.5 flex flex-wrap items-center gap-2">
                    <Link href={`/missions/${mission.id}`} className="font-medium text-primary hover:underline">
                      {mission.title}
                    </Link>
                    <MissionSign status={mission.status} />
                  </span>
                ))}
              </li>
            ))}
          </ul>
        )}
        {todayMissions.length > 0 ? (
          <div className="mt-4 border-t border-border pt-3">
            <h3 className="text-sm font-medium">Missions covering today</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {todayMissions.map((mission) => (
                <li key={mission.id}>
                  <Link href={`/missions/${mission.id}`} className="font-medium text-primary hover:underline">
                    {mission.title}
                  </Link>
                  {mission.location ? <span className="text-muted-foreground"> · {mission.location}</span> : null}
                  <MissionSign status={mission.status} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card className="overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-20 border-b border-r border-border bg-white p-2 text-left">Staff</th>
                {dates.map((day) => (
                  <th
                    key={day}
                    className={`sticky top-0 z-10 border-b border-border p-2 text-left font-medium ${day === today ? "bg-sky-50" : "bg-white"}`}
                  >
                    {formatDayShort(day)}
                    {day === today ? <span className="mt-0.5 block text-[11px] font-normal text-primary">Today</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((person) => (
                <tr key={person.id}>
                  <th className="sticky left-0 z-10 min-w-36 border-r border-b border-border bg-white p-2 text-left font-medium">
                    {person.fullName}
                    {person.role ? <span className="block text-[11px] font-normal text-muted-foreground">{person.role}</span> : null}
                  </th>
                  {dates.map((day) => {
                    const entry = byStaffDay.get(`${person.id}:${day}`);
                    const dayMissions = missionsOnDay(missions, person.id, day);
                    return (
                      <td key={day} className={`min-w-36 border-b border-border p-1.5 align-top ${cellTone(dayMissions, day === today)}`}>
                        {entry && entry.projects.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {entry.projects.map((project) => (
                              <Link
                                key={project.id}
                                href={hrefWith("/", { ...query, project: project.id })}
                                title={project.name}
                                className={`rounded px-1.5 py-0.5 text-[11px] font-medium leading-4 ${chipClass(project.programme)}`}
                              >
                                {project.shortName}
                              </Link>
                            ))}
                          </div>
                        ) : dayMissions.length === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : null}
                        {entry && (entry.province || entry.location) ? (
                          <p className="mt-1 text-[11px] text-muted-foreground">{[entry.province, entry.location].filter(Boolean).join(" · ")}</p>
                        ) : null}
                        {dayMissions.map((mission) => (
                          <span key={mission.id} className="mt-1 block">
                            <Link href={`/missions/${mission.id}`} className="text-[11px] font-medium text-primary">
                              {mission.title}
                            </Link>
                            <MissionSign status={mission.status} />
                          </span>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="flex flex-wrap gap-3 border-t border-border px-3 py-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-amber-200" /> Planned</span>
          <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-sky-200" /> Ongoing</span>
          <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-emerald-200" /> Completed</span>
        </p>
        {rows.length === 0 ? <p className="p-4 text-sm text-muted-foreground">No missions match these filters.</p> : null}
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="font-semibold text-navy">Mission-days by project</h2>
          <p className="mb-3 mt-1 text-xs text-muted-foreground">One person on a mission for a project on one day counts as one.</p>
          <BarList
            rows={[...projectCounts.values()].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))}
            empty="No project days in this view."
          />
        </Card>
        <Card className="p-4">
          <h2 className="font-semibold text-navy">Mission-days by province</h2>
          <p className="mb-3 mt-1 text-xs text-muted-foreground">One person on one day, using the province on the mission.</p>
          <BarList
            rows={[...provinceCounts.entries()]
              .map(([label, value]) => ({ label, value }))
              .sort((a, b) => b.value - a.value)}
            empty="No province days in this view."
          />
        </Card>
      </section>

      <Card className="p-4">
        <h2 className="font-semibold text-navy">Weeks with a mission</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No missions yet.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {history.map((start) => (
              <li key={start}>
                <Link
                  href={hrefWith("/", { ...query, week: start })}
                  className={`inline-block rounded-full border px-3 py-1 text-sm ${start === weekStart ? "border-primary bg-accent" : "border-border bg-white"}`}
                >
                  {formatWeekRange(weekDates(start, workDays))}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Banner notice={one(params.notice)} error={one(params.error)} />
    </div>
  );
}

function missionTone(status: string): string {
  const value = status.toLowerCase();
  if (value.includes("complete")) return "bg-emerald-100 text-emerald-950";
  if (value.includes("planned")) return "bg-amber-100 text-amber-950";
  return "bg-sky-100 text-sky-950";
}

function cellTone(missions: Mission[], isToday: boolean): string {
  const statuses = missions.map((mission) => mission.status.toLowerCase());
  if (statuses.some((status) => status.includes("planned"))) return "bg-amber-50";
  if (statuses.length > 0 && statuses.every((status) => status.includes("complete"))) return "bg-emerald-50";
  if (isToday) return "bg-sky-50/70";
  return "";
}

function MissionSign({ status }: { status: string }) {
  return <Badge className={`mt-0.5 ${missionTone(status)}`}>{status}</Badge>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
    </Card>
  );
}
