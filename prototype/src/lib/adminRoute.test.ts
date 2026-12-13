import { expect, it } from 'vitest';
import { dashboardView } from './adminRoute';

it('sends admins to /admin and shows non-admins no dashboard', () => {
  expect(dashboardView(true, true, true)).toBe('to-admin');
  expect(dashboardView(true, true, false)).toBe('admins-only');
  expect(dashboardView(false, true, null)).toBe('sign-in');
  expect(dashboardView(true, true, null)).toBe('wait');
  expect(dashboardView(false, false, null)).toBe('wait');
});
