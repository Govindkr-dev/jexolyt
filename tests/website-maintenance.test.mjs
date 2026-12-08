import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../pricing-catalog.json', import.meta.url), 'utf8'));
const maintenance = catalog.services.find(service => service.id === 'maintenance');

test('publishes the three requested monthly and annual website maintenance prices', () => {
  assert.ok(maintenance);
  assert.equal(maintenance.price, 999);
  assert.deepEqual(
    ['basic', 'standard', 'premium'].map(id => maintenance.packages[id].price),
    [999, 2499, 4999]
  );
  assert.deepEqual(
    ['basic', 'standard', 'premium'].map(id => maintenance.packages[id].annualPrice),
    [9999, 24999, 49999]
  );
  assert.deepEqual(
    ['basic', 'standard', 'premium'].map(id => maintenance.packages[id].name),
    ['Basic', 'Premium', 'Advanced']
  );
});

test('keeps all requested one-time maintenance add-on starting prices', () => {
  assert.deepEqual(
    maintenance.addons.map(addon => addon.startingPrice),
    [299, 499, 499, 799, 199, 199, 499, 999, 1999, 499, 999, 799]
  );
});

test('links the main service catalogs and assistant to the maintenance plan page', () => {
  const homepage = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const services = readFileSync(new URL('../services.html', import.meta.url), 'utf8');
  const assistant = readFileSync(new URL('../js/mascot/mascot-assistant.js', import.meta.url), 'utf8');
  const maintenancePage = readFileSync(new URL('../pages/website-maintenance.html', import.meta.url), 'utf8');

  assert.match(homepage, /maintenance: '\.\/pages\/website-maintenance\.html'/);
  assert.match(services, /maintenance: '\.\/pages\/website-maintenance\.html'/);
  assert.match(assistant, /maintenance: \{ path: "pages\/website-maintenance\.html"/);
  assert.match(maintenancePage, /injectNavbar\("services"\)/);
});
