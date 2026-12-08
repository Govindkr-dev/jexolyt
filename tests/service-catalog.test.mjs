import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUSINESS_WHATSAPP_NUMBER,
  HOMEPAGE_HIDDEN_SERVICE_IDS,
  SERVICES,
  buildWhatsAppUrl,
  formatServicePrice
} from '../js/service-catalog.js';

test('keeps the complete service catalog priced and ready to extend', () => {
  const ids = SERVICES.map(service => service.id);
  assert.equal(new Set(ids).size, SERVICES.length);
  for (const id of ['maintenance', 'graphics', 'seo', 'documents']) {
    assert.ok(SERVICES.some(service => service.id === id), `missing ${id}`);
  }
  assert.equal(formatServicePrice(SERVICES.find(service => service.id === 'maintenance')), '₹999/mo');
  assert.equal(formatServicePrice(SERVICES.find(service => service.id === 'marketing')), '₹1,999/mo');
  assert.equal(formatServicePrice(SERVICES.find(service => service.id === 'documents')), '₹999');
});

test('keeps selected catalog services off the homepage while showing the remaining services', () => {
  const homepageServices = SERVICES.filter(service => !HOMEPAGE_HIDDEN_SERVICE_IDS.includes(service.id));
  assert.deepEqual(HOMEPAGE_HIDDEN_SERVICE_IDS, [
    'website', 'graphics', 'marketing', 'maintenance', 'documents', 'seo'
  ]);
  assert.equal(homepageServices.length, 6);
  assert.ok(homepageServices.every(service => !HOMEPAGE_HIDDEN_SERVICE_IDS.includes(service.id)));
  assert.ok(HOMEPAGE_HIDDEN_SERVICE_IDS.every(id => SERVICES.some(service => service.id === id)));
});

test('routes WhatsApp click-to-chat to the configured JEXOLYT business number', () => {
  assert.equal(BUSINESS_WHATSAPP_NUMBER, '917323048982');
  const url = new URL(buildWhatsAppUrl('Name: Test\nMessage: Hello'));
  assert.equal(url.hostname, 'wa.me');
  assert.equal(url.pathname, '/917323048982');
  assert.equal(url.searchParams.get('text'), 'Name: Test\nMessage: Hello');
});
