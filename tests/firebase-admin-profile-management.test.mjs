import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const adminPage = readFileSync(new URL('../pages/firebase-admin.html', import.meta.url), 'utf8');
const server = readFileSync(new URL('../server/server.js', import.meta.url), 'utf8');
const ownerRoutes = readFileSync(new URL('../server/src/routes/firebaseOwnerRoutes.js', import.meta.url), 'utf8');

test('Firebase admin lets owners edit or remove team and network member profiles', () => {
  assert.match(adminPage, /data-profile-action="edit" data-profile-type="staff"/);
  assert.match(adminPage, /data-profile-action="delete" data-profile-type="staff"/);
  assert.match(adminPage, /data-profile-action="edit" data-profile-type="member"/);
  assert.match(adminPage, /data-profile-action="delete" data-profile-type="member"/);
  assert.match(adminPage, /firebaseOwnerApiRequest\('PATCH', `profiles\/\$\{type\}/);
  assert.match(adminPage, /firebaseOwnerApiRequest\('DELETE', `profiles\/\$\{type\}/);
  assert.match(adminPage, /profile-editor-dialog/);
});

test('Firebase application review and team provisioning use the Firebase-owner routes', () => {
  assert.match(adminPage, /updateStatus\('applications','\$\{d\.id\}','accepted',this\)/);
  assert.match(adminPage, /updateStatus\('applications','\$\{d\.id\}','rejected',this\)/);
  assert.match(server, /app\.use\(\s*"\/api\/admin\/firebase"[\s\S]*?firebaseOwnerRoutes\s*\);[\s\S]*?app\.use\(\s*"\/api\/admin"/);
  assert.match(ownerRoutes, /router\.post\(\s*"\/staff\/provision"/);
  assert.match(ownerRoutes, /router\.patch\(\s*"\/applications\/:id\/status"/);
});
