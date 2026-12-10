import type { Mission, PlanDay, PlanProject, Project } from "@/lib/types";

function missionPeople(mission: Mission): string[] {
  return [...new Set([...mission.staffIds, ...(mission.createdBy ? [mission.createdBy] : [])])];
}

export function missionsOnDay(missions: Mission[], staffId: string, day: string): Mission[] {
  return missions.filter(
    (mission) => missionPeople(mission).includes(staffId) && mission.startDate <= day && mission.endDate >= day,
  );
}

function filled(day: PlanDay): boolean {
  return day.projects.length > 0 || Boolean(day.province || day.location || day.activity || day.note);
}

function asProject(project: Project): PlanProject {
  return {
    id: project.id,
    name: project.name,
    shortName: project.shortName,
    programme: project.programme,
    partner: project.partner,
    provinces: project.provinces,
  };
}

function fromMission(mission: Mission, staffId: string, day: string, projects: Map<string, Project>): PlanDay {
  return {
    id: `mission:${mission.id}:${staffId}:${day}`,
    staffId,
    day,
    weekStart: "",
    province: mission.provinces[0] ?? "",
    location: mission.location,
    activity: "site_visit",
    note: `Mission: ${mission.title}`,
    projects: mission.projectIds.flatMap((id) => {
      const project = projects.get(id);
      return project ? [asProject(project)] : [];
    }),
  };
}

/** Days with no plan of their own show the mission. A day already filed is left as filed. */
export function withMissionDays(plans: PlanDay[], missions: Mission[], days: string[], projects: Project[]): PlanDay[] {
  const allowed = new Set(days);
  const taken = new Set(plans.filter(filled).map((day) => `${day.staffId}:${day.day}`));
  const added = new Map<string, PlanDay>();
  for (const mission of missions) {
    for (const staffId of missionPeople(mission)) {
      const cursor = mission.startDate;
      const end = mission.endDate;
      if (!cursor || !end || cursor > end) continue;
      for (const day of allowed) {
        if (day < cursor || day > end) continue;
        const key = `${staffId}:${day}`;
        if (taken.has(key)) continue;
        const current = added.get(key);
        const next = fromMission(mission, staffId, day, new Map(projects.map((project) => [project.id, project])));
        if (!current) {
          added.set(key, next);
          continue;
        }
        if (next.location && !current.location.split("; ").includes(next.location)) {
          current.location = [current.location, next.location].filter(Boolean).join("; ");
        }
        if (next.note && !current.note.includes(next.note)) current.note = `${current.note}; ${next.note}`;
        if (!current.province && next.province) current.province = next.province;
        for (const project of next.projects) {
          if (!current.projects.some((item) => item.id === project.id)) current.projects.push(project);
        }
      }
    }
  }
  return [...plans, ...added.values()];
}
