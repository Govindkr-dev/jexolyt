/* ============================================================
   CodeChat — app.js
   Full frontend logic. Replace Firebase stub calls with real
   Firebase SDK once you configure firebase-config.html.
   ============================================================ */

'use strict';

// ─── State ───────────────────────────────────────────────────
const STATE = {
  currentUser: null,
  currentChat: null,
  chats: [],
  messages: {},         // chatId -> [msg, ...]
  replyTo: null,
  filter: 'all',
  theme: localStorage.getItem('cc_theme') || 'matrix',
  typingTimeout: null,
  authMethod: { login: 'email', signup: 'email' },
  usersCache: {},        // uid -> user doc (live, from Firestore)
  unsubs: [],             // active Firestore listener unsubscribe fns
};

const GREEN_ERA_ID = 'green-era-global';

const BOT_ID = 'codebot';
const BOT_CHAT_ID = 'bot_chat';

const EMOJIS = ['😀','😂','🥲','😊','😎','🤩','🥳','😍','🤔','😤','💀','👾',
  '🔥','💻','⚡','🛠','🧠','👀','🚀','💡','✅','❌','🐛','🎯',
  '🔴','🟢','🟡','⚙️','📦','🗂','🔒','🔑','🌐','📡','💾','🖥'];

// ─── Live data (replaces old DEMO_USERS / DEMO_CHATS) ─────────
// Users come from the Firestore "users" collection via watchUsers().
// Chats/messages come from the "chats" collection + its "messages"
// subcollection via watchMyChats() / watchMessages().

// ─── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(STATE.theme);
  initMatrix();
  initEmojiPicker();
  initGlobalShortcuts();

  // Real Firebase auth state (replaces the old localStorage('cc_user') check)
  firebase.onAuthStateChanged(firebase.auth, (fbUser) => {
    if (fbUser) {
      loadCurrentUserAndBoot(fbUser);
    } else {
      unsubscribeAll();
      STATE.currentUser = null;
      document.getElementById('appScreen').classList.add('hidden');
      document.getElementById('authScreen').classList.remove('hidden');
    }
  });
});

// Mark the user offline on tab close (best-effort presence)
window.addEventListener('beforeunload', () => {
  if (STATE.currentUser) {
    try {
      firebase.updateDoc(firebase.doc(firebase.db, 'users', STATE.currentUser.id), { online: false });
    } catch (e) {}
  }
});

// Load the Firestore user profile for a signed-in Firebase Auth user,
// creating it if missing (e.g. account existed in Auth but not Firestore yet),
// then boot the app.
async function loadCurrentUserAndBoot(fbUser) {
  try {
    const ref = firebase.doc(firebase.db, 'users', fbUser.uid);
    let snap = await firebase.getDoc(ref);
    if (!snap.exists()) {
      const fallback = {
        uid: fbUser.uid,
        username: (fbUser.email || 'user').split('@')[0],
        email: fbUser.email && !fbUser.email.endsWith('@codechat.phone') ? fbUser.email : null,
        phone: null,
        stack: '',
        statusMsg: '',
        online: true,
        createdAt: firebase.serverTimestamp(),
      };
      await firebase.setDoc(ref, fallback);
      snap = await firebase.getDoc(ref);
    }
    STATE.currentUser = { id: fbUser.uid, ...snap.data() };
    bootApp();
  } catch (e) {
    console.error('[CodeChat] loadCurrentUserAndBoot failed:', e);
    // Surface the real Firebase error (e.g. "permission-denied" usually means
    // Firestore rules haven't been published yet) instead of a vague message.
    const code = e && e.code ? ` [${e.code}]` : '';
    showAuthError(`// could not load your profile${code} — check Firestore is created & rules are published`);
    // Auth succeeded but we can't proceed without a profile — sign back out
    // so the person lands on a clean login screen instead of a stuck app.
    try { await firebase.signOut(firebase.auth); } catch (e2) {}
  }
}

function unsubscribeAll() {
  STATE.unsubs.forEach(u => { try { u(); } catch (e) {} });
  STATE.unsubs = [];
  if (typeof msgUnsub === 'function') { try { msgUnsub(); } catch (e) {} msgUnsub = null; }
}

// ─── Auth ─────────────────────────────────────────────────────
function switchTab(tab) {
  document.getElementById('loginForm').classList.toggle('hidden', tab !== 'login');
  document.getElementById('signupForm').classList.toggle('hidden', tab !== 'signup');
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('signupTab').classList.toggle('active', tab === 'signup');
  document.getElementById('authError').classList.add('hidden');
}

// Switch between email/phone for either the login or signup form.
// Both methods now use a password — there's no OTP step any more.
function setAuthMethod(form, method) {
  STATE.authMethod[form] = method;

  const isPhone = method === 'phone';
  document.getElementById(`${form}MethodEmail`).classList.toggle('active', !isPhone);
  document.getElementById(`${form}MethodPhone`).classList.toggle('active', isPhone);
  document.getElementById(`${form}EmailGroup`).classList.toggle('hidden', isPhone);
  document.getElementById(`${form}PhoneGroup`).classList.toggle('hidden', !isPhone);

  const submitBtn = document.getElementById(`${form}SubmitBtn`);
  if (submitBtn) {
    submitBtn.innerHTML = form === 'login'
      ? '<span class="btn-prefix">&gt;</span> Login'
      : '<span class="btn-prefix">&gt;</span> Create Account';
  }

  if (form === 'login') {
    // Password reset only makes sense for a real email address
    document.getElementById('loginResetLink').classList.toggle('hidden', isPhone);
  }

  document.getElementById('authError').classList.add('hidden');
}

// Firebase Auth needs an email+password pair. For phone signups (no OTP),
// we derive a stable, private "synthetic" email from the phone number so
// Firebase still does real password hashing/verification for us — the
// person never sees or types this address, they just use their phone+password.
function phoneToSyntheticEmail(countryCode, phone) {
  const digits = (countryCode + phone).replace(/[^0-9]/g, '');
  return `p${digits}@codechat.phone`;
}

function friendlyAuthError(err) {
  const code = (err && err.code) || '';
  if (code.includes('email-already-in-use')) return 'an account already exists with this email / mobile number';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'incorrect email/mobile or password';
  if (code.includes('weak-password')) return 'password is too weak';
  if (code.includes('invalid-email')) return 'enter a valid email address';
  if (code.includes('too-many-requests')) return 'too many attempts — try again in a bit';
  return (err && err.message ? err.message.replace('Firebase: ', '').replace(/\(auth\/.*\)\.?/, '') : 'something went wrong, try again');
}

async function handleLogin() {
  const method = STATE.authMethod.login;
  let email;

  if (method === 'phone') {
    const cc = document.getElementById('loginCountryCode').value;
    const phone = document.getElementById('loginPhone').value.trim();
    if (!phone || phone.length < 6) {
      showAuthError('// enter a valid mobile number');
      return;
    }
    email = phoneToSyntheticEmail(cc, phone);
  } else {
    email = document.getElementById('loginEmail').value.trim();
    if (!email) {
      showAuthError('// email is required');
      return;
    }
  }

  const pass = document.getElementById('loginPassword').value;
  if (!pass) {
    showAuthError('// password is required');
    return;
  }

  const btn = document.getElementById('loginSubmitBtn');
  btn.disabled = true;
  try {
    await firebase.signInWithEmailAndPassword(firebase.auth, email, pass);
    // onAuthStateChanged picks this up and calls bootApp()
  } catch (err) {
    console.error('[CodeChat] handleLogin failed:', err);
    showAuthError('// ' + friendlyAuthError(err) + (err && err.code ? ` [${err.code}]` : ''));
  } finally {
    btn.disabled = false;
  }
}

async function handleSignup() {
  const method = STATE.authMethod.signup;
  const username = document.getElementById('signupUsername').value.trim();

  if (!username) {
    showAuthError('// username is required');
    return;
  }

  let email;
  let phoneDisplay = null;
  if (method === 'phone') {
    const cc = document.getElementById('signupCountryCode').value;
    const phone = document.getElementById('signupPhone').value.trim();
    if (!phone || phone.length < 6) {
      showAuthError('// enter a valid mobile number');
      return;
    }
    email = phoneToSyntheticEmail(cc, phone);
    phoneDisplay = `${cc} ${phone}`;
  } else {
    email = document.getElementById('signupEmail').value.trim();
    if (!email) {
      showAuthError('// email is required');
      return;
    }
  }

  const pass  = document.getElementById('signupPassword').value;
  const stack = document.getElementById('signupStack').value.trim();

  if (!pass) {
    showAuthError('// password is required');
    return;
  }
  if (pass.length < 8) {
    showAuthError('// password must be at least 8 chars');
    return;
  }

  const btn = document.getElementById('signupSubmitBtn');
  btn.disabled = true;
  let cred = null;
  try {
    cred = await firebase.createUserWithEmailAndPassword(firebase.auth, email, pass);
    const uid = cred.user.uid;
    const userDoc = {
      uid,
      username,
      email: method === 'email' ? email : null,
      phone: phoneDisplay,
      stack: stack || '',
      statusMsg: '',
      online: true,
      createdAt: firebase.serverTimestamp(),
    };
    await firebase.setDoc(firebase.doc(firebase.db, 'users', uid), userDoc);
    await joinGreenEra(uid);
    // onAuthStateChanged picks this up and calls bootApp()
  } catch (err) {
    console.error('[CodeChat] handleSignup failed:', err);
    // If the Auth account got created but the Firestore profile write failed
    // (almost always a Firestore rules/setup problem), delete the orphaned
    // Auth account — otherwise every future login for this email/number
    // would keep failing with "could not load your profile".
    if (cred && cred.user) {
      try { await firebase.deleteUser(cred.user); } catch (e2) { try { await firebase.signOut(firebase.auth); } catch (e3) {} }
    }
    showAuthError('// ' + friendlyAuthError(err) + (err && err.code ? ` [${err.code}]` : ''));
  } finally {
    btn.disabled = false;
  }
}

// Every account (new or existing) is auto-added to the default "Green Era"
// community group, created once on first use.
async function joinGreenEra(uid) {
  const ref = firebase.doc(firebase.db, 'chats', GREEN_ERA_ID);
  const snap = await firebase.getDoc(ref);
  if (!snap.exists()) {
    await firebase.setDoc(ref, {
      type: 'group',
      name: 'Green Era',
      desc: 'Default community group — everyone\'s welcome 🌱',
      members: [uid],
      pinned: true,
      lastMsg: '// Welcome to Green Era',
      lastTime: currentTime(),
      lastTimestamp: firebase.serverTimestamp(),
      createdBy: uid,
      createdAt: firebase.serverTimestamp(),
    });
  } else if (!(snap.data().members || []).includes(uid)) {
    await firebase.updateDoc(ref, { members: firebase.arrayUnion(uid) });
  }
}

async function showReset() {
  const email = document.getElementById('loginEmail').value.trim();
  if (!email) {
    toast('// enter your email first', 'error');
    return;
  }
  try {
    await firebase.sendPasswordResetEmail(firebase.auth, email);
    toast(`// Reset link sent to ${email}`);
  } catch (err) {
    toast('// ' + friendlyAuthError(err), 'error');
  }
}

async function handleLogout() {
  try {
    if (STATE.currentUser) {
      await firebase.updateDoc(firebase.doc(firebase.db, 'users', STATE.currentUser.id), { online: false });
    }
    await firebase.signOut(firebase.auth);
  } catch (e) {}
  unsubscribeAll();
  STATE.currentUser = null;
  STATE.currentChat = null;
  STATE.chats = [];
  STATE.messages = {};
  closeModal('settingsModal');
  document.getElementById('appScreen').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  toast('// Logged out');
}

function showAuthError(msg) {
  const el = document.getElementById('authError');
  el.textContent = msg;
  el.classList.remove('hidden');
}

// ─── Boot App ─────────────────────────────────────────────────
function bootApp() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');

  STATE.chats = [];
  STATE.messages = {};

  ensureBotChat();
  renderMyProfile();
  renderChatList(currentVisibleChats());

  watchUsers();
  watchMyChats();
  joinGreenEra(STATE.currentUser.id).catch(() => {});
  firebase.updateDoc(firebase.doc(firebase.db, 'users', STATE.currentUser.id), { online: true }).catch(() => {});

  toast(`// Logged in as ${STATE.currentUser.username}`);
  maybeShowOnboarding();
}

// Returns STATE.chats filtered by the active filter tab + search box,
// the same logic setFilter()/filterChats() apply — kept in one place so
// live Firestore updates re-render with whatever the user currently sees.
function currentVisibleChats() {
  let list = STATE.chats;
  if (STATE.filter === 'direct') list = list.filter(c => c.type === 'direct');
  else if (STATE.filter === 'group') list = list.filter(c => c.type === 'group');
  else if (STATE.filter === 'unread') list = list.filter(c => c.unread > 0);

  const q = (document.getElementById('searchInput')?.value || '').toLowerCase();
  if (q) list = list.filter(c => c.name.toLowerCase().includes(q) || (c.lastMsg || '').toLowerCase().includes(q));
  return list;
}

// Live "users" collection — powers user search, sender names, online dots.
function watchUsers() {
  const unsub = firebase.onSnapshot(firebase.collection(firebase.db, 'users'), snap => {
    const cache = {};
    snap.forEach(d => { cache[d.id] = { id: d.id, ...d.data() }; });
    STATE.usersCache = cache;
    renderChatList(currentVisibleChats());
    if (STATE.currentChat) refreshChatHeader(STATE.currentChat);
  });
  STATE.unsubs.push(unsub);
}

// Live "chats" collection, scoped to chats the current user is a member of
// (this is what makes the Green Era group, DMs, and other groups appear).
function watchMyChats() {
  const q = firebase.query(
    firebase.collection(firebase.db, 'chats'),
    firebase.where('members', 'array-contains', STATE.currentUser.id)
  );
  const unsub = firebase.onSnapshot(q, snap => {
    const fsChats = [];
    snap.forEach(d => fsChats.push(mapChatDoc(d.id, d.data())));
    fsChats.sort((a, b) => (b._ts || 0) - (a._ts || 0));

    const botChat = STATE.chats.find(c => c.id === BOT_CHAT_ID);
    STATE.chats = botChat ? [botChat, ...fsChats] : fsChats;

    renderChatList(currentVisibleChats());
    if (STATE.currentChat) refreshChatHeader(STATE.currentChat);
  });
  STATE.unsubs.push(unsub);
}

function mapChatDoc(id, data) {
  const members = data.members || [];
  let displayName = data.name;
  let online = false;
  let peerId = null;

  if (data.type === 'direct') {
    peerId = members.find(m => m !== STATE.currentUser.id) || null;
    const peer = peerId ? STATE.usersCache[peerId] : null;
    displayName = peer ? peer.username : data.name;
    online = peer ? !!peer.online : false;
  }

  return {
    id,
    type: data.type,
    name: displayName || '(unknown)',
    desc: data.desc || '',
    lastMsg: data.lastMsg || '',
    lastTime: data.lastTime || '',
    unread: 0,
    online,
    members,
    pinned: !!data.pinned,
    peerId,
    _ts: data.lastTimestamp && data.lastTimestamp.toMillis ? data.lastTimestamp.toMillis() : 0,
  };
}

// Update the chat header in place when live data changes underneath the
// chat the user currently has open (e.g. peer comes online, group renamed).
function refreshChatHeader(chatId) {
  const chat = STATE.chats.find(c => c.id === chatId);
  if (!chat || document.getElementById('activeChat').classList.contains('hidden')) return;
  document.getElementById('chatName').textContent = chat.name;
  document.getElementById('chatStatus').textContent =
    chat.type === 'bot'    ? '● always online · instant replies'
    : chat.type === 'group' ? `● ${(chat.members || []).length} members`
    : (chat.online ? '● online' : '● offline');
}

// Pin the CodeBot conversation at the top of the chat list, created once per user.
function ensureBotChat() {
  if (STATE.chats.find(c => c.id === BOT_CHAT_ID)) return;
  STATE.chats.unshift({
    id: BOT_CHAT_ID,
    type: 'bot',
    name: 'CodeBot',
    lastMsg: 'Ask me anything about code 🤖',
    lastTime: 'now',
    unread: 0,
    online: true,
    peerId: BOT_ID,
    pinned: true,
  });
  STATE.messages[BOT_CHAT_ID] = [];
}

function openBotChat() {
  ensureBotChat();
  openChat(BOT_CHAT_ID);
}

function maybeShowOnboarding() {
  if (localStorage.getItem('cc_onboarded')) return;
  localStorage.setItem('cc_onboarded', '1');
  setTimeout(() => openHelp(), 600);
}

function openHelp() {
  document.getElementById('helpModal').classList.remove('hidden');
}

// ─── CodeBot — built-in Q&A engine ─────────────────────────────
// Pattern-matches common developer questions and returns a helpful
// answer (plain text or a code snippet). Falls back to a generic
// response when nothing matches. Swap this out for a real LLM API
// call (e.g. the Anthropic API) once you wire up a backend.
const BOT_KB = [
  {
    test: /\b(hi|hello|hey|yo)\b/i,
    reply: () => "Hey! I'm CodeBot 🤖 — ask me about JS, Python, React, Git, APIs, databases, algorithms, or anything dev-related.",
  },
  {
    test: /\bwhat (can|do) you (do|help)/i,
    reply: () => "I can explain concepts, debug snippets, write small code examples, and point you to the right approach for common dev problems — just ask in plain English.",
  },
  {
    test: /\b(center|centre) a div\b/i,
    reply: () => ({
      text: "Easiest modern way is Flexbox:",
      code: `.parent {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 100vh;\n}`,
      lang: 'css',
    }),
  },
  {
    test: /\bfizzbuzz\b/i,
    reply: () => ({
      text: 'Classic FizzBuzz in JavaScript:',
      code: `for (let i = 1; i <= 100; i++) {\n  if (i % 15 === 0) console.log('FizzBuzz');\n  else if (i % 3 === 0) console.log('Fizz');\n  else if (i % 5 === 0) console.log('Buzz');\n  else console.log(i);\n}`,
      lang: 'javascript',
    }),
  },
  {
    test: /\b(reverse).*(string|array)\b/i,
    reply: () => ({
      text: 'Reverse a string or array in JS:',
      code: `const reversedStr = "hello".split('').reverse().join('');\nconst reversedArr = [1,2,3].reverse();`,
      lang: 'javascript',
    }),
  },
  {
    test: /\bdebounce\b/i,
    reply: () => ({
      text: 'A simple debounce implementation:',
      code: `function debounce(fn, delay) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), delay);\n  };\n}`,
      lang: 'javascript',
    }),
  },
  {
    test: /\bthrottle\b/i,
    reply: () => ({
      text: 'A basic throttle function:',
      code: `function throttle(fn, limit) {\n  let inThrottle;\n  return (...args) => {\n    if (!inThrottle) {\n      fn(...args);\n      inThrottle = true;\n      setTimeout(() => inThrottle = false, limit);\n    }\n  };\n}`,
      lang: 'javascript',
    }),
  },
  {
    test: /\b(undo|revert).*(last )?commit\b|\bgit reset\b/i,
    reply: () => "To undo the last commit but keep your changes staged: `git reset --soft HEAD~1`. To discard the changes entirely: `git reset --hard HEAD~1` (careful, this is destructive).",
  },
  {
    test: /\bgit (rebase|merge)\b/i,
    reply: () => "`git merge` creates a new merge commit and preserves history as-is. `git rebase` rewrites your branch's commits on top of the target branch for a linear history. Use merge for shared branches, rebase for cleaning up your own local branch before a PR.",
  },
  {
    test: /\bmerge conflict\b/i,
    reply: () => "Open the conflicted file, look for `<<<<<<<`, `=======`, `>>>>>>>` markers, decide which changes to keep (or combine both), remove the markers, then `git add` the file and continue with `git commit` or `git rebase --continue`.",
  },
  {
    test: /\bclone.*(array|object)\b|\bdeep copy\b/i,
    reply: () => ({
      text: 'Shallow vs deep clone in JS:',
      code: `// Shallow clone\nconst shallow = { ...original };\n\n// Deep clone (no functions/dates issues)\nconst deep = JSON.parse(JSON.stringify(original));\n\n// Modern deep clone\nconst deep2 = structuredClone(original);`,
      lang: 'javascript',
    }),
  },
  {
    test: /\b(async.?await|promise)\b.*\b(explain|difference|vs)\b|\bdifference.*\b(async|promise)/i,
    reply: () => "A Promise represents a value that'll be available later (pending/fulfilled/rejected). `async/await` is syntax sugar over Promises that lets you write asynchronous code that reads like synchronous code, using try/catch for error handling instead of `.then()/.catch()`.",
  },
  {
    test: /\bclosure\b/i,
    reply: () => ({
      text: 'A closure is a function that remembers variables from its outer scope even after that scope has finished executing:',
      code: `function counter() {\n  let count = 0;\n  return () => ++count;\n}\nconst inc = counter();\ninc(); // 1\ninc(); // 2`,
      lang: 'javascript',
    }),
  },
  {
    test: /\b(rest|restful) api\b.*\b(design|best practice)|\bapi design\b/i,
    reply: () => "Good REST API basics: use nouns for resources (`/users`, `/orders/123`), proper HTTP verbs (GET/POST/PUT/PATCH/DELETE), meaningful status codes (200/201/400/401/404/500), pagination for large lists, and versioning (`/v1/...`).",
  },
  {
    test: /\bsql\b.*\bjoin\b|\binner join\b|\bleft join\b/i,
    reply: () => "INNER JOIN returns only matching rows from both tables. LEFT JOIN returns all rows from the left table plus matches from the right (NULLs where no match). RIGHT JOIN is the mirror of LEFT JOIN. FULL OUTER JOIN returns all rows from both, matched where possible.",
  },
  {
    test: /\bbig.?o\b|\btime complexity\b/i,
    reply: () => "Big-O describes how runtime/memory scales with input size: O(1) constant, O(log n) logarithmic (binary search), O(n) linear (single loop), O(n log n) (efficient sorts like merge sort), O(n²) (nested loops), O(2^n) (exponential, e.g. naive recursion).",
  },
  {
    test: /\brecursion\b/i,
    reply: () => ({
      text: 'Recursion = a function calling itself with a base case to stop. Classic factorial example:',
      code: `function factorial(n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}`,
      lang: 'javascript',
    }),
  },
  {
    test: /\bcors\b/i,
    reply: () => "CORS errors happen when a browser blocks a request to a different origin (domain/port/protocol) than the page making it. Fix it server-side by sending the right `Access-Control-Allow-Origin` header (and `Access-Control-Allow-Methods`/`Headers` if needed) — it can't be fixed purely from the frontend.",
  },
  {
    test: /\benvironment variable\b|\b\.env\b/i,
    reply: () => "Store secrets and config (API keys, DB URLs) in a `.env` file, load them with a library like `dotenv` (Node) or your framework's built-in support (Vite uses `VITE_` prefix, Next.js uses `NEXT_PUBLIC_` for client-exposed vars). Never commit `.env` to git — add it to `.gitignore`.",
  },
  {
    test: /\bnull\b.*\bundefined\b|\bundefined\b.*\bnull\b/i,
    reply: () => "`undefined` means a variable was declared but never assigned a value (or a function returned nothing). `null` is an intentional \"no value\" that you explicitly assign. `typeof undefined === 'undefined'`, `typeof null === 'object'` (a famous JS quirk).",
  },
  {
    test: /\b(this|self).*\bbind\b|\barrow function\b.*\bthis\b/i,
    reply: () => "Regular functions get their own `this` based on how they're called. Arrow functions don't have their own `this` — they inherit it from the enclosing scope, which is why they're handy for callbacks inside class methods or React components.",
  },
  {
    test: /\buseeffect\b/i,
    reply: () => ({
      text: 'useEffect runs side effects after render. Empty deps = run once on mount, no deps = run every render, cleanup function runs before the next effect or on unmount:',
      code: `useEffect(() => {\n  const id = setInterval(tick, 1000);\n  return () => clearInterval(id); // cleanup\n}, []); // empty deps = run once`,
      lang: 'javascript',
    }),
  },
  {
    test: /\bdocker\b.*\b(what|explain)\b|\bwhat is docker\b/i,
    reply: () => "Docker packages an app with everything it needs (code, runtime, libraries, system tools) into a portable container that runs the same way on any machine. A `Dockerfile` defines how to build the image; `docker-compose.yml` defines multi-container setups (e.g. app + database).",
  },
  {
    test: /\bvalidate email\b|\bemail regex\b/i,
    reply: () => ({
      text: 'A practical (not 100% RFC-perfect, but good enough) email regex:',
      code: `const isValidEmail = (email) =>\n  /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email);`,
      lang: 'javascript',
    }),
  },
];

const BOT_FALLBACKS = [
  "I don't have a canned answer for that one yet — try rephrasing, or ask me about JS/React/Git/SQL/Docker basics, algorithms, or debugging patterns.",
  "Not sure about that specific case. Want to paste the error message or code snippet so I can take a closer look?",
  "That's outside my current knowledge base, but I'm happy to help debug if you share the relevant code or error.",
];

function getBotReply(question) {
  for (const entry of BOT_KB) {
    if (entry.test.test(question)) return entry.reply();
  }
  return BOT_FALLBACKS[Math.floor(Math.random() * BOT_FALLBACKS.length)];
}

function triggerBotReply(question) {
  const container = document.getElementById('messages');
  const typing = document.createElement('div');
  typing.className = 'typing-indicator';
  typing.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
  container.appendChild(typing);
  scrollToBottom(true);

  setTimeout(() => {
    typing.remove();
    const result = getBotReply(question);
    let msg;

    if (typeof result === 'string') {
      msg = { id: 'm' + Date.now(), from: BOT_ID, type: 'text', text: result, time: currentTime() };
    } else {
      msg = {
        id: 'm' + Date.now(), from: BOT_ID, type: 'code',
        lang: result.lang || 'text', code: result.code, caption: result.text, time: currentTime(),
      };
    }

    STATE.messages[BOT_CHAT_ID].push(msg);
    const chat = STATE.chats.find(c => c.id === BOT_CHAT_ID);
    if (chat) { chat.lastMsg = typeof result === 'string' ? result : result.text; chat.lastTime = currentTime(); }

    container.appendChild(buildMessageEl(msg, BOT_CHAT_ID));
    scrollToBottom(true);
    renderChatList(STATE.chats);
    playNotifSound();
  }, 600 + Math.random() * 500);
}
function renderMyProfile() {
  const u = STATE.currentUser;
  if (!u) return;
  const initials = u.username.slice(0, 2).toUpperCase();
  document.getElementById('myAvatar').textContent   = initials;
  document.getElementById('myUsername').textContent = u.username;
  const settingsAvatar = document.getElementById('settingsAvatar');
  if (settingsAvatar) settingsAvatar.textContent = initials;
}

function openProfile() { openSettings(); }

async function saveProfile() {
  const name  = document.getElementById('settingsName').value.trim();
  const status= document.getElementById('settingsStatus').value.trim();
  const stack = document.getElementById('settingsStack').value.trim();
  if (name) STATE.currentUser.username = name;
  STATE.currentUser.statusMsg = status;
  STATE.currentUser.stack = stack;
  try {
    await firebase.updateDoc(firebase.doc(firebase.db, 'users', STATE.currentUser.id), {
      ...(name ? { username: name } : {}),
      statusMsg: status,
      stack,
    });
    toast('// Profile saved ✅');
  } catch (e) {
    toast('// could not save profile: ' + (e.message || e), 'error');
  }
  renderMyProfile();
  closeModal('settingsModal');
}

function changeAvatar() {
  toast('// Avatar upload — connect Firebase Storage');
}

// ─── Chat List ────────────────────────────────────────────────
function renderChatList(chats) {
  const list = document.getElementById('chatList');
  list.innerHTML = '';
  if (!chats.length) {
    list.innerHTML = '<div style="padding:24px 16px;text-align:center;color:var(--text-muted);font-size:12px;line-height:1.8">// no chats yet<br>tap ✚ to start one</div>';
    return;
  }
  chats.forEach(c => {
    const el = document.createElement('div');
    el.className = 'chat-item' + (STATE.currentChat === c.id ? ' active' : '');
    el.dataset.chatId = c.id;
    el.onclick = () => openChat(c.id);
    el.oncontextmenu = (e) => showChatContextMenu(e, c.id);

    const initials = c.type === 'bot' ? '🤖' : (c.name || '?').slice(0, 2).toUpperCase();
    const onlineDot = c.online ? ' online' : '';
    const pinIcon = c.pinned ? '<span style="margin-left:4px;color:var(--accent);font-size:9px">📌</span>' : '';

    el.innerHTML = `
      <div class="avatar${onlineDot}">${initials}</div>
      <div class="chat-item-info">
        <div class="chat-item-top">
          <span class="chat-item-name">${escHtml(c.name)}${pinIcon}</span>
          <span class="chat-item-time">${escHtml(c.lastTime)}</span>
        </div>
        <div class="chat-item-preview">
          <span class="chat-item-msg">${escHtml(c.lastMsg)}</span>
          ${c.unread ? `<span class="unread-badge">${c.unread}</span>` : ''}
        </div>
      </div>
    `;
    list.appendChild(el);
  });
}

function filterChats(q) {
  renderChatList(currentVisibleChats());
}

function setFilter(filter, btn) {
  STATE.filter = filter;
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderChatList(currentVisibleChats());
}

// ─── Open Chat ────────────────────────────────────────────────
function openChat(chatId) {
  const chat = STATE.chats.find(c => c.id === chatId);
  if (!chat) return;

  STATE.currentChat = chatId;
  chat.unread = 0;
  renderChatList(currentVisibleChats());

  // Header
  document.getElementById('chatAvatar').textContent = chat.type === 'bot' ? '🤖' : chat.name.slice(0, 2).toUpperCase();
  document.getElementById('chatName').textContent   = chat.name;
  document.getElementById('chatStatus').textContent =
    chat.type === 'bot'    ? '● always online · instant replies'
    : chat.type === 'group' ? `● ${(chat.members || []).length} members`
    : (chat.online ? '● online' : '● offline');

  document.getElementById('emptyState').classList.add('hidden');
  document.getElementById('activeChat').classList.remove('hidden');

  watchMessages(chatId);
  scrollToBottom();

  // Mobile: hide sidebar
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar').classList.add('hidden-mobile');
  }
}

let msgUnsub = null;

// Live listener on chats/{chatId}/messages. CodeBot's chat stays purely
// local (it has no Firestore document — it's a built-in pattern-matcher).
function watchMessages(chatId) {
  if (msgUnsub) { try { msgUnsub(); } catch (e) {} msgUnsub = null; }

  if (chatId === BOT_CHAT_ID) {
    renderMessages(chatId);
    scrollToBottom();
    return;
  }

  const q = firebase.query(
    firebase.collection(firebase.db, 'chats', chatId, 'messages'),
    firebase.orderBy('createdAt', 'asc')
  );
  msgUnsub = firebase.onSnapshot(q, snap => {
    const msgs = [];
    snap.forEach(d => msgs.push({ id: d.id, ...d.data() }));
    STATE.messages[chatId] = msgs;
    if (STATE.currentChat === chatId) {
      renderMessages(chatId);
      scrollToBottom(true);
    }
  });
}

function closeMobileChat() {
  document.getElementById('sidebar').classList.remove('hidden-mobile');
  document.getElementById('activeChat').classList.add('hidden');
  document.getElementById('emptyState').classList.remove('hidden');
  STATE.currentChat = null;
}

// ─── Messages ─────────────────────────────────────────────────
function renderMessages(chatId) {
  const msgs = STATE.messages[chatId] || [];
  const container = document.getElementById('messages');
  container.innerHTML = '';

  let lastDate = null;

  msgs.forEach(msg => {
    const dateStr = msg.time.includes('Yesterday') ? 'Yesterday' : 'Today';
    if (dateStr !== lastDate) {
      lastDate = dateStr;
      const sep = document.createElement('div');
      sep.className = 'date-sep';
      sep.innerHTML = `<span>${dateStr}</span>`;
      container.appendChild(sep);
    }
    container.appendChild(buildMessageEl(msg, chatId));
  });
}

function buildMessageEl(msg, chatId) {
  const isMe = msg.from === 'me' || (STATE.currentUser && msg.from === STATE.currentUser.id);
  const isBot = msg.from === BOT_ID;
  const sender = isMe ? STATE.currentUser : (isBot ? { username: 'CodeBot' } : STATE.usersCache[msg.from]);
  const senderName = sender ? sender.username : 'unknown';
  const initials = isBot ? '🤖' : senderName.slice(0, 2).toUpperCase();

  const wrapper = document.createElement('div');
  wrapper.className = `msg-wrapper ${isMe ? 'out' : 'in'}${isBot ? ' bot' : ''}`;
  wrapper.id = msg.id;

  let bodyHtml = '';

  if (msg.replyTo) {
    bodyHtml += `<div class="msg-reply">↩ ${escHtml(msg.replyTo)}</div>`;
  }

  if (msg.type === 'code') {
    bodyHtml += `
      <div class="msg-sender">${escHtml(senderName)}${isBot ? '<span class="bot-badge">BOT</span>' : ''}</div>
      ${msg.caption ? `<div class="msg-text">${escHtml(msg.caption)}</div>` : ''}
      <div class="code-msg">
        <div class="code-msg-header">
          <span class="code-lang-badge">${escHtml(msg.lang)}</span>
          <button class="copy-btn" onclick="copyCode(this, ${JSON.stringify(msg.code)})">⎘ copy</button>
        </div>
        <div class="code-msg-body"><pre>${escHtml(msg.code)}</pre></div>
      </div>
    `;
  } else {
    bodyHtml += `
      <div class="msg-sender">${escHtml(senderName)}${isBot ? '<span class="bot-badge">BOT</span>' : ''}</div>
      <div class="msg-text">${linkify(escHtml(msg.text))}</div>
    `;
  }

  const statusHtml = isMe
    ? `<span class="msg-status ${msg.status === 'read' ? 'read' : ''}">${msg.status === 'read' ? '✓✓' : '✓'}</span>`
    : '';

  bodyHtml += `
    <div class="msg-meta">
      <span class="msg-time">${escHtml(msg.time)}</span>
      ${statusHtml}
    </div>
  `;

  wrapper.innerHTML = `
    <div class="msg-avatar">${initials}</div>
    <div class="msg-bubble" oncontextmenu="showMsgContextMenu(event, '${msg.id}', '${chatId}', ${isMe})">
      <div class="msg-actions">
        <button class="msg-action-btn" title="Reply" onclick="setReply('${msg.id}', '${chatId}')">↩</button>
        <button class="msg-action-btn" title="React" onclick="showReactPicker('${msg.id}')">☻</button>
        ${isMe ? `<button class="msg-action-btn" title="Delete" onclick="deleteMsg('${msg.id}', '${chatId}')">✕</button>` : ''}
      </div>
      ${bodyHtml}
    </div>
  `;
  return wrapper;
}

function scrollToBottom(smooth = false) {
  const msgs = document.getElementById('messages');
  msgs.scrollTo({ top: msgs.scrollHeight, behavior: smooth ? 'smooth' : 'instant' });
}

// ─── Send Message ─────────────────────────────────────────────
async function sendMessage() {
  const input = document.getElementById('messageInput');
  const text  = input.value.trim();
  if (!text || !STATE.currentChat) return;
  const chatId = STATE.currentChat;
  const replyToText = STATE.replyTo ? (STATE.replyTo.text || (STATE.replyTo.lang ? `[${STATE.replyTo.lang}] snippet` : null)) : null;

  input.value = '';
  input.style.height = 'auto';
  cancelReply();

  if (chatId === BOT_CHAT_ID) {
    const msg = { id: 'm' + Date.now(), from: 'me', type: 'text', text, time: currentTime(), status: 'sent', replyTo: replyToText };
    if (!STATE.messages[chatId]) STATE.messages[chatId] = [];
    STATE.messages[chatId].push(msg);
    const chat = STATE.chats.find(c => c.id === chatId);
    if (chat) { chat.lastMsg = text; chat.lastTime = currentTime(); }
    document.getElementById('messages').appendChild(buildMessageEl(msg, chatId));
    scrollToBottom(true);
    renderChatList(currentVisibleChats());
    triggerBotReply(text);
    return;
  }

  try {
    await firebase.addDoc(firebase.collection(firebase.db, 'chats', chatId, 'messages'), {
      from: STATE.currentUser.id,
      type: 'text',
      text,
      time: currentTime(),
      status: 'sent',
      replyTo: replyToText,
      createdAt: firebase.serverTimestamp(),
    });
    await firebase.updateDoc(firebase.doc(firebase.db, 'chats', chatId), {
      lastMsg: text,
      lastTime: currentTime(),
      lastTimestamp: firebase.serverTimestamp(),
    });
  } catch (e) {
    toast('// message failed to send: ' + (e.message || e), 'error');
  }
}

async function sendCodeSnippet() {
  const code    = document.getElementById('codeInput').value.trim();
  const lang    = document.getElementById('codeLang').value;
  const caption = document.getElementById('codeCaption').value.trim();
  if (!code || !STATE.currentChat) return;
  const chatId = STATE.currentChat;

  document.getElementById('codeInput').value = '';
  document.getElementById('codeCaption').value = '';
  closeModal('codeModal');

  if (chatId === BOT_CHAT_ID) {
    const msg = { id: 'm' + Date.now(), from: 'me', type: 'code', lang, code, caption, time: currentTime(), status: 'sent' };
    if (!STATE.messages[chatId]) STATE.messages[chatId] = [];
    STATE.messages[chatId].push(msg);
    const chat = STATE.chats.find(c => c.id === chatId);
    if (chat) { chat.lastMsg = `[${lang}] code snippet`; chat.lastTime = currentTime(); }
    document.getElementById('messages').appendChild(buildMessageEl(msg, chatId));
    scrollToBottom(true);
    renderChatList(currentVisibleChats());
    return;
  }

  try {
    await firebase.addDoc(firebase.collection(firebase.db, 'chats', chatId, 'messages'), {
      from: STATE.currentUser.id,
      type: 'code',
      lang, code, caption,
      time: currentTime(),
      status: 'sent',
      createdAt: firebase.serverTimestamp(),
    });
    await firebase.updateDoc(firebase.doc(firebase.db, 'chats', chatId), {
      lastMsg: `[${lang}] code snippet`,
      lastTime: currentTime(),
      lastTimestamp: firebase.serverTimestamp(),
    });
  } catch (e) {
    toast('// snippet failed to send: ' + (e.message || e), 'error');
  }
}

// ─── (Demo auto-reply simulation removed) ─────────────────────
// Once Firebase is wired in, messages from other users will arrive
// via a real-time listener (firestore onSnapshot) instead of being
// faked locally. See the integration notes in firebase-config.html.

// ─── Reply ────────────────────────────────────────────────────
function setReply(msgId, chatId) {
  const msg = (STATE.messages[chatId] || []).find(m => m.id === msgId);
  if (!msg) return;
  STATE.replyTo = msg;
  document.getElementById('replyText').textContent = msg.type === 'code' ? `[${msg.lang}] snippet` : msg.text;
  document.getElementById('replyPreview').classList.remove('hidden');
  document.getElementById('messageInput').focus();
}

function cancelReply() {
  STATE.replyTo = null;
  document.getElementById('replyPreview').classList.add('hidden');
}

// ─── Delete Message ───────────────────────────────────────────
async function deleteMsg(msgId, chatId) {
  STATE.messages[chatId] = (STATE.messages[chatId] || []).filter(m => m.id !== msgId);
  const el = document.getElementById(msgId);
  if (el) {
    el.style.opacity = '0';
    el.style.transform = 'scale(0.95)';
    el.style.transition = 'all 0.2s';
    setTimeout(() => el.remove(), 200);
  }
  if (chatId !== BOT_CHAT_ID) {
    try {
      await firebase.deleteDoc(firebase.doc(firebase.db, 'chats', chatId, 'messages', msgId));
    } catch (e) {}
  }
  toast('// Message deleted');
}

// ─── Copy Code ────────────────────────────────────────────────
function copyCode(btn, code) {
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = '✓ copied';
    setTimeout(() => btn.textContent = '⎘ copy', 2000);
  });
}

// ─── Context Menus ────────────────────────────────────────────
function showMsgContextMenu(e, msgId, chatId, isMe) {
  e.preventDefault();
  const items = [
    { label: '↩  Reply',   fn: `setReply('${msgId}','${chatId}')` },
    { label: '⎘  Copy',    fn: `copyMsgText('${msgId}','${chatId}')` },
    { label: '☻  React',   fn: `showReactPicker('${msgId}')` },
    ...(isMe ? [{ label: '✕  Delete', fn: `deleteMsg('${msgId}','${chatId}')`, danger: true }] : []),
  ];
  showContextMenu(e.clientX, e.clientY, items);
}

function showChatContextMenu(e, chatId) {
  e.preventDefault();
  const items = [
    { label: '⊡  Mark read',     fn: `markRead('${chatId}')` },
    { label: '📌  Pin chat',      fn: `pinChat('${chatId}')` },
    { label: '🔇  Mute',          fn: `muteChat('${chatId}')` },
    { label: '✕  Delete chat',   fn: `deleteChat('${chatId}')`, danger: true },
  ];
  showContextMenu(e.clientX, e.clientY, items);
}

function showContextMenu(x, y, items) {
  const menu = document.getElementById('contextMenu');
  const list = document.getElementById('contextMenuList');
  list.innerHTML = items.map(it =>
    `<li class="${it.danger ? 'danger' : ''}" onclick="${it.fn}; hideContextMenu()">${it.label}</li>`
  ).join('');
  menu.style.left = x + 'px';
  menu.style.top  = y + 'px';
  menu.classList.remove('hidden');
}

function hideContextMenu() {
  document.getElementById('contextMenu').classList.add('hidden');
}

document.addEventListener('click', hideContextMenu);

function copyMsgText(msgId, chatId) {
  const msg = (STATE.messages[chatId] || []).find(m => m.id === msgId);
  if (msg) navigator.clipboard.writeText(msg.text || msg.code || '');
  toast('// Copied to clipboard');
}

function markRead(chatId) {
  const chat = STATE.chats.find(c => c.id === chatId);
  if (chat) { chat.unread = 0; renderChatList(currentVisibleChats()); }
}

function pinChat(chatId) { toast(`// Pinned (Firebase feature)`); }
function muteChat(chatId) { toast(`// Muted (Firebase feature)`); }
async function deleteChat(chatId) {
  if (chatId === BOT_CHAT_ID) { toast('// CodeBot stays pinned 🤖'); return; }
  if (chatId === GREEN_ERA_ID) { toast("// Green Era is the default community group and can't be left"); return; }

  try {
    await firebase.updateDoc(firebase.doc(firebase.db, 'chats', chatId), {
      members: firebase.arrayRemove(STATE.currentUser.id),
    });
  } catch (e) {}

  STATE.chats = STATE.chats.filter(c => c.id !== chatId);
  if (STATE.currentChat === chatId) {
    STATE.currentChat = null;
    document.getElementById('activeChat').classList.add('hidden');
    document.getElementById('emptyState').classList.remove('hidden');
  }
  renderChatList(currentVisibleChats());
  toast('// Chat removed');
}

// ─── Modals ───────────────────────────────────────────────────
function openNewChat()   { document.getElementById('newChatModal').classList.remove('hidden'); }
function openNewGroup()  { document.getElementById('newGroupModal').classList.remove('hidden'); }
function openCodeSnippet() { document.getElementById('codeModal').classList.remove('hidden'); }
function openSettings()  { document.getElementById('settingsModal').classList.remove('hidden'); }

function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// Close on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.add('hidden');
  });
});

function openChatInfo() {
  const chatId = STATE.currentChat;
  const chat   = STATE.chats.find(c => c.id === chatId);
  if (!chat) return;

  const panel = document.getElementById('rightPanel');
  const body  = document.getElementById('panelBody');
  document.getElementById('panelTitle').textContent = '// ' + chat.name;

  if (chat.type === 'bot') {
    body.innerHTML = `
      <div class="panel-section">
        <div style="text-align:center;padding:16px 0;">
          <div class="avatar big" style="margin:0 auto 10px;">🤖</div>
          <div style="font-weight:700;font-size:15px;">CodeBot</div>
          <div style="font-size:11px;color:var(--accent);margin-top:4px;">● always online</div>
        </div>
        <p style="font-size:12px;color:var(--text-secondary);line-height:1.6;text-align:center;">
          Your built-in coding assistant. Ask about JavaScript, Python, React, Git, SQL, Docker, algorithms, and more.
        </p>
      </div>
    `;
  } else if (chat.type === 'direct') {
    const peer = STATE.usersCache[chat.peerId] || {};
    body.innerHTML = `
      <div class="panel-section">
        <div style="text-align:center;padding:16px 0;">
          <div class="avatar big" style="margin:0 auto 10px;">${chat.name.slice(0,2).toUpperCase()}</div>
          <div style="font-weight:700;font-size:15px;">${escHtml(chat.name)}</div>
          <div style="font-size:11px;color:var(--accent);margin-top:4px;">${chat.online ? '● online' : '● offline'}</div>
        </div>
        <div class="panel-info-row"><span class="label">// stack</span><span class="value">${escHtml(peer.stack || '—')}</span></div>
        <div class="panel-info-row"><span class="label">// email</span><span class="value">${escHtml(peer.email || peer.phone || '—')}</span></div>
        <div class="panel-info-row"><span class="label">// messages</span><span class="value">${(STATE.messages[chatId]||[]).length}</span></div>
      </div>
      <div class="panel-section">
        <button class="btn-primary" style="width:100%" onclick="startCall('voice')"><span class="btn-prefix">&gt;</span> Voice Call</button>
        <button class="btn-primary" style="width:100%;margin-top:8px" onclick="startCall('video')"><span class="btn-prefix">&gt;</span> Video Call</button>
      </div>
    `;
  } else {
    const memberHtml = (chat.members || []).map(uid => {
      const u = STATE.usersCache[uid];
      const name = u ? u.username : (uid === STATE.currentUser.id ? STATE.currentUser.username : 'unknown');
      const stack = u ? u.stack : (uid === STATE.currentUser.id ? STATE.currentUser.stack : '');
      const isOnline = u ? !!u.online : (uid === STATE.currentUser.id);
      return `
        <div class="member-item">
          <div class="avatar">${name.slice(0,2).toUpperCase()}</div>
          <div class="member-info">
            <div class="member-name">${escHtml(name)}</div>
            <div class="member-role">${escHtml(stack || '')}</div>
          </div>
          <span style="font-size:11px;color:${isOnline ? 'var(--accent)' : 'var(--text-muted)'}">●</span>
        </div>`;
    }).join('');
    body.innerHTML = `
      <div class="panel-section">
        <h4>// Members (${(chat.members || []).length})</h4>
        <div class="member-list">${memberHtml}</div>
      </div>
    `;
  }

  panel.classList.remove('hidden');
}

function closePanel() {
  document.getElementById('rightPanel').classList.add('hidden');
}

// ─── User Search ──────────────────────────────────────────────
function searchUsers(q) {
  const results = document.getElementById('userResults');
  if (!q) { results.innerHTML = ''; return; }
  const lower = q.toLowerCase();
  const found = Object.values(STATE.usersCache).filter(u =>
    u.id !== STATE.currentUser.id &&
    ((u.username || '').toLowerCase().includes(lower) ||
     (u.email || '').toLowerCase().includes(lower) ||
     (u.phone || '').toLowerCase().includes(lower))
  );
  results.innerHTML = found.length
    ? found.map(u => `
        <div class="user-result-item" onclick="startDirectChat('${u.id}')">
          <div class="avatar">${u.username.slice(0,2).toUpperCase()}</div>
          <div class="user-result-info">
            <div class="user-result-name">${escHtml(u.username)}</div>
            <div class="user-result-email">${escHtml(u.email || u.phone || '')}</div>
          </div>
          <span style="font-size:11px;color:${u.online ? 'var(--accent)' : 'var(--text-muted)'}">●</span>
        </div>`).join('')
    : '<div style="text-align:center;padding:16px;color:var(--text-muted);font-size:12px">// no users found</div>';
}

async function startDirectChat(userId) {
  const peer = STATE.usersCache[userId];
  if (!peer) return;
  const existing = STATE.chats.find(c => c.type === 'direct' && c.peerId === userId);
  if (existing) { closeModal('newChatModal'); openChat(existing.id); return; }

  try {
    const ref = await firebase.addDoc(firebase.collection(firebase.db, 'chats'), {
      type: 'direct',
      name: peer.username,
      members: [STATE.currentUser.id, userId],
      lastMsg: '// New conversation',
      lastTime: currentTime(),
      lastTimestamp: firebase.serverTimestamp(),
      createdAt: firebase.serverTimestamp(),
      createdBy: STATE.currentUser.id,
    });
    // Optimistic insert so the chat opens immediately, before the listener syncs it
    STATE.chats.unshift({
      id: ref.id, type: 'direct', name: peer.username,
      lastMsg: '// New conversation', lastTime: currentTime(),
      unread: 0, online: !!peer.online, members: [STATE.currentUser.id, userId], peerId: userId,
    });
    closeModal('newChatModal');
    openChat(ref.id);
  } catch (e) {
    toast('// could not start chat: ' + (e.message || e), 'error');
  }
}

// ─── Group ────────────────────────────────────────────────────
const selectedGroupMembers = new Set();

function searchGroupMembers(q) {
  const results = document.getElementById('groupUserResults');
  if (!q) { results.innerHTML = ''; return; }
  const lower = q.toLowerCase();
  const found = Object.values(STATE.usersCache).filter(u =>
    u.id !== STATE.currentUser.id && (u.username || '').toLowerCase().includes(lower)
  );
  results.innerHTML = found.map(u => `
    <div class="user-result-item ${selectedGroupMembers.has(u.id) ? 'selected' : ''}"
         onclick="toggleGroupMember('${u.id}', '${escHtml(u.username)}')">
      <div class="avatar">${u.username.slice(0,2).toUpperCase()}</div>
      <div class="user-result-info">
        <div class="user-result-name">${escHtml(u.username)}</div>
      </div>
      <span>${selectedGroupMembers.has(u.id) ? '✓' : '+'}</span>
    </div>`).join('');
}

function toggleGroupMember(uid, username) {
  if (selectedGroupMembers.has(uid)) selectedGroupMembers.delete(uid);
  else selectedGroupMembers.add(uid);
  renderSelectedMembers();
  searchGroupMembers(document.getElementById('groupMemberSearch').value);
}

function renderSelectedMembers() {
  const container = document.getElementById('selectedMembers');
  container.innerHTML = [...selectedGroupMembers].map(uid => {
    const u = STATE.usersCache[uid];
    return `<div class="selected-chip">${escHtml(u ? u.username : uid)}<button onclick="toggleGroupMember('${uid}')">✕</button></div>`;
  }).join('');
}

async function createGroup() {
  const name = document.getElementById('groupName').value.trim();
  const desc = document.getElementById('groupDesc').value.trim();
  if (!name) { toast('// Group name required', 'error'); return; }
  if (selectedGroupMembers.size < 1) { toast('// Add at least one member', 'error'); return; }

  const members = [STATE.currentUser.id, ...selectedGroupMembers];
  try {
    const ref = await firebase.addDoc(firebase.collection(firebase.db, 'chats'), {
      type: 'group',
      name, desc,
      members,
      lastMsg: '// Group created',
      lastTime: currentTime(),
      lastTimestamp: firebase.serverTimestamp(),
      createdAt: firebase.serverTimestamp(),
      createdBy: STATE.currentUser.id,
    });
    // Optimistic insert so the group opens immediately, before the listener syncs it
    STATE.chats.unshift({
      id: ref.id, type: 'group', name, desc,
      lastMsg: '// Group created', lastTime: currentTime(),
      unread: 0, members, online: false,
    });
    renderChatList(currentVisibleChats());
    selectedGroupMembers.clear();
    closeModal('newGroupModal');
    openChat(ref.id);
  } catch (e) {
    toast('// could not create group: ' + (e.message || e), 'error');
  }
}

// ─── Input ────────────────────────────────────────────────────
function handleKeydown(e) {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    sendMessage();
  }
  if (e.key === 'Escape') cancelReply();
}

function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 150) + 'px';
}

function handleTyping() {
  // FIREBASE: update typing indicator in realtime
  clearTimeout(STATE.typingTimeout);
  STATE.typingTimeout = setTimeout(() => {
    // FIREBASE: clear typing status
  }, 2000);
}

function openAttach() { toast('// File attach — connect Firebase Storage'); }

// ─── Emoji ────────────────────────────────────────────────────
function initEmojiPicker() {
  const grid = document.getElementById('emojiGrid');
  EMOJIS.forEach(e => {
    const btn = document.createElement('button');
    btn.className = 'emoji-btn-item';
    btn.textContent = e;
    btn.onclick = () => insertEmoji(e);
    grid.appendChild(btn);
  });
}

function toggleEmoji() {
  document.getElementById('emojiPicker').classList.toggle('hidden');
}

function insertEmoji(emoji) {
  const input = document.getElementById('messageInput');
  const pos = input.selectionStart;
  const val = input.value;
  input.value = val.slice(0, pos) + emoji + val.slice(pos);
  input.setSelectionRange(pos + emoji.length, pos + emoji.length);
  input.focus();
  document.getElementById('emojiPicker').classList.add('hidden');
}

function showReactPicker(msgId) {
  toast('// Reaction picker — connect Firebase Realtime DB');
}

document.addEventListener('click', e => {
  if (!e.target.closest('.emoji-btn') && !e.target.closest('.emoji-picker')) {
    document.getElementById('emojiPicker').classList.add('hidden');
  }
});

// ─── Message Search ───────────────────────────────────────────
function toggleMsgSearch() {
  document.getElementById('msgSearchBar').classList.toggle('hidden');
  if (!document.getElementById('msgSearchBar').classList.contains('hidden')) {
    document.getElementById('msgSearchInput').focus();
  }
}

function searchMessages(q) {
  if (!q) { renderMessages(STATE.currentChat); return; }
  const msgs = (STATE.messages[STATE.currentChat] || []).filter(m =>
    (m.text || m.code || '').toLowerCase().includes(q.toLowerCase())
  );
  const container = document.getElementById('messages');
  container.innerHTML = '';
  msgs.forEach(msg => container.appendChild(buildMessageEl(msg, STATE.currentChat)));
}

// ─── Calls ────────────────────────────────────────────────────
function startCall(type) {
  if (STATE.currentChat === BOT_CHAT_ID) {
    toast('// CodeBot doesn\'t take calls — just type your question 🤖');
    return;
  }
  toast(`// ${type === 'video' ? 'Video' : 'Voice'} call — integrate WebRTC or Agora`);
}

// ─── Theme ────────────────────────────────────────────────────
function setTheme(theme, btn) {
  applyTheme(theme);
  document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

function applyTheme(theme) {
  STATE.theme = theme;
  localStorage.setItem('cc_theme', theme);
  document.body.className = theme === 'matrix' ? '' : `theme-${theme}`;
}

// ─── Notifications ────────────────────────────────────────────
function toggleNotif(enabled) {
  if (enabled && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function playNotifSound() {
  if (!document.getElementById('soundToggle')?.checked) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) {}
}

// ─── Keyboard Shortcuts ───────────────────────────────────────
function initGlobalShortcuts() {
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'k') { e.preventDefault(); openCommandPalette(); }
      if (e.key === '/') { e.preventDefault(); if (STATE.currentChat) openCodeSnippet(); }
      if (e.key === 'b' || e.key === 'B') { e.preventDefault(); openBotChat(); }
    }
    if (e.key === 'Escape') {
      hideContextMenu();
      document.getElementById('emojiPicker').classList.add('hidden');
      document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
      closePanel();
      cancelReply();
    }
  });
}

// ─── Command Palette ──────────────────────────────────────────
function commandList() {
  return [
    { icon: '🤖', title: 'Ask CodeBot', sub: 'Get instant answers to coding questions', fn: () => openBotChat() },
    { icon: '✚', title: 'New Chat', sub: 'Start a direct message', fn: () => openNewChat() },
    { icon: '⊞', title: 'New Group', sub: 'Create a group conversation', fn: () => openNewGroup() },
    { icon: '{ }', title: 'Send Code Snippet', sub: 'Share formatted, highlighted code', fn: () => { if (STATE.currentChat) openCodeSnippet(); else toast('// open a chat first', 'error'); } },
    { icon: '⚙', title: 'Settings', sub: 'Profile, theme, notifications', fn: () => openSettings() },
    { icon: '?', title: 'Help & Shortcuts', sub: 'Learn how to navigate CodeChat', fn: () => openHelp() },
    { icon: '⎚', title: 'Switch Theme', sub: 'Open Settings → Appearance', fn: () => openSettings() },
    { icon: '⏻', title: 'Logout', sub: 'Sign out of CodeChat', fn: () => handleLogout() },
  ];
}

function openCommandPalette() {
  document.getElementById('commandPalette').classList.remove('hidden');
  const input = document.getElementById('paletteInput');
  input.value = '';
  input.focus();
  renderPaletteResults(commandList(), []);
}

function filterPalette(q) {
  const lower = q.toLowerCase().trim();
  const cmds = commandList().filter(c => !lower || c.title.toLowerCase().includes(lower) || c.sub.toLowerCase().includes(lower));
  const chats = !lower ? [] : STATE.chats.filter(c => c.name.toLowerCase().includes(lower));
  renderPaletteResults(cmds, chats);
}

function renderPaletteResults(cmds, chats) {
  const container = document.getElementById('paletteResults');
  let html = '';

  if (cmds.length) {
    html += '<div class="palette-section-label">// commands</div>';
    html += cmds.map(c => `
      <div class="palette-item" onclick="runPaletteCommand('${escHtml(c.title)}')">
        <div class="palette-item-icon">${c.icon}</div>
        <div class="palette-item-text">
          <div class="palette-item-title">${escHtml(c.title)}</div>
          <div class="palette-item-sub">${escHtml(c.sub)}</div>
        </div>
      </div>`).join('');
  }

  if (chats.length) {
    html += '<div class="palette-section-label">// chats</div>';
    html += chats.map(c => `
      <div class="palette-item" onclick="runPaletteChat('${c.id}')">
        <div class="palette-item-icon">${c.type === 'bot' ? '🤖' : c.name.slice(0,2).toUpperCase()}</div>
        <div class="palette-item-text">
          <div class="palette-item-title">${escHtml(c.name)}</div>
          <div class="palette-item-sub">${escHtml(c.lastMsg)}</div>
        </div>
      </div>`).join('');
  }

  container.innerHTML = html || '<div class="palette-empty">// no matches</div>';
}

function runPaletteCommand(title) {
  const cmd = commandList().find(c => c.title === title);
  closeModal('commandPalette');
  if (cmd) cmd.fn();
}

function runPaletteChat(chatId) {
  closeModal('commandPalette');
  openChat(chatId);
}

// ─── Matrix Rain ──────────────────────────────────────────────
function initMatrix() {
  const canvas  = document.getElementById('matrixCanvas');
  const ctx     = canvas.getContext('2d');
  let W = canvas.width  = window.innerWidth;
  let H = canvas.height = window.innerHeight;
  const cols = Math.floor(W / 16);
  const drops = Array(cols).fill(1);
  const chars  = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*()_+-=[]{}|;:<>?01';

  function draw() {
    ctx.fillStyle = 'rgba(10,10,10,0.05)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#00ff41';
    ctx.font = '13px JetBrains Mono, monospace';
    drops.forEach((y, i) => {
      const char = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillText(char, i * 16, y * 16);
      if (y * 16 > H && Math.random() > 0.975) drops[i] = 0;
      drops[i]++;
    });
  }

  let animId = setInterval(draw, 50);
  window.addEventListener('resize', () => {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  });

  // Stop matrix when app loads
  document.getElementById('authScreen').addEventListener('transitionend', () => {
    clearInterval(animId);
  });
}

// ─── Toast ────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ─── Helpers ──────────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function linkify(str) {
  return str.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
}

function currentTime() {
  const d = new Date();
  return d.getHours().toString().padStart(2,'0') + ':' + d.getMinutes().toString().padStart(2,'0');
}