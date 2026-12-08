const MODULES = [
  { id: "dashboard", title: "Dashboard", group: "Overview", icon: "fa-house", description: "Business and operational overview." },
  { id: "users", title: "User Management", group: "Management", icon: "fa-users", description: "Admin accounts, access and account status." },
  { id: "departments", title: "Departments", group: "Management", icon: "fa-layer-group", description: "Departments, team assignments and responsibilities." },
  { id: "projects", title: "Projects", group: "Management", icon: "fa-folder", description: "Project plans, budgets, owners and progress." },
  { id: "clients", title: "Clients", group: "Management", icon: "fa-user-group", description: "Client profiles, relationships and communication notes." },
  { id: "finance", title: "Finance", group: "Management", icon: "fa-wallet", description: "Recorded revenue, expenses, invoices and payment tracking." },
  { id: "settings", title: "Settings", group: "Operations", icon: "fa-gear", description: "Company and system settings." },
  { id: "reports", title: "Reports & Analytics", group: "Operations", icon: "fa-chart-column", description: "Permission-aware operational reports and exports." },
  { id: "notifications", title: "Notifications", group: "Operations", icon: "fa-bell", description: "Internal admin-panel announcements and updates." },
  { id: "activity-logs", title: "Activity Logs", group: "Operations", icon: "fa-wave-square", description: "Append-only history of important admin actions." },
  { id: "search", title: "Global Search", group: "Operations", icon: "fa-magnifying-glass", description: "Search records you have permission to access." },
  { id: "data", title: "Data & Backup", group: "System", icon: "fa-database", description: "Export accessible records and review data safeguards." },
  { id: "integrations", title: "Integrations", group: "System", icon: "fa-puzzle-piece", description: "Integration status and configuration notes." },
  { id: "support", title: "Support & Helpdesk", group: "System", icon: "fa-headset", description: "Support ticket ownership, priority and resolution." },
  { id: "website", title: "Website & Content", group: "System", icon: "fa-window-maximize", description: "Manage published homepage content and website submissions." },
  { id: "pricing", title: "Services & Pricing", group: "System", icon: "fa-tags", description: "Manage service listings, package pricing, add-ons, and customer quotation requests." }
];

const SERVICE_DEPARTMENTS = [
  { id: "technology", title: "Technology Department", icon: "fa-code", description: "Websites, applications, databases, AI, and website care." },
  { id: "digital", title: "Digital Department", icon: "fa-chart-line", description: "Digital marketing, social media, and search growth." },
  { id: "creativity", title: "Creativity Department", icon: "fa-palette", description: "Product design, video, and branded visual content." },
  { id: "advanced", title: "Advanced Department", icon: "fa-briefcase", description: "Professional business documents and support." }
];

const FIREBASE_MODULES = [
  {
    id: "staff", title: "Staff Management", group: "People Management", icon: "fa-users-gear",
    description: "Manage active Firebase staff profiles, departments, designations, and access roles.",
    api: "staff", columns: ["email", "name", "department", "designation", "accessRole", "active"],
    editFields: [
      { name: "name", label: "Full name", required: true, maxLength: 100 },
      { name: "designation", label: "Designation", required: true, maxLength: 100 },
      { name: "department", label: "Department", type: "select", options: ["Technology", "Video Editing & Design", "Digital Marketing", "Operations", "Website Maintenance"], required: true },
      { name: "accessRole", label: "Access role", type: "select", options: ["employee", "team_leader", "department_head", "admin"], required: true },
      { name: "active", label: "Account status", type: "select", options: ["true", "false"], required: true }
    ]
  },
  {
    id: "members", title: "Network Members", group: "People Management", icon: "fa-people-group",
    description: "Review member applications and control profile publishing status.",
    api: "members", columns: ["name", "email", "primaryCategory", "accountStatus", "featured"],
    statuses: ["pending", "approved", "rejected", "suspended"]
  },
  {
    id: "client-accounts", title: "Client Accounts", group: "People Management", icon: "fa-user-tie",
    description: "View registered Firebase client accounts.", api: "clients",
    columns: ["name", "email", "createdAt"]
  },
  {
    id: "invitations", title: "Invitations & Onboarding", group: "People Management", icon: "fa-envelope-open-text",
    description: "Invite employees. Staff activate access after verifying the invited email.",
    api: "invitations", columns: ["name", "email", "department", "designation", "status", "emailStatus", "createdAt"],
    createLabel: "Invite employee",
    createFields: [
      { name: "name", label: "Full name", required: true, maxLength: 100 },
      { name: "email", label: "Email address", type: "email", required: true, maxLength: 254 },
      { name: "designation", label: "Designation", required: true, maxLength: 100 },
      { name: "department", label: "Department", type: "select", options: ["Technology", "Video Editing & Design", "Digital Marketing", "Operations", "Website Maintenance"], required: true }
    ],
    statuses: ["pending", "accepted"]
  },
  {
    id: "tasks", title: "All Tasks & Reviews", group: "Work Management", icon: "fa-list-check",
    description: "Assign work to active staff and review submitted work.", api: "tasks",
    columns: ["title", "assigneeName", "assigneeEmail", "department", "priority", "deadline", "status", "submission"],
    createLabel: "Assign task",
    createFields: [
      { name: "title", label: "Task title", required: true, maxLength: 120 },
      { name: "description", label: "Description", type: "textarea", maxLength: 2000 },
      { name: "instructions", label: "Instructions", type: "textarea", maxLength: 2000 },
      { name: "department", label: "Department", type: "select", options: ["Technology", "Video Editing & Design", "Digital Marketing", "Operations", "Website Maintenance"], required: true },
      { name: "assigneeEmail", label: "Assignee email", type: "email", required: true, maxLength: 254 },
      { name: "priority", label: "Priority", type: "select", options: ["Normal", "High", "Urgent"], required: true },
      { name: "startDate", label: "Start date", type: "date", required: true },
      { name: "deadline", label: "Deadline", type: "date", required: true }
    ],
    statuses: ["new", "assigned", "in_progress", "under_review", "revision_required", "completed", "rejected", "overdue", "cancelled"]
  },
  {
    id: "staff-projects", title: "Staff Projects", group: "Work Management", icon: "fa-diagram-project",
    description: "Track team projects and update project progress.", api: "projects",
    columns: ["title", "department", "managerEmail", "progress", "deadline", "status"],
    editFields: [
      { name: "progress", label: "Progress (%)", type: "number", min: 0, max: 100, required: true },
      { name: "status", label: "Status", type: "select", options: ["planning", "in_progress", "completed", "on_hold"], required: true }
    ],
    createLabel: "Create project",
    createFields: [
      { name: "title", label: "Project title", required: true, maxLength: 120 },
      { name: "description", label: "Description", type: "textarea", maxLength: 1500 },
      { name: "department", label: "Department", type: "select", options: ["Technology", "Video Editing & Design", "Digital Marketing", "Operations", "Website Maintenance"], required: true },
      { name: "memberEmails", label: "Team member emails (comma-separated)", type: "textarea", required: true, maxLength: 3000 },
      { name: "deadline", label: "Deadline", type: "date" }
    ],
    statuses: ["planning", "in_progress", "completed", "on_hold"]
  },
  {
    id: "attendance", title: "Attendance Records", group: "Attendance & HR", icon: "fa-calendar-check",
    description: "Review staff check-in, check-out, and attendance history.",
    api: "attendance", columns: ["name", "email", "date", "clockIn", "clockOut"]
  },
  {
    id: "leave", title: "Leave Management", group: "Attendance & HR", icon: "fa-calendar-minus",
    description: "Review pending employee leave requests.", api: "leave",
    columns: ["requesterName", "requesterEmail", "department", "type", "startDate", "endDate", "status"],
    statuses: ["pending", "approved", "rejected"]
  },
  {
    id: "corrections", title: "Attendance Corrections", group: "Attendance & HR", icon: "fa-clock-rotate-left",
    description: "Review staff requests to correct an attendance record.",
    api: "corrections", columns: ["requesterName", "requesterEmail", "department", "date", "type", "reason", "status"],
    statuses: ["pending", "approved", "rejected"]
  },
  {
    id: "worklogs", title: "Work Logs", group: "Attendance & HR", icon: "fa-clock",
    description: "Review staff-submitted work hours and work summaries.",
    api: "worklogs", columns: ["name", "email", "date", "task", "hours", "notes"]
  },
  {
    id: "announcements", title: "Announcements", group: "Operations", icon: "fa-bullhorn",
    description: "Publish company-wide or department announcements.",
    api: "announcements", columns: ["title", "department", "message", "createdByEmail", "createdAt"],
    createLabel: "Publish announcement",
    createFields: [
      { name: "title", label: "Title", required: true, maxLength: 120 },
      { name: "message", label: "Message", type: "textarea", required: true, maxLength: 2000 },
      { name: "department", label: "Audience", type: "select", options: ["all", "Technology", "Video Editing & Design", "Digital Marketing", "Operations", "Website Maintenance"], required: true }
    ]
  },
  {
    id: "resources", title: "Documents & Resources", group: "Operations", icon: "fa-folder-open",
    description: "Share secure HTTPS resources with the company or a department.",
    api: "resources", columns: ["title", "category", "department", "url", "createdAt"],
    createLabel: "Share resource",
    createFields: [
      { name: "title", label: "Resource title", required: true, maxLength: 120 },
      { name: "category", label: "Category", maxLength: 80 },
      { name: "department", label: "Audience", type: "select", options: ["all", "Technology", "Video Editing & Design", "Digital Marketing", "Operations", "Website Maintenance"], required: true },
      { name: "url", label: "HTTPS URL", type: "url", required: true, maxLength: 1000 }
    ]
  },
  {
    id: "internal-messages", title: "Internal Messages", group: "Conversations", icon: "fa-comments",
    description: "Review internal staff direct messages.", api: "messages",
    columns: ["senderName", "senderEmail", "recipientEmail", "text", "createdAt"]
  },
  {
    id: "team-support", title: "Staff Support Tickets", group: "System", icon: "fa-headset",
    description: "Review staff technical and HR support requests.", api: "supportTickets",
    columns: ["requesterName", "requesterEmail", "department", "category", "priority", "title", "status"]
  }
];

const NAV_GROUPS = [
  { label: "01 Overview", items: [{ module: "dashboard" }] },
  {
    label: "02 People Management",
    items: [
      { module: "users" },
      { module: "departments", label: "Department Management" },
      { module: "staff" },
      { module: "members" },
      { module: "client-accounts" },
      { module: "invitations" }
    ]
  },
  {
    label: "03 Work Management",
    items: [
      { module: "projects", label: "Project Records" },
      { module: "tasks" },
      { module: "staff-projects" }
    ]
  },
  {
    label: "04 Attendance & HR",
    items: [
      { module: "attendance" },
      { module: "leave" },
      { module: "corrections" },
      { module: "worklogs" }
    ]
  },
  { label: "05 Business Management", items: [{ module: "clients" }, { module: "finance" }] },
  { label: "06 Website & Sales", items: [{ module: "website" }, { module: "pricing" }] },
  {
    label: "07 Operations",
    items: [
      { module: "settings" },
      { module: "reports" },
      { module: "notifications" },
      { module: "announcements" },
      { module: "resources" },
      { module: "search" }
    ]
  },
  {
    label: "08 System",
    items: [
      { module: "data" },
      { module: "integrations" },
      { module: "support" },
      { module: "team-support" }
    ]
  },
  {
    label: "09 Conversations",
    items: [
      { module: "internal-messages" },
      { external: "./chat%20-%20Copy.html?admin=1", label: "Client Chats", icon: "fa-comment-dots", adminOnly: true }
    ]
  }
];

const STATUSES = {
  departments: ["active", "inactive"],
  projects: ["planning", "active", "on-hold", "completed", "cancelled"],
  clients: ["active", "inactive", "potential"],
  finance: ["draft", "pending", "paid", "received", "refunded", "cancelled"],
  settings: ["active", "inactive"],
  reports: ["draft", "ready", "archived"],
  notifications: ["unread", "read"],
  integrations: ["connected", "not-configured", "error", "disabled"],
  support: ["open", "in-progress", "pending", "resolved", "closed"],
  website: ["draft", "published", "unpublished", "new", "read", "in-review"]
};

const state = { user: null, module: "dashboard", records: [], firebaseRecords: [], attendanceRecords: [], attendanceStaff: [], attendanceVisibleRows: [], editingId: null, editingFirebaseRecord: null, users: [], editingUser: null, pricingCatalog: null };
const byId = id => document.getElementById(id);
const apiBase = (window.JEXOLYT_API_BASE_URL || document.querySelector('meta[name="jexolyt-api-url"]')?.content || "").trim().replace(/\/+$/, "");
const whatsappNumber = (document.querySelector('meta[name="jexolyt-whatsapp-number"]')?.content || "").replace(/\D/g, "");
const formattedWhatsappNumber = whatsappNumber.startsWith("91")
  ? `+91 ${whatsappNumber.slice(2, 7)} ${whatsappNumber.slice(7)}`
  : `+${whatsappNumber}`;
const isSuperAdmin = () => state.user?.role === "super_admin";
let refreshPromise = null;
const refreshLockKey = "jexolyt-admin-refresh-lock";
const refreshOutcomeKey = "jexolyt-admin-refresh-outcome";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function can(module, action) {
  if (isFirebaseModule(module)) return isSuperAdmin();
  if (isSuperAdmin()) return true;
  return state.user?.permissions?.[module]?.[action] === true;
}

function isFirebaseModule(module) {
  return FIREBASE_MODULES.some(item => item.id === module);
}

async function fetchWithSession(path, options = {}) {
  const send = () => fetch(`${apiBase}${path}`, {
    ...options,
    headers: options.headers,
    credentials: "include",
    cache: "no-store"
  });
  let response = await send();
  if (response.status !== 401 || path === "/api/auth/login" || path === "/api/auth/refresh") return response;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      const renew = async () => {
        const response = await fetch(`${apiBase}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        cache: "no-store"
        });
        if (response.status === 401) return false;
        if (!response.ok) {
          const contentType = response.headers.get("content-type") || "";
          const body = contentType.includes("application/json") ? await response.json() : null;
          const error = new Error(body?.message || `Session renewal failed (${response.status}).`);
          error.status = response.status;
          throw error;
        }
        return true;
      };

      let refreshed;
      if (navigator.locks?.request) {
        refreshed = await navigator.locks.request("jexolyt-admin-session-refresh", renew);
      } else {
        refreshed = await renewAcrossTabs(renew);
      }
      return refreshed;
    })().finally(() => {
      refreshPromise = null;
    });
  }

  const refreshed = await refreshPromise;
  if (!refreshed) return response;
  response = await send();
  return response;
}

async function renewAcrossTabs(renew) {
  try {
    localStorage.getItem(refreshLockKey);
  } catch {
    return renew();
  }

  const startedAt = Date.now();
  const owner = crypto.randomUUID?.() || `${startedAt}-${Math.random()}`;
  const pause = milliseconds => new Promise(resolve => window.setTimeout(resolve, milliseconds));
  const readStoredJson = key => {
    const stored = localStorage.getItem(key);
    if (!stored) return null;
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  };

  while (true) {
    const now = Date.now();
    const lock = readStoredJson(refreshLockKey);
    if (!lock || !Number.isFinite(lock.expiresAt) || lock.expiresAt <= now) {
      localStorage.setItem(refreshLockKey, JSON.stringify({ owner, expiresAt: now + 60000 }));
      await pause(40 + Math.random() * 60);
      const claimed = readStoredJson(refreshLockKey);
      if (claimed?.owner !== owner) continue;

      let succeeded = false;
      try {
        succeeded = await renew();
        return succeeded;
      } finally {
        localStorage.setItem(refreshOutcomeKey, JSON.stringify({ completedAt: Date.now(), succeeded }));
        const current = readStoredJson(refreshLockKey);
        if (current?.owner === owner) localStorage.removeItem(refreshLockKey);
      }
    }

    const outcome = readStoredJson(refreshOutcomeKey);
    if (outcome?.completedAt > startedAt) return outcome.succeeded;
    await pause(100);
  }
}

async function requestResponse(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetchWithSession(path, { ...options, headers });
  if (!response.ok) {
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json") ? await response.json() : null;
    const error = new Error(body?.message || `Request failed (${response.status}).`);
    error.status = response.status;
    if (response.status === 401 && path !== "/api/auth/login") showAuthGate("");
    throw error;
  }
  return response;
}

async function request(path, options = {}) {
  const response = await requestResponse(path, options);
  const contentType = response.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await response.json() : null;
  if (!body) throw new Error("The server returned an unexpected response.");
  return body;
}

function toast(message, type = "success") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  byId("toastRegion").append(item);
  window.setTimeout(() => item.remove(), 4200);
}

function showError(element, message) {
  element.textContent = message;
  element.hidden = false;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  }).format(date);
}

function timeAgo(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

function statusMarkup(value) {
  const status = String(value || "active").toLowerCase();
  return `<span class="status-pill ${esc(status)}">${esc(status.replaceAll("-", " "))}</span>`;
}

function renderNavigation() {
  const moduleNavigation = NAV_GROUPS.map(group => {
    const links = group.items.filter(item => {
      if (item.external) {
        return (!item.superAdminOnly || isSuperAdmin())
          && (!item.adminOnly || ["admin", "super_admin"].includes(state.user.role));
      }
      return can(item.module, "view");
    });
    if (!links.length) return "";
    return `<section class="nav-group"><h2 class="nav-group-label">${esc(group.label)}</h2>${links.map(item => {
      if (item.external) {
        return `<a class="nav-link" href="${esc(item.external)}" aria-label="${esc(item.label)}" title="${esc(item.label)}">
          <span class="nav-icon" aria-hidden="true"><i class="fa-solid ${esc(item.icon)}"></i></span><span class="nav-text">${esc(item.label)}</span>
        </a>`;
      }
      const module = moduleDetails(item.module);
      const label = item.label || module.title;
      return `<button class="nav-link${state.module === item.module ? " active" : ""}" type="button" data-module="${esc(item.module)}" aria-label="${esc(label)}" title="${esc(label)}" ${state.module === item.module ? 'aria-current="page"' : ""}>
        <span class="nav-icon" aria-hidden="true"><i class="fa-solid ${esc(module.icon)}"></i></span><span class="nav-text">${esc(label)}</span>${item.module === "notifications" ? '<span class="nav-count" id="navNotificationCount" hidden></span>' : ""}
      </button>`;
    }).join("")}</section>`;
  }).join("");
  byId("adminNavigation").innerHTML = moduleNavigation;
  byId("globalSearchWrap").hidden = !can("search", "view");
  byId("notificationButton").hidden = !can("notifications", "view");
  byId("signOutButton").hidden = false;
  byId("topbarProfile").hidden = false;
  byId("sidebarRole").innerHTML = `${state.user.role === "super_admin" ? '<i class="fa-solid fa-crown" aria-hidden="true"></i>' : ""}<span>${esc(state.user.role.replaceAll("_", " "))}</span>`;
  byId("sidebarName").textContent = state.user.fullName;
  byId("sidebarAvatar").textContent = state.user.fullName.trim().charAt(0).toUpperCase();
  byId("profileInitial").textContent = state.user.fullName.trim().charAt(0).toUpperCase();
  byId("profileName").textContent = state.user.fullName;
  byId("profileRole").textContent = state.user.role.replaceAll("_", " ");
  byId("welcomeName").textContent = state.user.fullName.split(/\s+/)[0];
  byId("brandTag").textContent = isSuperAdmin() ? "Super Admin Panel" : "Admin Panel";
  document.title = `${isSuperAdmin() ? "Super Admin Panel" : "Admin Panel"} | JEXOLYT`;
  byId("currentDate").textContent = new Intl.DateTimeFormat("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric"
  }).format(new Date());
}

function renderMetrics(summary, modules, firebaseSummary) {
  const formatCurrency = amount => new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  }).format(Number(amount) || 0);
  const unavailable = firebaseSummary ? null : "—";
  const candidates = isSuperAdmin() ? [
    { label: "Total employees", value: firebaseSummary?.staff.total ?? unavailable, icon: "fa-users", color: "#3157E8", tint: "#F4F3FF", note: "Firebase staff records" },
    { label: "Active employees", value: firebaseSummary?.staff.active ?? unavailable, icon: "fa-user-check", color: "#7952E8", tint: "#F4F3FF", note: "Not deactivated" },
    { label: "Network members", value: firebaseSummary?.networkMembers.total ?? unavailable, icon: "fa-people-group", color: "#3157E8", tint: "#F4F3FF", note: "Firebase member profiles" },
    { label: "Active projects", value: firebaseSummary?.activeProjects ?? unavailable, icon: "fa-diagram-project", color: "#38BDF8", tint: "#F4F3FF", note: "Staff workspace projects" },
    { label: "Total clients", value: firebaseSummary?.clients ?? unavailable, icon: "fa-user-tie", color: "#7952E8", tint: "#F4F3FF", note: "Firebase client accounts" },
    { label: "Pending tasks", value: firebaseSummary?.tasks.pending ?? unavailable, icon: "fa-list-check", color: "#3157E8", tint: "#F4F3FF", note: "Open, in review or revision" },
    { label: "Completed tasks", value: firebaseSummary?.tasks.completed ?? unavailable, icon: "fa-circle-check", color: "#38BDF8", tint: "#F4F3FF", note: "Staff workspace" },
    { label: "Pending approvals", value: firebaseSummary?.pendingApprovals ?? unavailable, icon: "fa-clipboard-check", color: "#7952E8", tint: "#F4F3FF", note: "Tasks, leave and attendance" },
    { label: "Present today", value: firebaseSummary?.attendance.presentToday ?? unavailable, icon: "fa-calendar-check", color: "#3157E8", tint: "#F4F3FF", note: firebaseSummary ? formatDate(firebaseSummary.attendance.date) : "Attendance unavailable" },
    { label: "Monthly revenue", value: formatCurrency(summary.monthlyRevenue), icon: "fa-arrow-trend-up", color: "#38BDF8", tint: "#F4F3FF", note: "Received income this month" },
    { label: "Monthly expenses", value: formatCurrency(summary.monthlyExpenses), icon: "fa-arrow-trend-down", color: "#7952E8", tint: "#F4F3FF", note: "Recorded paid expenses" }
  ] : [
    { module: "users", label: "Admin accounts", value: summary.admins || 0, icon: "fa-user-shield", color: "#3157E8", tint: "#F4F3FF", note: "Active administrators" },
    { module: "projects", label: "Active projects", value: modules.projects || 0, icon: "fa-diagram-project", color: "#38BDF8", tint: "#F4F3FF", note: "Across your workspace" },
    { module: "support", label: "Open support tickets", value: summary.openSupport || 0, icon: "fa-headset", color: "#7952E8", tint: "#F4F3FF", note: "Need attention" },
    { module: "activity-logs", label: "Audit logs", value: summary.auditLogs || 0, icon: "fa-wave-square", color: "#3157E8", tint: "#F4F3FF", note: "Recorded admin events" },
    { module: "clients", label: "Total clients", value: modules.clients || 0, icon: "fa-user-tie", color: "#7952E8", tint: "#F4F3FF", note: "Client records" },
    { module: "finance", label: "Recorded income", value: formatCurrency(summary.recordedRevenue), icon: "fa-wallet", color: "#38BDF8", tint: "#F4F3FF", note: "Received income records only" },
    { module: "departments", label: "Departments", value: summary.departments || 0, icon: "fa-building", color: "#3157E8", tint: "#F4F3FF", note: "Teams and assignments" }
  ].filter(item => can(item.module, "view")).slice(0, 4);
  byId("metricGrid").innerHTML = candidates.map(item => `
    <article class="metric-card" style="--metric-color:${item.color};--metric-tint:${item.tint}">
      <div class="metric-top"><span>${esc(item.label)}</span><span class="metric-icon" aria-hidden="true"><i class="fa-solid ${esc(item.icon)}"></i></span></div>
      <div class="metric-value">${esc(item.value)}</div><div class="metric-note">${esc(item.note)}</div>
    </article>`).join("");
}

function renderActivityChart(trend) {
  const countsByDate = new Map((trend || []).map(item => [item.date, Number(item.count) || 0]));
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 13 + index));
    const key = date.toISOString().slice(0, 10);
    return { date, key, count: countsByDate.get(key) || 0 };
  });
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const ceiling = Math.max(4, Math.ceil(Math.max(...days.map(day => day.count)) / 4) * 4);
  const chart = { left: 38, right: 690, top: 12, bottom: 150 };
  const points = days.map((day, index) => ({
    ...day,
    x: chart.left + (index / (days.length - 1)) * (chart.right - chart.left),
    y: chart.bottom - (day.count / ceiling) * (chart.bottom - chart.top)
  }));
  const line = points.map(point => `${point.x},${point.y}`).join(" ");
  const area = `${chart.left},${chart.bottom} ${line} ${chart.right},${chart.bottom}`;
  const grid = Array.from({ length: 5 }, (_, index) => {
    const value = Math.round((ceiling / 4) * (4 - index));
    const y = chart.top + (index / 4) * (chart.bottom - chart.top);
    return `<line x1="${chart.left}" y1="${y}" x2="${chart.right}" y2="${y}" class="chart-grid-line"></line><text x="29" y="${y + 3}" text-anchor="end" class="chart-axis-label">${value}</text>`;
  }).join("");
  const labels = [0, 3, 6, 9, 13].map(index => {
    const point = points[index];
    const label = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(point.date);
    return `<text x="${point.x}" y="174" text-anchor="${index === 0 ? "start" : index === 13 ? "end" : "middle"}" class="chart-axis-label">${label}</text>`;
  }).join("");
  const last = points[points.length - 1];
  byId("activityChartTotal").textContent = `${total.toLocaleString("en-IN")} ${total === 1 ? "event" : "events"}`;
  byId("activityChart").innerHTML = `
    <svg viewBox="0 0 700 190" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="activityAreaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#f01f32" stop-opacity=".28"></stop><stop offset="100%" stop-color="#f01f32" stop-opacity=".02"></stop></linearGradient></defs>
      ${grid}
      <polygon points="${area}" class="chart-area"></polygon>
      <polyline points="${line}" class="chart-line"></polyline>
      <circle cx="${last.x}" cy="${last.y}" r="5" class="chart-last-point"></circle>
      ${labels}
    </svg>`;
}

function renderDashboard(data, firebaseSummary) {
  renderMetrics(data.summary, data.modules, firebaseSummary);
  renderActivityChart(data.activityTrend);
  const activity = data.recentActivity || [];
  byId("recentActivity").innerHTML = activity.length ? activity.map(item => `
    <div class="activity-row"><span class="activity-dot" aria-hidden="true">↗</span>
      <div class="activity-copy"><strong>${esc(item.summary)}</strong><p>${esc(item.actorEmail)} · ${esc(item.module)}</p></div>
      <time class="activity-time" datetime="${esc(item.createdAt)}">${esc(timeAgo(item.createdAt))}</time>
    </div>`).join("") : `<div class="table-empty"><p>${can("activity-logs", "view") ? "No admin activity has been recorded yet." : "Activity visibility is not enabled for your account."}</p></div>`;
  const projects = data.recentProjects || [];
  byId("recentProjects").innerHTML = projects.length ? projects.map(item => `
    <div class="recent-project-row"><span class="activity-dot" aria-hidden="true">▣</span>
      <div class="project-copy"><strong>${esc(item.title)}</strong><p>${esc(item.data?.description || "No project notes")}</p></div>${statusMarkup(item.status)}
    </div>`).join("") : `<div class="table-empty"><p>${can("projects", "view") ? "No project records yet." : "Project visibility is not enabled for your account."}</p></div>`;
  const quick = [
    { id: "website", title: "Website & inquiries", icon: "fa-window-maximize" },
    { id: "pricing", title: "Services, pricing & orders", icon: "fa-tags" },
    { id: "projects", title: "Project records", icon: "fa-folder" },
    { id: "clients", title: "Client records", icon: "fa-user-group" },
    { id: "support", title: "Support tickets", icon: "fa-headset" },
    { id: "activity-logs", title: "Activity logs", icon: "fa-wave-square" }
  ].filter(item => can(item.id, "view"));
  byId("quickAccessGrid").innerHTML = quick.map(module => `
    <button class="quick-link" type="button" data-open-module="${esc(module.id)}"><span class="quick-icon" aria-hidden="true"><i class="fa-solid ${esc(module.icon)}"></i></span><span>${esc(module.title)}</span></button>`).join("");
}

async function loadDashboard() {
  const response = await request("/api/admin/dashboard");
  const notice = byId("firebaseOverviewNotice");
  let firebaseSummary = null;
  notice.hidden = true;
  if (isSuperAdmin()) {
    try {
      const firebaseOverview = await request("/api/admin/firebase/overview");
      firebaseSummary = firebaseOverview.summary;
    } catch (error) {
      notice.textContent = `Firebase workforce metrics could not be loaded. ${error.message}`;
      notice.hidden = false;
    }
  }
  renderDashboard(response, firebaseSummary);
}

function moduleDetails(module) {
  return MODULES.find(item => item.id === module) || FIREBASE_MODULES.find(item => item.id === module);
}

function setActiveNav(module) {
  byId("adminNavigation").querySelectorAll(".nav-link").forEach(button => {
    const active = button.dataset.module === module;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
}

async function openModule(module) {
  if (module === "search") {
    state.module = "search";
    setActiveNav(module);
    byId("dashboardView").hidden = true;
    byId("moduleView").hidden = true;
    byId("searchView").hidden = false;
    byId("breadcrumbTitle").textContent = "Global Search";
    byId("globalSearchInput").focus();
    return;
  }
  if (!moduleDetails(module) || !can(module, "view")) {
    toast("You do not have permission to open this module.", "error");
    return;
  }
  state.module = module;
  setActiveNav(module);
  byId("dashboardView").hidden = module !== "dashboard";
  byId("moduleView").hidden = module === "dashboard";
  byId("searchView").hidden = true;
  byId("breadcrumbTitle").textContent = moduleDetails(module).title;
  window.history.replaceState(null, "", module === "dashboard" ? location.pathname : `#${module}`);
  if (module === "dashboard") return loadDashboard();
  await loadModule(module);
}

function moduleActionButton(label, action, kind = "secondary") {
  return `<button class="button button-${kind}" type="button" data-module-action="${esc(action)}">${esc(label)}</button>`;
}

function renderModuleHeading(module) {
  const details = moduleDetails(module);
  byId("moduleEyebrow").textContent = details.group.toUpperCase();
  byId("moduleTitle").textContent = details.title;
  byId("moduleDescription").textContent = details.description;
  const actions = [];
  const firebaseModule = FIREBASE_MODULES.find(item => item.id === module);
  if (firebaseModule?.createLabel) actions.push(moduleActionButton(firebaseModule.createLabel, "add-firebase-record", "primary"));
  if (module === "data") actions.push(moduleActionButton("Export JSON", "export-json", "primary"));
  if (module === "reports") actions.push(moduleActionButton("Export CSV", "export-csv", "primary"));
  if (module === "users" && isSuperAdmin()) actions.push(moduleActionButton("Add admin", "add-user", "primary"));
  if (!firebaseModule && module !== "activity-logs" && module !== "data" && module !== "users" && module !== "search" && module !== "website" && module !== "pricing" && can(module, "create")) {
    actions.push(moduleActionButton(module === "departments" ? "Add department" : "Add record", "add-record", "primary"));
  }
  if (module === "website") actions.push(moduleActionButton("Refresh", "refresh", "secondary"));
  if (module === "pricing") actions.push(moduleActionButton("Refresh", "refresh", "secondary"));
  byId("moduleActions").innerHTML = actions.join("");
  byId("departmentServiceDirectory").hidden = module !== "departments";
  byId("attendanceDashboard").hidden = module !== "attendance";
  byId("moduleActions").querySelectorAll("[data-module-action]").forEach(button => {
    button.addEventListener("click", () => moduleAction(module, button.dataset.moduleAction));
  });
  byId("websiteEditor").hidden = module !== "website" || !can("website", "edit");
  byId("pricingEditor").hidden = module !== "pricing";
  byId("tableToolbar").hidden = module === "data" || module === "pricing" || module === "attendance";
  byId("tableCard").hidden = module === "pricing" || module === "attendance";
  byId("statusFilterWrap").hidden = !((firebaseModule?.statuses?.length) || ["projects", "clients", "finance", "support", "website", "notifications", "departments", "pricing"].includes(module));
  const statuses = firebaseModule?.statuses || STATUSES[module] || [];
  byId("statusFilter").innerHTML = `<option value="">All statuses</option>${statuses.map(status => `<option value="${esc(status)}">${esc(status.replaceAll("-", " "))}</option>`).join("")}`;
  byId("moduleNotice").hidden = true;
  if (module === "data") {
    byId("moduleNotice").textContent = "JSON export includes only records you can view. Restore/import is not enabled until secure off-site backup, retention, and recovery procedures are configured.";
    byId("moduleNotice").hidden = false;
  }
  if (module === "finance") {
    byId("moduleNotice").textContent = "Amounts are recorded transactions, not verified bank balances. This workspace does not calculate tax or payroll.";
    byId("moduleNotice").hidden = false;
  }
  if (module === "integrations") {
    byId("moduleNotice").textContent = "Never enter API keys, passwords, tokens, or private credentials here. Store integration secrets only in server environment variables or a secrets manager.";
    byId("moduleNotice").hidden = false;
  }
  if (module === "website") {
    byId("moduleNotice").textContent = "Manage the homepage hero and contact submissions here. Services, pricing, quotes and orders are in Services & Pricing; portfolio and member profiles are in Portfolio & Members. Static page copy and FAQs are not CMS-editable yet.";
    byId("moduleNotice").hidden = false;
  }
  if (module === "pricing") {
    byId("moduleNotice").textContent = "Basic prices are the existing approved starting prices. Standard, Premium, and add-on amounts remain unpublished until you explicitly set a price and approve it.";
    byId("moduleNotice").hidden = false;
  }
}

async function loadModule(module) {
  renderModuleHeading(module);
  if (module === "pricing") {
    byId("moduleNotice").textContent = "Service pricing requests and Project Planner estimates are listed below. Website contact messages also appear here when you have Website & Content view permission.";
  }
  if (module === "departments") renderDepartmentServicesMessage("Loading service assignments…");
  if (module === "attendance") byId("attendanceFeedback").hidden = true;
  byId("recordSearch").value = "";
  byId("statusFilter").value = "";
  byId("tableEmpty").hidden = true;
  byId("tableLoading").hidden = false;
  byId("recordsHead").innerHTML = "";
  byId("recordsBody").innerHTML = "";
  if (module === "pricing") {
    try {
      const [catalog, requests, orders] = await Promise.all([
        request("/api/admin/pricing"),
        request("/api/admin/pricing/requests"),
        request("/api/admin/orders")
      ]);
      setPricingDraft({ services: catalog.services });
      renderPricingIconServices(catalog.services);
      renderPricingRequests(requests.requests);
      renderPricingContactInquiries(requests.contactInquiries, requests.contactInquiriesAvailable);
      renderPricingOrders(orders.orders);
    } catch (error) {
      toast(error.message, "error");
      byId("pricingRequestsEmpty").textContent = "Pricing management could not be loaded. Check the server connection and your access.";
      byId("pricingRequestsEmpty").hidden = false;
      byId("pricingContactInquiriesEmpty").textContent = "Website contact inquiries could not be loaded. Check the server connection and your pricing permission.";
      byId("pricingContactInquiriesEmpty").hidden = false;
      byId("pricingOrdersEmpty").textContent = "Client orders could not be loaded. Check the server connection and your pricing permission.";
      byId("pricingOrdersEmpty").hidden = false;
    } finally {
      byId("tableLoading").hidden = true;
    }
    return;
  }
  if (module === "data") {
    byId("tableLoading").hidden = true;
    byId("tableEmpty").hidden = false;
    byId("tableEmpty").innerHTML = `<span class="empty-mark" aria-hidden="true">▧</span><h3>Data safeguards</h3><p>Export accessible records to JSON. Restore and scheduled backup remain disabled until a protected backup store and recovery policy are configured.</p>`;
    return;
  }

  try {
    if (module === "users") {
      const { users } = await request("/api/admin/users");
      state.users = users;
      renderUsers(users);
    } else if (module === "activity-logs") {
      const { logs } = await request("/api/admin/activity");
      renderActivityTable(logs);
    } else if (module === "departments") {
      const [departmentResult, catalogResult] = await Promise.allSettled([
        request("/api/admin/records/departments"),
        can("pricing", "view") ? loadDepartmentCatalog() : Promise.resolve(null)
      ]);
      const recordsAvailable = departmentResult.status === "fulfilled";
      const departmentRecords = recordsAvailable ? departmentResult.value.records : [];
      state.records = departmentRecords;
      if (catalogResult.status === "fulfilled" && catalogResult.value) {
        renderDepartmentServices(catalogResult.value.services, departmentRecords, recordsAvailable);
      } else if (!can("pricing", "view")) {
        renderDepartmentServicesMessage("You need Services & Pricing view access to see service assignments.", true);
      } else {
        renderDepartmentServicesMessage(`Service assignments could not be loaded. ${catalogResult.reason.message}`, true);
      }
      if (recordsAvailable) {
        renderRecords(module, departmentRecords);
      } else {
        byId("tableEmpty").hidden = false;
        byId("tableEmpty").innerHTML = `<span class="empty-mark" aria-hidden="true">!</span><h3>Department records could not be loaded</h3><p>${esc(departmentResult.reason.message)}</p>`;
      }
    } else if (module === "attendance") {
      const [attendanceResult, staffResult] = await Promise.all([
        request("/api/admin/firebase/attendance"),
        request("/api/admin/firebase/staff")
      ]);
      state.attendanceRecords = attendanceResult.records;
      state.attendanceStaff = staffResult.records;
      renderAttendanceDashboard();
    } else if (isFirebaseModule(module)) {
      const configuration = FIREBASE_MODULES.find(item => item.id === module);
      const query = new URLSearchParams();
      const term = byId("recordSearch").value.trim();
      const status = byId("statusFilter").value;
      if (term) query.set("q", term);
      if (status) query.set("status", status);
      const { records } = await request(`/api/admin/firebase/${encodeURIComponent(configuration.api)}${query.size ? `?${query}` : ""}`);
      state.firebaseRecords = records;
      renderFirebaseRecords(configuration, records);
    } else {
      const query = new URLSearchParams();
      const term = byId("recordSearch").value.trim();
      const status = byId("statusFilter").value;
      if (term) query.set("q", term);
      if (status) query.set("status", status);
      const { records } = await request(`/api/admin/records/${encodeURIComponent(module)}${query.size ? `?${query}` : ""}`);
      state.records = records;
      renderRecords(module, records);
      if (module === "website") loadHomepageEditor(records);
    }
    byId("tableLoading").hidden = true;
  } catch (error) {
    byId("tableLoading").hidden = true;
    if (module === "departments") {
      renderDepartmentServicesMessage(`Department data could not be loaded. ${error.message}`, true);
    } else if (module === "attendance") {
      byId("attendanceFeedback").textContent = `Attendance data could not be loaded. ${error.message}`;
      byId("attendanceFeedback").hidden = false;
    } else {
      byId("tableEmpty").hidden = false;
      byId("tableEmpty").innerHTML = `<h3>Could not load this module</h3><p>${esc(error.message)}</p>`;
    }
    if (error.status === 401) return showAuthGate("Your session has ended. Please sign in again.");
    throw error;
  }
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function attendanceDateKey(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  let date = value;
  if (value && typeof value.toDate === "function") date = value.toDate();
  else if (value && typeof value === "object" && Number.isFinite(value.seconds)) date = new Date(value.seconds * 1000);
  else if (!(value instanceof Date)) date = new Date(value);
  return date instanceof Date && !Number.isNaN(date.getTime()) ? localDateKey(date) : "";
}

function attendanceStatus(record) {
  const status = String(record.status || "").toLowerCase();
  if (record.late === true || status.includes("late")) return "Late";
  if (status === "absent" || status === "no_show" || status === "no-show") return "Absent";
  return record.clockIn ? "Present" : "Not checked in";
}

function attendanceRow(record, staffByEmail) {
  const email = String(record.email || "").trim();
  const staff = staffByEmail.get(email.toLowerCase());
  const date = attendanceDateKey(record.date);
  const clockIn = record.clockIn || record.checkIn || "";
  const clockOut = record.clockOut || record.checkOut || "";
  const rawStatus = { ...record, clockIn };
  return {
    id: record.id || `${email}-${date}`,
    name: record.name || record.employeeName || staff?.name || email || "Unknown member",
    email,
    department: record.department || staff?.department || "Unassigned",
    date,
    status: attendanceStatus(rawStatus),
    clockIn,
    clockOut,
    hours: attendanceHours(clockIn, clockOut),
    record
  };
}

function attendanceHours(clockIn, clockOut) {
  if (!clockIn || !clockOut) return clockIn ? "In progress" : "—";
  const start = new Date(clockIn).getTime();
  const end = new Date(clockOut).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "—";
  const minutes = Math.round((end - start) / 60000);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function formatAttendanceTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function formatAttendanceDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function renderAttendanceDashboard() {
  const rangeDays = Number(byId("attendanceRange").value) || 30;
  const today = localDateKey(new Date());
  const rangeStart = new Date();
  rangeStart.setHours(0, 0, 0, 0);
  rangeStart.setDate(rangeStart.getDate() - rangeDays + 1);
  const startKey = localDateKey(rangeStart);
  const staffByEmail = new Map(state.attendanceStaff.map(staff => [String(staff.email || "").toLowerCase(), staff]));
  const activeStaff = state.attendanceStaff.filter(staff => staff.active !== false && staff.active !== "false");
  const rowsByKey = new Map();

  state.attendanceRecords.forEach(record => {
    const row = attendanceRow(record, staffByEmail);
    if (!row.date || row.date < startKey || row.date > today) return;
    rowsByKey.set(`${row.email.toLowerCase()}|${row.date}|${row.id}`, row);
  });

  const periodRows = [...rowsByKey.values()];

  const departmentFilter = byId("attendanceDepartmentFilter");
  const selectedDepartment = departmentFilter.value || "all";
  const departments = [...new Set([
    ...state.attendanceStaff.map(staff => staff.department),
    ...periodRows.map(row => row.department)
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  departmentFilter.innerHTML = `<option value="all">All departments</option>${departments.map(department => `<option value="${esc(department)}">${esc(department)}</option>`).join("")}`;
  departmentFilter.value = departments.includes(selectedDepartment) ? selectedDepartment : "all";

  const activeEmails = new Set(activeStaff.map(staff => String(staff.email || "").toLowerCase()).filter(Boolean));
  const presentToday = new Set(periodRows
    .filter(row => row.date === today && row.clockIn && (!activeEmails.size || activeEmails.has(row.email.toLowerCase())))
    .map(row => row.email.toLowerCase() || row.id));
  const lateToday = new Set(periodRows
    .filter(row => row.date === today && row.status === "Late")
    .map(row => row.email.toLowerCase() || row.id));
  const notCheckedIn = Math.max(0, activeStaff.length - presentToday.size);
  byId("attendanceMetrics").innerHTML = [
    attendanceMetric("fa-users", "Active team members", activeStaff.length, "From the staff directory", "violet"),
    attendanceMetric("fa-user-check", "Checked in today", presentToday.size, "Unique staff with a recorded check-in", "blue"),
    attendanceMetric("fa-user-clock", "Not checked in", notCheckedIn, "No check-in record today; not an absence label", "amber"),
    attendanceMetric("fa-clock", "Late flags today", lateToday.size, "Only explicitly marked late records", "rose")
  ].join("");

  const recordedRows = periodRows.filter(row => row.clockIn);
  renderAttendanceChart(recordedRows, rangeDays, activeStaff.length);
  renderAttendancePerformers(recordedRows, staffByEmail);
  renderAttendanceTable(periodRows);
}

function attendanceMetric(icon, label, value, note, tone) {
  return `<article class="attendance-metric-card tone-${tone}"><div class="attendance-metric-head"><span>${esc(label)}</span><span class="attendance-metric-icon" aria-hidden="true"><i class="fa-solid ${icon}"></i></span></div><strong>${esc(value)}</strong><small>${esc(note)}</small></article>`;
}

function renderAttendanceChart(rows, rangeDays, activeCount) {
  const bucketCount = Math.min(rangeDays, 30);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const series = [];
  for (let index = 0; index < bucketCount; index += 1) {
    const fromOffset = Math.floor(index * rangeDays / bucketCount);
    const toOffset = Math.max(fromOffset, Math.floor((index + 1) * rangeDays / bucketCount) - 1);
    const from = new Date(today);
    from.setDate(today.getDate() - rangeDays + 1 + fromOffset);
    const to = new Date(today);
    to.setDate(today.getDate() - rangeDays + 1 + toOffset);
    const fromKey = localDateKey(from);
    const toKey = localDateKey(to);
    const checkIns = new Set(rows.filter(row => row.date >= fromKey && row.date <= toKey).map(row => row.email.toLowerCase() || row.id));
    const labelDate = from;
    series.push({
      date: fromKey,
      label: new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(labelDate),
      value: activeCount ? Math.round(checkIns.size / activeCount * 100) : 0,
      count: checkIns.size
    });
  }

  const width = 720;
  const height = 190;
  const left = 40;
  const right = 704;
  const top = 14;
  const bottom = 145;
  const points = series.map((item, index) => {
    const x = left + (series.length === 1 ? 0 : index * (right - left) / (series.length - 1));
    const y = bottom - item.value / 100 * (bottom - top);
    return { ...item, x, y };
  });
  const line = points.map(point => `${point.x},${point.y}`).join(" ");
  const area = `${left},${bottom} ${line} ${right},${bottom}`;
  const grid = [0, 25, 50, 75, 100].map(value => {
    const y = bottom - value / 100 * (bottom - top);
    return `<g><line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="attendance-chart-grid"/><text x="30" y="${y + 3}" text-anchor="end" class="attendance-chart-axis">${value}%</text></g>`;
  }).join("");
  const labelIndexes = [...new Set([0, Math.floor((points.length - 1) / 3), Math.floor((points.length - 1) * 2 / 3), points.length - 1])];
  const labels = labelIndexes.map(index => {
    const point = points[index];
    return `<text x="${point.x}" y="174" text-anchor="middle" class="attendance-chart-axis">${esc(point.label)}</text>`;
  }).join("");
  byId("attendanceChart").innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Recorded check-ins as a percentage of active staff over the last ${rangeDays} days"><defs><linearGradient id="attendance-chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#38BDF8" stop-opacity=".3"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></linearGradient></defs>${grid}<polygon points="${area}" class="attendance-chart-area"/><polyline points="${line}" class="attendance-chart-line"/>${points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="3" class="attendance-chart-point"><title>${esc(point.label)}: ${point.count} check-ins (${point.value}%)</title></circle>`).join("")}${labels}</svg><div class="attendance-chart-footnote">Trend uses check-in records currently available to this report.</div>`;
  const uniqueCheckIns = new Set(rows.map(row => `${row.email.toLowerCase()}|${row.date}`));
  byId("attendanceChartTotal").textContent = `${uniqueCheckIns.size} check-in days`;
}

function renderAttendancePerformers(rows, staffByEmail) {
  const scores = new Map();
  rows.forEach(row => {
    const key = row.email.toLowerCase() || row.name;
    if (!scores.has(key)) scores.set(key, { email: row.email.toLowerCase(), name: row.name, department: row.department, dates: new Set() });
    scores.get(key).dates.add(row.date);
  });
  const top = [...scores.values()].sort((a, b) => b.dates.size - a.dates.size || a.name.localeCompare(b.name)).slice(0, 4);
  if (!top.length) {
    byId("attendancePerformers").innerHTML = `<div class="attendance-performer-empty"><i class="fa-solid fa-chart-simple" aria-hidden="true"></i><p>No check-ins recorded in this period.</p></div>`;
    return;
  }
  byId("attendancePerformers").innerHTML = top.map(performer => {
    const staff = staffByEmail.get(performer.email);
    const initial = performer.name.trim().charAt(0).toUpperCase() || "?";
    return `<article class="attendance-performer"><span class="attendance-performer-avatar">${esc(initial)}</span><div class="attendance-performer-copy"><strong>${esc(performer.name)}</strong><small>${esc(staff?.designation || performer.department || "Staff member")}</small></div><span class="attendance-performer-score"><strong>${performer.dates.size}</strong><small>days</small></span></article>`;
  }).join("");
}

function renderAttendanceTable(rows) {
  const department = byId("attendanceDepartmentFilter").value;
  const status = byId("attendanceStatusFilter").value;
  const statusKey = value => value === "Not checked in" ? "not-checked-in" : value.toLowerCase();
  const visibleRows = rows
    .filter(row => department === "all" || row.department === department)
    .filter(row => status === "all" || statusKey(row.status) === status)
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  state.attendanceVisibleRows = visibleRows;
  byId("attendanceTableSummary").textContent = `${visibleRows.length} attendance records in this period.`;
  byId("attendanceEmpty").hidden = visibleRows.length > 0;
  byId("attendanceTableScroll").hidden = visibleRows.length === 0;
  byId("attendanceTableBody").innerHTML = visibleRows.map((row, index) => {
    const statusClass = statusKey(row.status);
    return `<tr><td data-label="#">${index + 1}</td><td data-label="Employee"><strong class="attendance-employee-name">${esc(row.name)}</strong><small class="attendance-employee-email">${esc(row.email || "Email unavailable")}</small></td><td data-label="Department">${esc(row.department)}</td><td data-label="Date">${esc(formatAttendanceDate(row.date))}</td><td data-label="Status"><span class="attendance-status ${esc(statusClass)}">${esc(row.status)}</span></td><td data-label="Check in">${esc(formatAttendanceTime(row.clockIn))}</td><td data-label="Check out">${esc(formatAttendanceTime(row.clockOut))}</td><td data-label="Hours">${esc(row.hours)}</td><td data-label="Actions"><button class="row-action attendance-view-button" type="button" data-attendance-view="${index}" aria-label="View attendance details for ${esc(row.name)}">View</button></td></tr>`;
  }).join("");
}

function openAttendanceDetails(row) {
  if (!row) return;
  const details = [
    ["Employee", row.name],
    ["Email", row.email || "Unavailable"],
    ["Department", row.department],
    ["Date", formatAttendanceDate(row.date)],
    ["Status", row.status],
    ["Check in", formatAttendanceTime(row.clockIn)],
    ["Check out", formatAttendanceTime(row.clockOut)],
    ["Recorded hours", row.hours]
  ];
  byId("attendanceDetailList").innerHTML = details.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("");
  byId("attendanceDetailDialog").showModal();
}

function exportAttendanceReport() {
  const headers = ["Employee", "Email", "Department", "Date", "Status", "Check in", "Check out", "Hours"];
  const csvCell = value => {
    const text = String(value ?? "");
    const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
    return `"${safeText.replaceAll('"', '""')}"`;
  };
  const rows = state.attendanceVisibleRows.map(row => [
    row.name, row.email, row.department, row.date, row.status,
    formatAttendanceTime(row.clockIn), formatAttendanceTime(row.clockOut), row.hours
  ]);
  const csv = [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
  downloadFile(`jexolyt-attendance-${localDateKey(new Date())}.csv`, `\uFEFF${csv}`, "text/csv;charset=utf-8");
  toast(`${rows.length} attendance entries exported.`);
}

function renderPricingRequests(requests) {
  const container = byId("pricingRequests");
  container.replaceChildren();
  byId("pricingRequestsEmpty").hidden = requests.length > 0;
  requests.forEach(item => {
    const data = item.data || {};
    const card = document.createElement("article");
    card.className = "pricing-request-card";
    const heading = document.createElement("div");
    heading.className = "pricing-request-heading";
    const title = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = item.title;
    const contact = document.createElement("p");
    contact.textContent = `${data.email || ""} · ${data.phone || ""}`;
    title.append(name, contact);
    const status = document.createElement("span");
    status.className = "pricing-request-status";
    status.textContent = item.status;
    heading.append(title, status);
    card.append(heading);

    const details = document.createElement("dl");
    details.className = "pricing-request-details";
    const fields = [
      ["Service", `${data.serviceName || "—"} · ${data.packageName || "Custom"}`],
      ["Department", (data.departmentNames || []).join(", ") || data.departmentName || "Unassigned"],
      ["Source", data.sourceLabel || "Service pricing"],
      ["Options", [
        ...(data.selectedFeatures || []).map(feature => feature.name),
        ...(data.additionalServices || []).map(service => service.name)
      ].join(", ") || "No additional options"],
      ["Estimate", `One-time ₹${Number(data.estimatedOneTimeTotal || 0).toLocaleString("en-IN")} · Monthly ₹${Number(data.estimatedMonthlyTotal || 0).toLocaleString("en-IN")}`],
      ["Delivery", data.deliveryPreference || "—"],
      ["Requirements", data.requirements || "No additional requirements"],
      ["Received", formatDate(item.createdAt)]
    ];
    fields.forEach(([label, value]) => {
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = value;
      details.append(term, description);
    });
    card.append(details);
    const actions = document.createElement("div");
    actions.className = "pricing-request-actions";
    [
      ["in-review", "Mark in review"],
      ["approved", "Approve"],
      ["rejected", "Reject"],
      ["quoted", "Send final quotation"]
    ].forEach(([statusValue, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `button ${statusValue === "rejected" ? "button-secondary" : "button-primary"}`;
      button.textContent = label;
      button.dataset.requestStatus = statusValue;
      button.dataset.requestId = item.id;
      actions.append(button);
    });
    card.append(actions);
    appendInquiryConversation(card, item, "pricing");
    container.append(card);
  });
}

function appendInquiryConversation(card, item, module) {
  const data = item.data || {};
  const replies = Array.isArray(data.replies) ? data.replies : [];
  const conversation = document.createElement("section");
  conversation.className = "inquiry-conversation";
  conversation.setAttribute("aria-label", "Client reply conversation");
  if (replies.length) {
    const history = document.createElement("div");
    history.className = "inquiry-replies";
    replies.forEach(reply => {
      const entry = document.createElement("article");
      entry.className = "inquiry-reply";
      const heading = document.createElement("div");
      heading.className = "inquiry-reply-heading";
      const sender = document.createElement("strong");
      sender.textContent = `${reply.senderName || "JEXOLYT staff"} · ${String(reply.senderRole || "staff").replaceAll("_", " ")}`;
      const sentAt = document.createElement("time");
      sentAt.textContent = formatDate(reply.sentAt);
      heading.append(sender, sentAt);
      const message = document.createElement("p");
      message.className = "inquiry-reply-message";
      message.textContent = reply.message || "";
      entry.append(heading, message);
      history.append(entry);
    });
    conversation.append(history);

    if (whatsappNumber) {
      const serviceName = data.serviceName || data.service || "your JEXOLYT inquiry";
      const whatsapp = document.createElement("a");
      whatsapp.className = "whatsapp-handoff";
      whatsapp.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hi, I would like to continue chatting about ${serviceName}.`)}`;
      whatsapp.target = "_blank";
      whatsapp.rel = "noopener noreferrer";
      const icon = document.createElement("i");
      icon.className = "fa-brands fa-whatsapp";
      icon.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = `${formattedWhatsappNumber} · Go to WhatsApp for more chat`;
      whatsapp.append(icon, label);
      conversation.append(whatsapp);
    }
  } else {
    const noReplies = document.createElement("p");
    noReplies.className = "inquiry-no-replies";
    noReplies.textContent = "No reply sent yet.";
    conversation.append(noReplies);
  }

  if (can(module, "edit")) {
    const form = document.createElement("form");
    form.className = "inquiry-reply-form";
    form.dataset.module = module;
    form.dataset.id = String(item.id);
    const label = document.createElement("label");
    const fieldId = `inquiry-reply-${module}-${String(item.id)}`;
    label.htmlFor = fieldId;
    label.textContent = "Reply to client";
    const textarea = document.createElement("textarea");
    textarea.id = fieldId;
    textarea.name = "message";
    textarea.maxLength = 5000;
    textarea.required = true;
    textarea.rows = 3;
    textarea.placeholder = "Write an email reply...";
    const button = document.createElement("button");
    button.className = "button button-primary";
    button.type = "submit";
    button.textContent = "Send reply by email";
    form.append(label, textarea, button);
    conversation.append(form);
  } else {
    const permissionNote = document.createElement("p");
    permissionNote.className = "editor-help";
    permissionNote.textContent = "Your permissions do not allow replies to this inquiry.";
    conversation.append(permissionNote);
  }
  card.append(conversation);
}

async function sendInquiryReply(form) {
  const message = form.elements.message.value.trim();
  if (!message || message.length > 5000) return toast("Enter a reply of up to 5,000 characters.", "error");
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const result = await request(`/api/admin/inquiries/${encodeURIComponent(form.dataset.module)}/${encodeURIComponent(form.dataset.id)}/replies`, {
      method: "POST",
      body: JSON.stringify({ message })
    });
    toast(result.message);
    await loadModule("pricing");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}

function renderPricingContactInquiries(inquiries, available) {
  const container = byId("pricingContactInquiries");
  container.replaceChildren();
  if (!available) {
    byId("pricingContactInquiriesEmpty").textContent = "Website & Content view permission is required to see contact-form inquiries here.";
    byId("pricingContactInquiriesEmpty").hidden = false;
    return;
  }
  byId("pricingContactInquiriesEmpty").textContent = "No website contact inquiries yet.";
  byId("pricingContactInquiriesEmpty").hidden = inquiries.length > 0;
  inquiries.forEach(item => {
    const data = item.data || {};
    const card = document.createElement("article");
    card.className = "pricing-request-card";
    const heading = document.createElement("div");
    heading.className = "pricing-request-heading";
    const identity = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = item.title || data.name || "Website inquiry";
    const contact = document.createElement("p");
    contact.textContent = data.email || "";
    identity.append(name, contact);
    const status = document.createElement("span");
    status.className = "pricing-request-status";
    status.textContent = item.status || "new";
    heading.append(identity, status);
    card.append(heading);

    const details = document.createElement("dl");
    details.className = "pricing-request-details";
    [
      ["Service", data.service || "—"],
      ["Department", data.departmentNames?.join(", ") || data.departmentName || "Unassigned"],
      ["Budget", data.budget || "Not specified"],
      ["Message", data.message || "No message"],
      ["Received", formatDate(item.createdAt)]
    ].forEach(([label, value]) => {
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = value;
      details.append(term, description);
    });
    card.append(details);
    appendInquiryConversation(card, item, "website");
    container.append(card);
  });
}

function renderPricingOrders(orders) {
  const container = byId("pricingOrders");
  container.replaceChildren();
  byId("pricingOrdersEmpty").hidden = orders.length > 0;
  orders.forEach(order => {
    const card = document.createElement("article");
    card.className = "pricing-request-card";
    const heading = document.createElement("div");
    heading.className = "pricing-request-heading";
    const identity = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = `${order.serviceName} · ${order.packageName}`;
    const contact = document.createElement("p");
    contact.textContent = `${order.orderId} · ${order.clientName} · ${order.clientEmail}`;
    identity.append(name, contact);
    const status = document.createElement("span");
    status.className = "pricing-request-status";
    status.textContent = order.status.replaceAll("-", " ");
    heading.append(identity, status);
    card.append(heading);

    const details = document.createElement("dl");
    details.className = "pricing-request-details";
    [
      ["Client", `${order.clientName} · ${order.clientPhone}`],
      ["Estimate", `One-time ₹${Number(order.estimate?.oneTimeTotal || 0).toLocaleString("en-IN")} · Monthly ₹${Number(order.estimate?.monthlyTotal || 0).toLocaleString("en-IN")}`],
      ["Requirements", order.requirements || "No additional requirements"],
      ["Received", formatDate(order.createdAt)],
      ...(order.quotation?.issuedAt ? [
        ["Current quotation", `v${order.quotation.version} · One-time ₹${Number(order.quotation.oneTimeTotal).toLocaleString("en-IN")} · Monthly ₹${Number(order.quotation.monthlyTotal).toLocaleString("en-IN")}`],
        ["Quotation scope", order.quotation.scope]
      ] : [])
    ].forEach(([label, value]) => {
      const term = document.createElement("dt");
      term.textContent = label;
      const description = document.createElement("dd");
      description.textContent = value;
      details.append(term, description);
    });
    card.append(details);
    if (["submitted", "quoted"].includes(order.status)) {
      const button = document.createElement("button");
      button.className = "button button-primary";
      button.type = "button";
      button.textContent = order.status === "quoted" ? "Revise quotation" : "Issue quotation";
      button.dataset.orderQuote = order.orderId;
      button.dataset.order = JSON.stringify(order);
      card.append(button);
    }
    container.append(card);
  });
}

function openOrderQuotation(button) {
  const order = JSON.parse(button.dataset.order);
  byId("orderQuotationId").value = order.orderId;
  byId("orderQuotationClient").textContent = `${order.clientEmail} · ${order.serviceName} / ${order.packageName} · quotation revision ${Number(order.quotation?.version || 0) + 1}`;
  byId("orderQuotationOneTime").value = order.quotation?.oneTimeTotal ?? order.estimate?.oneTimeTotal ?? 0;
  byId("orderQuotationMonthly").value = order.quotation?.monthlyTotal ?? order.estimate?.monthlyTotal ?? 0;
  byId("orderQuotationDays").value = order.quotation?.deliveryDays ?? "";
  byId("orderQuotationRevisions").value = order.quotation?.revisions ?? "";
  byId("orderQuotationSupport").value = order.quotation?.support ?? "";
  byId("orderQuotationScope").value = order.quotation?.scope ?? order.requirements ?? "";
  byId("orderQuotationTerms").value = order.quotation?.paymentTerms ?? "";
  byId("orderQuotationError").hidden = true;
  byId("orderQuotationDialog").showModal();
}

async function saveOrderQuotation(event) {
  event.preventDefault();
  const error = byId("orderQuotationError");
  error.hidden = true;
  const button = byId("orderQuotationForm").querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const result = await request(`/api/admin/orders/${encodeURIComponent(byId("orderQuotationId").value)}/quotation`, {
      method: "PUT",
      body: JSON.stringify({
        oneTimeTotal: Number(byId("orderQuotationOneTime").value),
        monthlyTotal: Number(byId("orderQuotationMonthly").value),
        deliveryDays: Number(byId("orderQuotationDays").value),
        revisions: byId("orderQuotationRevisions").value.trim(),
        support: byId("orderQuotationSupport").value.trim(),
        scope: byId("orderQuotationScope").value.trim(),
        paymentTerms: byId("orderQuotationTerms").value.trim()
      })
    });
    byId("orderQuotationDialog").close();
    toast(`Quotation v${result.order.quotation.version} issued. The client can review it in their account.`);
    await loadModule("pricing");
  } catch (requestError) {
    showError(error, requestError.message);
  } finally {
    button.disabled = false;
  }
}

function renderPricingIconServices(services) {
  const select = byId("pricingIconService");
  const previous = select.value;
  select.replaceChildren();
  services.forEach(service => {
    const option = document.createElement("option");
    option.value = service.id;
    option.textContent = `${service.name}${service.enabled ? "" : " (disabled)"}`;
    select.append(option);
  });
  if (services.some(service => service.id === previous)) select.value = previous;
}

function setPricingDraft(catalog) {
  state.pricingCatalog = catalog;
  byId("pricingCatalog").value = JSON.stringify(catalog, null, 2);
  renderPricingServices(catalog.services);
}

function renderPricingServices(services) {
  const container = byId("pricingServicesList");
  container.replaceChildren();
  services.forEach(service => {
    const card = document.createElement("article");
    card.className = "pricing-service-card";
    const details = document.createElement("div");
    details.className = "pricing-service-card-details";
    const identity = document.createElement("div");
    identity.className = "pricing-service-card-identity";
    const icon = document.createElement("span");
    icon.className = "pricing-service-card-icon";
    if (service.iconUrl) {
      const image = document.createElement("img");
      image.src = service.iconUrl;
      image.alt = "";
      icon.append(image);
    } else {
      icon.textContent = service.icon;
    }
    const copy = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = service.name;
    const category = document.createElement("p");
    const department = SERVICE_DEPARTMENTS.find(item => item.id === service.department)?.title || "Needs assignment";
    category.textContent = `${department} · ${service.category} · ${service.billing === "monthly" ? "Monthly" : "One-time"} · ₹${Number(service.price).toLocaleString("en-IN")} starting`;
    copy.append(name, category);
    identity.append(icon, copy);
    const status = document.createElement("span");
    status.className = `pricing-request-status${service.enabled ? "" : " pricing-service-disabled"}`;
    status.textContent = service.enabled ? "Public" : "Disabled";
    details.append(identity, status);
    card.append(details);
    const actions = document.createElement("div");
    actions.className = "pricing-service-card-actions";
    [
      ["edit", "Edit"],
      ["toggle", service.enabled ? "Disable" : "Enable"],
      ["remove", "Delete"]
    ].forEach(([action, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `button ${action === "remove" ? "button-secondary" : "button-primary"}`;
      button.textContent = label;
      button.dataset.pricingServiceAction = action;
      button.dataset.serviceId = service.id;
      actions.append(button);
    });
    card.append(actions);
    container.append(card);
  });
  if (!services.length) {
    const empty = document.createElement("p");
    empty.className = "pricing-requests-empty";
    empty.textContent = "No services in the catalog. Add a service to begin.";
    container.append(empty);
  }
}

function openPricingServiceDialog(serviceId) {
  let catalog;
  try {
    catalog = JSON.parse(byId("pricingCatalog").value);
  } catch {
    return toast("Fix the pricing JSON before editing a service.", "error");
  }
  const service = catalog.services.find(item => item.id === serviceId);
  if (!service) return toast("Service not found in the current pricing draft.", "error");
  if (!service.packages || ["basic", "standard", "premium"].some(id => !service.packages[id]) ||
      !Array.isArray(service.addons) || !Array.isArray(service.benefits) ||
      !Array.isArray(service.deliverables) || !Array.isArray(service.technologies)) {
    return toast("This service is incomplete. Correct its catalog JSON before opening the visual editor.", "error");
  }
  byId("pricingServiceId").value = service.id;
  byId("pricingServiceName").value = service.name;
  byId("pricingServiceCategory").value = service.category;
  byId("pricingServiceDepartment").value = service.department || "";
  byId("pricingServiceIcon").value = service.icon;
  byId("pricingServiceBilling").value = service.billing;
  byId("pricingServicePrice").value = service.price;
  byId("pricingServiceMinimum").value = service.minimumPrice;
  byId("pricingServiceMaximum").value = service.maximumPrice ?? "";
  byId("pricingServiceEnabled").checked = service.enabled;
  byId("pricingServiceDescription").value = service.description;
  byId("pricingServiceOverview").value = service.overview;
  byId("pricingServiceBenefits").value = service.benefits.join("\n");
  byId("pricingServiceDeliverables").value = service.deliverables.join("\n");
  byId("pricingServiceTechnologies").value = service.technologies.join("\n");
  byId("pricingServiceAddons").value = JSON.stringify(service.addons, null, 2);
  byId("pricingServiceError").hidden = true;
  byId("pricingPackageEditor").innerHTML = ["basic", "standard", "premium"].map(id => {
    const tier = service.packages[id];
    const approvedControl = id === "basic"
      ? '<small class="editor-help">Basic always uses the approved service starting price.</small>'
      : `<label class="publish-toggle"><input id="pricingPackage-${id}-approved" type="checkbox" ${tier.approved ? "checked" : ""}><span>Approve this package price for public display</span></label>`;
    const priceControl = id === "basic" ? "" :
      `<div><label class="field-label" for="pricingPackage-${id}-price">Package price (INR)</label><input class="form-control" id="pricingPackage-${id}-price" type="number" min="0" max="10000000" step="1" value="${esc(tier.price ?? "")}"></div>`;
    const annualPriceControl = `<div class="pricing-annual-price-field" ${service.billing === "monthly" ? "" : "hidden"}>
      <label class="field-label" for="pricingPackage-${id}-annual-price">Annual price (INR, optional)</label>
      <input class="form-control" id="pricingPackage-${id}-annual-price" type="number" min="0" max="10000000" step="1" value="${esc(tier.annualPrice ?? "")}" ${service.billing === "monthly" ? "" : "disabled"}>
    </div>`;
    return `<fieldset class="pricing-tier-editor"><legend>${esc(tier.name)}</legend>
      <label class="field-label" for="pricingPackage-${id}-name">Package name</label><input class="form-control" id="pricingPackage-${id}-name" value="${esc(tier.name)}" required maxlength="40">
      ${priceControl}${annualPriceControl}
      <label class="field-label" for="pricingPackage-${id}-features">Included features (one per line)</label><textarea class="form-control" id="pricingPackage-${id}-features" rows="4" required>${esc(tier.features.join("\n"))}</textarea>
      <div class="form-row"><div><label class="field-label" for="pricingPackage-${id}-revisions">Revisions</label><input class="form-control" id="pricingPackage-${id}-revisions" value="${esc(tier.revisions)}" required maxlength="100"></div><div><label class="field-label" for="pricingPackage-${id}-delivery">Delivery time</label><input class="form-control" id="pricingPackage-${id}-delivery" value="${esc(tier.deliveryTime)}" required maxlength="150"></div></div>
      <label class="field-label" for="pricingPackage-${id}-support">Support duration</label><input class="form-control" id="pricingPackage-${id}-support" value="${esc(tier.support)}" required maxlength="150">
      <label class="field-label" for="pricingPackage-${id}-limitations">Limitations (one per line)</label><textarea class="form-control" id="pricingPackage-${id}-limitations" rows="2" required>${esc(tier.limitations.join("\n"))}</textarea>
      ${approvedControl}</fieldset>`;
  }).join("");
  byId("pricingServiceDialog").showModal();
  byId("pricingServiceName").focus();
}

function savePricingService(event) {
  event.preventDefault();
  const error = byId("pricingServiceError");
  error.hidden = true;
  let catalog;
  try {
    catalog = JSON.parse(byId("pricingCatalog").value);
  } catch {
    return showError(error, "Fix the pricing JSON before saving this service.");
  }
  const service = catalog.services.find(item => item.id === byId("pricingServiceId").value);
  if (!service) return showError(error, "This service is no longer in the pricing catalog.");
  const lines = id => byId(id).value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const price = Number(byId("pricingServicePrice").value);
  const minimumPrice = Number(byId("pricingServiceMinimum").value);
  const maximumText = byId("pricingServiceMaximum").value.trim();
  const maximumPrice = maximumText ? Number(maximumText) : null;
  if (!Number.isSafeInteger(price) || price < 1 ||
      !Number.isSafeInteger(minimumPrice) || minimumPrice < 0 || minimumPrice > price ||
      maximumPrice !== null && (!Number.isSafeInteger(maximumPrice) || maximumPrice < price || maximumPrice > 10_000_000)) {
    return showError(error, "Enter valid prices. The minimum cannot exceed the starting price, and the maximum cannot be lower than it.");
  }
  if (!byId("pricingServiceName").value.trim() ||
      !byId("pricingServiceCategory").value.trim() ||
      !byId("pricingServiceDepartment").value ||
      !byId("pricingServiceIcon").value.trim() ||
      !byId("pricingServiceDescription").value.trim() ||
      !byId("pricingServiceOverview").value.trim() ||
      !lines("pricingServiceBenefits").length ||
      !lines("pricingServiceDeliverables").length) {
    return showError(error, "Complete the service name, category, icon, descriptions, benefits, and deliverables.");
  }
  service.name = byId("pricingServiceName").value.trim();
  service.category = byId("pricingServiceCategory").value.trim();
  service.department = byId("pricingServiceDepartment").value;
  service.icon = byId("pricingServiceIcon").value.trim();
  service.billing = byId("pricingServiceBilling").value;
  service.price = price;
  service.minimumPrice = minimumPrice;
  service.maximumPrice = maximumPrice;
  service.enabled = byId("pricingServiceEnabled").checked;
  service.description = byId("pricingServiceDescription").value.trim();
  service.overview = byId("pricingServiceOverview").value.trim();
  service.benefits = lines("pricingServiceBenefits");
  service.deliverables = lines("pricingServiceDeliverables");
  service.technologies = lines("pricingServiceTechnologies");
  service.packages.basic.price = price;
  service.packages.basic.billing = service.billing;
  service.packages.basic.approved = true;
  for (const id of ["basic", "standard", "premium"]) {
    const tier = service.packages[id];
    tier.name = byId(`pricingPackage-${id}-name`).value.trim();
    tier.features = lines(`pricingPackage-${id}-features`);
    tier.revisions = byId(`pricingPackage-${id}-revisions`).value.trim();
    tier.deliveryTime = byId(`pricingPackage-${id}-delivery`).value.trim();
    tier.support = byId(`pricingPackage-${id}-support`).value.trim();
    tier.limitations = lines(`pricingPackage-${id}-limitations`);
    tier.billing = service.billing;
    if (!tier.name || !tier.features.length || !tier.revisions || !tier.deliveryTime ||
        !tier.support || !tier.limitations.length) {
      return showError(error, `Complete all required details for the ${tier.name || id} package.`);
    }
    if (id !== "basic") {
      const value = byId(`pricingPackage-${id}-price`).value.trim();
      tier.price = value ? Number(value) : null;
      tier.approved = byId(`pricingPackage-${id}-approved`).checked;
      if (tier.price !== null && (!Number.isSafeInteger(tier.price) || tier.price < 0 || tier.price > 10_000_000)) {
        return showError(error, `Enter a valid whole-rupee price for the ${tier.name} package.`);
      }
      if (tier.approved && tier.price === null) {
        return showError(error, `Enter a ${tier.name} price before approving it for public display.`);
      }
    }
    if (service.billing === "monthly") {
      const annualValue = byId(`pricingPackage-${id}-annual-price`).value.trim();
      tier.annualPrice = annualValue ? Number(annualValue) : null;
      if (tier.annualPrice !== null &&
          (!Number.isSafeInteger(tier.annualPrice) || tier.annualPrice < 0 || tier.annualPrice > 10_000_000)) {
        return showError(error, `Enter a valid whole-rupee annual price for the ${tier.name} package.`);
      }
    } else {
      delete tier.annualPrice;
    }
  }
  try {
    service.addons = JSON.parse(byId("pricingServiceAddons").value);
  } catch {
    return showError(error, "Additional features must be valid JSON.");
  }
  if (!Array.isArray(service.addons) || service.addons.length > 50) {
    return showError(error, "Additional features must be a JSON array with no more than 50 entries.");
  }
  setPricingDraft(catalog);
  renderPricingIconServices(catalog.services);
  byId("pricingServiceDialog").close();
  toast("Service draft saved. Publish the catalog to make changes live.");
}

function updatePricingServiceDraft(button) {
  const action = button.dataset.pricingServiceAction;
  const id = button.dataset.serviceId;
  let catalog;
  try {
    catalog = JSON.parse(byId("pricingCatalog").value);
  } catch {
    return toast("Fix the pricing JSON before changing services.", "error");
  }
  const index = catalog.services.findIndex(service => service.id === id);
  if (index < 0) return toast("Service not found.", "error");
  if (action === "edit") return openPricingServiceDialog(id);
  if (action === "remove") {
    if (!window.confirm(`Permanently remove ${catalog.services[index].name} from the public catalog? Existing requests will remain in the admin history.`)) return;
    catalog.services.splice(index, 1);
  } else {
    const service = catalog.services[index];
    service.enabled = !service.enabled;
    if (!window.confirm(`${service.enabled ? "Enable" : "Disable"} ${service.name}? Publish the catalog to apply this change.`)) {
      service.enabled = !service.enabled;
      return;
    }
  }
  setPricingDraft(catalog);
  renderPricingIconServices(catalog.services);
}

async function uploadPricingIcon() {
  const input = byId("pricingIconFile");
  const file = input.files[0];
  if (!file) return toast("Choose a PNG, JPEG, or WebP icon to upload.", "error");
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 160 * 1024) {
    return toast("Choose a PNG, JPEG, or WebP image smaller than 160 KB.", "error");
  }
  const button = byId("uploadPricingIcon");
  const status = byId("pricingIconStatus");
  button.disabled = true;
  status.textContent = "Uploading and publishing the icon…";
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    const result = await request("/api/admin/pricing/icons", {
      method: "POST",
      body: JSON.stringify({
        serviceId: byId("pricingIconService").value,
        mimeType: file.type,
        image: btoa(binary)
      })
    });
    setPricingDraft({ services: result.services });
    renderPricingIconServices(result.services);
    input.value = "";
    status.textContent = result.message;
    toast(result.message);
  } catch (error) {
    status.textContent = error.message || "The service icon could not be uploaded.";
    toast(status.textContent, "error");
  } finally {
    button.disabled = false;
  }
}

async function savePricingCatalog(event) {
  event.preventDefault();
  const error = byId("pricingCatalogError");
  error.hidden = true;
  let catalog;
  try {
    catalog = JSON.parse(byId("pricingCatalog").value);
  } catch {
    return showError(error, "Enter valid JSON before publishing the catalog.");
  }
  try {
    const result = await request("/api/admin/pricing", {
      method: "PUT",
      body: JSON.stringify({ catalog })
    });
    setPricingDraft({ services: result.services });
    toast(result.message);
    await loadModule("pricing");
  } catch (requestError) {
    showError(error, requestError.message);
  }
}

async function updatePricingRequest(button) {
  const status = button.dataset.requestStatus;
  const id = button.dataset.requestId;
  const body = { status };
  if (status === "quoted") {
    const oneTime = window.prompt("Final one-time quotation in INR:");
    if (oneTime === null) return;
    const monthly = window.prompt("Final monthly quotation in INR:", "0");
    if (monthly === null) return;
    const oneTimeTotal = Number(oneTime.trim());
    const monthlyTotal = Number(monthly.trim());
    if (!oneTime.trim() || !monthly.trim() ||
        !Number.isSafeInteger(oneTimeTotal) || oneTimeTotal < 0 ||
        !Number.isSafeInteger(monthlyTotal) || monthlyTotal < 0) {
      return toast("Enter valid whole-rupee quotation amounts.", "error");
    }
    body.oneTimeTotal = oneTimeTotal;
    body.monthlyTotal = monthlyTotal;
    body.message = window.prompt("Optional note for the customer:", "") ?? "";
    if (!window.confirm("Email this final quotation to the customer now?")) return;
  } else if (!window.confirm(`Set this pricing request to “${status.replace("-", " ")}”?`)) {
    return;
  }
  try {
    const result = await request(`/api/admin/pricing/requests/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    });
    toast(result.message);
    await loadModule("pricing");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function addPricingService() {
  const name = window.prompt("New service name:");
  if (!name?.trim()) return;
  const suggestedId = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const id = window.prompt("Service ID (lowercase letters, numbers, and hyphens):", suggestedId);
  if (!id) return;
  let catalog;
  try {
    catalog = JSON.parse(byId("pricingCatalog").value);
  } catch {
    return toast("Fix the pricing JSON before adding a service.", "error");
  }
  const normalizedId = id.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedId) ||
      catalog.services.some(service => service.id === normalizedId)) {
    return toast("Use a unique service ID containing lowercase letters, numbers, and single hyphens.", "error");
  }
  let templates = catalog.services[0];
  if (!templates) {
    try {
      const response = await fetch("../pricing-catalog.json", { cache: "no-store" });
      if (!response.ok) throw new Error("The default service template could not be loaded.");
      const defaults = await response.json();
      templates = defaults.services?.[0];
      if (!templates) throw new Error("The default catalog has no service template.");
    } catch (error) {
      return toast(error.message, "error");
    }
  }
  const service = structuredClone(templates);
  service.id = normalizedId;
  service.name = name.trim();
  service.icon = "✦";
  service.category = "Other";
  service.department = "technology";
  service.description = "Add a service description before enabling this service.";
  service.overview = "Add a detailed service overview before enabling this service.";
  service.price = 1;
  service.minimumPrice = 1;
  service.maximumPrice = null;
  service.benefits = ["Add a customer benefit"];
  service.deliverables = ["Add a deliverable"];
  service.technologies = [];
  delete service.iconUrl;
  service.enabled = false;
  service.packages.basic.price = 1;
  service.packages.standard.price = null;
  service.packages.standard.approved = false;
  service.packages.premium.price = null;
  service.packages.premium.approved = false;
  service.addons = [];
  catalog.services.push(service);
  setPricingDraft(catalog);
  renderPricingIconServices(catalog.services);
  openPricingServiceDialog(service.id);
  toast("A disabled service draft was added. Complete its details before enabling and publishing it.");
}

function readableField(field) {
  return field.replaceAll(/([A-Z])/g, " $1").replaceAll("_", " ").trim();
}

function firebaseDisplayValue(field, value) {
  if (value === undefined || value === null || value === "") return "—";
  if (field === "active" || field === "featured") return value ? "Yes" : "No";
  if (["createdAt", "updatedAt", "addedAt", "clockIn", "clockOut"].includes(field)) {
    return field === "clockIn" || field === "clockOut"
      ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
      : formatDate(value);
  }
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function firebaseActions(configuration, record) {
  const actions = [];
  if (configuration.id === "staff") {
    actions.push(`<button class="row-action" type="button" data-firebase-action="edit-staff" data-id="${esc(record.id)}">Edit</button>`);
    actions.push(`<button class="row-action" type="button" data-firebase-action="toggle-staff" data-id="${esc(record.id)}" data-active="${record.active !== false}">${record.active === false ? "Activate" : "Deactivate"}</button>`);
  }
  if (configuration.id === "invitations" && record.status === "pending") {
    actions.push(`<button class="row-action" type="button" data-firebase-action="send-invitation" data-id="${esc(record.id)}">${record.emailStatus === "sent" ? "Resend email" : "Send invite email"}</button>`);
  }
  if (configuration.id === "members") {
    if (record.accountStatus !== "approved") actions.push(`<button class="row-action" type="button" data-firebase-action="member-status" data-status="approved" data-id="${esc(record.id)}">Approve</button>`);
    if (record.accountStatus !== "rejected") actions.push(`<button class="row-action danger" type="button" data-firebase-action="member-status" data-status="rejected" data-id="${esc(record.id)}">Reject</button>`);
    if (record.accountStatus !== "suspended") actions.push(`<button class="row-action" type="button" data-firebase-action="member-status" data-status="suspended" data-id="${esc(record.id)}">Suspend</button>`);
    actions.push(`<button class="row-action" type="button" data-firebase-action="member-feature" data-featured="${record.featured === true}" data-id="${esc(record.id)}">${record.featured === true ? "Unfeature" : "Feature"}</button>`);
  }
  if (configuration.id === "tasks" && record.status === "under_review") {
    actions.push(`<button class="row-action" type="button" data-firebase-action="review-task" data-decision="approve" data-id="${esc(record.id)}">Approve</button>`);
    actions.push(`<button class="row-action" type="button" data-firebase-action="review-task" data-decision="revision" data-id="${esc(record.id)}">Request revision</button>`);
    actions.push(`<button class="row-action danger" type="button" data-firebase-action="review-task" data-decision="reject" data-id="${esc(record.id)}">Reject</button>`);
  }
  if ((configuration.id === "leave" || configuration.id === "corrections") && record.status === "pending") {
    actions.push(`<button class="row-action" type="button" data-firebase-action="review-request" data-status="approved" data-id="${esc(record.id)}">Approve</button>`);
    actions.push(`<button class="row-action danger" type="button" data-firebase-action="review-request" data-status="rejected" data-id="${esc(record.id)}">Reject</button>`);
  }
  if (configuration.id === "staff-projects") {
    actions.push(`<button class="row-action" type="button" data-firebase-action="edit-project" data-id="${esc(record.id)}">Update progress</button>`);
  }
  return actions.length ? `<div class="row-actions">${actions.join("")}</div>` : "—";
}

function renderFirebaseRecords(configuration, records) {
  const columns = configuration.columns;
  byId("recordsHead").innerHTML = `<tr>${columns.map(field => `<th>${esc(readableField(field))}</th>`).join("")}<th>Actions</th></tr>`;
  byId("recordsBody").innerHTML = records.map(record => {
    const cells = columns.map(field => {
      const value = firebaseDisplayValue(field, record[field]);
      if (field === "status" || field === "accountStatus" || field === "accessRole" || field === "emailStatus") return `<td>${statusMarkup(value)}</td>`;
      if (field === "url" && /^https:\/\//i.test(String(record[field] || ""))) {
        return `<td><a class="record-link" href="${esc(record[field])}" target="_blank" rel="noopener noreferrer">${esc(value)}</a></td>`;
      }
      const longValue = ["description", "instructions", "message", "text", "submission", "reason", "notes"].includes(field);
      return `<td>${longValue ? `<span class="record-sub record-wrap">${esc(value)}</span>` : esc(value)}</td>`;
    }).join("");
    return `<tr>${cells}<td>${firebaseActions(configuration, record)}</td></tr>`;
  }).join("");
  byId("tableEmpty").hidden = records.length > 0;
  byId("tableEmpty").innerHTML = `<span class="empty-mark" aria-hidden="true"><i class="fa-solid ${esc(configuration.icon)}"></i></span><h3>No ${esc(configuration.title.toLowerCase())} found</h3><p>${configuration.createLabel ? "Create a record to start this workflow." : "Records will appear here when available."}</p>`;
  byId("recordsBody").querySelectorAll("[data-firebase-action]").forEach(button => {
    button.addEventListener("click", () => handleFirebaseAction(configuration, button));
  });
}

function renderRecords(module, records) {
  const headings = module === "website" ? ["Website record", "Contact", "Status", "Updated", "Actions"] :
    module === "finance" ? ["Record", "Type", "Amount", "Status", "Updated", "Actions"] :
    ["Record", "Details", "Status", "Updated", "Actions"];
  byId("recordsHead").innerHTML = `<tr>${headings.map(title => `<th>${esc(title)}</th>`).join("")}</tr>`;
  byId("recordsBody").innerHTML = records.map(record => {
    const data = record.data || {};
    const summary = data.message || data.description || data.content || "";
    const contact = [data.email, data.service].filter(Boolean).join(" · ");
    const actions = [];
    if (module === "website" && data.type === "contact-submission" && can(module, "edit")) {
      actions.push(`<button class="row-action" type="button" data-record-action="read-state" data-id="${esc(record.id)}" data-read="${data.read === true}">${data.read === true ? "Mark unread" : "Mark read"}</button>`);
    } else if (can(module, "edit")) {
      actions.push(`<button class="row-action" type="button" data-record-action="edit" data-id="${esc(record.id)}">Edit</button>`);
    }
    if (can(module, "delete")) actions.push(`<button class="row-action danger" type="button" data-record-action="delete" data-id="${esc(record.id)}">Archive</button>`);
    const cells = module === "website"
      ? `<td><span class="record-name">${esc(record.title)}</span><span class="record-sub">${esc(summary)}</span></td><td>${esc(contact || "—")}</td><td>${statusMarkup(record.status)}</td><td>${esc(formatDate(record.updatedAt))}</td>`
      : module === "finance"
        ? `<td><span class="record-name">${esc(record.title)}</span><span class="record-sub">${esc(summary)}</span></td><td>${esc(data.transactionType || "—")}</td><td>${esc(data.amount === undefined ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(data.amount)))}</td><td>${statusMarkup(record.status)}</td><td>${esc(formatDate(record.updatedAt))}</td>`
        : `<td><span class="record-name">${esc(record.title)}</span></td><td><span class="record-sub">${esc(summary || data.category || data.url || "—")}</span></td><td>${statusMarkup(record.status)}</td><td>${esc(formatDate(record.updatedAt))}</td>`;
    return `<tr>${cells}<td><div class="row-actions">${actions.join("") || "—"}</div></td></tr>`;
  }).join("");
  byId("tableEmpty").hidden = records.length > 0;
  byId("tableEmpty").innerHTML = `<span class="empty-mark" aria-hidden="true">✳</span><h3>No records yet</h3><p>When you add information, it will appear here.</p>`;
  byId("recordsBody").querySelectorAll("[data-record-action]").forEach(button => {
    button.addEventListener("click", () => handleRecordAction(module, button.dataset.recordAction, button.dataset.id));
  });
}

function renderDepartmentServicesMessage(message, isError = false) {
  const state = document.createElement("p");
  state.className = `department-service-state${isError ? " error" : ""}`;
  state.textContent = message;
  byId("departmentServiceGrid").replaceChildren(state);
  byId("seedDepartmentsButton").hidden = true;
}

async function loadDepartmentCatalog() {
  try {
    return await request("/api/admin/pricing");
  } catch (error) {
    if (error.status !== 404) throw error;
    const response = await fetch("../pricing-catalog.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Bundled service catalog could not be loaded (${response.status}).`);
    const catalog = await response.json();
    if (!Array.isArray(catalog.services)) throw new Error("The bundled service catalog has an invalid format.");
    byId("moduleNotice").textContent = "The pricing API is unavailable; showing department assignments from the published catalog file.";
    byId("moduleNotice").hidden = false;
    return catalog;
  }
}

function missingServiceDepartments(records) {
  const normalize = value => String(value || "").toLowerCase().replace(/department/g, "").replace(/[^a-z0-9]/g, "");
  const existing = new Set(records.flatMap(record => [
    record.data?.metadata?.departmentId,
    record.data?.category,
    record.title
  ].filter(Boolean).map(normalize)));
  return SERVICE_DEPARTMENTS.filter(department => !existing.has(normalize(department.id)) && !existing.has(normalize(department.title)));
}

function renderDepartmentServices(services, records = [], canPersist = true) {
  const departments = SERVICE_DEPARTMENTS.map(department => ({
    ...department,
    services: services.filter(service => service.department === department.id)
  }));
  const unassigned = services.filter(service => !SERVICE_DEPARTMENTS.some(department => department.id === service.department));
  if (unassigned.length) {
    departments.push({
      id: "unassigned",
      title: "Needs assignment",
      icon: "fa-circle-exclamation",
      description: "Choose a department for these services in the catalog editor.",
      services: unassigned
    });
  }

  const missing = missingServiceDepartments(records);
  const seedButton = byId("seedDepartmentsButton");
  seedButton.hidden = !can("departments", "create") || !canPersist || missing.length === 0;
  seedButton.textContent = `Add ${missing.length} missing department${missing.length === 1 ? "" : "s"}`;

  byId("departmentServiceGrid").innerHTML = departments.map(department => `
    <article class="department-service-card">
      <header class="department-service-heading">
        <span class="department-service-mark" aria-hidden="true"><i class="fa-solid ${esc(department.icon)}"></i></span>
        <div><h3>${esc(department.title)}</h3><p>${esc(department.description)}</p></div>
        <span class="department-service-count">${department.services.length} ${department.services.length === 1 ? "service" : "services"}</span>
      </header>
      <ul class="department-service-list">${department.services.length ? department.services.map(service => `
        <li class="department-service-row">
          <span class="department-service-icon" aria-hidden="true">${esc(service.icon)}</span>
          <span class="department-service-copy"><strong>${esc(service.name)}</strong><small>${esc(service.category)} · ₹${Number(service.price).toLocaleString("en-IN")} starting · ${service.addons.length} add-ons</small></span>
        </li>`).join("") : '<li class="department-service-empty">No services assigned yet.</li>'}</ul>
    </article>`).join("");
}

async function addDefaultDepartments() {
  const button = byId("seedDepartmentsButton");
  const missing = missingServiceDepartments(state.records);
  if (!missing.length) {
    toast("All four default departments are already in Department Management.");
    return;
  }

  let added = 0;
  button.disabled = true;
  button.textContent = "Adding departments…";
  try {
    for (const department of missing) {
      await request("/api/admin/records/departments", {
        method: "POST",
        body: JSON.stringify({
          title: department.title,
          description: department.description,
          category: department.id,
          status: "active",
          metadata: { departmentId: department.id, icon: department.icon }
        })
      });
      added += 1;
    }
    toast(`${added} department${added === 1 ? "" : "s"} added to Department Management.`);
  } catch (error) {
    toast(`${added} department${added === 1 ? "" : "s"} added before setup stopped: ${error.message}`, "error");
  } finally {
    button.disabled = false;
  }
  await loadModule("departments");
}

function renderUsers(users) {
  byId("recordsHead").innerHTML = "<tr><th>Admin</th><th>Role</th><th>Status</th><th>Last login</th><th>Actions</th></tr>";
  byId("recordsBody").innerHTML = users.map(user => {
    const canManage = isSuperAdmin() && user.role === "admin" && user.id !== state.user.id;
    return `<tr><td><span class="record-name">${esc(user.fullName)}</span><span class="record-sub">${esc(user.email)}</span></td><td>${esc(user.role.replaceAll("_", " "))}</td><td>${statusMarkup(user.status)}</td><td>${esc(formatDate(user.lastLogin))}</td><td><div class="row-actions">${canManage ? `<button class="row-action" data-user-action="permissions" data-id="${esc(user.id)}" type="button">Permissions</button><button class="row-action" data-user-action="status" data-id="${esc(user.id)}" data-status="${esc(user.status)}" type="button">${user.status === "active" ? "Deactivate" : "Activate"}</button>` : "—"}</div></td></tr>`;
  }).join("");
  byId("tableEmpty").hidden = users.length > 0;
  byId("tableEmpty").innerHTML = `<span class="empty-mark" aria-hidden="true">♙</span><h3>No admin accounts</h3><p>Create an admin account to delegate access.</p>`;
  byId("recordsBody").querySelectorAll("[data-user-action]").forEach(button => {
    button.addEventListener("click", () => {
      const user = state.users.find(item => item.id === button.dataset.id);
      if (button.dataset.userAction === "permissions") openPermissions(user);
      else updateUserStatus(user);
    });
  });
}

function renderActivityTable(logs) {
  byId("recordsHead").innerHTML = "<tr><th>Action</th><th>Admin</th><th>Module</th><th>Summary</th><th>When</th></tr>";
  byId("recordsBody").innerHTML = logs.map(log => `
    <tr><td>${esc(log.action)}</td><td>${esc(log.actorEmail)}</td><td>${esc(log.module)}</td><td>${esc(log.summary)}</td><td>${esc(formatDate(log.createdAt))}</td></tr>`).join("");
  byId("tableEmpty").hidden = logs.length > 0;
  byId("tableEmpty").innerHTML = `<span class="empty-mark" aria-hidden="true">◷</span><h3>No admin activity yet</h3><p>Important changes will be recorded here.</p>`;
}

function loadHomepageEditor(records) {
  const homepage = records.find(record => record.data?.metadata?.key === "homepage");
  const fields = homepage?.data?.metadata || {};
  byId("websiteHeroTitle").value = fields.heroTitle || "";
  byId("websiteHeroDescription").value = fields.heroDescription || "";
  byId("websiteButtonLabel").value = fields.buttonLabel || "";
  byId("websiteButtonUrl").value = fields.buttonUrl || "";
  byId("websitePublished").checked = homepage?.status === "published";
  state.homepageRecordId = homepage?.id || null;
  byId("websitePublishState").textContent = homepage?.status || "not published";
  byId("websitePublishState").classList.toggle("published", homepage?.status === "published");
}

function recordStatuses(module, current = "") {
  const options = [...new Set([...(STATUSES[module] || ["active", "inactive"]), current].filter(Boolean))];
  return options.map(status => `<option value="${esc(status)}">${esc(status.replaceAll("-", " "))}</option>`).join("");
}

function openRecordDialog(module, record = null) {
  state.editingId = record?.id || null;
  const dialog = byId("recordDialog");
  byId("dialogTitle").textContent = record ? "Edit record" : "Add record";
  byId("recordTitle").value = record?.title || "";
  byId("recordStatus").innerHTML = recordStatuses(module, record?.status || "active");
  byId("recordStatus").value = record?.status || "active";
  byId("recordDescription").value = record?.data?.description || "";
  const extraFields = [
    ["category", "Category", record?.data?.category || ""],
    ...(module === "finance" ? [["transactionType", "Transaction type", record?.data?.transactionType || ""]] : []),
    ["amount", "Amount (INR)", record?.data?.amount ?? ""],
    ["dueDate", "Deadline", record?.data?.dueDate || ""],
    ["url", "Link", record?.data?.url || ""]
  ];
  byId("recordExtraFields").innerHTML = extraFields.map(([name, label, value]) => {
    if (name === "transactionType") {
      const options = ["income", "expense", "invoice", "payment", "payroll", "tax", "refund"];
      const required = module === "finance" ? "required" : "";
      return `<div><label class="field-label" for="record-${name}">${esc(label)}</label><select class="form-control" id="record-${name}" ${required}><option value="">Choose type</option>${options.map(option => `<option value="${option}" ${value === option ? "selected" : ""}>${option}</option>`).join("")}</select></div>`;
    }
    return `<div><label class="field-label" for="record-${name}">${esc(label)}</label><input class="form-control" id="record-${name}" ${name === "amount" ? `type="number" min="0" step="0.01" ${module === "finance" ? "required" : ""}` : name === "dueDate" ? 'type="date"' : name === "url" ? 'type="url"' : "type=\"text\""} value="${esc(value)}" ${name === "category" ? 'maxlength="100"' : name === "url" ? 'maxlength="1000"' : ""}></div>`;
  }).join("");
  byId("recordMetadata").value = JSON.stringify(record?.data?.metadata || {}, null, 2);
  byId("recordError").hidden = true;
  byId("recordDialog").showModal();
  byId("recordTitle").focus();
}

async function handleRecordAction(module, action, id) {
  const record = state.records.find(item => item.id === id);
  if (action === "edit" && record) return openRecordDialog(module, record);
  if (action === "read-state" && record) {
    try {
      await request(`/api/admin/records/website/${encodeURIComponent(id)}/read-state`, {
        method: "PATCH",
        body: JSON.stringify({ read: record.data?.read !== true })
      });
      toast("Submission updated.");
      await loadModule(module);
    } catch (error) {
      toast(error.message, "error");
    }
    return;
  }
  if (action === "delete" && record && window.confirm(`Archive “${record.title}”? It will be hidden from the active list.`)) {
    try {
      await request(`/api/admin/records/${module}/${encodeURIComponent(id)}`, { method: "DELETE" });
      toast("Record archived.");
      await loadModule(module);
    } catch (error) {
      toast(error.message, "error");
    }
  }
}

async function saveRecord(event) {
  event.preventDefault();
  const errorBox = byId("recordError");
  errorBox.hidden = true;
  const fields = ["category", "transactionType", "amount", "dueDate", "url"];
  const body = {
    title: byId("recordTitle").value.trim(),
    status: byId("recordStatus").value,
    description: byId("recordDescription").value.trim()
  };
  for (const field of fields) {
    const value = byId(`record-${field}`).value.trim();
    if (value) body[field] = field === "amount" ? Number(value) : value;
  }
  try {
    body.metadata = JSON.parse(byId("recordMetadata").value || "{}");
  } catch {
    return showError(errorBox, "Additional details must be valid JSON.");
  }
  const path = `/api/admin/records/${state.module}${state.editingId ? `/${encodeURIComponent(state.editingId)}` : ""}`;
  try {
    await request(path, { method: state.editingId ? "PATCH" : "POST", body: JSON.stringify(body) });
    byId("recordDialog").close();
    toast(state.editingId ? "Record updated." : "Record added.");
    await loadModule(state.module);
  } catch (error) {
    showError(errorBox, error.message);
  }
}

async function saveHomepage(event) {
  event.preventDefault();
  const metadata = {
    key: "homepage",
    heroTitle: byId("websiteHeroTitle").value.trim(),
    heroDescription: byId("websiteHeroDescription").value.trim(),
    buttonLabel: byId("websiteButtonLabel").value.trim(),
    buttonUrl: byId("websiteButtonUrl").value.trim()
  };
  const body = { title: "Homepage hero", status: byId("websitePublished").checked ? "published" : "draft", metadata };
  try {
    const path = `/api/admin/records/website${state.homepageRecordId ? `/${encodeURIComponent(state.homepageRecordId)}` : ""}`;
    const result = await request(path, { method: state.homepageRecordId ? "PATCH" : "POST", body: JSON.stringify(body) });
    state.homepageRecordId = result.record.id;
    toast("Homepage content saved.");
    await loadModule("website");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function moduleAction(module, action) {
  if (action === "add-record") return openRecordDialog(module);
  if (action === "add-firebase-record") return openFirebaseRecordDialog(FIREBASE_MODULES.find(item => item.id === module));
  if (action === "add-user") {
    byId("userError").hidden = true;
    byId("userForm").reset();
    byId("userDialog").showModal();
    return;
  }
  if (action === "refresh") return loadModule(module);
  if (action === "export-json") return exportJson();
  if (action === "export-csv") return exportCsv(module);
}

function openFirebaseRecordDialog(configuration, record = null) {
  if (!configuration) return;
  const fields = record ? configuration.editFields : configuration.createFields;
  if (!fields?.length) return toast("This record cannot be edited from this workspace.", "error");
  state.editingFirebaseRecord = record;
  byId("firebaseDialogTitle").textContent = record ? `Edit ${configuration.title.toLowerCase()}` : configuration.createLabel;
  byId("firebaseFormError").hidden = true;
  byId("firebaseFormFields").innerHTML = fields.map(field => {
    const id = `firebase-${field.name}`;
    const value = record?.[field.name] ?? "";
    if (field.type === "select") {
      return `<div><label class="field-label" for="${esc(id)}">${esc(field.label)}</label><select class="form-control" id="${esc(id)}" name="${esc(field.name)}" ${field.required ? "required" : ""}>
        <option value="">Choose ${esc(field.label.toLowerCase())}</option>
        ${field.options.map(option => `<option value="${esc(option)}" ${String(value) === String(option) ? "selected" : ""}>${esc(option.replaceAll("_", " "))}</option>`).join("")}
      </select></div>`;
    }
    if (field.type === "textarea") {
      return `<div class="firebase-form-wide"><label class="field-label" for="${esc(id)}">${esc(field.label)}</label><textarea class="form-control" id="${esc(id)}" name="${esc(field.name)}" rows="3" ${field.required ? "required" : ""} ${field.maxLength ? `maxlength="${field.maxLength}"` : ""}>${esc(value)}</textarea></div>`;
    }
    return `<div><label class="field-label" for="${esc(id)}">${esc(field.label)}</label><input class="form-control" id="${esc(id)}" name="${esc(field.name)}" type="${esc(field.type || "text")}" value="${esc(value)}" ${field.required ? "required" : ""} ${field.maxLength ? `maxlength="${field.maxLength}"` : ""} ${field.min !== undefined ? `min="${field.min}"` : ""} ${field.max !== undefined ? `max="${field.max}"` : ""}></div>`;
  }).join("");
  byId("firebaseRecordDialog").showModal();
  byId("firebaseFormFields").querySelector("input,select,textarea")?.focus();
}

async function saveFirebaseRecord(event) {
  event.preventDefault();
  const configuration = FIREBASE_MODULES.find(item => item.id === state.module);
  const form = event.currentTarget;
  const fields = state.editingFirebaseRecord ? configuration?.editFields : configuration?.createFields;
  if (!configuration || !fields) return;
  const body = {};
  for (const field of fields) {
    const input = form.elements.namedItem(field.name);
    if (!input) continue;
    let value = input.value.trim();
    if (field.name === "active") value = value === "true";
    if (field.name === "progress") value = Number(value);
    if (field.name === "memberEmails") value = value.split(",").map(email => email.trim()).filter(Boolean);
    if (value !== "" || field.required) body[field.name] = value;
  }
  try {
    const record = state.editingFirebaseRecord;
    const url = `/api/admin/firebase/${encodeURIComponent(configuration.api)}${record ? `/${encodeURIComponent(record.id)}` : ""}`;
    await request(url, { method: record ? "PATCH" : "POST", body: JSON.stringify(body) });
    byId("firebaseRecordDialog").close();
    if (!record && configuration.id === "invitations") {
      toast("Invitation created. The email delivery status is shown in the table.");
    } else {
      toast(record ? "Firebase record updated." : "Firebase record created.");
    }
    state.editingFirebaseRecord = null;
    await loadModule(state.module);
  } catch (error) {
    showError(byId("firebaseFormError"), error.message);
  }
}

async function patchFirebaseRecord(configuration, id, body, message) {
  try {
    await request(`/api/admin/firebase/${encodeURIComponent(configuration.api)}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(body)
    });
    toast(message);
    await loadModule(state.module);
  } catch (error) {
    toast(error.message, "error");
  }
}

async function handleFirebaseAction(configuration, button) {
  const record = state.firebaseRecords.find(item => item.id === button.dataset.id);
  if (!record) return;
  const action = button.dataset.firebaseAction;
  if (action === "send-invitation") {
    if (!window.confirm(`Send the JEXOLYT staff invitation to ${record.email}?`)) return;
    await patchFirebaseRecord(configuration, record.id, { action: "resend-email" }, `Invitation email sent to ${record.email}.`);
    return;
  }
  if (action === "edit-staff" || action === "edit-project") {
    openFirebaseRecordDialog(configuration, record);
    return;
  }
  if (action === "toggle-staff") {
    const active = button.dataset.active !== "true";
    if (!window.confirm(`${active ? "Activate" : "Deactivate"} ${record.name || record.email}?`)) return;
    await patchFirebaseRecord(configuration, record.id, { active }, `Staff account ${active ? "activated" : "deactivated"}.`);
    return;
  }
  if (action === "member-status") {
    const accountStatus = button.dataset.status;
    if (!window.confirm(`Set ${record.name || record.email} to ${accountStatus}? Their public profile visibility will be updated.`)) return;
    await patchFirebaseRecord(configuration, record.id, { accountStatus }, `Member ${accountStatus}.`);
    return;
  }
  if (action === "member-feature") {
    const featured = button.dataset.featured !== "true";
    await patchFirebaseRecord(configuration, record.id, { featured }, `Member ${featured ? "featured" : "unfeatured"}.`);
    return;
  }
  if (action === "review-task") {
    const decision = button.dataset.decision;
    if (!window.confirm(`${decision === "revision" ? "Request a revision for" : `${decision} the work for`} “${record.title}”?`)) return;
    const feedback = window.prompt("Feedback for the employee (optional):", "");
    if (feedback === null) return;
    const resultLabel = { approve: "approved", reject: "rejected", revision: "sent back for revision" }[decision];
    await patchFirebaseRecord(configuration, record.id, { action: decision, feedback }, `Task ${resultLabel}.`);
    return;
  }
  if (action === "review-request") {
    const status = button.dataset.status;
    if (!window.confirm(`${status === "approved" ? "Approve" : "Reject"} this ${configuration.id === "leave" ? "leave request" : "attendance correction"}?`)) return;
    await patchFirebaseRecord(configuration, record.id, { status }, `Request ${status}.`);
  }
}

async function exportJson() {
  try {
    const result = await request("/api/admin/data/export");
    downloadFile(`jexolyt-admin-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(result, null, 2), "application/json");
    toast("Accessible records exported.");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function exportCsv(module) {
  const visible = MODULES.filter(item => can(item.id, "view") && !["dashboard", "users", "activity-logs", "search", "data"].includes(item.id));
  if (!visible.length) return toast("No data modules are available for export.", "error");
  const selected = window.prompt(`Choose a module to export:\n${visible.map((item, index) => `${index + 1}. ${item.title}`).join("\n")}`, visible.some(item => item.id === module) ? String(visible.findIndex(item => item.id === module) + 1) : "1");
  if (selected === null) return;
  const recordModule = visible[Number(selected) - 1];
  if (!recordModule) return toast("Choose a valid module number.", "error");
  try {
    const response = await requestResponse(`/api/admin/reports/export?module=${encodeURIComponent(recordModule.id)}`);
    downloadFile(`jexolyt-${recordModule.id}-report.csv`, await response.text(), "text/csv;charset=utf-8");
    toast("CSV report exported.");
  } catch (error) {
    toast(error.message, "error");
  }
}

function downloadFile(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function createAdmin(event) {
  event.preventDefault();
  byId("userError").hidden = true;
  const body = {
    fullName: byId("userFullName").value.trim(),
    email: byId("userEmail").value.trim(),
    password: byId("userPassword").value
  };
  try {
    await request("/api/admin/users", { method: "POST", body: JSON.stringify(body) });
    byId("userDialog").close();
    toast("Admin account created with the blueprint's default permissions.");
    await loadModule("users");
  } catch (error) {
    showError(byId("userError"), error.message);
  }
}

function openPermissions(user) {
  if (!user || !isSuperAdmin()) return;
  state.editingUser = user;
  byId("permissionUserLabel").textContent = `${user.fullName} · ${user.email}`;
  byId("permissionsGrid").innerHTML = `
    <div class="permission-row permission-head"><span>Module</span><span>View</span><span>Create</span><span>Edit</span><span>Delete</span></div>
    ${MODULES.map(module => `
      <div class="permission-row"><span>${esc(module.title)}</span>${["view", "create", "edit", "delete"].map(action => {
        const disabled = module.id === "users" && action !== "view";
        return `<label aria-label="${esc(module.title)} ${action}"><input type="checkbox" data-permission-module="${esc(module.id)}" data-permission-action="${action}" ${user.permissions?.[module.id]?.[action] === true ? "checked" : ""} ${disabled ? "disabled" : ""}></label>`;
      }).join("")}</div>`).join("")}`;
  byId("permissionDialog").showModal();
}

async function savePermissions(event) {
  event.preventDefault();
  const permissions = {};
  byId("permissionsGrid").querySelectorAll("[data-permission-module]").forEach(input => {
    const module = input.dataset.permissionModule;
    permissions[module] ||= {};
    permissions[module][input.dataset.permissionAction] = input.disabled
      ? state.editingUser.permissions?.[module]?.[input.dataset.permissionAction] === true
      : input.checked;
  });
  try {
    await request(`/api/admin/users/${encodeURIComponent(state.editingUser.id)}`, {
      method: "PATCH", body: JSON.stringify({ permissions })
    });
    byId("permissionDialog").close();
    toast("Admin permissions updated.");
    await loadModule("users");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function updateUserStatus(user) {
  const status = user.status === "active" ? "suspended" : "active";
  if (!window.confirm(`${status === "active" ? "Reactivate" : "Suspend"} ${user.fullName}'s admin access?`)) return;
  try {
    await request(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
    toast(`Admin account ${status === "active" ? "reactivated" : "suspended"}.`);
    await loadModule("users");
  } catch (error) {
    toast(error.message, "error");
  }
}

async function runSearch() {
  const term = byId("globalSearchInput").value.trim();
  if (term.length < 2) return toast("Enter at least two characters to search.", "error");
  state.module = "search";
  setActiveNav("search");
  byId("dashboardView").hidden = true;
  byId("moduleView").hidden = true;
  byId("searchView").hidden = false;
  byId("breadcrumbTitle").textContent = "Global Search";
  byId("searchSummary").textContent = `Searching for “${term}”…`;
  byId("searchEmpty").hidden = true;
  try {
    const { results } = await request(`/api/admin/search?q=${encodeURIComponent(term)}`);
    byId("searchSummary").textContent = `${results.length} record${results.length === 1 ? "" : "s"} matched “${term}”.`;
    byId("searchResults").innerHTML = results.map(record => `
      <tr><td><span class="record-name">${esc(record.title)}</span><span class="record-sub">${esc(record.data?.description || record.data?.content || "")}</span></td><td>${esc(moduleDetails(record.module)?.title || record.module)}</td><td>${statusMarkup(record.status)}</td><td>${esc(formatDate(record.updatedAt))}</td><td><button class="row-action" type="button" data-result-module="${esc(record.module)}">Open</button></td></tr>`).join("");
    byId("searchEmpty").hidden = results.length > 0;
    byId("searchResults").querySelectorAll("[data-result-module]").forEach(button => button.addEventListener("click", () => openModule(button.dataset.resultModule)));
  } catch (error) {
    byId("searchSummary").textContent = error.message;
    byId("searchResults").innerHTML = "";
    byId("searchEmpty").hidden = false;
  }
}

async function updateNotificationIndicator() {
  try {
    const { count } = await request("/api/admin/notifications/unread-count");
    byId("notificationDot").hidden = count < 1;
    const navCount = byId("navNotificationCount");
    if (navCount) {
      navCount.hidden = count < 1;
      navCount.textContent = count > 99 ? "99+" : String(count);
      navCount.setAttribute("aria-label", `${count} unread notifications`);
    }
    byId("notificationButton").setAttribute("aria-label", count ? `${count} unread notifications` : "Notifications");
  } catch (error) {
    console.error("Could not load notification count:", error.message);
  }
}

function showAuthGate(message = "") {
  state.user = null;
  byId("authGate").hidden = false;
  byId("workspace").hidden = true;
  byId("signOutButton").hidden = true;
  byId("topbarProfile").hidden = true;
  if (message) showError(byId("loginError"), message);
}

async function initialize() {
  const closeMobileNavigation = () => {
    byId("adminSidebar").classList.remove("mobile-open");
    byId("mobileMenuButton").setAttribute("aria-expanded", "false");
    byId("mobileMenuButton").setAttribute("aria-label", "Open navigation");
    byId("sidebarBackdrop").hidden = true;
  };
  byId("adminNavigation").addEventListener("click", event => {
    const button = event.target.closest("[data-module]");
    if (button) {
      openModule(button.dataset.module);
      closeMobileNavigation();
    }
  });
  byId("refreshButton").addEventListener("click", () => loadDashboard().catch(error => toast(error.message, "error")));
  byId("recordForm").addEventListener("submit", saveRecord);
  byId("firebaseRecordForm").addEventListener("submit", saveFirebaseRecord);
  byId("websiteForm").addEventListener("submit", saveHomepage);
  byId("pricingCatalogForm").addEventListener("submit", savePricingCatalog);
  byId("pricingServiceForm").addEventListener("submit", savePricingService);
  byId("pricingServiceBilling").addEventListener("change", event => {
    const isMonthly = event.currentTarget.value === "monthly";
    byId("pricingPackageEditor").querySelectorAll(".pricing-annual-price-field").forEach(field => {
      field.hidden = !isMonthly;
      field.querySelector("input").disabled = !isMonthly;
    });
  });
  byId("cancelPricingService").addEventListener("click", () => byId("pricingServiceDialog").close());
  byId("pricingServiceDialogClose").addEventListener("click", () => byId("pricingServiceDialog").close());
  byId("pricingServicesList").addEventListener("click", event => {
    const button = event.target.closest("[data-pricing-service-action]");
    if (button) updatePricingServiceDraft(button);
  });
  byId("seedDepartmentsButton").addEventListener("click", () => {
    addDefaultDepartments().catch(error => toast(error.message, "error"));
  });
  byId("addPricingService").addEventListener("click", addPricingService);
  byId("uploadPricingIcon").addEventListener("click", uploadPricingIcon);
  byId("pricingRequests").addEventListener("click", event => {
    const button = event.target.closest("[data-request-status]");
    if (button) updatePricingRequest(button);
  });
  byId("pricingRequests").addEventListener("submit", event => {
    if (!event.target.matches(".inquiry-reply-form")) return;
    event.preventDefault();
    sendInquiryReply(event.target);
  });
  byId("pricingContactInquiries").addEventListener("submit", event => {
    if (!event.target.matches(".inquiry-reply-form")) return;
    event.preventDefault();
    sendInquiryReply(event.target);
  });
  byId("pricingOrders").addEventListener("click", event => {
    const button = event.target.closest("[data-order-quote]");
    if (button) openOrderQuotation(button);
  });
  byId("orderQuotationForm").addEventListener("submit", saveOrderQuotation);
  byId("orderQuotationCancel").addEventListener("click", () => byId("orderQuotationDialog").close());
  byId("orderQuotationClose").addEventListener("click", () => byId("orderQuotationDialog").close());
  byId("userForm").addEventListener("submit", createAdmin);
  byId("permissionForm").addEventListener("submit", savePermissions);
  byId("cancelRecord").addEventListener("click", () => byId("recordDialog").close());
  byId("dialogClose").addEventListener("click", () => byId("recordDialog").close());
  byId("cancelFirebaseRecord").addEventListener("click", () => byId("firebaseRecordDialog").close());
  byId("firebaseDialogClose").addEventListener("click", () => byId("firebaseRecordDialog").close());
  byId("attendanceRange").addEventListener("change", renderAttendanceDashboard);
  byId("attendanceDepartmentFilter").addEventListener("change", renderAttendanceDashboard);
  byId("attendanceStatusFilter").addEventListener("change", renderAttendanceDashboard);
  byId("attendanceExportButton").addEventListener("click", exportAttendanceReport);
  byId("attendanceTableBody").addEventListener("click", event => {
    const button = event.target.closest("[data-attendance-view]");
    if (button) openAttendanceDetails(state.attendanceVisibleRows[Number(button.dataset.attendanceView)]);
  });
  byId("attendanceDetailClose").addEventListener("click", () => byId("attendanceDetailDialog").close());
  byId("attendanceDetailDone").addEventListener("click", () => byId("attendanceDetailDialog").close());
  byId("cancelUser").addEventListener("click", () => byId("userDialog").close());
  byId("userDialogClose").addEventListener("click", () => byId("userDialog").close());
  byId("cancelPermissions").addEventListener("click", () => byId("permissionDialog").close());
  byId("permissionDialogClose").addEventListener("click", () => byId("permissionDialog").close());
  byId("recordSearch").addEventListener("keydown", event => {
    if (event.key === "Enter" && state.module !== "activity-logs") loadModule(state.module);
  });
  byId("statusFilter").addEventListener("change", () => loadModule(state.module));
  byId("globalSearchInput").addEventListener("keydown", event => {
    if (event.key === "Enter") runSearch();
  });
  byId("notificationButton").addEventListener("click", () => openModule("notifications"));
  byId("signOutButton").addEventListener("click", async () => {
    try {
      await request("/api/auth/logout", { method: "POST" });
      showAuthGate();
      toast("Signed out.");
    } catch (error) {
      toast(error.message, "error");
    }
  });
  byId("sidebarToggle").addEventListener("click", () => {
    const collapsed = byId("adminSidebar").classList.toggle("collapsed");
    const toggle = byId("sidebarToggle");
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    toggle.setAttribute("title", collapsed ? "Expand sidebar" : "Collapse sidebar");
    toggle.innerHTML = `<i class="fa-solid ${collapsed ? "fa-angles-right" : "fa-angles-left"}" aria-hidden="true"></i>`;
  });
  byId("mobileMenuButton").addEventListener("click", () => {
    const open = byId("adminSidebar").classList.toggle("mobile-open");
    byId("mobileMenuButton").setAttribute("aria-expanded", String(open));
    byId("mobileMenuButton").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    byId("sidebarBackdrop").hidden = !open;
  });
  byId("sidebarBackdrop").addEventListener("click", closeMobileNavigation);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && byId("adminSidebar").classList.contains("mobile-open")) closeMobileNavigation();
  });
  byId("loginPasswordToggle").addEventListener("click", () => {
    const password = byId("loginPassword");
    const toggle = byId("loginPasswordToggle");
    const isVisible = password.type === "text";
    password.type = isVisible ? "password" : "text";
    toggle.textContent = isVisible ? "Show" : "Hide";
    toggle.setAttribute("aria-label", `${isVisible ? "Show" : "Hide"} password`);
  });
  byId("loginForm").addEventListener("submit", async event => {
    event.preventDefault();
    byId("loginError").hidden = true;
    byId("loginSubmit").disabled = true;
    try {
      const { user } = await request("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: byId("loginEmail").value.trim(),
          password: byId("loginPassword").value,
          rememberMe: byId("rememberMe").checked
        })
      });
      state.user = user;
      await showWorkspace();
    } catch (error) {
      showError(byId("loginError"), error.message);
    } finally {
      byId("loginSubmit").disabled = false;
    }
  });

  byId("workspace").addEventListener("click", event => {
    const button = event.target.closest("[data-open-module]");
    if (button) openModule(button.dataset.openModule);
  });

  try {
    const { user } = await request("/api/auth/me");
    state.user = user;
    await showWorkspace();
  } catch (error) {
    showAuthGate(error.status === 401 ? "" : error.message);
  }
}

async function showWorkspace() {
  byId("authGate").hidden = true;
  byId("workspace").hidden = false;
  renderNavigation();
  try {
    const firstModule = location.hash.slice(1);
    const initialModule = firstModule && can(firstModule, "view") ? firstModule : "dashboard";
    await openModule(initialModule);
    await updateNotificationIndicator();
  } catch (error) {
    toast(error.message, "error");
  }
}

initialize();
