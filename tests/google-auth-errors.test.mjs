import test from 'node:test';
import assert from 'node:assert/strict';
import {
  googleAuthErrorMessage,
  shouldUseGoogleRedirectFallback
} from '../js/google-auth-errors.mjs';

test('uses redirect sign-in for popup environments that cannot complete auth', () => {
  assert.equal(shouldUseGoogleRedirectFallback('auth/popup-blocked'), true);
  assert.equal(shouldUseGoogleRedirectFallback('auth/web-storage-unsupported'), true);
  assert.equal(shouldUseGoogleRedirectFallback('auth/unauthorized-domain'), false);
  assert.equal(shouldUseGoogleRedirectFallback('auth/popup-closed-by-user'), false);
});

test('explains Firebase setup errors instead of hiding them', () => {
  assert.match(googleAuthErrorMessage('auth/unauthorized-domain'), /Authorized domains/);
  assert.match(googleAuthErrorMessage('auth/operation-not-allowed'), /Enable Google/);
  assert.match(googleAuthErrorMessage('auth/invalid-action-code'), /Google sign-in does not need an email verification link/);
  assert.match(googleAuthErrorMessage('auth/network-request-failed'), /network/i);
  const blockedReferrerMessage = googleAuthErrorMessage(
    'auth/requests-from-referer-https://jexolyt.web.app-are-blocked.'
  );
  assert.match(blockedReferrerMessage, /https:\/\/jexolyt\.web\.app/);
  assert.match(blockedReferrerMessage, /https:\/\/govindkr-dev\.firebaseapp\.com/);
  assert.match(blockedReferrerMessage, /Authorized domains/);
  assert.match(googleAuthErrorMessage('auth/unknown-error'), /auth\/unknown-error/);
});
