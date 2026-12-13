export type PartnerAccount = {
  id: string;
  name: string;
  username: string;
  project: string;
  province: string;
  focal: string;
  email: string;
  active: boolean;
  sessionVersion: number;
  sort: number;
};

export type PartnerActivity = {
  id: string;
  partnerId: string;
  name: string;
  sort: number;
};

export type PartnerWeek = {
  ending: string;
  label: string;
  biweekly: boolean;
};

export type PartnerUpdate = {
  activityId: string;
  weekEnding: string;
  updates: string;
  plan: string;
  issues: string;
  discussion: string;
  addToLog: boolean;
};

export type PartnerIssue = {
  id: string;
  activityId: string | null;
  weekEnding: string;
  partnerId: string;
  partnerName: string;
  project: string;
  activityName: string;
  issue: string;
  status: string;
  actionBy: string;
  remarks: string;
  source: string;
};

export const ISSUE_STATUSES = ["Open", "In progress", "Resolved"] as const;
