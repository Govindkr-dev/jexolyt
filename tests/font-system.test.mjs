import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('global stylesheet declares the four-font role system', () => {
  const css = fs.readFileSync('./css/main.css', 'utf8');
  for (const family of ['Sora', 'Manrope', 'Plus Jakarta Sans', 'Space Grotesk']) {
    assert.match(css, new RegExp(family));
  }
  assert.match(css, /--font-heading:\s*'Sora'/);
  assert.match(css, /--font-body:\s*'Manrope'/);
  assert.match(css, /--font-ui:\s*'Plus Jakarta Sans'/);
  assert.match(css, /--font-technical:\s*'Space Grotesk'/);
});

test('standalone pages load the global font stylesheet', () => {
  for (const file of ['./pages/chat.html', './pages/register.html', './pages/staff-dashboard.html', './pages/dashboard.html']) {
    const html = fs.readFileSync(file, 'utf8');
    assert.match(html, /css\/main\.css/);
  }
});
