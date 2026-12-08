const EMAIL_AUTH_MESSAGES = {
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/user-not-found': 'No account found with this email.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment before trying again.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/user-disabled': 'This account has been disabled. Contact the site owner for help.',
  'auth/operation-not-allowed': 'Email/password sign-in is disabled. Enable Email/Password in Firebase Console → Authentication → Sign-in method.',
  'auth/configuration-not-found': 'Firebase Authentication is not configured for this project. Enable Email/Password in Firebase Console → Authentication → Sign-in method.',
  'auth/invalid-api-key': 'Firebase sign-in is misconfigured. Verify the web API key in js/firebase-config.js and its Google Cloud API restrictions.',
  'auth/app-not-authorized': 'This website is not authorized to use Firebase Authentication. Check the Firebase API key restrictions and authorized domains.',
  'auth/unauthorized-domain': 'This website is not authorized for sign-in. Add its domain in Firebase Console → Authentication → Settings → Authorized domains.',
  'auth/network-request-failed': 'Could not reach Firebase Authentication. Check your internet connection and the API key HTTP-referrer restrictions.'
};

export function emailLoginErrorMessage(code) {
  return EMAIL_AUTH_MESSAGES[code] || `Login failed${code ? ` (${code})` : ''}. Please try again.`;
}
