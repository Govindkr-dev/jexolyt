const REDIRECT_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/web-storage-unsupported',
  'auth/operation-not-supported-in-this-environment'
]);

const GOOGLE_AUTH_MESSAGES = {
  'auth/unauthorized-domain': 'This website is not authorized for sign-in. Add jexolyt.web.app (or your custom domain) in Firebase Console → Authentication → Settings → Authorized domains.',
  'auth/operation-not-allowed': 'Google sign-in is disabled. Enable Google under Firebase Console → Authentication → Sign-in method.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Trying the secure redirect sign-in instead…',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Another sign-in popup is already open. Close it and try again.',
  'auth/account-exists-with-different-credential': 'An account already exists with this email. Sign in using its existing method first.',
  'auth/network-request-failed': 'Firebase sign-in could not reach its service. Check the network and Google Cloud API key HTTP-referrer restrictions for jexolyt.web.app and govindkr-dev.firebaseapp.com.',
  'auth/invalid-api-key': 'Firebase sign-in is misconfigured or its API key is blocked. Verify the web API key and HTTP-referrer restrictions in Google Cloud Console.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'The Firebase web API key is invalid. Verify apiKey in js/firebase-config.js against the govindkr-dev web app settings.',
  'auth/invalid-action-code': 'This is an invalid or expired Firebase email action link. Google sign-in does not need an email verification link; start again with Continue with Google. If it persists, check that Google sign-in is enabled in Firebase Authentication.'
};

export function shouldUseGoogleRedirectFallback(code) {
  return REDIRECT_FALLBACK_CODES.has(code);
}

export function googleAuthErrorMessage(code) {
  if (code?.startsWith('auth/requests-from-referer-') && /-are-blocked\.?$/i.test(code)) {
    return 'Firebase blocked sign-in because the API key rejects this website. In Google Cloud Console → APIs & Services → Credentials, allow https://jexolyt.web.app/* and https://govindkr-dev.firebaseapp.com/* in the Firebase web API key HTTP-referrer restrictions. Also add jexolyt.web.app in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  return GOOGLE_AUTH_MESSAGES[code] || `Google sign-in failed${code ? ` (${code})` : ''}. Please try again.`;
}
