export type AppRole = "SYSTEM_ADMIN" | "SITE_MANAGER" | "ACCOUNTANT";

const SITE_MANAGER_DENIED = [
  "/dashboard/admin",
  "/dashboard/finances/office",
  "/dashboard/finances/office-income",
  "/dashboard/finances/transfers",
  "/dashboard/reports/comprehensive",
  "/dashboard/reports/financial",
  "/dashboard/reports/projects",
  "/dashboard/reports/balance-sheet",
];

const ACCOUNTANT_DENIED = [
  "/dashboard/admin",
];

/** Exact paths a site manager should not land on (redirected to a role home). */
const SITE_MANAGER_REDIRECTS: Record<string, string> = {
  "/dashboard/finances": "/dashboard/finances/received",
  "/dashboard/reports": "/dashboard/reports/site",
};

export function roleHome(role: string): string {
  if (role === "SITE_MANAGER") return "/dashboard";
  if (role === "ACCOUNTANT") return "/dashboard";
  return "/dashboard";
}

export function deniedPrefix(role: string, pathname: string): string | null {
  const denied =
    role === "SITE_MANAGER" ? SITE_MANAGER_DENIED
    : role === "ACCOUNTANT" ? ACCOUNTANT_DENIED
    : [];
  return denied.find((p) => pathname === p || pathname.startsWith(p + "/")) || null;
}

export function roleRedirect(role: string, pathname: string): string | null {
  if (role === "SITE_MANAGER" && SITE_MANAGER_REDIRECTS[pathname]) {
    return SITE_MANAGER_REDIRECTS[pathname];
  }
  if (deniedPrefix(role, pathname)) return roleHome(role);
  return null;
}

export function canCreatePurchases(role: string) {
  return role === "SYSTEM_ADMIN" || role === "SITE_MANAGER";
}

export function canCreateProjects(role: string) {
  return role === "SYSTEM_ADMIN";
}

export function canManageOfficeFinances(role: string) {
  return role === "SYSTEM_ADMIN" || role === "ACCOUNTANT";
}

export function canDeleteReceipts(role: string) {
  return role === "SYSTEM_ADMIN" || role === "ACCOUNTANT";
}
