import { auth, db, OWNER_EMAILS } from './firebase-config.js';
import { BUSINESS_WHATSAPP_NUMBER, buildWhatsAppUrl } from './service-catalog.js';
import { onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
import {
  addDoc, collection, doc, getDoc, getDocs, onSnapshot, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where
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
  ['projects', 'My projects', 'fa-folder-open'],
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
const state = {
  user: null,
  staff: null,
  role: 'employee',
  isOwner: false,
  view: 'overview',
  data: {},
  sources: {},
  errors: {},
  inquiriesLoading: false,
  inquiriesDepartment: '',
  subscriptions: [],
  selectedTask: null,
  comments: []
};

const byId = id => document.getElementById(id);
const whatsappDisplayNumber = `+91 ${BUSINESS_WHATSAPP_NUMBER.slice(2, 7)} ${BUSINESS_WHATSAPP_NUMBER.slice(7)}`;
const apiBase = (window.JEXOLYT_API_BASE_URL || document.querySelector('meta[name="jexolyt-api-url"]')?.content || '')
  .trim().replace(/\/+$/, '');
const emailOf = user => (user?.email || '').trim().toLowerCase();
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
      link.innerHTML = `<i class="fa-solid ${item[2]}" aria-hidden="true"></i>${escapeHtml(item[1])}`;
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
  const color = ['completed', 'approved'].includes(safe) ? 'success'
    : ['pending', 'new', 'in_progress', 'under_review'].includes(safe) ? 'warning'
      : ['rejected', 'overdue'].includes(safe) ? 'danger' : '';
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
  const accessCard = permissionDenied
    ? '<div class="error-card"><strong>Firebase access is denied.</strong> Check that you signed in with the same email listed for an active staff account in Admin → Team. If access still fails, ask the Super Admin to verify your role and department assignment.</div>'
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
      <div><div class="eyebrow">${escapeHtml(state.staff.department || 'JEXOLYT team')} · ${escapeHtml(roleLabel(state.role))}</div>
        <h2>Welcome back, ${escapeHtml((state.staff.name || state.user.displayName || 'team member').split(/\s+/)[0])}</h2>
        <p>Your workspace, assignments and team updates in one place.</p>
        <div class="welcome-meta"><span class="status-dot"></span><span>${todayAttendance?.clockIn && !todayAttendance.clockOut ? 'You are clocked in' : 'Ready when you are'}</span><span>·</span><span>${new Date().toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
      </div>
      <div class="welcome-profile"><span class="avatar">${escapeHtml((state.staff.name || 'J').trim().charAt(0).toUpperCase())}</span><div><strong>${escapeHtml(state.staff.name || state.user.displayName || 'JEXOLYT staff')}</strong><span>${escapeHtml(state.staff.designation || state.staff.role || roleLabel(state.role))}</span></div></div>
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
  return `${sectionHeading('My projects', 'Project assignments and progress shared with your team.')}
    ${projects.length ? `<div class="project-grid">${projects.map(project => `<article class="project-card"><div class="cover"><i class="fa-solid fa-layer-group" aria-hidden="true"></i></div><div class="card-head"><h3>${escapeHtml(project.title)}</h3>${statusPill(project.status || 'in_progress')}</div><p>${escapeHtml(project.description || 'No project description yet.')}</p><div class="progress-track"><span style="width:${Math.max(0, Math.min(100, Number(project.progress) || 0))}%"></span></div><p>${Math.max(0, Math.min(100, Number(project.progress) || 0))}% complete · Deadline ${dateLabel(project.deadline)}</p><span class="pill">${escapeHtml(project.department || 'JEXOLYT')}</span>${canManageDepartment(project.department) ? `<form data-form="update-project" data-id="${attr(project.id)}" style="margin-top:12px"><div class="form-grid"><div class="field"><label>Progress %</label><input name="progress" type="number" min="0" max="100" value="${Math.max(0, Math.min(100, Number(project.progress) || 0))}" required></div><div class="field"><label>Status</label><select name="status">${['planning', 'in_progress', 'completed', 'on_hold'].map(status => `<option value="${status}" ${project.status === status ? 'selected' : ''}>${status.replaceAll('_', ' ')}</option>`).join('')}</select></div></div><div class="form-actions"><button class="secondary-button" type="submit">Update progress</button></div></form>` : ''}</article>`).join('')}</div>` : `<section class="card">${emptyState('fa-folder-open', 'Projects assigned to you will appear here.')}</section>`}`;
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
  return `${sectionHeading('Performance', 'A transparent view of your recorded work, attendance and delivery.')}
    <div class="stats">${statCard('fa-circle-check', complete.length, 'Tasks approved', 'From assigned tasks')}${statCard('fa-bullseye', percent === null ? '—' : `${percent}%`, 'On-time completion', complete.length ? `${onTime} of ${complete.length} approved` : 'No approved tasks yet')}${statCard('fa-clock', hours.toFixed(1), 'Work-log hours', 'All submitted logs')}${statCard('fa-calendar-check', present, 'Days present', currentMonth)}</div>
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Monthly work log</h2><p class="card-sub">Hours you recorded this month</p></div><strong>${monthlyHours.toFixed(1)} h</strong></div>${worklogs.length ? `<div class="record-list">${sortNewest(worklogs).slice(0, 8).map(log => `<div class="record"><div class="record-copy"><strong>${escapeHtml(log.task)}</strong><span>${dateLabel(log.date)} · ${escapeHtml(log.notes || 'No notes')}</span></div><span class="pill">${escapeHtml(log.hours)}h</span></div>`).join('')}</div>` : emptyState('fa-clock', 'Submit work logs from Attendance to see your history.')}</section>
    <section class="card"><div class="card-head"><div><h2>Task outcomes</h2><p class="card-sub">Statuses reflect manager reviews in Firebase</p></div></div><div class="record-list">${[['Completed', complete.length], ['In progress', tasks.filter(item => item.status === 'in_progress').length], ['Under review', tasks.filter(item => item.status === 'under_review').length], ['Rejected', tasks.filter(item => item.status === 'rejected').length]].map(([label, count]) => `<div class="record"><div class="record-copy"><strong>${label}</strong></div><span class="pill">${count}</span></div>`).join('')}</div></section></div>`;
}

function messagesView() {
  const messages = sortNewest(records('messages'));
  return `${sectionHeading('Messages', 'Send direct messages to an active JEXOLYT staff email.')}
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Start a conversation</h2><p class="card-sub">Messages are visible only to the sender and recipient.</p></div></div>
      <form data-form="message"><div class="form-grid"><div class="field wide"><label for="messageTo">Colleague email</label><input id="messageTo" name="to" type="email" required maxlength="254" placeholder="colleague@jexolyt.com"></div><div class="field wide"><label for="messageText">Message</label><textarea id="messageText" name="text" maxlength="2000" required placeholder="Write your message"></textarea></div></div><div class="form-actions"><button class="primary-button" type="submit">Send message</button></div></form>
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
    ${items.length ? `<div class="record-list">${items.map(item => `<article class="record"><div class="record-copy"><strong>${escapeHtml(item.title || 'JEXOLYT update')}</strong><span>${escapeHtml(item.message || '')} · ${dateLabel(item.createdAt)}</span></div>${item.read ? '<span class="pill">Read</span>' : `<button class="secondary-button" data-action="notification-read" data-id="${attr(item.id)}">Mark read</button>`}</article>`).join('')}</div>` : `<section class="card">${emptyState('fa-bell', 'You are all caught up. New notifications will appear here.')}</section>`}`;
}

function documentsView() {
  const items = sortNewest(records('resources'));
  return `${sectionHeading('Documents & resources', 'Company and department links shared by your administrators.')}
    ${items.length ? `<div class="project-grid">${items.map(item => `<article class="project-card"><div class="cover"><i class="fa-solid fa-file-lines" aria-hidden="true"></i></div><span class="eyebrow">${escapeHtml(item.category || 'Resource')}</span><h3 style="margin-top:7px">${escapeHtml(item.title)}</h3><p>${escapeHtml(item.department === 'all' ? 'Company-wide' : item.department)}</p><a class="secondary-button" href="${attr(item.url)}" target="_blank" rel="noopener noreferrer">Open resource <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a></article>`).join('')}</div>` : `<section class="card">${emptyState('fa-folder-open', 'Shared company and department resources will appear here.')}</section>`}`;
}

function supportView() {
  const tickets = sortNewest(records('tickets'));
  return `${sectionHeading('Help & support', 'Raise a support ticket and follow up on your requests.')}
    <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Raise a ticket</h2><p class="card-sub">Your request is visible to you and JEXOLYT administrators.</p></div></div>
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
        ? `<div class="inquiry-replies">${replies.map(reply => `<article class="inquiry-reply"><strong>${escapeHtml(reply.senderName || 'JEXOLYT staff')} · ${escapeHtml(roleLabel(reply.senderRole))}</strong><time>${dateLabel(reply.sentAt)}</time><p>${escapeHtml(reply.message)}</p></article>`).join('')}</div>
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
  return `${sectionHeading('My profile', 'Keep your staff contact details up to date. Access role and department are administrator-managed.')}
    <section class="card"><form data-form="profile"><div class="form-grid">
      <div class="field"><label for="profileName">Full name</label><input id="profileName" name="name" maxlength="100" required value="${attr(state.staff.name || '')}"></div>
      <div class="field"><label>Email</label><input type="email" value="${attr(ownEmail())}" disabled></div>
      <div class="field"><label>Department</label><input value="${attr(state.staff.department || 'Not assigned')}" disabled></div>
      <div class="field"><label>Designation</label><input value="${attr(state.staff.designation || state.staff.role || 'Not assigned')}" disabled></div>
      <div class="field"><label>Joining date</label><input value="${attr(dateLabel(state.staff.addedAt))}" disabled></div>
      <div class="field"><label for="profilePhone">Phone</label><input id="profilePhone" name="phone" type="tel" maxlength="30" value="${attr(state.staff.phone || '')}"></div>
      <div class="field"><label for="emergencyContact">Emergency contact</label><input id="emergencyContact" name="emergencyContact" maxlength="120" value="${attr(state.staff.emergencyContact || '')}"></div>
      <div class="field wide"><label for="profileSkills">Skills</label><input id="profileSkills" name="skills" maxlength="1000" value="${attr(array(state.staff.skills).join(', '))}" placeholder="Comma-separated skills"></div>
      <div class="field wide"><label for="profileAbout">About me</label><textarea id="profileAbout" name="about" maxlength="1000">${escapeHtml(state.staff.about || '')}</textarea></div>
    </div><div class="form-actions"><button class="primary-button" type="submit">Save profile</button></div></form></section>`;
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
      <section class="card"><div class="card-head"><div><h2>Create a project</h2><p class="card-sub">Project visibility follows the assigned department and members.</p></div></div>${projectCreateForm()}</section>
      <section class="card"><div class="card-head"><div><h2>Department announcement</h2><p class="card-sub">Company-wide announcements are administrator-only.</p></div></div>${announcementCreateForm()}</section>
      <section class="card"><div class="card-head"><div><h2>Share a resource</h2><p class="card-sub">Add a Firebase-backed document link for your department.</p></div></div>${resourceCreateForm()}</section>
    </div>
    <section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Submissions to review</h2><p class="card-sub">Review tasks submitted by your department.</p></div><button class="link-button" data-view="tasks">Open task board</button></div>${managerSubmissionList()}</section>
    <section class="card" style="margin-top:14px"><div class="card-head"><div><h2>Leave requests to review</h2><p class="card-sub">Approve or decline requests for your department.</p></div></div>${managerLeaveList()}</section>`;
}

function departmentSelect(name = 'department') {
  const options = state.role === 'admin' || state.role === 'super_admin' || state.isOwner
    ? departments
    : departments.filter(item => item === state.staff.department);
  return `<select name="${name}" required>${options.length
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
  if (!isManager()) return '<div class="notice">Project creation is available to department heads, team leaders and administrators.</div>';
  return `<form data-form="create-project"><div class="form-grid">
    <div class="field wide"><label>Project name</label><input name="title" required maxlength="120"></div>
    <div class="field"><label>Department</label>${departmentSelect()}</div>
    <div class="field"><label>Deadline</label><input name="deadline" type="date"></div>
    <div class="field wide"><label>Assigned staff emails (comma-separated)</label><input name="memberEmails" required maxlength="2000" placeholder="${attr(ownEmail())}"></div>
    <div class="field wide"><label>Description</label><textarea name="description" maxlength="1500"></textarea></div>
    </div><div class="form-actions"><button class="primary-button" type="submit">Create project</button></div></form>`;
}

function announcementCreateForm() {
  if (!isManager()) return '<div class="notice">Announcements can be created by department managers.</div>';
  return `<form data-form="create-announcement"><div class="field"><label>Department</label>${departmentSelect()}</div><div class="field" style="margin-top:10px"><label>Title</label><input name="title" required maxlength="120"></div><div class="field" style="margin-top:10px"><label>Message</label><textarea name="message" required maxlength="2000"></textarea></div><div class="form-actions"><button class="primary-button" type="submit">Publish announcement</button></div></form>`;
}

function resourceCreateForm() {
  if (!isManager()) return '<div class="notice">Resources can be shared by department managers.</div>';
  return `<form data-form="create-resource"><div class="form-grid"><div class="field"><label>Department</label>${departmentSelect()}</div><div class="field"><label>Category</label><select name="category"><option>Guidelines</option><option>Training</option><option>Company document</option><option>Other</option></select></div><div class="field wide"><label>Resource title</label><input name="title" required maxlength="120"></div><div class="field wide"><label>HTTPS link</label><input name="url" type="url" required maxlength="1000" placeholder="https://"></div></div><div class="form-actions"><button class="primary-button" type="submit">Share resource</button></div></form>`;
}

function managerSubmissionList() {
  const pending = records('tasks').filter(task => task.status === 'under_review' && canManageDepartment(task.department));
  if (!pending.length) return emptyState('fa-clipboard-check', 'There are no submissions awaiting review.');
  return `<div class="record-list">${pending.map(task => `<article class="record"><div class="record-copy"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.assigneeName || task.assigneeEmail)} · ${escapeHtml(task.submission || 'No submission text')}</span></div><div class="toolbar"><button class="primary-button" data-action="task-review" data-status="completed" data-id="${attr(task.id)}">Approve</button><button class="danger-button" data-action="task-review" data-status="rejected" data-id="${attr(task.id)}">Request changes</button></div></article>`).join('')}</div>`;
}

function render() {
  if (!state.user || !state.staff) return;
  const currentView = state.view;
  const title = titles[currentView] || 'Department management';
  byId('pageTitle').textContent = title;
  document.title = `${title} — JEXOLYT staff workspace`;
  byId('currentDate').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  byId('sidebarName').textContent = state.staff.name || state.user.displayName || 'JEXOLYT staff';
  byId('sidebarRole').textContent = roleLabel(state.role);
  byId('sidebarInitial').textContent = (state.staff.name || 'J').trim().charAt(0).toUpperCase();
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
      ${status === 'new' && task.assigneeEmail === ownEmail() ? `<button class="secondary-button" data-action="task-start" data-id="${attr(task.id)}">Start</button>` : ''}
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
        await updateDoc(doc(db, 'team', ownEmail()), {
          name: String(values.name).trim(),
          phone: String(values.phone || '').trim(),
          emergencyContact: String(values.emergencyContact || '').trim(),
          skills,
          about: String(values.about || '').trim(),
          updatedAt: serverTimestamp()
        });
        state.staff = { ...state.staff, name: String(values.name).trim(), phone: String(values.phone || '').trim(), emergencyContact: String(values.emergencyContact || '').trim(), skills, about: String(values.about || '').trim() };
        showToast('Your profile was updated.');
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
        const memberEmails = [...new Set(String(values.memberEmails).split(',').map(value => value.trim().toLowerCase()).filter(Boolean))];
        if (!memberEmails.includes(ownEmail())) memberEmails.push(ownEmail());
        await addDoc(collection(db, 'staffProjects'), {
          title: String(values.title).trim(), description: String(values.description || '').trim(),
          department: values.department, managerEmail: ownEmail(), memberEmails,
          status: 'in_progress', progress: 0, deadline: values.deadline || '',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        showToast('Project created.');
        form.reset();
        break;
      }
      case 'update-project':
        await updateDoc(doc(db, 'staffProjects', form.dataset.id), {
          progress: Number(values.progress), status: values.status, updatedAt: serverTimestamp()
        });
        showToast('Project progress updated.');
        break;
      case 'create-announcement':
        await addDoc(collection(db, 'teamAnnouncements'), {
          title: String(values.title).trim(), message: String(values.message).trim(),
          department: values.department, createdByEmail: ownEmail(), createdAt: serverTimestamp()
        });
        showToast('Announcement published.');
        form.reset();
        break;
      case 'create-resource':
        if (!/^https:\/\//i.test(String(values.url))) throw new Error('Resources must use a secure HTTPS link.');
        await addDoc(collection(db, 'teamResources'), {
          title: String(values.title).trim(), category: values.category,
          department: values.department, url: String(values.url).trim(),
          createdByEmail: ownEmail(), createdAt: serverTimestamp()
        });
        showToast('Resource shared.');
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
    showToast(error.message || 'Could not save your changes.', 'error');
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
      await updateDoc(doc(db, 'staffTasks', id), { status: 'in_progress', updatedAt: serverTimestamp() });
      showToast('Task moved to In progress.');
    } else if (action === 'task-review') {
      const status = button.dataset.status;
      const updates = {
        status, reviewedByEmail: ownEmail(), reviewedAt: serverTimestamp(), updatedAt: serverTimestamp()
      };
      if (status === 'completed') updates.completedAt = serverTimestamp();
      await updateDoc(doc(db, 'staffTasks', id), updates);
      showToast(status === 'completed' ? 'Task approved.' : 'Changes requested.');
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
    byId('deniedMessage').textContent = 'Sign in with an active JEXOLYT staff account to open this workspace.';
    return;
  }
  state.user = user;
  const email = emailOf(user);
  state.isOwner = OWNER_EMAILS.map(item => item.toLowerCase()).includes(email);
  try {
    const snapshot = await getDoc(doc(db, 'team', email));
    if (!snapshot.exists() && !state.isOwner) {
      byId('loadingState').hidden = true;
      byId('deniedState').hidden = false;
      return;
    }
    const data = snapshot.exists() ? snapshot.data() : {};
    if (!state.isOwner && data.active === false) {
      byId('loadingState').hidden = true;
      byId('deniedState').hidden = false;
      return;
    }
    state.staff = { ...data, name: data.name || user.displayName || email.split('@')[0] };
    const validRoles = ['employee', 'team_leader', 'department_head', 'admin', 'super_admin'];
    state.role = state.isOwner ? 'super_admin' : validRoles.includes(data.accessRole) ? data.accessRole : 'employee';
    byId('loadingState').hidden = true;
    byId('portal').hidden = false;
    configureNavigation();
    render();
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
