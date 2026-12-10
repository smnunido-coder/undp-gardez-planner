import Link from "next/link";
import { Suspense } from "react";
import { Banner } from "@/components/banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { formatDate, kabulToday } from "@/lib/dates";
import { statusClass } from "@/lib/labels";
import { listMissions, listProjects, listStaff } from "@/lib/queries";
import type { Mission } from "@/lib/types";
import { one } from "@/lib/utils";
import { connection } from "next/server";

export const metadata = { title: "Dashboard" };

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading missions…</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  await connection();
  await getCurrentUser();
  const today = kabulToday(new Date());
  const [missions, staff, projects] = await Promise.all([listMissions(), listStaff(), listProjects()]);
  const staffById = new Map(staff.map((person) => [person.id, person.fullName]));
  const projectById = new Map(projects.map((project) => [project.id, project.shortName]));
  const current = missions.filter((mission) => mission.startDate <= today && mission.endDate >= today);
  const upcoming = missions.filter((mission) => mission.startDate > today).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const finished = missions.filter((mission) => mission.endDate < today);
  const btorOpen = missions.filter((mission) => !mission.btorDone).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-navy">Missions</h1>
          <p className="text-sm text-muted-foreground">Field missions for the South-East office. {formatDate(today)}</p>
        </div>
        <Button asChild>
          <Link href="/missions/new">Add mission</Link>
        </Button>
      </div>
      <Banner notice={one(params.notice)} error={one(params.error)} />

      <section className="grid gap-3 sm:grid-cols-3">
        <Metric label="On a mission today" value={String(current.length)} />
        <Metric label="Coming up" value={String(upcoming.length)} />
        <Metric label="BTOR still open" value={String(btorOpen)} />
      </section>

      <MissionGroup title="On a mission today" missions={current} empty="No mission covers today." staffById={staffById} projectById={projectById} />
      <MissionGroup title="Coming up" missions={upcoming} empty="No mission is scheduled after today." staffById={staffById} projectById={projectById} />
      <MissionGroup title="Finished" missions={finished} empty="No finished missions yet." staffById={staffById} projectById={projectById} />
    </div>
  );
}

function MissionGroup({
  title,
  missions,
  empty,
  staffById,
  projectById,
}: {
  title: string;
  missions: Mission[];
  empty: string;
  staffById: Map<string, string>;
  projectById: Map<string, string>;
}) {
  return (
    <section className="space-y-3">
      <h2 className="font-semibold text-navy">{title}</h2>
      {missions.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : missions.map((mission) => (
        <Card key={mission.id} className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">
                {formatDate(mission.startDate)}
                {mission.endDate !== mission.startDate ? ` – ${formatDate(mission.endDate)}` : ""}
              </p>
              <Link href={`/missions/${mission.id}`} className="font-semibold text-navy hover:underline">
                {mission.title}
              </Link>
            </div>
            <Badge className={statusClass(mission.status)}>{mission.status}</Badge>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {[mission.provinces.join(", "), mission.location].filter(Boolean).join(" · ") || "Place not set"}
          </p>
          <p className="mt-1 text-sm">{mission.staffIds.map((id) => staffById.get(id) ?? id).join(", ") || "No travellers listed"}</p>
          {mission.projectIds.length > 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">{mission.projectIds.map((id) => projectById.get(id) ?? id).join(", ")}</p>
          ) : null}
          <p className="mt-2 text-xs font-medium">
            {mission.btorDone ? "BTOR done" : "BTOR not done"}
            {" · "}
            <Link href={`/missions/${mission.id}/btor`} className="text-primary">
              {mission.btorDone ? "Open the report" : "Write the report"}
            </Link>
          </p>
        </Card>
      ))}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
    </Card>
  );
}
