import { auth, db, OWNER_EMAILS, storage } from './firebase-config.js';
import { BUSINESS_WHATSAPP_NUMBER, buildWhatsAppUrl } from './service-catalog.js';
import { EmailAuthProvider, linkWithCredential, onAuthStateChanged, signOut, updatePassword } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js';
import {
  addDoc, collection, doc, getDoc, getDocs, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const departments = [
  'Technology',
  'Video Editing & Design',
  'Digital Marketing',
  'Operations',
  'Website Maintenance'
];
const navItems = [
  ['overview', 'Dashboard', 'fa-house'],
  ['tasks', 'My tasks', 'fa-list-check'],
  ['projects', 'Project Workspace', 'fa-folder-open'],
  ['inquiries', 'Department inquiries', 'fa-inbox'],
  ['department', 'My department', 'fa-people-group'],
  ['attendance', 'Attendance', 'fa-calendar-check'],
  ['leave', 'Leave management', 'fa-calendar-minus'],
  ['performance', 'Performance', 'fa-chart-line'],
  ['messages', 'Messages', 'fa-comments'],
  ['announcements', 'Announcements', 'fa-bullhorn'],
  ['notifications', 'Notifications', 'fa-bell'],
  ['documents', 'Documents & resources', 'fa-folder'],
  ['support', 'Help & support', 'fa-life-ring'],
  ['profile', 'My profile', 'fa-id-card'],
  ['settings', 'Settings', 'fa-gear']
];
const titles = Object.fromEntries(navItems.map(([id, title]) => [id, title]));
const requestedView = new URLSearchParams(window.location.search).get('view');
const state = {
  user: null,
  staff: null,
  role: 'employee',
  isOwner: false,
  view: ['profile', 'projects'].includes(requestedView) ? requestedView : 'overview',
  data: {},
  sources: {},
  errors: {},
  inquiriesLoading: false,
  inquiriesDepartment: '',
  subscriptions: [],
  selectedTask: null,
  comments: [],
  resourceProjectId: '',
  profilePhotoPreviewUrl: ''
};

const byId = id => document.getElementById(id);
const whatsappDisplayNumber = `+91 ${BUSINESS_WHATSAPP_NUMBER.slice(2, 7)} ${BUSINESS_WHATSAPP_NUMBER.slice(7)}`;
const apiBase = (window.ROTEEK_API_BASE_URL || window.ROTEEK_API_BASE_URL || document.querySelector('meta[name="roteek-api-url"]')?.content || '')
  .trim().replace(/\/+$/, '');
const emailOf = user => (user?.email || '').trim().toLowerCase();
const MAX_STORED_PROFILE_IMAGE_BYTES = 96 * 1024;
async function compressProfilePhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('The selected profile picture could not be opened.');
  }
  try {
    for (const maxDimension of [512, 384, 256]) {
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser cannot process the profile picture.');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.72, 0.62, 0.52]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size <= MAX_STORED_PROFILE_IMAGE_BYTES) return blob;
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error('Could not compress this image below 96 KB. Please choose a simpler picture.');
}
async function uploadProfilePhotoToFirestore(file) {
  if (!apiBase) throw new Error('The ROTEEK API URL is not configured for the Firestore profile-picture fallback.');
  const compressedFile = await compressProfilePhoto(file);
  const token = await state.user.getIdToken();
  const response = await fetch(`${apiBase}/api/staff/profile-images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': compressedFile.type },
    body: compressedFile
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success !== true || typeof result.key !== 'string'
    || typeof result.url !== 'string' || !result.url.startsWith('/api/staff/profile-images/')) {
    throw new Error(result.message || `Firestore profile-picture upload failed with HTTP ${response.status}.`);
  }
  const apiOrigin = new URL(apiBase).origin;
  const imageUrl = new URL(result.url, apiBase);
  if (imageUrl.origin !== apiOrigin) throw new Error('The profile-picture service returned an invalid URL.');
  return { key: result.key, url: imageUrl.href };
}
async function deleteProfilePhotoFromFirestore(key) {
  if (!apiBase) throw new Error('The ROTEEK API URL is not configured for Firestore profile-picture cleanup.');
  const token = await state.user.getIdToken();
  const response = await fetch(`${apiBase}/api/staff/profile-images`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ key })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success !== true) {
    throw new Error(result.message || `Firestore profile-picture cleanup failed with HTTP ${response.status}.`);
  }
}
function getFirestoreProfilePhotoKey(photoUrl) {
  if (!apiBase || !photoUrl || !state.user?.uid) return '';
  try {
    const url = new URL(photoUrl);
    if (url.origin !== new URL(apiBase).origin || url.search || url.hash) return '';
    const prefix = `/api/staff/profile-images/${encodeURIComponent(state.user.uid)}/`;
    if (!url.pathname.startsWith(prefix)) return '';
    const fileName = decodeURIComponent(url.pathname.slice(prefix.length));
    if (!/^[\da-f-]{36}\.(jpg|png|webp)$/i.test(fileName)) return '';
    return `team-profiles/${state.user.uid}/${fileName}`;
  } catch {
    return '';
  }
}
const localDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
const asDate = value => value?.toDate ? value.toDate() : value ? new Date(value) : null;
const dateLabel = value => {
  const date = asDate(value);
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'No date';
};
const timeLabel = value => {
  const date = asDate(value);
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : '—';
};
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const attr = value => escapeHtml(value).replace(/`/g, '&#96;');
const array = value => Array.isArray(value) ? value : [];
const founderProfileFields = [
  'name', 'photoUrl', 'phone', 'emergencyContact', 'instagramId', 'instagramUrl',
  'instagramFollowers', 'youtubeName', 'youtubeUrl', 'youtubeSubscribers',
  'linkedinUrl', 'githubUrl', 'address', 'city', 'district', 'state', 'country',
  'pincode', 'skills', 'tools', 'about', 'experience', 'personalEmail',
  'portfolioUrl', 'showPersonalEmail', 'showPhone', 'addedAt'
];
const pickFounderProfileFields = profile => Object.fromEntries(
  founderProfileFields
    .filter(field => Object.prototype.hasOwnProperty.call(profile, field))
    .map(field => [field, profile[field]])
);
const isGlobalAdmin = () => state.isOwner || ['admin', 'super_admin'].includes(state.role);
const projectStatus = project => ({
  planning: 'assigned',
  completed: 'approved',
  on_hold: 'revision_required'
}[project.status] || project.status || 'assigned');
const projectAssignee = project => project.assigneeEmail || array(project.memberEmails)[0] || '';
const isAssignedToCurrentUser = project => projectAssignee(project) === ownEmail()
  || array(project.memberEmails).includes(ownEmail());
const inr = value => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2
}).format(Number(value) || 0);
const safeHttpsUrl = value => /^https:\/\//i.test(String(value || '').trim()) ? String(value).trim() : '';
const avatarContent = (name, photoUrl) => photoUrl
  ? `<img src="${attr(photoUrl)}" alt="" loading="lazy">`
  : escapeHtml((name || 'J').trim().charAt(0).toUpperCase());
const sortNewest = records => [...records].sort((a, b) => {
  const aTime = asDate(a.createdAt || a.updatedAt || a.date)?.getTime() || 0;
  const bTime = asDate(b.createdAt || b.updatedAt || b.date)?.getTime() || 0;
  return bTime - aTime;
});
const isManager = () => state.isOwner || ['admin', 'super_admin'].includes(state.role)
  || ['department_head', 'team_leader'].includes(state.role) && Boolean(state.staff?.department);
const canManageDepartment = department => Boolean(department) && (state.isOwner || ['admin', 'super_admin'].includes(state.role)
  || ['department_head', 'team_leader'].includes(state.role) && state.staff?.department === department);
const ownEmail = () => emailOf(state.user);
const records = key => state.data[key] || [];

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  byId('toastRegion').append(toast);
  setTimeout(() => toast.remove(), 4200);
}

function openPasswordChangeModal() {
  const modal = byId('passwordChangeModal');
  if (!modal) return;
  modal.hidden = false;
  byId('newStaffPassword')?.focus();
}

const passwordChangeForm = byId('passwordChangeForm');
passwordChangeForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const password = byId('newStaffPassword').value;
  const confirm = byId('confirmStaffPassword').value;
  const message = byId('passwordChangeMessage');
  const button = byId('changePasswordButton');
  if (password.length < 8) {
    message.textContent = 'Use at least 8 characters.';
    return;
  }
  if (password !== confirm) {
    message.textContent = 'Passwords do not match.';
    return;
  }
  button.disabled = true;
  message.textContent = 'Updating password…';
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Sign in again before changing your password.');
    const hasPassword = currentUser.providerData.some(provider => provider.providerId === 'password');
    if (hasPassword) {
      await updatePassword(currentUser, password);
    } else {
      await linkWithCredential(currentUser, EmailAuthProvider.credential(ownEmail(), password));
    }
    if (!state.isOwner) {
      await updateDoc(doc(db, 'team', ownEmail()), {
        passwordResetRequired: false,
        temporaryPasswordChangedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    state.staff.passwordResetRequired = false;
    byId('passwordChangeModal').hidden = true;
    byId('passwordChangeForm').reset();
    showToast('Password changed successfully.');
  } catch (error) {
    console.error('Password change failed:', error);
    message.textContent = error.code === 'auth/requires-recent-login'
      ? 'Please sign out and sign in again, then change your password.'
      : error.message || 'Could not change password.';
  } finally {
    button.disabled = false;
  }
});

function setLoadingError(key, error) {
  console.error(`Could not load staff ${key}:`, error);
  state.errors[key] = {
    message: error.message || 'An unexpected Firebase error occurred.',
    permissionDenied: error.code === 'permission-denied'
  };
  render();
}

function startWatch(collectionName, constraints, key, sourceKey) {
  const source = new Map();
  state.sources[key] ||= new Map();
  state.sources[key].set(sourceKey, source);
  const listener = onSnapshot(query(collection(db, collectionName), ...constraints), snapshot => {
    source.clear();
    snapshot.docs.forEach(item => source.set(item.id, { id: item.id, ...item.data() }));
    state.data[key] = [...state.sources[key].values()].flatMap(items => [...items.values()])
      .filter((item, index, list) => list.findIndex(candidate => candidate.id === item.id) === index);
    delete state.errors[key];
    render();
  }, error => setLoadingError(key, error));
  state.subscriptions.push(listener);
}

function stopWatches() {
  state.subscriptions.forEach(unsubscribe => unsubscribe());
  state.subscriptions = [];
  state.data = {};
  state.sources = {};
  state.errors = {};
}

function startWatches() {
  stopWatches();
  const email = ownEmail();
  const department = state.staff.department || '';
  const globalManager = state.isOwner || ['admin', 'super_admin'].includes(state.role);
  startWatch('attendance', [where('email', '==', email)], 'attendance', 'mine');
  startWatch('worklogs', [where('email', '==', email)], 'worklogs', 'mine');
  startWatch('staffTasks', [where('assigneeEmail', '==', email)], 'tasks', 'mine');
  startWatch('teamMessages', [where('participants', 'array-contains', email)], 'messages', 'mine');
  startWatch('teamNotifications', [where('recipientEmail', '==', email)], 'notifications', 'mine');
  startWatch('supportTickets', [where('requesterEmail', '==', email)], 'tickets', 'mine');
  if (globalManager) {
    startWatch('staffTasks', [], 'tasks', 'all');
    startWatch('staffProjects', [], 'projects', 'all');
    startWatch('projectFinance', [], 'projectFinance', 'all');
    startWatch('leaveRequests', [], 'leaves', 'all');
    startWatch('attendanceCorrections', [], 'corrections', 'all');
    startWatch('teamAnnouncements', [], 'announcements', 'all');
    startWatch('teamResources', [], 'resources', 'all');
    startWatch('staffDirectory', [], 'teamDirectory', 'all');
  } else {
    startWatch('teamAnnouncements', [where('department', '==', 'all')], 'announcements', 'global');
    startWatch('teamResources', [where('department', '==', 'all')], 'resources', 'global');
  }
  if (department) {
    if (!globalManager) {
      const projectConstraints = [where('department', '==', department)];
      if (!isManager()) projectConstraints.push(where('memberEmails', 'array-contains', email));
      startWatch('staffProjects', projectConstraints, 'projects', 'department');
      startWatch('teamAnnouncements', [where('department', '==', department)], 'announcements', 'department');
      startWatch('teamResources', [where('department', '==', department)], 'resources', 'department');
    }
    if (isManager() && !globalManager) {
      startWatch('staffTasks', [where('department', '==', department)], 'tasks', 'department');
      startWatch('leaveRequests', [where('department', '==', department)], 'leaves', 'department');
      startWatch('attendanceCorrections', [where('department', '==', department)], 'corrections', 'department');
      startWatch('staffDirectory', [where('department', '==', department)], 'teamDirectory', 'department');
    }
  }
  startWatch('leaveRequests', [where('requesterEmail', '==', email)], 'leaves', 'mine');
  startWatch('attendanceCorrections', [where('requesterEmail', '==', email)], 'corrections', 'mine');
}

function roleLabel(role) {
  return String(role || 'employee').replaceAll('_', ' ');
}

function configureNavigation() {
  const primary = byId('primaryNav');
  const groups = [
    { label: 'Workspace', ids: ['overview', 'tasks', 'projects', 'inquiries', 'department'] },
    { label: 'Your work', ids: ['attendance', 'leave', 'performance'] },
    { label: 'Connect', ids: ['messages', 'announcements', 'notifications', 'documents', 'support'] },
    { label: 'Account', ids: ['profile', 'settings'] }
  ];
  primary.replaceChildren();
  groups.forEach(group => {
    const caption = document.createElement('div');
    caption.className = 'nav-caption';
    caption.textContent = group.label;
    primary.append(caption);
    const wrap = document.createElement('div');
    wrap.className = 'nav-group';
    group.ids.forEach(id => {
      const item = navItems.find(entry => entry[0] === id);
      if (!item) return;
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'nav-link';
      link.dataset.view = item[0];
      const label = state.isOwner && item[0] === 'profile' ? 'Founder profile' : item[1];
      link.innerHTML = `<i class="fa-solid ${item[2]}" aria-hidden="true"></i>${escapeHtml(label)}`;
      wrap.append(link);
    });
    primary.append(wrap);
  });
  if (isManager()) {
    const caption = document.createElement('div');
    caption.className = 'nav-caption';
    caption.textContent = 'Management';
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'nav-link';
    link.dataset.view = 'management';
    link.innerHTML = '<i class="fa-solid fa-sitemap" aria-hidden="true"></i>Department management';
    primary.append(caption, link);
  }
}

function statusPill(status) {
  const safe = String(status || 'unknown');
  const color = ['completed', 'approved', 'delivered'].includes(safe) ? 'success'
    : ['pending', 'new', 'assigned', 'planning', 'in_progress', 'under_review'].includes(safe) ? 'warning'
      : ['rejected', 'revision_required', 'overdue'].includes(safe) ? 'danger' : '';
  return `<span class="pill ${color}">${escapeHtml(safe.replaceAll('_', ' '))}</span>`;
}

function emptyState(icon, message) {
  return `<div class="empty"><i class="fa-solid ${icon}" aria-hidden="true"></i>${escapeHtml(message)}</div>`;
}

function sectionHeading(title, subtitle, action = '') {
  return `<div class="section-heading"><div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(subtitle)}</p></div>${action}</div>`;
}

function errorCards() {
  const entries = Object.entries(state.errors);
  const permissionDenied = entries.some(([, error]) => error.permissionDenied);
  const otherErrors = entries.filter(([, error]) => !error.permissionDenied);
  const accessMessage = state.isOwner
    ? 'Your Founder/Super Admin account was denied by Firestore. Deploy the current Firestore rules and verify this email is configured as the primary owner.'
    : 'Check that you signed in with the same email listed for an active staff account in Admin → Team. If access still fails, ask the Super Admin to verify your role and department assignment.';
  const accessCard = permissionDenied
    ? `<div class="error-card"><strong>Firebase access is denied.</strong> ${escapeHtml(accessMessage)}</div>`
    : '';
  return accessCard + otherErrors.map(([key, error]) =>
    `<div class="error-card"><strong>${escapeHtml(titles[key] || key)}:</strong> ${escapeHtml(error.message)}</div>`
  ).join('');
}

function statCard(icon, value, label, hint) {
  return `<article class="stat-card"><div class="stat-head"><span class="stat-icon"><i class="fa-solid ${icon}" aria-hidden="true"></i></span><span class="stat-hint">${escapeHtml(hint)}</span></div><strong class="stat-value">${escapeHtml(value)}</strong><span class="stat-name">${escapeHtml(label)}</span></article>`;
}

function dashboardView() {
  const tasks = records('tasks');
  const projects = records('projects');
  const attendance = records('attendance');
  const pendingTasks = tasks.filter(task => !['completed', 'rejected'].includes(task.status));
  const completeTasks = tasks.filter(task => task.status === 'completed');
  const activeTasks = tasks.filter(task => ['in_progress', 'under_review'].includes(task.status));
  const newTasks = tasks.filter(task => !task.status || task.status === 'new');
  const thisMonth = localDate().slice(0, 7);
  const daysPresent = attendance.filter(item => String(item.date || '').startsWith(thisMonth) && item.clockIn).length;
  const onTime = completeTasks.filter(task => task.deadline && task.completedAt && localDate(asDate(task.completedAt)) <= task.deadline).length;
  const performance = completeTasks.length ? `${Math.round(onTime / completeTasks.length * 100)}%` : '—';
  const todayAttendance = attendance.find(item => item.date === localDate());
  const deadlines = pendingTasks.filter(task => task.deadline)
    .sort((a, b) => String(a.deadline).localeCompare(String(b.deadline))).slice(0, 4);
  const announcements = sortNewest(records('announcements')).slice(0, 3);
  const taskRows = deadlines.length
    ? deadlines.map(task => `<div class="record"><div class="record-copy"><strong>${escapeHtml(task.title)}</strong><span>Due ${dateLabel(task.deadline)} · ${escapeHtml(task.priority || 'Normal')} priority</span></div>${statusPill(task.status)}</div>`).join('')
    : emptyState('fa-calendar-check', 'No upcoming task deadlines.');
  const newsRows = announcements.length
    ? announcements.map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.message)}</span></div><span class="pill">${dateLabel(item.createdAt)}</span></div>`).join('')
    : emptyState('fa-bullhorn', 'No announcements yet.');
  const taskChart = [
    ['In progress', tasks.filter(task => task.status === 'in_progress').length],
    ['Under review', tasks.filter(task => task.status === 'under_review').length],
    ['Completed', completeTasks.length],
    ['Overdue', pendingTasks.filter(task => task.deadline && task.deadline < localDate()).length]
  ];
  const total = Math.max(tasks.length, 1);
  return `
    <section class="welcome">
      <div><div class="eyebrow">${escapeHtml(state.staff.department || 'ROTEEK team')} · ${escapeHtml(roleLabel(state.role))}</div>
        <h2>Welcome back, ${escapeHtml((state.staff.name || state.user.displayName || 'team member').split(/\s+/)[0])}</h2>
        <p>Your workspace, assignments and team updates in one place.</p>
        <div class="welcome-meta"><span class="status-dot"></span><span>${todayAttendance?.clockIn && !todayAttendance.clockOut ? 'You are clocked in' : 'Ready when you are'}</span><span>·</span><span>${new Date().toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
      </div>
      <div class="welcome-profile"><span class="avatar">${avatarContent(state.staff.name, state.staff.photoUrl)}</span><div><strong>${escapeHtml(state.staff.name || state.user.displayName || 'ROTEEK staff')}</strong><span>${escapeHtml(state.staff.designation || state.staff.role || roleLabel(state.role))}</span></div></div>
    </section>
    <section class="stats" aria-label="Your work at a glance">
      ${statCard('fa-folder-open', projects.length, 'Total projects', 'Assigned to you')}
      ${statCard('fa-list-check', activeTasks.length, 'Active tasks', 'In progress or review')}
      ${statCard('fa-circle-check', completeTasks.length, 'Completed tasks', 'All time')}
      ${statCard('fa-hourglass-half', newTasks.length, 'Pending tasks', 'Not started')}
      ${statCard('fa-calendar-check', daysPresent, 'Attendance overview', thisMonth)}
      ${statCard('fa-chart-line', performance, 'Performance score', 'On-time completion')}
    </section>
    <div class="grid-2">
      <div class="stack">
        <section class="card">
          <div class="card-head"><div><h2>Today's attendance</h2><p class="card-sub">${new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p></div><button class="link-button" data-view="attendance">Attendance history <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>
          ${attendanceWidget(todayAttendance)}
        </section>
        <section class="card">
          <div class="card-head"><div><h2>Upcoming deadlines</h2><p class="card-sub">Your next assigned tasks</p></div><button class="link-button" data-view="tasks">All tasks <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>
          <div class="record-list">${taskRows}</div>
        </section>
        <section class="card">
          <div class="card-head"><div><h2>Project progress</h2><p class="card-sub">Current work across assigned projects</p></div><button class="link-button" data-view="projects">Projects <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>
          ${projects.length ? `<div class="task-progress">${projects.slice(0, 4).map(project => `<div class="progress-row"><span>${escapeHtml(project.title)}</span><div class="progress-track"><span style="width:${Math.max(0, Math.min(100, Number(project.progress) || 0))}%"></span></div><span>${Math.max(0, Math.min(100, Number(project.progress) || 0))}%</span></div>`).join('')}</div>` : emptyState('fa-folder-open', 'Projects assigned to you will appear here.')}
        </section>
      </div>
      <div class="stack">
        <section class="card"><div class="card-head"><div><h2>Task completion</h2><p class="card-sub">Based on your current Firebase assignments</p></div></div>
          <div class="chart">${taskChart.map(([label, count]) => `<div class="chart-line"><span>${label}</span><div class="progress-track"><span style="width:${Math.round(count / total * 100)}%"></span></div><strong>${count}</strong></div>`).join('')}</div>
        </section>
        <section class="card"><div class="card-head"><div><h2>Team announcements</h2><p class="card-sub">Updates for you${state.staff.department ? ` · ${escapeHtml(state.staff.department)}` : ''}</p></div><button class="link-button" data-view="announcements">View all</button></div><div class="record-list">${newsRows}</div></section>
        <section class="card"><div class="card-head"><div><h2>Recent activity</h2><p class="card-sub">Your latest work logs</p></div><button class="link-button" data-view="performance">View performance</button></div>
          ${sortNewest(records('worklogs')).slice(0, 3).length ? `<div class="record-list">${sortNewest(records('worklogs')).slice(0, 3).map(log => `<div class="record"><div class="record-copy"><strong>${escapeHtml(log.task)}</strong><span>${dateLabel(log.date)} · ${escapeHtml(log.hours)} hours</span></div><span class="pill">${escapeHtml(log.hours)}h</span></div>`).join('')}</div>` : emptyState('fa-clock-rotate-left', 'Your work log history will appear here.')}
        </section>
      </div>
    </div>
    <section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Submit a work log</h2><p class="card-sub">Record the work and hours you completed.</p></div></div>
      <form data-form="worklog"><div class="form-grid"><div class="field"><label for="worklogDate">Date</label><input id="worklogDate" name="date" type="date" required max="${localDate()}" value="${localDate()}"></div><div class="field"><label for="worklogHours">Hours</label><input id="worklogHours" name="hours" type="number" min=".25" max="24" step=".25" required></div><div class="field wide"><label for="worklogTask">Task / title</label><input id="worklogTask" name="task" maxlength="200" required></div><div class="field wide"><label for="worklogNotes">Notes</label><textarea id="worklogNotes" name="notes" maxlength="3000"></textarea></div></div><div class="form-actions"><button class="primary-button" type="submit">Submit work log</button></div></form>
    </section>`;
}

function attendanceWidget(item) {
  const clockedIn = Boolean(item?.clockIn && !item?.clockOut);
  const clockedOut = Boolean(item?.clockIn && item?.clockOut);
  return `<div class="attendance-hero"><div class="attendance-times"><div><span>Clock in</span><strong>${timeLabel(item?.clockIn)}</strong></div><div><span>Clock out</span><strong>${timeLabel(item?.clockOut)}</strong></div><div><span>Hours today</span><strong>${workHours(item)}</strong></div></div><button class="${clockedOut ? 'secondary-button' : 'primary-button'}" type="button" data-action="attendance">${clockedIn ? 'Clock out' : clockedOut ? 'Completed' : 'Clock in'} <i class="fa-solid ${clockedIn ? 'fa-arrow-right-from-bracket' : 'fa-arrow-right-to-bracket'}" aria-hidden="true"></i></button></div>`;
}

function workHours(item) {
  const start = asDate(item?.clockIn)?.getTime();
  const end = asDate(item?.clockOut)?.getTime() || (item?.clockIn ? Date.now() : 0);
  return start ? `${Math.max(0, (end - start) / 3600000).toFixed(1)}h` : '—';
}

function tasksView() {
  return `${sectionHeading('My tasks', 'Track assignments, deadlines, instructions and submissions.')}
    <div class="toolbar"><input id="taskSearch" type="search" placeholder="Search tasks" aria-label="Search tasks"><select id="taskFilter" aria-label="Filter tasks"><option value="all">All statuses</option>${['new', 'in_progress', 'under_review', 'completed', 'rejected'].map(status => `<option value="${status}">${status.replaceAll('_', ' ')}</option>`).join('')}<option value="overdue">Overdue</option></select></div>
    <div id="taskList" class="record-list"></div>`;
}

function projectsView() {
  const projects = sortNewest(records('projects'));
  const financeByProject = new Map(records('projectFinance').map(item => [item.projectId, item]));
  const outcomes = [
    ['Assigned', projects.filter(item => projectStatus(item) === 'assigned').length],
    ['In progress', projects.filter(item => projectStatus(item) === 'in_progress').length],
    ['Under review', projects.filter(item => projectStatus(item) === 'under_review').length],
    ['Revision required', projects.filter(item => projectStatus(item) === 'revision_required').length],
    ['Approved', projects.filter(item => projectStatus(item) === 'approved').length],
    ['Delivered', projects.filter(item => projectStatus(item) === 'delivered').length]
  ];
  const deliveredRevenue = [...financeByProject.values()]
    .filter(item => item.revenueRecognizedAt)
    .reduce((total, item) => total + (Number(item.amount) || 0), 0);
  const projectCards = projects.map(project => {
    const status = projectStatus(project);
    const progress = Math.max(0, Math.min(100, Number(project.progress) || 0));
    const isAssignee = isAssignedToCurrentUser(project);
    const finance = financeByProject.get(project.id);
    const projectResources = sortNewest(records('resources')).filter(item => item.projectId === project.id);
    const resourceLinks = projectResources.length
      ? `<div class="project-resource-links"><strong>Project files · Documents &amp; resources</strong>${projectResources.map(item => {
        const url = safeHttpsUrl(item.url);
        return url
          ? `<a href="${attr(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title || item.fileName || 'Open resource')} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>`
          : `<span>${escapeHtml(item.title || 'Resource link unavailable')}</span>`;
      }).join('')}</div>`
      : '<p class="project-resource-empty">No project files have been shared yet.</p>';
    const staffActions = isAssignee && ['assigned', 'in_progress', 'revision_required'].includes(status)
      ? status === 'assigned'
        ? `<button class="primary-button" type="button" data-action="project-start" data-id="${attr(project.id)}">Accept project</button>`
        : `<div class="project-staff-actions">
            <form data-form="project-progress" data-id="${attr(project.id)}">
              <div class="field"><label for="project-progress-${attr(project.id)}">Progress</label><input id="project-progress-${attr(project.id)}" name="progress" type="number" min="0" max="99" value="${Math.min(progress, 99)}" required></div>
              <div class="field"><label for="project-update-${attr(project.id)}">Progress update</label><textarea id="project-update-${attr(project.id)}" name="progressNote" maxlength="2000" required placeholder="What have you completed so far?"></textarea></div>
              <div class="form-actions"><button class="secondary-button" type="submit">Save progress</button></div>
            </form>
            <form data-form="project-submit" data-id="${attr(project.id)}">
              <div class="field"><label for="project-submission-${attr(project.id)}">Completion notes</label><textarea id="project-submission-${attr(project.id)}" name="submission" maxlength="3000" required placeholder="Summarize the finished work. Share deliverable files in Documents &amp; resources first."></textarea></div>
              <div class="form-actions"><button class="primary-button" type="submit">Submit work for review</button></div>
            </form>
          </div>`
      : '';
    const reviewActions = isGlobalAdmin() && status === 'under_review'
      ? `<div class="project-review">
          <label for="project-feedback-${attr(project.id)}">Review notes</label>
          <textarea id="project-feedback-${attr(project.id)}" maxlength="2000" placeholder="Required when requesting revisions"></textarea>
          <div class="toolbar">
            <button class="primary-button" type="button" data-action="project-review" data-status="approved" data-id="${attr(project.id)}">Approve work</button>
            <button class="danger-button" type="button" data-action="project-review" data-status="revision_required" data-id="${attr(project.id)}">Request revisions</button>
          </div>
        </div>`
      : '';
    const deliverAction = isGlobalAdmin() && status === 'approved' && finance
      ? `<button class="primary-button" type="button" data-action="project-deliver" data-id="${attr(project.id)}">Delivered to client · recognize revenue</button>`
      : '';
    const financeSetup = isGlobalAdmin() && !finance && status !== 'delivered'
      ? `<form class="project-finance-setup" data-form="project-finance" data-id="${attr(project.id)}"><div class="field"><label for="project-value-${attr(project.id)}">Record client value (INR)</label><input id="project-value-${attr(project.id)}" name="amount" type="number" min="0.01" max="1000000000" step="0.01" required></div><div class="form-actions"><button class="secondary-button" type="submit">Save project value</button></div></form>`
      : '';
    const feedback = project.reviewFeedback
      ? `<div class="project-feedback"><strong>${status === 'revision_required' ? 'Changes requested' : 'Admin review'}</strong><p>${escapeHtml(project.reviewFeedback)}</p></div>`
      : '';
    const financeSummary = isGlobalAdmin()
      ? `<span class="project-value">${finance ? `Project value · ${inr(finance.amount)}` : 'Project value is not available'}</span>`
      : '';
    return `<article class="project-card project-work-card">
      <div class="project-work-top"><span class="eyebrow">${escapeHtml(project.department || 'ROTEEK')}</span>${statusPill(status)}</div>
      <h3>${escapeHtml(project.title || 'Untitled project')}</h3>
      ${project.clientName ? `<p class="project-client">Client · ${escapeHtml(project.clientName)}</p>` : ''}
      <p>${escapeHtml(project.description || 'No project description yet.')}</p>
      ${project.instructions ? `<div class="project-instructions"><strong>Project brief</strong><p>${escapeHtml(project.instructions)}</p></div>` : ''}
      <div class="project-assignment"><span>Assigned to</span><strong>${escapeHtml(project.assigneeName || projectAssignee(project) || 'Team member')}</strong><span>Deadline · ${dateLabel(project.deadline)}</span></div>
      <div class="project-progress-copy"><span>Work progress</span><strong>${progress}%</strong></div>
      <div class="progress-track"><span style="width:${progress}%"></span></div>
      ${project.progressNote ? `<p class="project-progress-note">${escapeHtml(project.progressNote)}</p>` : ''}
      ${project.submission ? `<div class="project-feedback"><strong>Staff completion notes</strong><p>${escapeHtml(project.submission)}</p></div>` : ''}
      ${feedback}
      ${resourceLinks}
      <div class="project-work-meta"><span>Assigned ${dateLabel(project.createdAt)}</span>${financeSummary}</div>
      ${financeSetup}
      <div class="project-card-actions">
        <button class="secondary-button" type="button" data-action="project-open-resources" data-id="${attr(project.id)}">Open Documents &amp; resources</button>
        ${staffActions}${reviewActions}${deliverAction}
      </div>
    </article>`;
  }).join('');
  return `${sectionHeading('Project Workspace', isGlobalAdmin()
    ? 'Assign work, follow real-time progress, review submissions, and record client delivery.'
    : 'Open your assignments, share project files in Documents & resources, and submit finished work for review.')}
    <div class="project-outcome-grid">${outcomes.map(([label, count]) => `<article class="project-outcome"><span>${escapeHtml(label)}</span><strong>${count}</strong></article>`).join('')}
      ${isGlobalAdmin() ? `<article class="project-outcome project-revenue"><span>Revenue from delivered projects</span><strong>${inr(deliveredRevenue)}</strong></article>` : ''}
    </div>
    ${isGlobalAdmin() ? `<section class="card project-assignment-card"><div class="card-head"><div><h2>Assign a project</h2><p class="card-sub">Set the department, owner, client value, instructions and deadline. Share files through Documents &amp; resources.</p></div></div>${projectCreateForm()}</section>` : ''}
    ${projects.length ? `<div class="project-grid project-work-grid">${projectCards}</div>` : `<section class="card">${emptyState('fa-folder-open', isGlobalAdmin() ? 'No projects have been assigned yet.' : 'Projects assigned to you will appear here.')}</section>`}`;
}

function attendanceView() {
  const history = [...records('attendance')].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const month = localDate().slice(0, 7);
  const monthRecords = history.filter(item => String(item.date || '').startsWith(month));
  const present = monthRecords.filter(item => item.clockIn).length;
  const totalHours = monthRecords.reduce((sum, item) => {
    const start = asDate(item.clockIn)?.getTime();
    const end = asDate(item.clockOut)?.getTime();
    return sum + (start && end ? Math.max(0, end - start) / 3600000 : 0);
  }, 0);
  const today = history.find(item => item.date === localDate());
  return `${sectionHeading('Attendance', 'Clock in and out, review your attendance history, and request a correction.')}
    <div class="stats">${statCard('fa-calendar-check', present, 'Days present this month', month)}${statCard('fa-clock', totalHours.toFixed(1), 'Hours recorded', 'Completed shifts')}${statCard('fa-calendar-days', history.length, 'Attendance records', 'All time')}${statCard('fa-circle-check', today?.clockIn ? 'Present' : '—', 'Today', localDate())}</div>
    <section class="card" style="margin-bottom:14px"><div class="card-head"><div><h2>Today's shift</h2><p class="card-sub">Attendance is recorded in Firebase against your staff account.</p></div></div>${attendanceWidget(today)}</section>
    <div class="grid-2">
      <section class="card"><div class="card-head"><div><h2>Attendance history</h2><p class="card-sub">Your clock-in and clock-out records</p></div></div>
        ${history.length ? `<div class="data-table-wrap"><table><thead><tr><th>Date</th><th>Clock in</th><th>Clock out</th><th>Hours</th></tr></thead><tbody>${history.map(item => `<tr><td>${dateLabel(item.date)}</td><td>${timeLabel(item.clockIn)}</td><td>${timeLabel(item.clockOut)}</td><td>${workHours(item)}</td></tr>`).join('')}</tbody></table></div>` : emptyState('fa-calendar-xmark', 'No attendance records yet.')}
      </section>
      <section class="card"><div class="card-head"><div><h2>Request a correction</h2><p class="card-sub">Send a correction request for your team lead to review.</p></div></div>
        <form data-form="correction"><div class="form-grid"><div class="field"><label for="correctionDate">Date</label><input id="correctionDate" name="date" type="date" required max="${localDate()}"></div><div class="field"><label for="correctionType">Request type</label><select id="correctionType" name="type"><option>Missed clock-in</option><option>Missed clock-out</option><option>Incorrect time</option><option>Other</option></select></div><div class="field wide"><label for="correctionReason">Details</label><textarea id="correctionReason" name="reason" required maxlength="1000"></textarea></div></div><div class="form-actions"><button class="primary-button" type="submit">Send request</button></div></form>
        <div class="record-list" style="margin-top:14px">${sortNewest(records('corrections')).slice(0, 5).map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.type)} · ${dateLabel(item.date)}</strong><span>${escapeHtml(item.reason)}${isManager() && item.requesterEmail !== ownEmail() ? ` · ${escapeHtml(item.requesterName || item.requesterEmail)}` : ''}</span></div>${item.status === 'pending' && canManageDepartment(item.department) ? `<div class="toolbar"><button class="primary-button" data-action="correction-review" data-status="approved" data-id="${attr(item.id)}">Approve</button><button class="danger-button" data-action="correction-review" data-status="rejected" data-id="${attr(item.id)}">Decline</button></div>` : statusPill(item.status)}</div>`).join('') || ''}</div>
      </section>
    </div>`;
}

function leaveView() {
  const mine = sortNewest(records('leaves')).filter(item => item.requesterEmail === ownEmail());
  const requests = mine.length ? `<div class="record-list">${mine.map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.type)} · ${dateLabel(item.startDate)} – ${dateLabel(item.endDate)}</strong><span>${escapeHtml(item.reason)}</span></div>${statusPill(item.status)}</div>`).join('')}</div>` : emptyState('fa-calendar-minus', 'You have no leave requests yet.');
  return `${sectionHeading('Leave management', 'Apply for time off and track review status.')}
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Apply for leave</h2><p class="card-sub">Your request is shared with your department manager.</p></div></div>
      <form data-form="leave"><div class="form-grid"><div class="field"><label for="leaveType">Leave type</label><select id="leaveType" name="type"><option>Annual leave</option><option>Sick leave</option><option>Personal leave</option><option>Other</option></select></div><div class="field"><label for="leaveStart">Start date</label><input id="leaveStart" name="startDate" type="date" required min="${localDate()}"></div><div class="field"><label for="leaveEnd">End date</label><input id="leaveEnd" name="endDate" type="date" required min="${localDate()}"></div><div class="field wide"><label for="leaveReason">Reason</label><textarea id="leaveReason" name="reason" maxlength="1000" required placeholder="Add context for your reviewer"></textarea></div></div><div class="form-actions"><button class="primary-button" type="submit">Submit request</button></div></form>
    </section><section class="card"><div class="card-head"><div><h2>Your leave history</h2><p class="card-sub">Requests and their current status</p></div></div>${requests}</section></div>
    ${isManager() ? `<section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Department leave requests</h2><p class="card-sub">Review requests submitted by your team.</p></div></div>${managerLeaveList()}</section>` : ''}`;
}

function managerLeaveList() {
  const pending = sortNewest(records('leaves')).filter(item => item.requesterEmail !== ownEmail() && item.status === 'pending' && canManageDepartment(item.department));
  if (!pending.length) return emptyState('fa-check', 'No department requests are awaiting review.');
  return `<div class="record-list">${pending.map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.requesterName)} · ${escapeHtml(item.type)}</strong><span>${dateLabel(item.startDate)} – ${dateLabel(item.endDate)} · ${escapeHtml(item.reason)}</span></div><div class="toolbar"><button class="primary-button" data-action="leave-review" data-status="approved" data-id="${attr(item.id)}">Approve</button><button class="danger-button" data-action="leave-review" data-status="rejected" data-id="${attr(item.id)}">Decline</button></div></div>`).join('')}</div>`;
}

function departmentView() {
  const members = records('teamDirectory');
  const announcements = sortNewest(records('announcements'));
  return `${sectionHeading(state.staff.department || 'My department', 'Department information and team updates assigned to your Firebase staff profile.')}
    ${!state.staff.department ? '<div class="notice">Your department has not been assigned yet. Ask an administrator to set it in Firebase Admin → Team.</div>' : ''}
    <div class="stats">${statCard('fa-people-group', members.length || '—', 'Department colleagues', isManager() ? 'Visible to managers' : 'Team directory is restricted')}${statCard('fa-list-check', records('tasks').filter(item => item.department === state.staff.department).length, 'Department tasks', 'Assigned work')}${statCard('fa-folder-open', records('projects').filter(item => item.department === state.staff.department).length, 'Department projects', 'Shared work')}${statCard('fa-bullhorn', announcements.length, 'Announcements', 'Department & company')}</div>
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Department updates</h2><p class="card-sub">${escapeHtml(state.staff.department || 'Awaiting department assignment')}</p></div></div>${announcements.length ? `<div class="record-list">${announcements.map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.message)}</span></div><span class="pill">${dateLabel(item.createdAt)}</span></div>`).join('')}</div>` : emptyState('fa-bullhorn', 'No department updates yet.')}</section>
      <section class="card"><div class="card-head"><div><h2>Department projects</h2><p class="card-sub">Projects shared with this team</p></div></div>${records('projects').filter(item => item.department === state.staff.department).length ? `<div class="record-list">${records('projects').filter(item => item.department === state.staff.department).map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description || 'No description')}</span></div>${statusPill(item.status)}</div>`).join('')}</div>` : emptyState('fa-folder-open', 'Department projects will appear here.')}</section></div>
    ${isManager() ? `<section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Team directory</h2><p class="card-sub">Only active staff assigned to your department are listed.</p></div></div>${members.length ? `<div class="data-table-wrap"><table><thead><tr><th>Team member</th><th>Designation</th><th>Access role</th></tr></thead><tbody>${members.filter(item => item.active !== false).map(item => `<tr><td>${escapeHtml(item.name || item.email)}</td><td>${escapeHtml(item.designation || item.role || '—')}</td><td>${escapeHtml(roleLabel(item.accessRole || 'employee'))}</td></tr>`).join('')}</tbody></table></div>` : emptyState('fa-user-group', 'No team directory records are available.')}</section>` : ''}`;
}

function performanceView() {
  const tasks = records('tasks');
  const complete = tasks.filter(task => task.status === 'completed');
  const onTime = complete.filter(task => task.deadline && task.completedAt && localDate(asDate(task.completedAt)) <= task.deadline).length;
  const percent = complete.length ? Math.round(onTime / complete.length * 100) : null;
  const worklogs = records('worklogs');
  const hours = worklogs.reduce((sum, log) => sum + (Number(log.hours) || 0), 0);
  const currentMonth = localDate().slice(0, 7);
  const monthlyHours = worklogs.filter(log => String(log.date).startsWith(currentMonth)).reduce((sum, log) => sum + (Number(log.hours) || 0), 0);
  const present = records('attendance').filter(item => String(item.date || '').startsWith(currentMonth) && item.clockIn).length;
  const projects = records('projects');
  const outcomes = [
    ['Assigned', projects.filter(item => projectStatus(item) === 'assigned').length],
    ['In progress', projects.filter(item => projectStatus(item) === 'in_progress').length],
    ['Under review', projects.filter(item => projectStatus(item) === 'under_review').length],
    ['Revision required', projects.filter(item => projectStatus(item) === 'revision_required').length],
    ['Approved', projects.filter(item => projectStatus(item) === 'approved').length],
    ['Delivered', projects.filter(item => projectStatus(item) === 'delivered').length]
  ];
  return `${sectionHeading('Performance', 'A transparent view of your recorded work, attendance and delivery.')}
    <div class="stats">${statCard('fa-circle-check', complete.length, 'Tasks approved', 'From assigned tasks')}${statCard('fa-bullseye', percent === null ? '—' : `${percent}%`, 'On-time completion', complete.length ? `${onTime} of ${complete.length} approved` : 'No approved tasks yet')}${statCard('fa-clock', hours.toFixed(1), 'Work-log hours', 'All submitted logs')}${statCard('fa-calendar-check', present, 'Days present', currentMonth)}</div>
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Monthly work log</h2><p class="card-sub">Hours you recorded this month</p></div><strong>${monthlyHours.toFixed(1)} h</strong></div>${worklogs.length ? `<div class="record-list">${sortNewest(worklogs).slice(0, 8).map(log => `<div class="record"><div class="record-copy"><strong>${escapeHtml(log.task)}</strong><span>${dateLabel(log.date)} · ${escapeHtml(log.notes || 'No notes')}</span></div><span class="pill">${escapeHtml(log.hours)}h</span></div>`).join('')}</div>` : emptyState('fa-clock', 'Submit work logs from Attendance to see your history.')}</section>
    <section class="card"><div class="card-head"><div><h2>Project outcomes</h2><p class="card-sub">Live project status from assignment through client delivery</p></div><button class="link-button" type="button" data-view="projects">Open Project Workspace</button></div><div class="record-list">${outcomes.map(([label, count]) => `<div class="record"><div class="record-copy"><strong>${label}</strong></div><span class="pill">${count}</span></div>`).join('')}</div></section></div>`;
}

function messagesView() {
  const messages = sortNewest(records('messages'));
  return `${sectionHeading('Messages', 'Send direct messages to an active ROTEEK staff email.')}
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Start a conversation</h2><p class="card-sub">Messages are visible only to the sender and recipient.</p></div></div>
      <form data-form="message"><div class="form-grid"><div class="field wide"><label for="messageTo">Colleague email</label><input id="messageTo" name="to" type="email" required maxlength="254" placeholder="colleague@roteek.com"></div><div class="field wide"><label for="messageText">Message</label><textarea id="messageText" name="text" maxlength="2000" required placeholder="Write your message"></textarea></div></div><div class="form-actions"><button class="primary-button" type="submit">Send message</button></div></form>
    </section><section class="card"><div class="card-head"><div><h2>Recent messages</h2><p class="card-sub">Direct staff communication</p></div></div>
      ${messages.length ? `<div class="record-list">${messages.map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.senderEmail === ownEmail() ? `To ${item.recipientEmail}` : item.senderName || item.senderEmail)}</strong><span>${escapeHtml(item.text)}</span></div><span class="pill">${dateLabel(item.createdAt)}</span></div>`).join('')}</div>` : emptyState('fa-comments', 'Your direct conversations will appear here.')}</section></div>`;
}

function announcementsView() {
  const items = sortNewest(records('announcements'));
  return `${sectionHeading('Announcements', 'Company-wide and department updates.')}
    ${items.length ? `<div class="stack">${items.map(item => `<article class="card"><div class="card-head"><div><span class="eyebrow">${escapeHtml(item.department === 'all' ? 'Company-wide' : item.department)}</span><h2 style="margin-top:7px">${escapeHtml(item.title)}</h2></div><span class="pill">${dateLabel(item.createdAt)}</span></div><p class="card-sub">${escapeHtml(item.message)}</p></article>`).join('')}</div>` : `<section class="card">${emptyState('fa-bullhorn', 'New team announcements will appear here.')}</section>`}`;
}

function notificationsView() {
  const preferences = state.data.preferences || {};
  const items = sortNewest(records('notifications')).filter(item => {
    const type = String(item.category || item.type || '').toLowerCase();
    const preference = ['task', 'project', 'attendance', 'announcement', 'message']
      .find(key => type.includes(key));
    return !preference || preferences[preference === 'task' ? 'tasks' : preference === 'project' ? 'projects' : preference === 'message' ? 'messages' : preference] !== false;
  });
  return `${sectionHeading('Notifications', 'Task, project, leave and company updates sent to your staff account.')}
    ${items.length ? `<div class="record-list">${items.map(item => `<article class="record"><div class="record-copy"><strong>${escapeHtml(item.title || 'ROTEEK update')}</strong><span>${escapeHtml(item.message || '')} · ${dateLabel(item.createdAt)}</span></div>${item.read ? '<span class="pill">Read</span>' : `<button class="secondary-button" data-action="notification-read" data-id="${attr(item.id)}">Mark read</button>`}</article>`).join('')}</div>` : `<section class="card">${emptyState('fa-bell', 'You are all caught up. New notifications will appear here.')}</section>`}`;
}

function documentsView() {
  const items = sortNewest(records('resources'));
  const filteredItems = state.resourceProjectId
    ? items.filter(item => item.projectId === state.resourceProjectId)
    : items;
  const selectedProject = records('projects').find(item => item.id === state.resourceProjectId);
  const resourceCards = filteredItems.map(item => {
    const url = safeHttpsUrl(item.url);
    return `<article class="project-card resource-card">
      <div class="cover"><i class="fa-solid ${item.resourceType === 'file' ? 'fa-file-zipper' : 'fa-file-lines'}" aria-hidden="true"></i></div>
      <span class="eyebrow">${escapeHtml(item.category || 'Resource')}</span>
      <h3>${escapeHtml(item.title || item.fileName || 'Shared resource')}</h3>
      <p>${escapeHtml(item.projectTitle ? `Project · ${item.projectTitle}` : item.department === 'all' ? 'Company-wide' : item.department)}</p>
      ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
      ${item.fileName ? `<span class="resource-file-name">${escapeHtml(item.fileName)}${item.fileSize ? ` · ${(Number(item.fileSize) / (1024 * 1024)).toFixed(1)} MB` : ''}</span>` : ''}
      <div class="resource-card-footer"><span>Shared by ${escapeHtml(item.createdByName || item.createdByEmail || 'ROTEEK team')} · ${dateLabel(item.createdAt)}</span>
      ${url ? `<a class="secondary-button" href="${attr(url)}" target="_blank" rel="noopener noreferrer">Open resource <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>` : '<span class="notice">Resource link unavailable.</span>'}</div>
    </article>`;
  }).join('');
  return `${sectionHeading('Documents & resources', 'Send project briefs, ZIP archives, deliverables and department resources from one place.')}
    ${selectedProject ? `<div class="project-resource-filter"><span>Showing files for <strong>${escapeHtml(selectedProject.title)}</strong></span><button class="secondary-button" type="button" data-action="clear-resource-project">Show all resources</button></div>` : ''}
    <section class="card resource-share-card"><div class="card-head"><div><h2>Share a file or link</h2><p class="card-sub">ZIP, PDF, Office documents, images and secure HTTPS links are supported. Project files appear on the project card too.</p></div></div>${resourceShareForm()}</section>
    ${filteredItems.length ? `<div class="project-grid resource-grid">${resourceCards}</div>` : `<section class="card">${emptyState('fa-folder-open', selectedProject ? 'No files have been shared for this project yet.' : 'Shared company, department and project resources will appear here.')}</section>`}`;
}

function supportView() {
  const tickets = sortNewest(records('tickets'));
  return `${sectionHeading('Help & support', 'Raise a support ticket and follow up on your requests.')}
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Raise a ticket</h2><p class="card-sub">Your request is visible to you and ROTEEK administrators.</p></div></div>
      <form data-form="ticket"><div class="form-grid"><div class="field"><label for="ticketCategory">Category</label><select id="ticketCategory" name="category"><option>Technical support</option><option>HR support</option><option>Report a problem</option><option>Other</option></select></div><div class="field"><label for="ticketPriority">Priority</label><select id="ticketPriority" name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></div><div class="field wide"><label for="ticketTitle">Subject</label><input id="ticketTitle" name="title" maxlength="120" required></div><div class="field wide"><label for="ticketMessage">Details</label><textarea id="ticketMessage" name="message" maxlength="3000" required></textarea></div></div><div class="form-actions"><button class="primary-button" type="submit">Create support ticket</button></div></form>
    </section><section class="card"><div class="card-head"><div><h2>Support history</h2><p class="card-sub">Your past requests and their status</p></div></div>${tickets.length ? `<div class="record-list">${tickets.map(item => `<div class="record"><div class="record-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.category)} · ${dateLabel(item.createdAt)}</span></div>${statusPill(item.status)}</div>`).join('')}</div>` : emptyState('fa-life-ring', 'Your support requests will appear here.')}</section></div>`;
}

function inquiriesView() {
  const department = state.inquiriesDepartment || state.staff.department || 'your department';
  if (state.inquiriesLoading) {
    return `${sectionHeading('Department inquiries', `Client requests assigned to ${department}.`)}<section class="card">${emptyState('fa-spinner fa-spin', 'Loading department inquiries…')}</section>`;
  }
  if (state.errors.inquiries) {
    return `${sectionHeading('Department inquiries', `Client requests assigned to ${department}.`)}
      <section class="card">${emptyState('fa-triangle-exclamation', state.errors.inquiries.message)}
        <div class="form-actions"><button class="secondary-button" type="button" data-action="refresh-inquiries">Try again</button></div>
      </section>`;
  }
  const inquiries = sortNewest(records('inquiries'));
  if (!inquiries.length) {
    return `${sectionHeading('Department inquiries', `Client requests assigned to ${department}.`)}
      <section class="card">${emptyState('fa-inbox', 'There are no inquiries assigned to your department yet.')}</section>`;
  }
  return `${sectionHeading('Department inquiries', `Client requests assigned to ${department}.`)}
    <div class="inquiry-list">${inquiries.map(item => {
      const data = item.data || {};
      const email = data.email ? `<a href="mailto:${attr(data.email)}">${escapeHtml(data.email)}</a>` : '';
      const replies = array(data.replies);
      const replyHistory = replies.length
        ? `<div class="inquiry-replies">${replies.map(reply => `<article class="inquiry-reply"><strong>${escapeHtml(reply.senderName || 'ROTEEK staff')} · ${escapeHtml(roleLabel(reply.senderRole))}</strong><time>${dateLabel(reply.sentAt)}</time><p>${escapeHtml(reply.message)}</p></article>`).join('')}</div>
          <a class="whatsapp-handoff" href="${attr(buildWhatsAppUrl(data.serviceName || 'your inquiry'))}" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i><span>${escapeHtml(whatsappDisplayNumber)} · Go to WhatsApp for more chat</span></a>`
        : '<p class="inquiry-no-replies">No reply sent yet.</p>';
      return `<article class="inquiry-card">
        <div class="record inquiry-record">
        <div class="record-copy"><strong>${escapeHtml(item.title || 'Client inquiry')}</strong>
          <span>${escapeHtml(data.sourceLabel || 'Website inquiry')} · ${escapeHtml(data.serviceName || 'Service not specified')} · ${dateLabel(item.createdAt)}</span>
          <span>${email}${data.phone ? ` · ${escapeHtml(data.phone)}` : ''}</span>
          <span>${escapeHtml(data.requirements || 'No message provided.')}</span>
        </div>${statusPill(item.status)}
        </div>
        <div class="inquiry-conversation">${replyHistory}
          <form class="inquiry-reply-form" data-form="inquiry-reply" data-id="${attr(item.id)}">
            <label for="reply-${attr(item.id)}">Reply to client</label>
            <textarea id="reply-${attr(item.id)}" name="message" maxlength="5000" required placeholder="Write an email reply..."></textarea>
            <button class="primary-button" type="submit">Send reply by email</button>
          </form>
        </div>
      </article>`;
    }).join('')}</div>`;
}

function profileView() {
  const isFounder = state.isOwner;
  const photoUrl = state.staff.photoUrl || '';
  const photoFallback = avatarContent(state.staff.name || state.user.displayName, '');
  return `${sectionHeading(isFounder ? 'Founder profile' : 'My profile', isFounder
    ? 'Manage the public Founder profile shown first on the Our Team page. Founder status is tied to this Super Admin account.'
    : 'Keep your staff contact details up to date. Access role and department are administrator-managed.')}
    ${isFounder ? `<section class="founder-profile-banner">
      <div class="founder-profile-avatar">${photoUrl ? `<img src="${attr(photoUrl)}" alt="">` : escapeHtml((state.staff.name || 'J').trim().charAt(0).toUpperCase())}</div>
      <div><span class="founder-profile-eyebrow">ROTEEK LEADERSHIP · SUPER ADMIN</span><h2>${escapeHtml(state.staff.name || state.user.displayName || 'ROTEEK Founder')}</h2><p>This account is the Founder identity in Our Team. The Founder badge and priority cannot be reassigned from this profile.</p></div>
    </section>` : ''}
    <section class="card${isFounder ? ' founder-profile-editor' : ''}"><form data-form="profile"><div class="form-grid">
      <div class="field"><label for="profileName">Full name</label><input id="profileName" name="name" maxlength="100" required value="${attr(state.staff.name || '')}"></div>
      <div class="field"><label>Email</label><input type="email" value="${attr(ownEmail())}" disabled></div>
      <div class="field"><label>Department</label><input value="${attr(isFounder ? 'Leadership' : state.staff.department || 'Not assigned')}" disabled></div>
      <div class="field"><label>Designation</label><input value="${attr(isFounder ? 'Founder' : state.staff.designation || state.staff.role || 'Not assigned')}" disabled></div>
      <div class="field"><label>Joining date</label><input value="${attr(dateLabel(state.staff.addedAt))}" disabled></div>
      <div class="field wide"><label for="profilePhoto">Profile picture</label>
        <div class="profile-photo-field">
          <div class="profile-photo-preview" id="profilePhotoPreview">${photoUrl ? `<img src="${attr(photoUrl)}" alt="Current profile picture">` : `<span>${photoFallback}</span>`}</div>
          <div class="profile-photo-controls">
            <input id="profilePhoto" class="profile-photo-input" name="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="profilePhotoStatus">
            <label class="secondary-button profile-photo-button" for="profilePhoto">Choose picture</label>
            <small class="profile-photo-hint" id="profilePhotoStatus" aria-live="polite">JPG, PNG, or WebP · up to 5 MB</small>
          </div>
        </div>
      </div>
      ${isFounder ? `<div class="field"><label for="profileExperience">Leadership experience</label><input id="profileExperience" name="experience" maxlength="100" value="${attr(state.staff.experience || '')}" placeholder="e.g. 8+ years"></div>
      <div class="field"><label for="profilePersonalEmail">Public contact email (optional)</label><input id="profilePersonalEmail" name="personalEmail" type="email" maxlength="254" value="${attr(state.staff.personalEmail || '')}" placeholder="Only shown if you enable it below"></div>
      <div class="field"><label for="profilePortfolio">Portfolio link</label><input id="profilePortfolio" name="portfolioUrl" type="url" maxlength="500" value="${attr(state.staff.portfolioUrl || '')}" placeholder="https://"></div>
      <div class="field founder-profile-visibility"><label><input type="checkbox" name="showPersonalEmail" ${state.staff.showPersonalEmail === true ? 'checked' : ''}> Show public email on profile</label></div>
      <div class="field founder-profile-visibility"><label><input type="checkbox" name="showPhone" ${state.staff.showPhone === true ? 'checked' : ''}> Show phone on profile</label></div>` : ''}
      <div class="field"><label for="profilePhone">Phone</label><input id="profilePhone" name="phone" type="tel" maxlength="30" value="${attr(state.staff.phone || '')}"></div>
      <div class="field"><label for="emergencyContact">Emergency contact</label><input id="emergencyContact" name="emergencyContact" maxlength="120" value="${attr(state.staff.emergencyContact || '')}"></div>
      <div class="field"><label for="profileInstagram">Instagram ID (optional)</label><input id="profileInstagram" name="instagramId" maxlength="100" value="${attr(state.staff.instagramId || '')}"></div>
      <div class="field"><label for="profileInstagramUrl">Instagram link (optional)</label><input id="profileInstagramUrl" name="instagramUrl" type="url" maxlength="500" value="${attr(state.staff.instagramUrl || '')}"></div>
      <div class="field"><label for="profileInstagramFollowers">Instagram followers</label><input id="profileInstagramFollowers" name="instagramFollowers" maxlength="30" value="${attr(state.staff.instagramFollowers || '')}"></div>
      <div class="field"><label for="profileYoutube">YouTube channel (optional)</label><input id="profileYoutube" name="youtubeName" maxlength="100" value="${attr(state.staff.youtubeName || '')}"></div>
      <div class="field"><label for="profileYoutubeUrl">YouTube link (optional)</label><input id="profileYoutubeUrl" name="youtubeUrl" type="url" maxlength="500" value="${attr(state.staff.youtubeUrl || '')}"></div>
      <div class="field"><label for="profileLinkedin">LinkedIn link (optional)</label><input id="profileLinkedin" name="linkedinUrl" type="url" maxlength="500" value="${attr(state.staff.linkedinUrl || '')}"></div>
      <div class="field"><label for="profileGithub">GitHub link (optional)</label><input id="profileGithub" name="githubUrl" type="url" maxlength="500" value="${attr(state.staff.githubUrl || '')}"></div>
      <div class="field"><label for="profileAddress">Address</label><input id="profileAddress" name="address" maxlength="300" value="${attr(state.staff.address || '')}"></div>
      <div class="field"><label for="profileCity">City</label><input id="profileCity" name="city" maxlength="100" value="${attr(state.staff.city || '')}"></div>
      <div class="field"><label for="profileDistrict">District</label><input id="profileDistrict" name="district" maxlength="100" value="${attr(state.staff.district || '')}"></div>
      <div class="field"><label for="profileState">State</label><input id="profileState" name="state" maxlength="100" value="${attr(state.staff.state || '')}"></div>
      <div class="field"><label for="profileCountry">Country</label><input id="profileCountry" name="country" maxlength="100" value="${attr(state.staff.country || '')}"></div>
      <div class="field"><label for="profilePincode">Pincode</label><input id="profilePincode" name="pincode" maxlength="20" value="${attr(state.staff.pincode || '')}"></div>
      <div class="field wide"><label for="profileSkills">Skills</label><input id="profileSkills" name="skills" maxlength="1000" value="${attr(array(state.staff.skills).join(', '))}" placeholder="Comma-separated skills"></div>
      <div class="field wide"><label for="profileAbout">About me</label><textarea id="profileAbout" name="about" maxlength="1000">${escapeHtml(state.staff.about || '')}</textarea></div>
    </div><div class="form-actions"><button class="primary-button" type="submit">${isFounder ? 'Save Founder profile' : 'Save profile'}</button></div></form></section>`;
}

function socialLinksFromProfile(profile) {
  return [
    ['Instagram', profile.instagramUrl],
    ['YouTube', profile.youtubeUrl],
    ['LinkedIn', profile.linkedinUrl],
    ['GitHub', profile.githubUrl]
  ].filter(([, url]) => url).map(([label, url]) => ({ label, url }));
}

async function ensureFounderPublicProfile(existing = {}) {
  const profileRef = doc(db, 'publicProfiles', state.user.uid);
  const username = existing.username || ownEmail().split('@')[0].replace(/[^a-z0-9._-]/gi, '').slice(0, 30).toLowerCase();
  const photoUrl = state.staff.photoUrl || existing.profileImageUrl || '';
  const profile = {
    uid: state.user.uid,
    username,
    name: state.staff.name || existing.name || state.user.displayName || 'ROTEEK Founder',
    professionalTitle: 'Founder',
    bio: state.staff.about || existing.bio || '',
    primaryCategory: existing.primaryCategory || 'other-professional',
    department: 'Leadership',
    experience: state.staff.experience || existing.experience || '',
    skills: array(state.staff.skills).length ? state.staff.skills : array(existing.skills),
    education: array(existing.education),
    certifications: array(existing.certifications),
    socialLinks: socialLinksFromProfile(state.staff).length
      ? socialLinksFromProfile(state.staff)
      : array(existing.socialLinks),
    portfolioUrl: state.staff.portfolioUrl || existing.portfolioUrl || '',
    profileImageUrl: photoUrl,
    personalEmail: state.staff.personalEmail || existing.personalEmail || '',
    phone: state.staff.phone || existing.phone || '',
    isPublic: true,
    showSkills: true,
    showSocialLinks: true,
    showProjects: existing.showProjects === true,
    showPhoto: Boolean(photoUrl),
    showEducation: existing.showEducation === true,
    showCertifications: existing.showCertifications === true,
    showDepartment: true,
    showExperience: true,
    showPersonalEmail: state.staff.showPersonalEmail === true || existing.showPersonalEmail === true,
    showPhone: state.staff.showPhone === true || existing.showPhone === true,
    featured: true,
    leadershipRole: 'founder',
    isFounder: true,
    publishState: 'public',
    updatedAt: serverTimestamp()
  };
  const needsUpdate = existing.leadershipRole !== 'founder'
    || existing.isFounder !== true
    || existing.professionalTitle !== 'Founder'
    || existing.department !== 'Leadership'
    || existing.publishState !== 'public'
    || existing.featured !== true
    || existing.name !== profile.name;
  if (needsUpdate) await setDoc(profileRef, profile, { merge: true });
}

function settingsView() {
  const preferences = state.data.preferences || {};
  return `${sectionHeading('Settings', 'Manage your workspace notification preferences.')}
    <section class="card"><form data-form="preferences"><div class="record-list">
      ${[['tasks', 'Task updates'], ['projects', 'Project updates'], ['attendance', 'Attendance reminders'], ['announcements', 'Announcements'], ['messages', 'Direct messages']].map(([key, label]) => `<label class="record"><span class="record-copy"><strong>${label}</strong><span>Show ${label.toLowerCase()} in your workspace notifications</span></span><input type="checkbox" name="${key}" ${preferences[key] !== false ? 'checked' : ''} aria-label="${label}"></label>`).join('')}
    </div><div class="form-actions"><button class="primary-button" type="submit">Save preferences</button></div></form></section>`;
}

function managementView() {
  const scope = state.role === 'admin' || state.role === 'super_admin' || state.isOwner ? 'all departments' : state.staff.department || 'your department';
  return `${sectionHeading('Department management', `Management tools are limited to ${scope}.`)}
    ${!isManager() ? '<div class="notice">You do not have department management permissions.</div>' : ''}
    ${isManager() && !state.staff.department && !['admin', 'super_admin'].includes(state.role) && !state.isOwner ? '<div class="notice">Your department is not assigned yet. Ask an administrator to assign it before managing staff or department records.</div>' : ''}
    <div class="grid-2">
      <section class="card"><div class="card-head"><div><h2>Invite an employee</h2><p class="card-sub">Invitations create employee-level access only and require verified email sign-in.</p></div></div>${staffInviteForm()}</section>
      <section class="card"><div class="card-head"><div><h2>Create a task</h2><p class="card-sub">Assign work to an active teammate by email.</p></div></div>${taskCreateForm()}</section>
      <section class="card"><div class="card-head"><div><h2>Project Workspace</h2><p class="card-sub">Assign projects, review submissions, and track client delivery and revenue.</p></div><button class="primary-button" type="button" data-view="projects">Open workspace</button></div></section>
      <section class="card"><div class="card-head"><div><h2>Department announcement</h2><p class="card-sub">Company-wide announcements are administrator-only.</p></div></div>${announcementCreateForm()}</section>
    </div>
    <section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Submissions to review</h2><p class="card-sub">Review tasks submitted by your department.</p></div><button class="link-button" data-view="tasks">Open task board</button></div>${managerSubmissionList()}</section>
    <section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Leave requests to review</h2><p class="card-sub">Approve or decline requests for your department.</p></div></div>${managerLeaveList()}</section>`;
}

function departmentSelect(name = 'department', id = name) {
  const options = state.role === 'admin' || state.role === 'super_admin' || state.isOwner
    ? departments
    : departments.filter(item => item === state.staff.department);
  return `<select id="${attr(id)}" name="${attr(name)}" required>${options.length
    ? options.map(item => `<option value="${attr(item)}" ${item === state.staff.department ? 'selected' : ''}>${escapeHtml(item)}</option>`).join('')
    : '<option value="">Department not assigned</option>'}</select>`;
}

function taskCreateForm() {
  if (!isManager()) return '<div class="notice">Task creation is available to department heads, team leaders and administrators.</div>';
  return `<form data-form="create-task"><div class="form-grid">
    <div class="field"><label>Task title</label><input name="title" required maxlength="120"></div>
    <div class="field"><label>Assignee email</label><input name="assigneeEmail" type="email" required maxlength="254"></div>
    <div class="field"><label>Department</label>${departmentSelect()}</div>
    <div class="field"><label>Priority</label><select name="priority"><option>Normal</option><option>High</option><option>Urgent</option></select></div>
    <div class="field"><label>Start date</label><input name="startDate" type="date" required value="${localDate()}"></div>
    <div class="field"><label>Deadline</label><input name="deadline" type="date" required></div>
    <div class="field wide"><label>Description</label><textarea name="description" maxlength="2000" required></textarea></div>
    <div class="field wide"><label>Instructions</label><textarea name="instructions" maxlength="2000"></textarea></div>
    </div><div class="form-actions"><button class="primary-button" type="submit">Assign task</button></div></form>`;
}

function staffInviteForm() {
  if (!isManager()) return '<div class="notice">Employee invitations are available to department heads and administrators.</div>';
  return `<form data-form="invite-staff"><div class="form-grid">
    <div class="field"><label>Full name</label><input name="name" required maxlength="100"></div>
    <div class="field"><label>Employee email</label><input name="email" type="email" required maxlength="254"></div>
    <div class="field"><label>Department</label>${departmentSelect()}</div>
    <div class="field"><label>Designation</label><input name="designation" required maxlength="100" placeholder="e.g. Software Engineer"></div>
    </div><div class="form-actions"><button class="primary-button" type="submit">Create employee invitation</button></div></form>`;
}

function projectCreateForm() {
  if (!isGlobalAdmin()) return '<div class="notice">Project assignment and client-value controls are available to administrators.</div>';
  const members = records('teamDirectory').filter(item => item.active !== false && item.email && item.department);
  const defaultDepartment = departments.includes(state.staff.department) ? state.staff.department : departments[0];
  const assigneeOptions = members.map(item =>
    `<option value="${attr(String(item.email).toLowerCase())}" data-department="${attr(item.department)}"${item.department === defaultDepartment ? '' : ' hidden disabled'}>${escapeHtml(item.name || item.email)} · ${escapeHtml(item.department)}</option>`
  ).join('');
  return `<form data-form="create-project"><div class="form-grid">
    <div class="field wide"><label for="projectTitle">Project name</label><input id="projectTitle" name="title" required maxlength="120"></div>
    <div class="field"><label for="projectClient">Client name (optional)</label><input id="projectClient" name="clientName" maxlength="120"></div>
    <div class="field"><label for="projectDepartment">Department</label>${departmentSelect('department', 'projectDepartment')}</div>
    <div class="field"><label for="projectAssignee">Assign to staff</label><select id="projectAssignee" name="assigneeEmail" required><option value="" selected disabled>Choose active staff</option>${assigneeOptions}</select></div>
    <div class="field"><label for="projectValue">Project value (INR)</label><input id="projectValue" name="amount" type="number" min="0.01" max="1000000000" step="0.01" required></div>
    <div class="field"><label for="projectDeadline">Deadline</label><input id="projectDeadline" name="deadline" type="date"></div>
    <div class="field wide"><label for="projectDescription">Short description</label><textarea id="projectDescription" name="description" maxlength="2000"></textarea></div>
    <div class="field wide"><label for="projectInstructions">Project brief and instructions</label><textarea id="projectInstructions" name="instructions" maxlength="5000" required placeholder="Write the scope, milestones, files needed and acceptance criteria."></textarea></div>
    <div class="field wide"><small>Attach ZIPs and other files from Documents &amp; resources after creating the project.</small></div>
    </div><div class="form-actions"><button class="primary-button" type="submit"${members.length ? '' : ' disabled'}>Assign project</button></div></form>`;
}

function announcementCreateForm() {
  if (!isManager()) return '<div class="notice">Announcements can be created by department managers.</div>';
  return `<form data-form="create-announcement"><div class="field"><label>Department</label>${departmentSelect()}</div><div class="field" style="margin-top:10px"><label>Title</label><input name="title" required maxlength="120"></div><div class="field" style="margin-top:10px"><label>Message</label><textarea name="message" required maxlength="2000"></textarea></div><div class="form-actions"><button class="primary-button" type="submit">Publish announcement</button></div></form>`;
}

function resourceShareForm() {
  const projects = records('projects').filter(project => isGlobalAdmin() || isAssignedToCurrentUser(project));
  const canShareDepartmentResource = isManager();
  if (!projects.length && !canShareDepartmentResource) {
    return '<div class="notice">Project files can be shared here after a project has been assigned to you.</div>';
  }
  const selectedProjectExists = projects.some(project => project.id === state.resourceProjectId);
  const projectOptions = projects.map(project =>
    `<option value="${attr(project.id)}" ${selectedProjectExists && project.id === state.resourceProjectId ? 'selected' : ''}>${escapeHtml(project.title)} · ${escapeHtml(project.department)}</option>`
  ).join('');
  const categories = canShareDepartmentResource
    ? ['Project brief', 'Project reference', 'Project delivery', 'Department resource']
    : ['Project delivery'];
  return `<form data-form="share-resource"><div class="form-grid">
    <div class="field wide"><label for="resourceProject">Project (optional for department resources)</label><select id="resourceProject" name="projectId"${canShareDepartmentResource ? '' : ' required'}><option value="" ${selectedProjectExists ? '' : 'selected'}>${canShareDepartmentResource ? 'Department / company resource' : 'Choose your assigned project'}</option>${projectOptions}</select></div>
    ${canShareDepartmentResource ? `<div class="field"><label for="resourceDepartment">Department</label>${departmentSelect('department', 'resourceDepartment')}</div>` : ''}
    <div class="field"><label for="resourceCategory">Resource type</label><select id="resourceCategory" name="category">${categories.map((category, index) => {
      const selected = canShareDepartmentResource && (selectedProjectExists ? category === 'Project brief' : category === 'Department resource')
        || !canShareDepartmentResource && index === 0;
      return `<option ${selected ? 'selected' : ''}>${escapeHtml(category)}</option>`;
    }).join('')}</select></div>
    <div class="field wide"><label for="resourceTitle">Resource title</label><input id="resourceTitle" name="title" required maxlength="120" placeholder="Project brief, source files, final delivery..."></div>
    <div class="field wide"><label for="resourceDescription">Details</label><textarea id="resourceDescription" name="description" maxlength="1500" placeholder="Add context or instructions for the team."></textarea></div>
    <div class="field wide"><label for="resourceUrl">Secure link (optional)</label><input id="resourceUrl" name="url" type="url" maxlength="1000" placeholder="https://"></div>
    <div class="field wide"><label for="resourceFiles">Upload files (optional)</label><input id="resourceFiles" name="files" type="file" multiple accept=".zip,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp"><small>Up to 10 files, 25 MB each and 50 MB total. ZIP files are supported.</small></div>
    </div><div class="form-actions"><button class="primary-button" type="submit">Share resource</button></div></form>`;
}

function managerSubmissionList() {
  const pending = records('tasks').filter(task => task.status === 'under_review' && canManageDepartment(task.department));
  if (!pending.length) return emptyState('fa-clipboard-check', 'There are no submissions awaiting review.');
  return `<div class="record-list">${pending.map(task => `<article class="record"><div class="record-copy"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.assigneeName || task.assigneeEmail)} · ${escapeHtml(task.submission || 'No submission text')}</span></div><div class="toolbar"><button class="primary-button" data-action="task-review" data-status="completed" data-id="${attr(task.id)}">Approve</button><button class="danger-button" data-action="task-review" data-status="rejected" data-id="${attr(task.id)}">Request changes</button></div></article>`).join('')}</div>`;
}

function render() {
  if (!state.user || !state.staff) return;
  const currentView = state.view;
  const title = currentView === 'profile' && state.isOwner ? 'Founder profile' : titles[currentView] || 'Department management';
  byId('pageTitle').textContent = title;
  document.title = `${title} — ROTEEK staff workspace`;
  byId('portalLabel').textContent = state.isOwner ? 'Leadership workspace' : 'Employee workspace';
  byId('currentDate').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  byId('sidebarName').textContent = state.staff.name || state.user.displayName || 'ROTEEK staff';
  byId('sidebarRole').textContent = roleLabel(state.role);
  byId('sidebarInitial').innerHTML = avatarContent(state.staff.name, state.staff.photoUrl);
  byId('dropdownEmail').textContent = ownEmail();
  configureNavigation();
  document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === currentView));
  const views = {
    overview: dashboardView,
    tasks: tasksView,
    projects: projectsView,
    inquiries: inquiriesView,
    department: departmentView,
    attendance: attendanceView,
    leave: leaveView,
    performance: performanceView,
    messages: messagesView,
    announcements: announcementsView,
    notifications: notificationsView,
    documents: documentsView,
    support: supportView,
    profile: profileView,
    settings: settingsView,
    management: managementView
  };
  byId('errorRegion').innerHTML = errorCards();
  byId('viewRoot').innerHTML = (views[currentView] || dashboardView)();
  const unread = records('notifications').filter(item => item.read !== true).length;
  byId('notificationCount').textContent = unread > 9 ? '9+' : String(unread);
  byId('notificationCount').hidden = unread === 0;
  if (currentView === 'tasks') applyTaskFilters();
}

function setView(view) {
  if (view === 'management' && !isManager()) return;
  state.view = titles[view] || view === 'management' ? view : 'overview';
  state.selectedTask = null;
  state.comments = [];
  byId('sidebar').classList.remove('open');
  byId('menuToggle').setAttribute('aria-expanded', 'false');
  render();
  if (state.view === 'inquiries') loadInquiries();
}

async function loadInquiries() {
  if (!state.user || !state.staff) return;
  state.inquiriesLoading = true;
  delete state.errors.inquiries;
  if (state.view === 'inquiries') render();
  try {
    if (!apiBase) throw new Error('The inquiry API is not configured for this workspace.');
    const token = await state.user.getIdToken();
    const response = await fetch(`${apiBase}/api/staff/inquiries`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    const result = await response.json();
    if (!response.ok || result.success !== true) {
      const error = new Error(result.message || 'Department inquiries could not be loaded.');
      error.permissionDenied = response.status === 403;
      throw error;
    }
    state.data.inquiries = array(result.inquiries);
    state.inquiriesDepartment = result.department || '';
  } catch (error) {
    console.error('Could not load department inquiries:', error);
    state.data.inquiries = [];
    state.errors.inquiries = {
      message: error.message || 'Department inquiries could not be loaded.',
      permissionDenied: error.permissionDenied === true
    };
  } finally {
    state.inquiriesLoading = false;
    if (state.view === 'inquiries') render();
  }
}

function updateWorkspaceSearch() {
  const input = byId('workspaceSearch');
  const results = byId('searchResults');
  const term = input.value.trim().toLowerCase();
  if (term.length < 2) {
    results.hidden = true;
    results.replaceChildren();
    return;
  }
  const searchable = [
    ...records('tasks').map(item => ({ ...item, view: 'tasks', type: 'Task', detail: item.description })),
    ...records('projects').map(item => ({ ...item, view: 'projects', type: 'Project', detail: item.description })),
    ...records('announcements').map(item => ({ ...item, view: 'announcements', type: 'Announcement', detail: item.message })),
    ...records('resources').map(item => ({ ...item, view: 'documents', type: 'Resource', detail: item.category }))
  ];
  const matches = searchable.filter(item => `${item.title || ''} ${item.detail || ''}`.toLowerCase().includes(term)).slice(0, 8);
  results.innerHTML = matches.length
    ? matches.map(item => `<button class="search-result" type="button" data-search-view="${attr(item.view)}"><strong>${escapeHtml(item.title || 'Untitled')}</strong><span>${escapeHtml(item.type)}${item.detail ? ` · ${escapeHtml(item.detail)}` : ''}</span></button>`).join('')
    : '<div class="empty" style="padding:14px">No matching tasks, projects or updates.</div>';
  results.hidden = false;
}

function applyTaskFilters() {
  const search = byId('taskSearch');
  const filter = byId('taskFilter');
  const list = byId('taskList');
  if (!search || !filter || !list) return;
  const needle = search.value.trim().toLowerCase();
  const status = filter.value;
  const selected = sortNewest(records('tasks')).filter(task => {
    const matchesText = !needle || [task.title, task.description, task.assigneeEmail].some(value => String(value || '').toLowerCase().includes(needle));
    const overdue = task.deadline && task.deadline < localDate() && !['completed', 'rejected'].includes(task.status);
    return matchesText && (status === 'all' || status === 'overdue' ? status === 'all' || overdue : task.status === status);
  });
  list.innerHTML = selected.length ? selected.map(task => taskCard(task)).join('') : emptyState('fa-filter-circle-xmark', 'No tasks match these filters.');
}

function taskCard(task) {
  const status = task.status || 'new';
  return `<article class="record">
    <div class="record-copy"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.description || 'No description')} · Due ${dateLabel(task.deadline)}${isManager() && task.assigneeEmail ? ` · ${escapeHtml(task.assigneeEmail)}` : ''}</span>
      ${task.instructions ? `<span><strong>Instructions:</strong> ${escapeHtml(task.instructions)}</span>` : ''}
      ${task.submission ? `<span><strong>Submission:</strong> ${escapeHtml(task.submission)}</span>` : ''}
    </div>
    <div class="toolbar">${statusPill(status)}
      ${status === 'new' && task.assigneeEmail === ownEmail() ? `<button class="secondary-button" data-action="task-start" data-id="${attr(task.id)}">Accept &amp; start</button>` : ''}
      ${status === 'under_review' && canManageDepartment(task.department) ? `<button class="primary-button" data-action="task-review" data-status="completed" data-id="${attr(task.id)}">Approve</button><button class="danger-button" data-action="task-review" data-status="rejected" data-id="${attr(task.id)}">Request changes</button>` : ''}
      <button class="secondary-button" data-action="task-comments" data-id="${attr(task.id)}"><i class="fa-regular fa-comment" aria-hidden="true"></i> Comments</button>
    </div>
    ${task.assigneeEmail === ownEmail() && !['completed', 'rejected', 'under_review'].includes(status) ? `<form data-form="submit-task" data-id="${attr(task.id)}" class="field"><label for="submission-${attr(task.id)}">Submit your work for review</label><textarea id="submission-${attr(task.id)}" name="submission" maxlength="3000" placeholder="Share your deliverable, notes, or link" required></textarea><div class="form-actions"><button class="primary-button" type="submit">Submit for review</button></div></form>` : ''}
    ${state.selectedTask === task.id ? `<div class="card" style="padding:13px"><h3>Task discussion</h3><div class="record-list" style="margin:10px 0">${state.comments.length ? state.comments.map(comment => `<div class="record"><div class="record-copy"><strong>${escapeHtml(comment.senderName || comment.senderEmail)}</strong><span>${escapeHtml(comment.text)}</span></div><span class="pill">${dateLabel(comment.createdAt)}</span></div>`).join('') : emptyState('fa-comment', 'No comments yet.')}</div><form data-form="task-comment" data-id="${attr(task.id)}"><div class="field"><label for="comment-${attr(task.id)}">Add a comment</label><input id="comment-${attr(task.id)}" name="text" maxlength="1000" required placeholder="Write a task comment"></div><div class="form-actions"><button class="secondary-button" type="submit">Send comment</button></div></form></div>` : ''}
  </article>`;
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function addProjectNotification(batch, project, recipientEmail, title, message) {
  const notificationRef = doc(collection(db, 'teamNotifications'));
  batch.set(notificationRef, {
    category: 'project',
    projectId: project.id,
    title,
    message,
    senderEmail: ownEmail(),
    senderName: state.staff.name || ownEmail(),
    recipientEmail,
    read: false,
    createdAt: serverTimestamp()
  });
}

const resourceMimeTypes = {
  zip: 'application/zip',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp'
};

function validateResourceFile(file) {
  const extension = file.name.split('.').pop().toLowerCase();
  const expectedType = resourceMimeTypes[extension];
  if (!expectedType) throw new Error(`${file.name}: this file type is not supported.`);
  const acceptedTypes = extension === 'zip'
    ? [expectedType, 'application/x-zip-compressed']
    : [expectedType];
  if (file.type && !acceptedTypes.includes(file.type)) {
    throw new Error(`${file.name}: the file content type does not match its extension.`);
  }
  if (file.size > 25 * 1024 * 1024) throw new Error(`${file.name}: files must be 25 MB or smaller.`);
  return { extension, contentType: file.type || expectedType };
}

function checkedPreferences(form) {
  return Object.fromEntries([...form.querySelectorAll('input[type="checkbox"]')].map(input => [input.name, input.checked]));
}

async function submitForm(form) {
  const values = formValues(form);
  const submitButton = form.querySelector('[type="submit"]');
  if (submitButton) submitButton.disabled = true;
  try {
    switch (form.dataset.form) {
      case 'inquiry-reply': {
        const message = String(values.message || '').trim();
        if (!message || message.length > 5000) throw new Error('Enter a reply of up to 5,000 characters.');
        const token = await state.user.getIdToken();
        const response = await fetch(`${apiBase}/api/staff/inquiries/${encodeURIComponent(form.dataset.id)}/replies`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ message })
        });
        const result = await response.json();
        if (!response.ok || result.success !== true) throw new Error(result.message || 'The reply could not be sent.');
        showToast(result.message || 'Your reply was emailed to the client.');
        form.reset();
        await loadInquiries();
        break;
      }
      case 'profile': {
        const skills = String(values.skills || '').split(',').map(value => value.trim()).filter(Boolean).slice(0, 40);
        let photoUrl = state.staff.photoUrl || '';
        const photoFile = form.elements.namedItem('profilePhoto')?.files?.[0];
        let cleanupUploadedPhoto = null;
        let uploadedPhotoKey = '';
        if (photoFile) {
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(photoFile.type)
            || photoFile.size === 0 || photoFile.size > 5 * 1024 * 1024) {
            throw new Error('Profile picture must be JPG, PNG, or WebP and smaller than 5 MB.');
          }
          const extension = photoFile.type === 'image/jpeg' ? 'jpg' : photoFile.type.split('/')[1];
          const uploadedPhotoRef = storageRef(storage,
            `team-profiles/${state.user.uid}/${Date.now()}-${doc(collection(db, 'teamProfiles')).id}.${extension}`);
          let firebaseUploadComplete = false;
          try {
            await uploadBytes(uploadedPhotoRef, photoFile, { contentType: photoFile.type });
            firebaseUploadComplete = true;
            photoUrl = await getDownloadURL(uploadedPhotoRef);
            cleanupUploadedPhoto = () => deleteObject(uploadedPhotoRef);
          } catch (error) {
            if (firebaseUploadComplete) {
              try {
                await deleteObject(uploadedPhotoRef);
              } catch (cleanupError) {
                if (cleanupError.code !== 'storage/object-not-found') {
                  console.warn('Firebase Storage cleanup after a failed profile upload also failed:', cleanupError);
                }
              }
            }
            try {
              const firestorePhoto = await uploadProfilePhotoToFirestore(photoFile);
              photoUrl = firestorePhoto.url;
              uploadedPhotoKey = firestorePhoto.key;
              cleanupUploadedPhoto = () => deleteProfilePhotoFromFirestore(firestorePhoto.key);
            } catch (fallbackError) {
              throw new Error(`Firebase Storage failed (${error.code || 'unknown'}): ${error.message} Free Firestore fallback failed: ${fallbackError.message}`);
            }
          }
        }
        const teamProfileUpdate = {
          name: String(values.name).trim(),
          phone: String(values.phone || '').trim(),
          emergencyContact: String(values.emergencyContact || '').trim(),
          instagramId: String(values.instagramId || '').trim(),
          instagramUrl: String(values.instagramUrl || '').trim(),
          instagramFollowers: String(values.instagramFollowers || '').trim(),
          youtubeName: String(values.youtubeName || '').trim(),
          youtubeUrl: String(values.youtubeUrl || '').trim(),
          linkedinUrl: String(values.linkedinUrl || '').trim(),
          githubUrl: String(values.githubUrl || '').trim(),
          address: String(values.address || '').trim(),
          city: String(values.city || '').trim(),
          district: String(values.district || '').trim(),
          state: String(values.state || '').trim(),
          country: String(values.country || '').trim(),
          pincode: String(values.pincode || '').trim(),
          skills,
          about: String(values.about || '').trim(),
          updatedAt: serverTimestamp()
        };
        if (photoFile) teamProfileUpdate.photoUrl = photoUrl;
        if (state.isOwner) Object.assign(teamProfileUpdate, {
          experience: String(values.experience || '').trim(),
          personalEmail: String(values.personalEmail || '').trim(),
          portfolioUrl: String(values.portfolioUrl || '').trim(),
          showPersonalEmail: Boolean(values.showPersonalEmail && values.personalEmail),
          showPhone: Boolean(values.showPhone && values.phone)
        });
        const socialLinks = [];
        if (teamProfileUpdate.instagramUrl) socialLinks.push({ label: 'Instagram', url: teamProfileUpdate.instagramUrl });
        if (teamProfileUpdate.youtubeUrl) socialLinks.push({ label: 'YouTube', url: teamProfileUpdate.youtubeUrl });
        if (teamProfileUpdate.linkedinUrl) socialLinks.push({ label: 'LinkedIn', url: teamProfileUpdate.linkedinUrl });
        if (teamProfileUpdate.githubUrl) socialLinks.push({ label: 'GitHub', url: teamProfileUpdate.githubUrl });
        const publicProfileRef = doc(db, 'publicProfiles', state.user.uid);
        const publicProfileSnapshot = await getDoc(publicProfileRef);
        const existingPublicProfile = publicProfileSnapshot.exists() ? publicProfileSnapshot.data() : {};
        const categoryByDepartment = {
          Technology: 'software-developer',
          'Video Editing & Design': 'video-editor',
          'Digital Marketing': 'digital-marketer',
          Operations: 'other-professional',
          'Website Maintenance': 'software-developer'
        };
        const publicProfileUpdate = {
          uid: state.user.uid,
          username: existingPublicProfile.username || ownEmail().split('@')[0].replace(/[^a-z0-9._-]/gi, '').slice(0, 30).toLowerCase(),
          name: teamProfileUpdate.name,
          professionalTitle: state.isOwner ? 'Founder' : existingPublicProfile.professionalTitle || state.staff.designation || state.staff.role || 'ROTEEK professional',
          bio: teamProfileUpdate.about,
          primaryCategory: existingPublicProfile.primaryCategory || categoryByDepartment[state.staff.department] || 'other-professional',
          department: state.isOwner ? 'Leadership' : state.staff.department || '',
          experience: state.isOwner ? teamProfileUpdate.experience : existingPublicProfile.experience || '',
          skills: teamProfileUpdate.skills,
          education: existingPublicProfile.education || [],
          certifications: existingPublicProfile.certifications || [],
          socialLinks,
          profileImageUrl: photoUrl,
          portfolioUrl: state.isOwner ? teamProfileUpdate.portfolioUrl : existingPublicProfile.portfolioUrl || '',
          personalEmail: state.isOwner ? teamProfileUpdate.personalEmail : existingPublicProfile.personalEmail || '',
          showSkills: true,
          showSocialLinks: true,
          showProjects: existingPublicProfile.showProjects === true,
          showPhoto: Boolean(photoUrl),
          showDepartment: state.isOwner || Boolean(state.staff.department),
          showExperience: true,
          showEducation: false,
          showCertifications: false,
          showPersonalEmail: state.isOwner ? teamProfileUpdate.showPersonalEmail : false,
          phone: state.isOwner ? teamProfileUpdate.phone : '',
          showPhone: state.isOwner ? teamProfileUpdate.showPhone : false,
          instagramId: teamProfileUpdate.instagramId,
          instagramFollowers: teamProfileUpdate.instagramFollowers,
          youtubeName: teamProfileUpdate.youtubeName,
          youtubeUrl: teamProfileUpdate.youtubeUrl,
          linkedinUrl: teamProfileUpdate.linkedinUrl,
          githubUrl: teamProfileUpdate.githubUrl,
          tools: state.staff.tools || [],
          isPublic: true,
          publishState: 'public',
          updatedAt: serverTimestamp()
        };
        if (state.isOwner) Object.assign(publicProfileUpdate, {
          leadershipRole: 'founder',
          isFounder: true,
          featured: true
        });
        const profileBatch = writeBatch(db);
        if (state.isOwner) {
          profileBatch.set(doc(db, 'founderProfiles', state.user.uid), {
            uid: state.user.uid,
            email: ownEmail(),
            ...teamProfileUpdate
          });
        } else {
          profileBatch.set(doc(db, 'team', ownEmail()), teamProfileUpdate, { merge: true });
        }
        // Replace the public-profile document instead of merging legacy/unknown
        // fields; otherwise older profile documents can make every later save
        // fail the Firestore schema rules.
        profileBatch.set(publicProfileRef, publicProfileUpdate);
        try {
          await profileBatch.commit();
        } catch (error) {
          if (cleanupUploadedPhoto) {
            try {
              await cleanupUploadedPhoto();
            } catch (cleanupError) {
              if (cleanupError.code !== 'storage/object-not-found') {
                throw new Error(`The profile was not saved (${error.message}) and the uploaded picture could not be removed (${cleanupError.message}).`);
              }
            }
          }
          if (error.code === 'permission-denied') {
            throw new Error(state.isOwner
              ? 'Firestore denied the Founder profile update. Deploy the current Firestore rules and verify the configured primary owner email.'
              : 'Firebase did not allow this profile update. Refresh the page and ask an administrator to confirm your staff account is active.');
          }
          throw error;
        }
        const previousPhotoKey = photoFile ? getFirestoreProfilePhotoKey(state.staff.photoUrl) : '';
        if (previousPhotoKey && previousPhotoKey !== uploadedPhotoKey) {
          try {
            await deleteProfilePhotoFromFirestore(previousPhotoKey);
          } catch (cleanupError) {
            console.warn('The previous Firestore profile picture could not be removed:', cleanupError);
          }
        }
        state.staff = {
          ...state.staff,
          ...teamProfileUpdate,
          ...(state.isOwner ? { department: 'Leadership', designation: 'Founder', role: 'Founder', accessRole: 'super_admin' } : {})
        };
        if (state.profilePhotoPreviewUrl) {
          URL.revokeObjectURL(state.profilePhotoPreviewUrl);
          state.profilePhotoPreviewUrl = '';
        }
        showToast(state.isOwner ? 'Founder profile updated and published at the top of Our Team.' : 'Your profile was updated.');
        render();
        break;
      }
      case 'preferences':
        await setDoc(doc(db, 'teamPreferences', ownEmail()), {
          email: ownEmail(), ...checkedPreferences(form), updatedAt: serverTimestamp()
        }, { merge: true });
        showToast('Notification preferences saved.');
        break;
      case 'leave': {
        if (values.endDate < values.startDate) throw new Error('The end date must be on or after the start date.');
        await addDoc(collection(db, 'leaveRequests'), {
          requesterEmail: ownEmail(), requesterName: state.staff.name || ownEmail(),
          department: state.staff.department || '', type: values.type, startDate: values.startDate,
          endDate: values.endDate, reason: String(values.reason).trim(), status: 'pending',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        showToast('Leave request submitted.');
        form.reset();
        break;
      }
      case 'correction':
        await addDoc(collection(db, 'attendanceCorrections'), {
          requesterEmail: ownEmail(), requesterName: state.staff.name || ownEmail(),
          department: state.staff.department || '', date: values.date, type: values.type,
          reason: String(values.reason).trim(), status: 'pending', createdAt: serverTimestamp()
        });
        showToast('Attendance correction request sent.');
        form.reset();
        break;
      case 'worklog': {
        const hours = Number(values.hours);
        if (!Number.isFinite(hours) || hours <= 0 || hours > 24) throw new Error('Enter work hours greater than 0 and no more than 24.');
        await addDoc(collection(db, 'worklogs'), {
          email: ownEmail(), name: state.staff.name || ownEmail(),
          department: state.staff.department || '', date: values.date,
          task: String(values.task).trim(), hours, notes: String(values.notes || '').trim(),
          createdAt: serverTimestamp()
        });
        showToast('Work log submitted.');
        form.reset();
        form.elements.date.value = localDate();
        break;
      }
      case 'message': {
        const recipientEmail = String(values.to).trim().toLowerCase();
        if (recipientEmail === ownEmail()) throw new Error('Choose a colleague other than yourself.');
        await addDoc(collection(db, 'teamMessages'), {
          senderEmail: ownEmail(), senderName: state.staff.name || ownEmail(),
          recipientEmail, participants: [ownEmail(), recipientEmail],
          text: String(values.text).trim(), createdAt: serverTimestamp()
        });
        showToast('Message sent.');
        form.reset();
        break;
      }
      case 'ticket':
        await addDoc(collection(db, 'supportTickets'), {
          requesterEmail: ownEmail(), requesterName: state.staff.name || ownEmail(),
          department: state.staff.department || '', category: values.category,
          priority: values.priority, title: String(values.title).trim(),
          message: String(values.message).trim(), status: 'open',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        showToast('Support ticket created.');
        form.reset();
        break;
      case 'submit-task':
        await updateDoc(doc(db, 'staffTasks', form.dataset.id), {
          submission: String(values.submission).trim(), status: 'under_review',
          submittedAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        showToast('Your work was submitted for review.');
        break;
      case 'task-comment':
        await addDoc(collection(db, 'staffTasks', form.dataset.id, 'comments'), {
          senderEmail: ownEmail(), senderName: state.staff.name || ownEmail(),
          text: String(values.text).trim(), createdAt: serverTimestamp()
        });
        showToast('Comment added.');
        form.reset();
        break;
      case 'create-task': {
        const assigneeEmail = String(values.assigneeEmail).trim().toLowerCase();
        if (values.deadline < values.startDate) throw new Error('The deadline must be on or after the start date.');
        await addDoc(collection(db, 'staffTasks'), {
          title: String(values.title).trim(), description: String(values.description).trim(),
          instructions: String(values.instructions || '').trim(), department: values.department,
          assigneeEmail, assigneeName: '', assignedByEmail: ownEmail(),
          priority: values.priority, startDate: values.startDate, deadline: values.deadline,
          status: 'new', submission: '', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        showToast('Task assigned.');
        form.reset();
        break;
      }
      case 'create-project': {
        if (!isGlobalAdmin()) throw new Error('Only administrators can assign projects and set their client value.');
        const title = String(values.title || '').trim();
        const department = String(values.department || '');
        const assigneeEmail = String(values.assigneeEmail || '').trim().toLowerCase();
        const assignee = records('teamDirectory').find(item => String(item.email || '').toLowerCase() === assigneeEmail);
        const amount = Number(values.amount);
        if (!title || title.length > 120) throw new Error('Enter a project name of up to 120 characters.');
        if (!assignee || assignee.active === false || assignee.department !== department) {
          throw new Error('Choose an active staff member from the selected department.');
        }
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
          throw new Error('Enter a project value greater than ₹0 and no more than ₹1,00,00,00,000.');
        }
        const projectRef = doc(collection(db, 'staffProjects'));
        const project = {
          title,
          clientName: String(values.clientName || '').trim(),
          description: String(values.description || '').trim(),
          instructions: String(values.instructions || '').trim(),
          department,
          managerEmail: ownEmail(),
          assigneeEmail,
          assigneeName: String(assignee.name || assigneeEmail),
          memberEmails: [assigneeEmail],
          status: 'assigned',
          progress: 0,
          progressNote: '',
          submission: '',
          reviewFeedback: '',
          deadline: String(values.deadline || ''),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        const financeRef = doc(db, 'projectFinance', projectRef.id);
        const batch = writeBatch(db);
        batch.set(projectRef, project);
        batch.set(financeRef, {
          projectId: projectRef.id,
          amount,
          currency: 'INR',
          createdByEmail: ownEmail(),
          deliveredAt: null,
          deliveredByEmail: '',
          revenueRecognizedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        addProjectNotification(batch, { ...project, id: projectRef.id }, assigneeEmail, `New project assigned: ${title}`,
          `You have been assigned a ${department} project. Open Project Workspace for the brief and deadline.`);
        await batch.commit();
        showToast('Project assigned. The staff member has been notified.');
        form.reset();
        break;
      }
      case 'project-progress': {
        const project = records('projects').find(item => item.id === form.dataset.id);
        const progress = Number(values.progress);
        const progressNote = String(values.progressNote || '').trim();
        if (!project || !isAssignedToCurrentUser(project)) throw new Error('This project is not assigned to your account.');
        if (!Number.isInteger(progress) || progress < 0 || progress > 99) throw new Error('Progress must be a whole number from 0 to 99%.');
        if (!progressNote || progressNote.length > 2000) throw new Error('Add a progress update of up to 2,000 characters.');
        if (!['in_progress', 'revision_required'].includes(projectStatus(project))) {
          throw new Error('This project is not accepting progress updates right now.');
        }
        await updateDoc(doc(db, 'staffProjects', project.id), {
          status: 'in_progress', progress, progressNote, updatedAt: serverTimestamp()
        });
        showToast('Project progress updated.');
        break;
      }
      case 'project-submit': {
        const project = records('projects').find(item => item.id === form.dataset.id);
        const submission = String(values.submission || '').trim();
        if (!project || !isAssignedToCurrentUser(project)) throw new Error('This project is not assigned to your account.');
        if (!['in_progress', 'revision_required'].includes(projectStatus(project))) {
          throw new Error('This project is not ready to be submitted for review.');
        }
        if (!submission || submission.length > 3000) throw new Error('Write completion notes of up to 3,000 characters.');
        const batch = writeBatch(db);
        batch.update(doc(db, 'staffProjects', project.id), {
          status: 'under_review', progress: 100, submission,
          submittedAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        addProjectNotification(batch, project, project.managerEmail,
          `Project ready for review: ${project.title}`,
          `${state.staff.name || ownEmail()} submitted the project for approval.`);
        await batch.commit();
        showToast('Work submitted. The project administrator has been notified.');
        form.reset();
        break;
      }
      case 'project-finance': {
        if (!isGlobalAdmin()) throw new Error('Only administrators can record project value.');
        const project = records('projects').find(item => item.id === form.dataset.id);
        const amount = Number(values.amount);
        if (!project) throw new Error('Project not found.');
        if (records('projectFinance').some(item => item.projectId === project.id)) {
          throw new Error('A project value is already recorded.');
        }
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
          throw new Error('Enter a project value greater than ₹0 and no more than ₹1,00,00,00,000.');
        }
        await setDoc(doc(db, 'projectFinance', project.id), {
          projectId: project.id,
          amount,
          currency: 'INR',
          createdByEmail: ownEmail(),
          deliveredAt: null,
          deliveredByEmail: '',
          revenueRecognizedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        showToast('Project value saved. Revenue will count only after client delivery.');
        form.reset();
        break;
      }
      case 'share-resource': {
        const files = [...(form.elements.namedItem('files')?.files || [])];
        if (files.length > 10) throw new Error('Share up to 10 files at a time.');
        const fileDetails = files.map(file => validateResourceFile(file));
        const totalSize = files.reduce((total, file) => total + file.size, 0);
        if (totalSize > 50 * 1024 * 1024) throw new Error('The combined upload size must be 50 MB or less.');
        const projectId = String(values.projectId || '').trim();
        const project = projectId ? records('projects').find(item => item.id === projectId) : null;
        if (projectId && !project) throw new Error('Choose an available project.');
        if (project && !isGlobalAdmin() && !isAssignedToCurrentUser(project)) {
          throw new Error('You can only share files with a project assigned to you.');
        }
        if (!project && !isManager()) throw new Error('Choose one of your assigned projects before sharing files.');
        const department = project?.department || String(values.department || '');
        const title = String(values.title || '').trim();
        const description = String(values.description || '').trim();
        const url = String(values.url || '').trim();
        let category = String(values.category || '').trim();
        if (project && category === 'Department resource') category = 'Project reference';
        if (project && !isManager()) category = 'Project delivery';
        if (!project && category !== 'Department resource') {
          throw new Error('Choose a project when sharing project-specific files.');
        }
        if (!title || title.length > 120) throw new Error('Enter a resource title of up to 120 characters.');
        if (description.length > 1500) throw new Error('Resource details must be 1,500 characters or fewer.');
        if (url) {
          let parsedUrl;
          try { parsedUrl = new URL(url); } catch { throw new Error('Enter a valid HTTPS link.'); }
          if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
            throw new Error('Resources must use a secure HTTPS link without embedded credentials.');
          }
        }
        if (!files.length && !url) throw new Error('Add at least one file or a secure HTTPS link.');
        const batchInfo = {
          category,
          department,
          description,
          createdByEmail: ownEmail(),
          createdByName: state.staff.name || ownEmail(),
          projectId: project?.id || '',
          projectTitle: project?.title || '',
          resourceType: 'file',
          fileName: '',
          fileSize: 0,
          contentType: ''
        };
        let sharedCount = 0;
        if (url) {
          await addDoc(collection(db, 'teamResources'), {
            ...batchInfo, title, url, resourceType: 'link', createdAt: serverTimestamp()
          });
          sharedCount += 1;
        }
        try {
          for (let index = 0; index < files.length; index += 1) {
            const file = files[index];
            const { contentType } = fileDetails[index];
            const resourceRef = doc(collection(db, 'teamResources'));
            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
            const fileName = `${resourceRef.id}-${safeName}`;
            const storagePath = project
              ? `staff-projects/${project.id}/resources/${fileName}`
              : `team-resources/${state.user.uid}/${resourceRef.id}/${fileName}`;
            const fileRef = storageRef(storage, storagePath);
            await uploadBytes(fileRef, file, {
              contentType,
              customMetadata: { ownerEmail: ownEmail(), resourceId: resourceRef.id }
            });
            let fileUrl;
            try {
              fileUrl = await getDownloadURL(fileRef);
            } catch (error) {
              try {
                await deleteObject(fileRef);
              } catch (cleanupError) {
                throw new Error(`The file link could not be created (${error.message}), and its uploaded file could not be removed (${cleanupError.message}).`);
              }
              throw error;
            }
            try {
              await setDoc(resourceRef, {
                ...batchInfo, title: `${title} · ${file.name}`.slice(0, 120),
                url: fileUrl, resourceType: 'file', fileName: file.name,
                fileSize: file.size, contentType, storagePath,
                createdAt: serverTimestamp()
              });
            } catch (error) {
              try {
                await deleteObject(fileRef);
              } catch (cleanupError) {
                throw new Error(`The resource could not be saved (${error.message}), and its uploaded file could not be removed (${cleanupError.message}).`);
              }
              throw error;
            }
            sharedCount += 1;
          }
        } catch (error) {
          if (sharedCount) throw new Error(`${sharedCount} resource${sharedCount === 1 ? '' : 's'} were shared before the remaining files failed: ${error.message}`);
          throw error;
        }
        showToast(`${sharedCount} resource${sharedCount === 1 ? '' : 's'} shared in Documents & resources.`);
        form.reset();
        state.resourceProjectId = '';
        break;
      }
      case 'create-announcement':
        await addDoc(collection(db, 'teamAnnouncements'), {
          title: String(values.title).trim(), message: String(values.message).trim(),
          department: values.department, createdByEmail: ownEmail(), createdAt: serverTimestamp()
        });
        showToast('Announcement published.');
        form.reset();
        break;
      case 'invite-staff':
        await addDoc(collection(db, 'staffInvitations'), {
          email: String(values.email).trim().toLowerCase(),
          name: String(values.name).trim(),
          department: values.department,
          designation: String(values.designation).trim(),
          accessRole: 'employee',
          invitedByEmail: ownEmail(),
          status: 'pending',
          createdAt: serverTimestamp()
        });
        showToast('Staff invitation created. The employee can activate access after verifying this email.');
        form.reset();
        break;
      default:
        throw new Error('This form is not supported.');
    }
  } catch (error) {
    console.error(`Could not submit ${form.dataset.form}:`, error);
    const message = error.code === 'storage/unknown'
      ? `${error.message} Check that Firebase Storage is enabled and the current storage.rules are deployed.`
      : error.message || 'Could not save your changes.';
    showToast(message, 'error');
  } finally {
    if (submitButton?.isConnected) submitButton.disabled = false;
  }
}

async function handleClick(event) {
  const searchResult = event.target.closest('[data-search-view]');
  if (searchResult) {
    setView(searchResult.dataset.searchView);
    byId('workspaceSearch').value = '';
    byId('searchResults').hidden = true;
    return;
  }
  const viewButton = event.target.closest('[data-view]');
  if (viewButton) {
    setView(viewButton.dataset.view);
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  button.disabled = true;
  try {
    if (action === 'profile-menu') {
      const dropdown = byId('profileDropdown');
      dropdown.hidden = !dropdown.hidden;
      button.setAttribute('aria-expanded', String(!dropdown.hidden));
    } else if (action === 'sign-out') {
      stopWatches();
      await signOut(auth);
      window.location.href = './login.html';
    } else if (action === 'refresh-inquiries') {
      await loadInquiries();
    } else if (action === 'attendance') {
      const email = ownEmail();
      const attendanceRef = doc(db, 'attendance', `${email}_${localDate()}`);
      const current = await getDoc(attendanceRef);
      if (!current.exists() || !current.data().clockIn) {
        await setDoc(attendanceRef, {
          email, name: state.staff.name || email,
          date: localDate(), clockIn: serverTimestamp()
        });
        showToast('Clocked in. Have a productive day!');
      } else if (!current.data().clockOut) {
        await updateDoc(attendanceRef, { clockOut: serverTimestamp() });
        showToast('Clocked out. See you next time!');
      }
    } else if (action === 'task-start') {
      const task = records('tasks').find(item => item.id === id);
      if (!task || task.assigneeEmail !== ownEmail() || task.status !== 'new') {
        throw new Error('This task is no longer available to accept.');
      }
      await updateDoc(doc(db, 'staffTasks', id), { status: 'in_progress', updatedAt: serverTimestamp() });
      showToast('Task accepted. It is now in progress.');
    } else if (action === 'task-review') {
      const status = button.dataset.status;
      const updates = {
        status, reviewedByEmail: ownEmail(), reviewedAt: serverTimestamp(), updatedAt: serverTimestamp()
      };
      if (status === 'completed') updates.completedAt = serverTimestamp();
      await updateDoc(doc(db, 'staffTasks', id), updates);
      showToast(status === 'completed' ? 'Task approved.' : 'Changes requested.');
    } else if (action === 'project-start') {
      const project = records('projects').find(item => item.id === id);
      if (!project || !isAssignedToCurrentUser(project) || projectStatus(project) !== 'assigned') {
        throw new Error('This project is not available to accept.');
      }
      await updateDoc(doc(db, 'staffProjects', id), {
        status: 'in_progress', acceptedAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      showToast('Project accepted. You can now post progress updates.');
    } else if (action === 'project-review') {
      if (!isGlobalAdmin()) throw new Error('Only administrators can review project submissions.');
      const project = records('projects').find(item => item.id === id);
      const status = button.dataset.status;
      const feedback = String(byId(`project-feedback-${id}`)?.value || '').trim();
      if (!project || projectStatus(project) !== 'under_review') throw new Error('This project is no longer waiting for review.');
      if (!['approved', 'revision_required'].includes(status)) throw new Error('Choose approve or request revisions.');
      if (status === 'revision_required' && !feedback) throw new Error('Write the changes required before requesting revisions.');
      const batch = writeBatch(db);
      batch.update(doc(db, 'staffProjects', id), {
        status,
        reviewFeedback: feedback,
        reviewedByEmail: ownEmail(),
        reviewedAt: serverTimestamp(),
        ...(status === 'approved' ? { approvedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp()
      });
      addProjectNotification(batch, project, projectAssignee(project),
        status === 'approved' ? `Project approved: ${project.title}` : `Revisions requested: ${project.title}`,
        feedback || 'Your project submission has been approved.');
      await batch.commit();
      showToast(status === 'approved' ? 'Project approved. Mark it delivered after client handover.' : 'Revision request sent to the assigned staff member.');
    } else if (action === 'project-deliver') {
      if (!isGlobalAdmin()) throw new Error('Only administrators can mark a project delivered.');
      const project = records('projects').find(item => item.id === id);
      const finance = records('projectFinance').find(item => item.projectId === id);
      if (!project || projectStatus(project) !== 'approved') throw new Error('Approve the submitted work before marking it delivered.');
      if (!finance) throw new Error('The project value record is missing. Revenue was not changed.');
      if (finance.deliveredAt || finance.revenueRecognizedAt) throw new Error('Revenue has already been recognized for this project.');
      const batch = writeBatch(db);
      batch.update(doc(db, 'staffProjects', id), {
        status: 'delivered', deliveredByEmail: ownEmail(),
        deliveredAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      batch.update(doc(db, 'projectFinance', id), {
        deliveredByEmail: ownEmail(),
        deliveredAt: serverTimestamp(),
        revenueRecognizedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      addProjectNotification(batch, project, projectAssignee(project),
        `Project delivered: ${project.title}`,
        `The administrator handed the approved project to the client. Project revenue is now recorded.`);
      await batch.commit();
      showToast(`Project delivered. ${inr(finance.amount)} has been recorded as revenue.`);
    } else if (action === 'project-open-resources') {
      state.resourceProjectId = id;
      setView('documents');
    } else if (action === 'clear-resource-project') {
      state.resourceProjectId = '';
      setView('documents');
    } else if (action === 'task-comments') {
      state.selectedTask = id;
      state.comments = [];
      render();
      const snapshot = await getDocs(query(collection(db, 'staffTasks', id, 'comments'), orderBy('createdAt', 'asc')));
      state.comments = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      render();
    } else if (action === 'leave-review' || action === 'correction-review') {
      const collectionName = action === 'leave-review' ? 'leaveRequests' : 'attendanceCorrections';
      await updateDoc(doc(db, collectionName, id), {
        status: button.dataset.status, reviewedByEmail: ownEmail(),
        reviewedAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      showToast(`Request ${button.dataset.status}.`);
    } else if (action === 'notification-read') {
      await updateDoc(doc(db, 'teamNotifications', id), { read: true });
      showToast('Notification marked as read.');
    }
  } catch (error) {
    console.error(`Could not perform ${action}:`, error);
    showToast(error.message || 'The action could not be completed.', 'error');
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

document.addEventListener('click', event => { handleClick(event); });
document.addEventListener('submit', event => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  submitForm(form);
});
document.addEventListener('input', event => {
  if (event.target.id === 'taskSearch') applyTaskFilters();
});
document.addEventListener('change', event => {
  if (event.target.id === 'taskFilter') applyTaskFilters();
  if (event.target.id === 'profilePhoto') {
    const file = event.target.files?.[0];
    const status = byId('profilePhotoStatus');
    const preview = byId('profilePhotoPreview');
    if (state.profilePhotoPreviewUrl) URL.revokeObjectURL(state.profilePhotoPreviewUrl);
    state.profilePhotoPreviewUrl = '';
    status?.classList.remove('is-error');
    if (!file) {
      if (status) status.textContent = 'JPG, PNG, or WebP · up to 5 MB';
      if (preview) preview.innerHTML = state.staff.photoUrl
        ? `<img src="${attr(state.staff.photoUrl)}" alt="Current profile picture">`
        : `<span>${avatarContent(state.staff.name || state.user.displayName, '')}</span>`;
    } else if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5 * 1024 * 1024) {
      if (status) {
        status.textContent = 'Choose a non-empty JPG, PNG, or WebP image smaller than 5 MB.';
        status.classList.add('is-error');
      }
    } else {
      state.profilePhotoPreviewUrl = URL.createObjectURL(file);
      if (preview) preview.innerHTML = `<img src="${attr(state.profilePhotoPreviewUrl)}" alt="Selected profile picture">`;
      if (status) status.textContent = file.name;
    }
  }
  if (event.target.id === 'resourceProject') {
    state.resourceProjectId = event.target.value;
    const category = byId('resourceCategory');
    if (category && isManager()) {
      if (event.target.value && category.value === 'Department resource') category.value = 'Project brief';
      if (!event.target.value && category.value === 'Project brief') category.value = 'Department resource';
    }
  }
  if (event.target.id === 'projectDepartment') {
    const assignee = byId('projectAssignee');
    const department = event.target.value;
    [...(assignee?.options || [])].forEach(option => {
      if (!option.value) return;
      option.hidden = option.dataset.department !== department;
      option.disabled = option.hidden;
    });
    if (assignee?.selectedOptions[0]?.disabled) assignee.value = '';
  }
});
byId('workspaceSearch').addEventListener('input', updateWorkspaceSearch);
document.addEventListener('click', event => {
  if (!event.target.closest('.profile-wrap')) {
    byId('profileDropdown').hidden = true;
    document.querySelector('.profile-trigger').setAttribute('aria-expanded', 'false');
  }
  if (!event.target.closest('.search-box')) byId('searchResults').hidden = true;
});
byId('menuToggle').addEventListener('click', () => {
  const open = byId('sidebar').classList.toggle('open');
  byId('menuToggle').setAttribute('aria-expanded', String(open));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    byId('sidebar').classList.remove('open');
    byId('menuToggle').setAttribute('aria-expanded', 'false');
  }
});

onAuthStateChanged(auth, async user => {
  stopWatches();
  if (!user || user.isAnonymous) {
    byId('loadingState').hidden = true;
    byId('deniedState').hidden = false;
    byId('deniedMessage').textContent = 'Sign in with an active ROTEEK staff account to open this workspace.';
    return;
  }
  state.user = user;
  const email = emailOf(user).toLowerCase();
  state.isOwner = OWNER_EMAILS.map(item => item.toLowerCase()).includes(email);
  try {
    let data = {};
    let founderProfile = {};
    if (state.isOwner) {
      const founderProfileRef = doc(db, 'founderProfiles', user.uid);
      const legacyTeamRef = doc(db, 'team', email);
      const [founderSnapshot, legacyTeamSnapshot] = await Promise.all([
        getDoc(founderProfileRef),
        getDoc(legacyTeamRef)
      ]);
      const legacyData = legacyTeamSnapshot.exists() ? legacyTeamSnapshot.data() : {};
      data = {
        ...pickFounderProfileFields(legacyData),
        ...(founderSnapshot.exists() ? founderSnapshot.data() : {})
      };
      if (legacyTeamSnapshot.exists()) {
        const migrationBatch = writeBatch(db);
        migrationBatch.set(founderProfileRef, {
          uid: user.uid,
          email,
          name: data.name || user.displayName || email.split('@')[0],
          ...pickFounderProfileFields(legacyData),
          ...(founderSnapshot.exists() ? founderSnapshot.data() : {}),
          updatedAt: serverTimestamp()
        }, { merge: true });
        migrationBatch.delete(legacyTeamRef);
        migrationBatch.delete(doc(db, 'staffDirectory', email));
        await migrationBatch.commit();
      }
      const publicProfileSnapshot = await getDoc(doc(db, 'publicProfiles', user.uid));
      founderProfile = publicProfileSnapshot.exists() ? publicProfileSnapshot.data() : {};
    } else {
      const snapshot = await getDoc(doc(db, 'team', email));
      if (!snapshot.exists()) {
        byId('loadingState').hidden = true;
        byId('deniedState').hidden = false;
        return;
      }
      data = snapshot.data();
      if (data.active === false) {
        byId('loadingState').hidden = true;
        byId('deniedState').hidden = false;
        return;
      }
    }
    state.staff = {
      ...founderProfile,
      ...data,
      name: data.name || founderProfile.name || user.displayName || email.split('@')[0],
      ...(state.isOwner ? {
        department: 'Leadership',
        designation: 'Founder',
        role: 'Founder',
        accessRole: 'super_admin',
        photoUrl: data.photoUrl || founderProfile.profileImageUrl || '',
        experience: data.experience || founderProfile.experience || '',
        personalEmail: data.personalEmail || founderProfile.personalEmail || '',
        showPersonalEmail: data.showPersonalEmail === true || founderProfile.showPersonalEmail === true,
        showPhone: data.showPhone === true || founderProfile.showPhone === true,
        portfolioUrl: data.portfolioUrl || founderProfile.portfolioUrl || '',
        about: data.about || founderProfile.bio || '',
        skills: array(data.skills).length ? data.skills : array(founderProfile.skills),
        instagramId: data.instagramId || founderProfile.instagramId || '',
        instagramUrl: data.instagramUrl || founderProfile.socialLinks?.find(link => link.label === 'Instagram')?.url || '',
        instagramFollowers: data.instagramFollowers || founderProfile.instagramFollowers || '',
        youtubeName: data.youtubeName || founderProfile.youtubeName || '',
        youtubeUrl: data.youtubeUrl || founderProfile.youtubeUrl || '',
        linkedinUrl: data.linkedinUrl || founderProfile.linkedinUrl || '',
        githubUrl: data.githubUrl || founderProfile.githubUrl || ''
      } : {})
    };
    const validRoles = ['employee', 'team_leader', 'department_head', 'admin', 'super_admin'];
    state.role = state.isOwner ? 'super_admin' : validRoles.includes(data.accessRole) ? data.accessRole : 'employee';
    let founderProfileError = null;
    if (state.isOwner) {
      try {
        await ensureFounderPublicProfile(founderProfile);
      } catch (error) {
        console.error('Founder public profile could not be initialized:', error);
        founderProfileError = error;
      }
    }
    byId('loadingState').hidden = true;
    byId('portal').hidden = false;
    configureNavigation();
    render();
    if (founderProfileError) showToast(`Could not publish the Founder profile: ${founderProfileError.message}`, 'error');
    if (data.passwordResetRequired === true) openPasswordChangeModal();
    startWatches();
    loadInquiries();
    try {
      const preferences = await getDoc(doc(db, 'teamPreferences', email));
      state.data.preferences = preferences.exists() ? preferences.data() : {};
      if (state.view === 'settings') render();
    } catch (error) {
      setLoadingError('preferences', error);
    }
  } catch (error) {
    console.error('Could not verify staff access:', error);
    byId('loadingState').hidden = true;
    byId('deniedState').hidden = false;
    byId('deniedMessage').textContent = `Could not verify your staff access: ${error.message}`;
  }
});
