export type Staff = {
  id: string;
  fullName: string;
  role: string;
  isAdmin: boolean;
  active: boolean;
  sessionVersion: number;
};

export type BtorReport = {
  missionId: string;
  partnerName: string;
  staffText: string;
  datesText: string;
  locationText: string;
  objectives: string;
  activities: string;
  findings: string;
  challenges: string;
  recommendations: string;
  stakeholders: string;
  pictures: string;
};

export type BtorPhoto = {
  id: string;
  missionId: string;
  name: string;
  mime: string;
  bytes: Uint8Array;
};

export type MapTag = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  projectId: string | null;
  note: string;
  createdBy: string | null;
  createdByName: string;
};

export type Site = {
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
  active: boolean;
};

export type SiteUpdate = {
  id: string;
  siteId: string;
  progress: string;
  latestUpdate: string;
  nextStep: string;
  risk: string;
  rag: string;
  stage: string;
  status: string;
  authorId: string | null;
  authorName: string;
  source: string;
  createdAt: string;
};

export type Programme = {
  name: string;
  donor: string;
  note: string;
  active: boolean;
};

export type Project = {
  id: string;
  name: string;
  shortName: string;
  programme: string;
  partner: string;
  provinces: string[];
  status: string;
  windowText: string;
  startDate: string | null;
  endDate: string | null;
  budget: string;
  progress: string;
  ref: string;
  active: boolean;
};

export type PlanProject = {
  id: string;
  name: string;
  shortName: string;
  programme: string;
  partner: string;
  provinces: string[];
};

export type PlanDay = {
  id: string;
  staffId: string;
  day: string;
  weekStart: string;
  province: string;
  location: string;
  activity: string;
  note: string;
  projects: PlanProject[];
};

export type Mission = {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  status: string;
  location: string;
  provinces: string[];
  purpose: string;
  btorDone: boolean;
  createdBy: string | null;
  projectIds: string[];
  staffIds: string[];
  siteIds: string[];
};

export type FieldUpdate = {
  kind: "mission" | "plan";
  date: string;
  endDate: string;
  title: string;
  place: string;
  status: string;
  detail: string;
  who: string;
  href: string;
  btorDone: boolean;
};

export type WorkplanItem = {
  id: string;
  partner: string;
  project: string;
  activity: string;
  startMonth: string;
  endMonth: string;
  status: string;
  progress: string;
  source: string;
};

export type DayDraft = {
  day: string;
  province: string;
  location: string;
  activity: string;
  note: string;
  projectIds: string[];
};
