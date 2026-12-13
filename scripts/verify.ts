import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.DATABASE_FILE = join(mkdtempSync(join(tmpdir(), "gardez-")), "test.db");
process.env.SESSION_SECRET = "verify-secret";
delete process.env.TURSO_DATABASE_URL;

async function main() {
const { loginKey, matchStaff } = await import("../lib/names");
const { weekStartFor, weekDates, DEFAULT_WORK_DAYS } = await import("../lib/dates");
const { listStaff, listProjects, listMissions, listWorkplans, listFieldUpdates, getPasswordHash, getStaff, getMission, getBtor, saveBtor, deleteBtor, latestBtorsByProject, listMapTags, saveMapTag, deleteMapTag, setPassword, replaceStaffWeek, plansBetween, missionsOverlapping } = await import(
  "../lib/queries"
);
const { btorDocx } = await import("../lib/btor-doc");
const { listSites } = await import("../lib/site-queries");
const { keyUpdates } = await import("../lib/key-updates");
const { siteSymbol } = await import("../lib/tracker");
const { withMissionDays } = await import("../lib/mission-week");
const { isStaleBuildError } = await import("../lib/stale-build");
const { verifyPassword } = await import("../lib/passwords");
const { PROVINCE_SHAPES } = await import("../lib/geo/southeast");

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const staleAction = new Error("Server Action \"409a37a5f5d7bc31119f699cc392df28e6f49e8280\" was not found on the server.\nRead more: https://nextjs.org/docs/messages/failed-to-find-server-action");
staleAction.name = "UnrecognizedActionError";
const chunkError = new Error("Loading chunk 123 failed.");
chunkError.name = "ChunkLoadError";
assert(isStaleBuildError(staleAction), "stale server action");
assert(isStaleBuildError(chunkError), "chunk load");
assert(!isStaleBuildError(new Error("Choose at least one working day.")), "ordinary error stays");
assert(loginKey("  Yarghal ") === "yarghal", "trim and case");
assert(loginKey("Saif ur Rehman Ludin") === "ludin", "last word Ludin");
assert(loginKey("Sayed Samoon Ahmadi") === "ahmadi", "Ahmadi not Samoon");
assert(loginKey("Dad Mohammad Samoon") === "samoon", "Samoon");
assert(weekStartFor("2026-11-25", DEFAULT_WORK_DAYS) === "2026-11-21", "week starts Saturday");
assert(weekDates("2026-11-21", DEFAULT_WORK_DAYS).join(",") === "2026-11-21,2026-11-22,2026-11-23,2026-11-24,2026-11-25,2026-11-26", "Sat-Thu");

const staff = await listStaff();
const projects = await listProjects();
const missions = await listMissions();
const workplans = await listWorkplans();
assert(staff.length === 12, `staff ${staff.length}`);
assert(projects.length === 24, `projects ${projects.length}`);
assert(missions.length === 11, `missions ${missions.length}`);
const samkanai = withMissionDays(
  [],
  [
    {
      id: "MIS-SAM",
      title: "Mission to Samkanai",
      startDate: "2026-12-08",
      endDate: "2026-12-09",
      status: "Planned",
      location: "Samkanai",
      provinces: ["Paktya"],
      purpose: "Site visit",
      btorDone: false,
      createdBy: "STF-11",
      projectIds: ["REV2-EWSSO"],
      staffIds: ["STF-11"],
      siteIds: [],
    },
  ],
  ["2026-12-08", "2026-12-09"],
  projects,
);
assert(samkanai.length === 2 && samkanai.every((day) => day.location === "Samkanai" && day.activity === "site_visit"), "mission fills an empty week");
const kept = withMissionDays(
  [
    {
      id: "filed",
      staffId: "STF-11",
      day: "2026-12-08",
      weekStart: "2026-12-05",
      province: "Ghazni",
      location: "Ghazni",
      activity: "office",
      note: "Already filed",
      projects: [],
    },
  ],
  [
    {
      id: "MIS-SAM",
      title: "Mission to Samkanai",
      startDate: "2026-12-08",
      endDate: "2026-12-08",
      status: "Planned",
      location: "Samkanai",
      provinces: ["Paktya"],
      purpose: "Site visit",
      btorDone: false,
      createdBy: "STF-11",
      projectIds: [],
      staffIds: ["STF-11"],
      siteIds: [],
    },
  ],
  ["2026-12-08"],
  projects,
);
assert(kept.length === 1 && kept[0]?.note === "Already filed", "a filed day stays filed");
const october = await missionsOverlapping("2026-10-08", "2026-10-08");
assert(october.some((mission) => mission.id === "MIS-2026-1008" && mission.staffIds.includes("STF-11")), "mission overlaps that day");
assert(workplans.length === 74, `workplans ${workplans.length}`);
assert(staff.filter((person) => person.isAdmin).map((person) => person.fullName).join() === "Dad Mohammad Samoon", "admin");
assert(matchStaff(staff, "Durani").length === 1, "Durani");
assert(matchStaff(staff, "samoon")[0]?.id === "STF-11", "Samoon login");
assert(matchStaff(staff, "Ahmadi")[0]?.id === "STF-06", "Ahmadi login");
assert(!(await verifyPassword("durani", await getPasswordHash("STF-02"))), "last name is no longer the password");
assert(!(await verifyPassword("samoon", await getPasswordHash("STF-11"))), "Samoon password was replaced");
assert(!(await verifyPassword("ahmadi", await getPasswordHash("STF-06"))), "Ahmadi password was replaced");
assert((await getPasswordHash("STF-02")).startsWith("scrypt$"), "password is hashed");
await setPassword("STF-02", "x");
assert(await verifyPassword("x", await getPasswordHash("STF-02")), "one character password");
await setPassword("STF-02", "a b  ");
assert(await verifyPassword("a b  ", await getPasswordHash("STF-02")), "password kept exactly");
assert(!(await verifyPassword("a b", await getPasswordHash("STF-02"))), "spaces are part of the password");

await replaceStaffWeek("STF-02", "2026-11-21", [
  {
    day: "2026-11-21",
    province: "Paktika",
    location: "Yousuf Khail",
    activity: "monitoring",
    note: "Two sites",
    projectIds: ["JICA-ALCC", "JICA-WNCC"],
  },
]);
const days = await plansBetween("2026-11-21", "2026-11-26");
const row = days.find((day) => day.staffId === "STF-02" && day.day === "2026-11-21");
assert(row?.projects.length === 2, "multi-project day");
await replaceStaffWeek("STF-02", "2026-11-21", [
  {
    day: "2026-11-22",
    province: "Ghazni",
    location: "Ghazni city",
    activity: "site_visit",
    note: "Keep this day",
    projectIds: ["REV2-EWSSO"],
  },
]);
await replaceStaffWeek("STF-02", "2026-11-21", [
  {
    day: "2026-11-21",
    province: "Paktika",
    location: "Yousuf Khail",
    activity: "monitoring",
    note: "Updated Saturday only",
    projectIds: ["JICA-ALCC"],
  },
]);
const afterDay = await plansBetween("2026-11-21", "2026-11-26");
const saturday = afterDay.find((day) => day.staffId === "STF-02" && day.day === "2026-11-21");
const sunday = afterDay.find((day) => day.staffId === "STF-02" && day.day === "2026-11-22");
assert(saturday?.note === "Updated Saturday only" && saturday.projects.length === 1, "one day saved");
assert(sunday?.note === "Keep this day", "other day kept");
assert((await getStaff("STF-02"))!.sessionVersion >= 3, "password change ends other sessions");
const alcc = days.filter((day) => day.projects.some((project) => project.id === "JICA-ALCC")).length;
assert(alcc >= 1, "dashboard count");

const extra = [
  ...staff,
  { id: "X1", fullName: "Ahmad Khan", role: "", isAdmin: false, active: true },
  { id: "X2", fullName: "Laila Khan", role: "", isAdmin: false, active: true },
];
assert(matchStaff(extra, "khan").length === 2, "shared last name");
assert(matchStaff(extra, "Laila Khan").length === 1, "full name wins");

const shapes = new Set(PROVINCE_SHAPES.map((shape) => shape.name));
assert(shapes.size === 8, "eight provinces on the map");
for (const project of projects) {
  for (const name of project.provinces) assert(shapes.has(name), `map shape ${name}`);
}
const updates = await listFieldUpdates();
const alccUpdates = updates["JICA-ALCC"] ?? [];
assert(!alccUpdates.some((update) => update.kind === "plan"), "weekly plans stay off the project");
assert(alccUpdates.some((update) => update.kind === "mission"), "map mission update");

await saveBtor(
  {
    missionId: "MIS-2026-1008",
    partnerName: "UNRT meeting Logar",
    staffText: "Dad Mohammad Samoon – Livelihood Field Officer",
    datesText: "8 Oct 2026",
    locationText: "Pul-e-Alam, Logar Province",
    objectives: "Represent UNDP at the Logar UNRT meeting.",
    activities: "Presented UNDP activities.",
    findings: "The Deputy Governor chaired the meeting.",
    challenges: "Reduced funding.",
    recommendations: "Follow up with UNAMA.",
    stakeholders: "Deputy Governor of Logar; UNAMA",
    pictures: "Cameras were not encouraged.",
  },
  "STF-11",
);
const report = await getBtor("MIS-2026-1008");
assert(report?.findings.includes("Deputy Governor"), "btor saved");
assert((await getMission("MIS-2026-1008"))?.btorDone === true, "btor marks the mission done");
const latestReports = await latestBtorsByProject();
assert(latestReports["REEP-ORD"]?.missionId === "MIS-2026-1008", "latest btor for a visited project");
await deleteBtor("MIS-2026-1008");
assert((await getBtor("MIS-2026-1008")) == null, "btor deleted");
assert((await getMission("MIS-2026-1008"))?.btorDone === false, "mission kept without the report");
assert((await latestBtorsByProject())["REEP-ORD"] == null, "deleted report leaves the project link");
const tinyJpeg = Uint8Array.from([
  0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
]);
const file = await btorDocx(report!, [
  { id: "P1", missionId: "MIS-2026-1008", name: "meeting.jpg", mime: "image/jpeg", bytes: tinyJpeg },
]);
assert(file.subarray(0, 2).toString() === "PK", "word file");
const packed = await import("jszip").then(async (mod) => {
  const zip = await mod.default.loadAsync(file);
  const xml = await zip.file("word/document.xml")!.async("string");
  const header = await zip.file("word/header1.xml")!.async("string");
  return { xml, header, hasPhoto: zip.file("word/media/btor-photo-1.jpg") != null };
});
assert(packed.xml.includes(">Partner"), "template label");
assert(packed.xml.includes("UNRT meeting Logar"), "filled partner");
assert(packed.xml.includes("Deputy Governor"), "filled findings");
assert(!packed.xml.includes("Cameras/photos were not encouraged"), "sample picture note removed");
assert(packed.xml.includes("Cameras were not encouraged"), "picture note");
assert(packed.header.includes("United Nations Development"), "UNDP header");
assert(packed.hasPhoto, "photo embedded");

const trackerSites = await listSites();
assert(trackerSites.length === 179, `sites ${trackerSites.length}`);
assert(trackerSites.filter((site) => site.programme === "SESEHA").length === 120, "SESEHA sites");
assert(trackerSites.every((site) => site.progress === "" && site.latestUpdate === ""), "empty progress imported empty");
assert(trackerSites.find((site) => site.id === "SER-P-001")?.projectId === "REV2-INFRA-10", "site linked to contract project");
const revive = keyUpdates(trackerSites).find((item) => item.programme === "REVIVE II");
assert(revive?.text.startsWith("REVIVE II –"), "key update paragraph");
assert(!revive?.text.includes("% completed"), "key update does not invent progress");
assert(siteSymbol("Construction of Protection Wall", "Infrastructure") === "infrastructure", "wall is infrastructure");
assert(siteSymbol("Provision and Installation of Containerized Cold Storage Unit", "Infrastructure") === "livelihood", "cold storage is livelihood");
assert(siteSymbol("Construction of 2 Greenhouses (210 sqm)", "Infrastructure") === "livelihood", "greenhouse is livelihood");
assert(siteSymbol("Construction of Building and Provision of Solar Power for Apple Jam Process Center", "Renewable Energy") === "livelihood", "processing centre is livelihood");
assert(siteSymbol("Mahmodia Primary School", "Solar Energy") === "solar", "school solar is solar");

await saveMapTag({ name: "Yousuf Khail", lat: 32.9, lng: 68.6, projectId: "JICA-ALCC", note: "Water site", createdBy: "STF-11" });
const tagged = await listMapTags();
assert(tagged.some((tag) => tag.name === "Yousuf Khail" && tag.projectId === "JICA-ALCC"), "map tag");
await deleteMapTag(tagged[0]!.id);
assert((await listMapTags()).length === tagged.length - 1, "map tag removed");

const { partnerMayAccess, partnerWriteStatus } = await import("../lib/partner-auth");
const { activitiesFor, updatesFor, savePartnerUpdate, listIssues, saveIssueFields, getPartnerByUsername, listPartners } = await import("../lib/partner-queries");
const { partnerBlockedFromInternalApi } = await import("../proxy");
assert((await listPartners()).length === 12, "12 partners");
assert((await getPartnerByUsername("has"))?.passwordHash.startsWith("scrypt$"), "partner password is hashed");
assert(partnerMayAccess("has", "has") && !partnerMayAccess("has", "ord"), "partner isolation rule");
assert(partnerBlockedFromInternalApi("/api/sites/export", true, false), "partner blocked from sites");
assert(partnerBlockedFromInternalApi("/api/missions", true, false) || partnerBlockedFromInternalApi("/api/btor", true, false), "partner blocked from missions api");
assert(!partnerBlockedFromInternalApi("/api/partners/updates", true, false), "partner can post own updates");
assert(!partnerBlockedFromInternalApi("/api/sites/export", true, true), "staff cookie still reaches sites");
assert(partnerWriteStatus(null, "has") === 401, "update without a session is 401");
assert(partnerWriteStatus("ord", "has") === 403, "other partner write is 403");
assert(partnerWriteStatus("has", "has") === 200, "own partner write is allowed");
const hasActivities = await activitiesFor("has");
const ordActivities = await activitiesFor("ord");
assert(hasActivities.length === 10, "HAS activities");
assert(ordActivities.length === 7, "ORD activities");
assert((await updatesFor("has", "2026-12-10")).some((row) => row.updates.includes("Ministry of Economy")), "HAS email seed");
let blocked = false;
try {
  await savePartnerUpdate("ord", { activityId: hasActivities[0]!.id, weekEnding: "2026-12-10", updates: "nope", plan: "", issues: "", discussion: "", addToLog: false });
} catch {
  blocked = true;
}
assert(blocked, "ORD cannot write a HAS activity");
await savePartnerUpdate("has", { activityId: hasActivities[0]!.id, weekEnding: "2026-12-17", updates: "persist check", plan: "next", issues: "MoU delay", discussion: "raise with MoRR", addToLog: true });
const saved = (await updatesFor("has", "2026-12-17")).find((row) => row.activityId === hasActivities[0]!.id);
assert(saved?.updates === "persist check" && saved.addToLog, "partner edit persists");
assert(!(await updatesFor("ord", "2026-12-17")).some((row) => row.updates === "persist check"), "ORD cannot read the HAS update");
const linked = (await listIssues({})).find((issue) => issue.id === `log:${hasActivities[0]!.id}:2026-12-17`);
assert(linked?.status === "Open" && linked.partnerId === "has", "issue stays on that activity and week");
await saveIssueFields(linked!.id, { status: "In progress", actionBy: "UNDP", remarks: "following up" });
await savePartnerUpdate("has", { activityId: hasActivities[0]!.id, weekEnding: "2026-12-17", updates: "persist check", plan: "next", issues: "MoU delay", discussion: "raise with MoRR", addToLog: true });
const keptIssue = (await listIssues({})).find((issue) => issue.id === linked!.id);
assert(keptIssue?.status === "In progress" && keptIssue.remarks === "following up", "issue status does not shuffle");
const visible = (await consolidatedCheck());
assert(visible, "UNDP consolidated view sees the partner edit");

async function consolidatedCheck(): Promise<boolean> {
  const { consolidatedUpdates } = await import("../lib/partner-queries");
  const rows = await consolidatedUpdates({ week: "2026-12-17", partnerId: "has" });
  return rows.some((row) => row.updates === "persist check");
}

console.log("verify ok", { staff: staff.length, projects: projects.length, missions: missions.length, workplans: workplans.length });
}

main();
