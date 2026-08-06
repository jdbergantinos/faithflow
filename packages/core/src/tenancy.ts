export const CHURCH_ROLES = [
  "owner",
  "admin",
  "staff",
  "group_leader",
  "volunteer",
  "member",
] as const;

export type ChurchRole = (typeof CHURCH_ROLES)[number];

export const PLANS = ["free", "essentials", "growth", "unlimited"] as const;

export type Plan = (typeof PLANS)[number];

/** Roles allowed to access the admin dashboard at all. */
export const ADMIN_ROLES: ChurchRole[] = ["owner", "admin", "staff"];

/** Roles allowed to manage church settings, billing, and memberships. */
export const MANAGER_ROLES: ChurchRole[] = ["owner", "admin"];

const ROLE_RANK: Record<ChurchRole, number> = {
  owner: 5,
  admin: 4,
  staff: 3,
  group_leader: 2,
  volunteer: 1,
  member: 0,
};

/** True when `role` is at least as privileged as `required`. */
export function roleAtLeast(role: ChurchRole, required: ChurchRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required];
}

export interface PlanLimits {
  people: number | null; // null = unlimited
  modules: string[];
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    people: 150,
    modules: ["people", "groups", "attendance", "discipleship", "church_page"],
  },
  essentials: {
    people: 500,
    modules: [
      "people",
      "groups",
      "attendance",
      "discipleship",
      "church_page",
      "checkin",
      "events",
      "volunteers",
      "tasks",
    ],
  },
  growth: {
    people: 2000,
    modules: [
      "people",
      "groups",
      "attendance",
      "discipleship",
      "church_page",
      "checkin",
      "events",
      "volunteers",
      "tasks",
      "giving",
      "workflows",
      "worship",
      "messaging",
      "reports",
    ],
  },
  unlimited: {
    people: null,
    modules: [
      "people",
      "groups",
      "attendance",
      "discipleship",
      "church_page",
      "checkin",
      "events",
      "volunteers",
      "tasks",
      "giving",
      "workflows",
      "worship",
      "messaging",
      "reports",
      "multi_campus",
      "api",
      "branded_pwa",
    ],
  },
};

export function planIncludes(plan: Plan, module: string): boolean {
  return PLAN_LIMITS[plan].modules.includes(module);
}
