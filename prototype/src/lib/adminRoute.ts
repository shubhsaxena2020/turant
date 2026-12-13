export type DashboardView = 'wait' | 'to-admin' | 'sign-in' | 'admins-only';
/** /dashboard is admin-only: admins go to /admin, everyone else sees "Admins only". `admin` is null until /api/admin has answered. */
export function dashboardView(signedIn: boolean, checked: boolean, admin: boolean | null): DashboardView {
  if (!checked) return 'wait';
  if (!signedIn) return 'sign-in';
  if (admin === null) return 'wait';
  return admin ? 'to-admin' : 'admins-only';
}
