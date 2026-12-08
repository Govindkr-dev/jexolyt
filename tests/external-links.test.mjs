import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExternalLink } from '../js/external-links.mjs';

test('detects supported platforms and subdomains', () => {
  assert.deepEqual(parseExternalLink('https://www.github.com/example/project'), {
    url: 'https://www.github.com/example/project',
    hostname: 'github.com',
    label: 'GitHub',
    platform: 'github'
  });
  assert.equal(parseExternalLink('https://play.google.com/store/apps/details?id=x').label, 'Google Play');
  assert.equal(parseExternalLink('https://gist.github.com/user/id').platform, 'github');
});

test('uses the hostname label for unknown platforms', () => {
  assert.deepEqual(parseExternalLink('https://portfolio.example/work'), {
    url: 'https://portfolio.example/work',
    hostname: 'portfolio.example',
    label: 'portfolio.example',
    platform: 'external'
  });
});

test('rejects invalid URLs and non-web protocols', () => {
  assert.equal(parseExternalLink('javascript:alert(1)'), null);
  assert.equal(parseExternalLink('not a url'), null);
  assert.equal(parseExternalLink('https://user:password@example.com'), null);
  assert.equal(parseExternalLink(undefined), null);
});
