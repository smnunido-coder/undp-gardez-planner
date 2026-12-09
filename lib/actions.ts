"use server";

import { redirect } from "next/navigation";
import { requireAdmin, setSession, clearSession, getCurrentUser } from "@/lib/auth";
import { verifyPassword } from "@/lib/passwords";
import { checkSignIn } from "@/lib/sign-in";
import { connection } from "next/server";
import { AFGHAN_WEEK, canEditWeek, kabulToday, normalizeWorkDays, weekDates, weekStartFor } from "@/lib/dates";
import { ACTIVITIES, MISSION_STATUSES, PROVINCES } from "@/lib/labels";
import { sitePoint } from "@/lib/districts";
import { loginKey } from "@/lib/names";
import { saveNewSite, saveProgramme } from "@/lib/site-queries";
import {
  countActiveAdmins,
  deleteBtor,
  deleteMission,
  deleteMapTag,
  getMapTag,
  getMission,
  getProject,
  getPasswordHash,
  getStaff,
  getWorkDays,
  listProjects,
  listStaff,
  replaceStaffWeek,
  saveMapTag,
  saveMission,
  saveProject,
  saveStaff,
  setPassword,
  setWorkDays,
} from "@/lib/queries";
import type { DayDraft } from "@/lib/types";
import { cleanLine, cleanNote } from "@/lib/utils";

function notice(path: string, key: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}notice=${key}`);
}

function fail(path: string, key: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${key}`);
}

export async function login(formData: FormData) {
  const result = await checkSignIn({
    lastName: String(formData.get("lastName") ?? ""),
    staffId: String(formData.get("staffId") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!result.ok) redirect(`/login?${result.query}`);
  try {
    await setSession(result.staffId);
  } catch {
    redirect("/login?error=database");
  }
  redirect("/");
}

export async function changePassword(formData: FormData) {
  const user = await getCurrentUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const hash = await getPasswordHash(user.id);
  if (!(await verifyPassword(current, hash))) fail("/password", "password");
  await setPassword(user.id, next);
  await setSession(user.id);
  notice("/password", "password");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}

export async function saveWeek(formData: FormData) {
  const user = await getCurrentUser();
  const weekStart = String(formData.get("weekStart") ?? "");
  const workDays = await getWorkDays();
  const dates = weekDates(weekStart, workDays);
  if (!dates.length || dates[0] !== weekStart || weekStartFor(weekStart, workDays) !== weekStart) {
    fail(`/plan?week=${encodeURIComponent(weekStart)}`, "week");
  }
  await connection();
  const today = kabulToday(new Date());
  if (!canEditWeek(dates, today, user.isAdmin)) {
    fail(`/plan?week=${weekStart}`, "closed");
  }

  const known = new Set((await listProjects()).map((project) => project.id));
  const provinces = new Set<string>(PROVINCES);
  const activities = new Set<string>(ACTIVITIES.map((item) => item.id));
  const drafts = new Map<string, DayDraft>();
  for (const day of dates) {
    const province = cleanLine(formData.get(`province_${day}`), 80);
    const activity = cleanLine(formData.get(`activity_${day}`), 40);
    drafts.set(day, {
      day,
      province: provinces.has(province) ? province : "",
      location: cleanLine(formData.get(`location_${day}`), 200),
      activity: activities.has(activity) ? activity : "",
      note: cleanNote(formData.get(`note_${day}`), 1000),
      projectIds: [],
    });
  }
  for (const value of formData.getAll("project")) {
    const [day, projectId] = String(value).split("|");
    const draft = day ? drafts.get(day) : undefined;
    if (!draft || !projectId || !known.has(projectId) || draft.projectIds.includes(projectId)) continue;
    draft.projectIds.push(projectId);
  }
  await replaceStaffWeek(user.id, weekStart, [...drafts.values()]);
  redirect(`/plan?week=${weekStart}&notice=plan`);
}

export async function saveDay(formData: FormData) {
  const user = await getCurrentUser();
  const staffId = cleanLine(formData.get("staffId"), 40) || user.id;
  const day = cleanLine(formData.get("day"), 10);
  const weekStart = cleanLine(formData.get("weekStart"), 10);
  if (staffId !== user.id && !user.isAdmin) fail("/plan", "closed");
  const workDays = await getWorkDays();
  const dates = weekDates(weekStart, workDays);
  const back = `/plan?week=${encodeURIComponent(weekStart)}&staff=${encodeURIComponent(staffId)}`;
  if (!dates.includes(day) || dates[0] !== weekStart) fail(back, "week");
  await connection();
  const today = kabulToday(new Date());
  if (!canEditWeek(dates, today, user.isAdmin)) fail(back, "closed");

  const known = new Set((await listProjects()).map((project) => project.id));
  const provinces = new Set<string>(PROVINCES);
  const activities = new Set<string>(ACTIVITIES.map((item) => item.id));
  const province = cleanLine(formData.get("province"), 80);
  const activity = cleanLine(formData.get("activity"), 40);
  const draft: DayDraft = {
    day,
    province: provinces.has(province) ? province : "",
    location: cleanLine(formData.get("location"), 200),
    activity: activities.has(activity) ? activity : "",
    note: cleanNote(formData.get("note"), 1000),
    projectIds: [],
  };
  for (const value of formData.getAll("project")) {
    const projectId = String(value).split("|").pop() ?? "";
    if (!known.has(projectId) || draft.projectIds.includes(projectId)) continue;
    draft.projectIds.push(projectId);
  }
  await replaceStaffWeek(staffId, weekStart, [draft]);
  redirect(`${back}&notice=day`);
}

export async function saveWorkWeek(formData: FormData) {
  await requireAdmin();
  const picked = AFGHAN_WEEK.filter((day) => formData.getAll("day").map(Number).includes(day));
  const days = normalizeWorkDays([...picked]);
  if (!days.length) fail("/admin", "days");
  await setWorkDays(days);
  notice("/admin", "week");
}

export async function saveStaffAction(formData: FormData) {
  await requireAdmin();
  const existingId = cleanLine(formData.get("id"), 40);
  const isNew = !existingId;
  const fullName = cleanLine(formData.get("fullName"), 120);
  const role = cleanLine(formData.get("role"), 160);
  const isAdmin = formData.get("isAdmin") === "1";
  const active = formData.get("active") === "1";
  if (fullName.length < 2 || !loginKey(fullName)) fail(`/admin?staff=${existingId || "new"}`, "name");

  if (!isNew) {
    const existing = await getStaff(existingId);
    if (!existing) fail("/admin", "name");
    const droppingAdmin = existing.isAdmin && existing.active && (!isAdmin || !active);
    if (droppingAdmin && (await countActiveAdmins(existingId)) === 0) {
      fail(`/admin?staff=${existingId}`, "last-admin");
    }
  }

  const id = isNew ? `STF-${crypto.randomUUID().slice(0, 8)}` : existingId;
  const typed = String(formData.get("password") ?? "");
  if (isNew && typed.length === 0) fail(`/admin?staff=new`, "password-needed");
  const password = typed.length > 0 ? typed : null;
  await saveStaff({ id, fullName, role, isAdmin, active, isNew, password });
  if (password !== null && id === (await getCurrentUser()).id) await setSession(id);
  notice("/admin", "staff");
}

export async function saveProjectAction(formData: FormData) {
  await requireAdmin();
  const existingId = cleanLine(formData.get("id"), 80);
  const isNew = !existingId;
  const name = cleanLine(formData.get("name"), 240);
  const shortName = cleanLine(formData.get("shortName"), 40);
  const programme = cleanLine(formData.get("programme"), 80);
  const partner = cleanLine(formData.get("partner"), 80);
  const status = cleanLine(formData.get("status"), 80);
  const startDate = cleanLine(formData.get("startDate"), 10);
  const endDate = cleanLine(formData.get("endDate"), 10);
  const provinces = formData
    .getAll("province")
    .map((value) => cleanLine(value, 40))
    .filter((value) => (PROVINCES as readonly string[]).includes(value));
  if (!name || !shortName || !programme || !partner || !status || provinces.length === 0) {
    fail(`/admin?project=${existingId || "new"}`, "project");
  }
  if (startDate && endDate && endDate < startDate) fail(`/admin?project=${existingId || "new"}`, "dates");
  if (!isNew && !(await getProject(existingId))) fail("/admin", "project");

  const id = isNew ? `PRJ-${crypto.randomUUID().slice(0, 8)}` : existingId;
  const windowText = cleanLine(formData.get("windowText"), 80);
  await saveProject({
    id,
    name,
    shortName,
    programme,
    partner,
    provinces,
    status,
    windowText: windowText || (startDate && endDate ? `${startDate.slice(0, 7)} to ${endDate.slice(0, 7)}` : ""),
    startDate: startDate || null,
    endDate: endDate || null,
    budget: cleanLine(formData.get("budget"), 80),
    progress: cleanLine(formData.get("progress"), 40),
    ref: cleanLine(formData.get("ref"), 80),
    active: formData.get("active") === "1",
    isNew,
  });
  notice("/admin", "project");
}

export async function saveMissionAction(formData: FormData) {
  const user = await getCurrentUser();
  const existingId = cleanLine(formData.get("id"), 40);
  const isNew = !existingId;
  const title = cleanLine(formData.get("title"), 180);
  const startDate = cleanLine(formData.get("startDate"), 10);
  const endDate = cleanLine(formData.get("endDate"), 10);
  const status = cleanLine(formData.get("status"), 80);
  const purpose = cleanNote(formData.get("purpose"), 2000);
  if (!title || !startDate || !endDate || !purpose || !MISSION_STATUSES.includes(status as (typeof MISSION_STATUSES)[number])) {
    fail(isNew ? "/missions/new" : `/missions/${existingId}`, "mission");
  }
  if (endDate < startDate) fail(isNew ? "/missions/new" : `/missions/${existingId}`, "dates");
  if (!isNew && !(await getMission(existingId))) fail("/missions", "mission");

  const staffIds = new Set((await listStaff()).map((person) => person.id));
  const projectIds = new Set((await listProjects()).map((project) => project.id));
  const id = isNew ? `MIS-${startDate.replaceAll("-", "")}-${crypto.randomUUID().slice(0, 4)}` : existingId;
  const previous = isNew ? undefined : await getMission(existingId);
  await saveMission({
    id,
    title,
    startDate,
    endDate,
    status,
    location: cleanLine(formData.get("location"), 200),
    provinces: formData
      .getAll("province")
      .map((value) => cleanLine(value, 40))
      .filter((value) => (PROVINCES as readonly string[]).includes(value)),
    purpose,
    btorDone: formData.get("btor") === "yes",
    createdBy: previous?.createdBy ?? user.id,
    projectIds: formData.getAll("missionProject").map(String).filter((value) => projectIds.has(value)),
    staffIds: formData.getAll("traveller").map(String).filter((value) => staffIds.has(value)),
    siteIds: formData.getAll("site").map((value) => cleanLine(value, 40)).filter(Boolean),
    isNew,
  });
  redirect(`/missions/${id}?notice=mission`);
}

export async function saveProgrammeAction(formData: FormData) {
  await getCurrentUser();
  const name = cleanLine(formData.get("name"), 80);
  if (!name) fail("/sites/new", "name");
  await saveProgramme({ name, donor: cleanLine(formData.get("donor"), 80), note: cleanLine(formData.get("note"), 200) });
  notice("/sites/new", "programme");
}

export async function saveSiteAction(formData: FormData) {
  const user = await getCurrentUser();
  const activity = cleanLine(formData.get("activity"), 200);
  const programme = cleanLine(formData.get("programme"), 80);
  const province = cleanLine(formData.get("province"), 40);
  const district = cleanLine(formData.get("district"), 80);
  if (!activity || !programme) fail("/sites/new", "project");
  const point = sitePoint(province, district, 0);
  const id = `SER-N-${crypto.randomUUID().slice(0, 6)}`;
  await saveNewSite({
    id,
    activity,
    sector: cleanLine(formData.get("sector"), 80),
    programme,
    donor: cleanLine(formData.get("donor"), 80),
    partner: cleanLine(formData.get("partner"), 80),
    contractRef: cleanLine(formData.get("contractRef"), 80),
    province,
    district,
    villages: cleanLine(formData.get("villages"), 200),
    units: "",
    status: cleanLine(formData.get("status"), 80) || "Planned",
    stage: cleanLine(formData.get("stage"), 40),
    startDate: null,
    endDate: null,
    progress: "",
    budget: "",
    latestUpdate: "",
    updateDate: null,
    nextStep: "",
    risk: "",
    rag: "",
    focal: cleanLine(formData.get("focal"), 80),
    dataNote: "",
    projectId: null,
    lat: point.lat,
    lng: point.lng,
    active: true,
    authorId: user.id,
  });
  redirect(`/sites/${id}?notice=site`);
}

export async function saveMapTagAction(formData: FormData) {
  const user = await getCurrentUser();
  const name = cleanLine(formData.get("name"), 120);
  const lat = Number(formData.get("lat"));
  const lng = Number(formData.get("lng"));
  const projectId = cleanLine(formData.get("projectId"), 80);
  const note = cleanNote(formData.get("note"), 1000);
  const inside = Number.isFinite(lat) && Number.isFinite(lng) && lat >= 29 && lat <= 39 && lng >= 60 && lng <= 75;
  if (!name || !inside) fail("/map", "tag");
  if (projectId && !(await listProjects()).some((project) => project.id === projectId)) fail("/map", "tag");
  await saveMapTag({ name, lat, lng, projectId: projectId || null, note, createdBy: user.id });
  notice("/map", "tag");
}

export async function deleteMapTagAction(formData: FormData) {
  const user = await getCurrentUser();
  const id = cleanLine(formData.get("id"), 40);
  const tag = id ? await getMapTag(id) : undefined;
  if (!tag) redirect("/map");
  if (tag.createdBy !== user.id && !user.isAdmin) fail("/map", "tag");
  await deleteMapTag(id);
  notice("/map", "tag-deleted");
}

export async function deleteBtorAction(formData: FormData) {
  await getCurrentUser();
  const id = cleanLine(formData.get("id"), 40);
  if (formData.get("confirm") !== "yes" || !id) fail(`/missions/${id}/btor`, "mission");
  await deleteBtor(id);
  redirect(`/missions/${id}?notice=btor-deleted`);
}

export async function deleteMissionAction(formData: FormData) {
  await getCurrentUser();
  const id = cleanLine(formData.get("id"), 40);
  if (formData.get("confirm") !== "yes" || !id) fail(`/missions/${id}`, "mission");
  await deleteMission(id);
  redirect("/missions?notice=mission-deleted");
}
