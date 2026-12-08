import test from 'node:test';
import assert from 'node:assert/strict';
import { emailLoginErrorMessage } from '../js/email-auth-errors.mjs';

test('explains common Firebase email sign-in failures', () => {
  assert.match(emailLoginErrorMessage('auth/invalid-credential'), /Incorrect email or password/);
  assert.match(emailLoginErrorMessage('auth/operation-not-allowed'), /Enable Email\/Password/);
  assert.match(emailLoginErrorMessage('auth/configuration-not-found'), /not configured/);
  assert.match(emailLoginErrorMessage('auth/network-request-failed'), /internet connection/);
  assert.match(emailLoginErrorMessage('auth/invalid-api-key'), /web API key/);
});

test('keeps the Firebase error code visible when no specific message exists', () => {
  assert.match(emailLoginErrorMessage('auth/unexpected-error'), /auth\/unexpected-error/);
  assert.match(emailLoginErrorMessage(undefined), /Login failed/);
});
