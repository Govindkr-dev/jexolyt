import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('UI/UX page and assets contain all requested packages and add-ons', () => {
  const page = fs.readFileSync('./pages/uiux-design.html', 'utf8');
  const script = fs.readFileSync('./js/uiux-design.js', 'utf8');
  for (const text of ['Basic', 'Premium', 'Advanced', 'Additional UI Screen', 'Landing Page UI', 'Dashboard UI Design', 'Mobile App UI Design', 'Website Redesign', 'Prototype Design', 'Design System Creation']) {
    assert.ok(script.includes(text), `${text} should be present`);
  }
  assert.ok(script.includes('2999'));
  assert.ok(script.includes('7999'));
  assert.ok(script.includes('14999'));
  assert.match(script, /MOST POPULAR/);
  assert.match(page, /50%/);
});

test('UI/UX service is routed to a dedicated page across catalog and navbar search', () => {
  const index = fs.readFileSync('./index.html', 'utf8');
  const services = fs.readFileSync('./services.html', 'utf8');
  const navbar = fs.readFileSync('./js/navbar.js', 'utf8');
  const mascot = fs.readFileSync('./js/mascot/mascot-assistant.js', 'utf8');
  for (const source of [index, services, navbar, mascot]) {
    assert.match(source, /uiux-design\.html/);
  }
});
