import { test, expect } from 'vitest';
import { MemoryStore } from '../server/storage.mjs';
import { createAccounts, adminSetPassword } from '../server/accounts.mjs';

test('an admin reset lets the user sign in with the new password only', async () => {
  const store = new MemoryStore();
  const svc = createAccounts(store, 'x'.repeat(48));
  expect((await svc('signup', { body: { email: 'a@b.co', name: 'A', password: 'old-password-1' }, ip: '1' })).status).toBe(200);
  expect((await adminSetPassword(store, 'A@b.co', 'short')).status).toBe(400);
  expect((await adminSetPassword(store, 'none@b.co', 'new-password-1')).status).toBe(404);
  expect((await adminSetPassword(store, 'A@b.co', 'new-password-1')).status).toBe(200);
  expect((await svc('signin', { body: { email: 'a@b.co', password: 'old-password-1' }, ip: '2' })).status).not.toBe(200);
  expect((await svc('signin', { body: { email: 'a@b.co', password: 'new-password-1' }, ip: '2' })).status).toBe(200);
});
