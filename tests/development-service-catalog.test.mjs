import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVELOPMENT_SERVICE_CATALOG } from '../js/development-service-catalog.js';

test('keeps the separate website and full-stack service menus complete and distinct', () => {
  const website = DEVELOPMENT_SERVICE_CATALOG.website;
  const webapp = DEVELOPMENT_SERVICE_CATALOG.webapp;

  assert.equal(website.services.length, 10);
  assert.equal(webapp.services.length, 10);
  assert.deepEqual(website.services.find(service => service.name === 'Landing Page').prices, [1999, 3999, 6999]);
  assert.deepEqual(webapp.services.find(service => service.name === 'CRM System').prices, [14999, 29999, 59999]);
  assert.notDeepEqual(website.services.map(service => service.name), webapp.services.map(service => service.name));
});

test('keeps all displayed service rates valid and the open-ended app price marked', () => {
  for (const category of Object.values(DEVELOPMENT_SERVICE_CATALOG)) {
    assert.equal(category.packages.length, 3);
    for (const service of category.services) {
      assert.equal(service.prices.length, 3, `${service.name} should have three tier prices`);
      assert.ok(service.prices.every(price => Number.isSafeInteger(price) && price > 0));
    }
  }

  const customApp = DEVELOPMENT_SERVICE_CATALOG.webapp.services.find(service => service.name === 'Custom Web Application');
  assert.equal(customApp.priceSuffixes[2], '+');
  assert.equal(DEVELOPMENT_SERVICE_CATALOG.webapp.packages[2].price, '₹49,999+');
});
