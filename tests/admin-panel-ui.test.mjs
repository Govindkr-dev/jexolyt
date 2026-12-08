import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../pages/admin-panel.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../js/admin-panel.js', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../css/admin-panel.css', import.meta.url), 'utf8');
const studioPage = readFileSync(new URL('../pages/firebase-admin.html', import.meta.url), 'utf8');
const chatPage = readFileSync(new URL('../pages/chat - Copy.html', import.meta.url), 'utf8');
const enquiriesPage = readFileSync(new URL('../pages/your-contact.html', import.meta.url), 'utf8');

test('admin sign-in password visibility control is accessible and wired', () => {
  assert.match(page, /<button class="password-visibility-toggle" id="loginPasswordToggle" type="button" aria-controls="loginPassword" aria-label="Show password">Show<\/button>/);
  assert.match(script, /byId\("loginPasswordToggle"\)\.addEventListener\("click"/);
  assert.match(script, /password\.type = isVisible \? "password" : "text";/);
  assert.match(script, /toggle\.textContent = isVisible \? "Show" : "Hide";/);
  assert.match(script, /toggle\.setAttribute\("aria-label", `\$\{isVisible \? "Show" : "Hide"\} password`\);/);
});

test('admin navigation keeps dashboard overview without a My Activity item', () => {
  assert.match(script, /\{ label: "01 Overview", items: \[\{ module: "dashboard" \}\] \}/);
  assert.doesNotMatch(script, /label:\s*"My Activity"/);
  assert.match(script, /\{ module: "activity-logs", label: "Audit logs"/);
});

test('department management groups service catalog entries into four named departments', () => {
  assert.match(page, /id="departmentServiceDirectory"/);
  assert.match(page, /id="departmentServiceGrid"/);
  assert.match(page, /id="seedDepartmentsButton"/);
  assert.match(page, /id="pricingServiceDepartment"/);
  for (const id of ['technology', 'digital', 'creativity', 'advanced']) {
    assert.match(script, new RegExp(`id: "${id}"`));
    assert.match(page, new RegExp(`<option value="${id}">`));
  }
  assert.match(script, /request\("\/api\/admin\/pricing"\)/);
  assert.match(script, /fetch\("\.\.\/pricing-catalog\.json", \{ cache: "no-store" \}\)/);
  assert.match(script, /request\("\/api\/admin\/records\/departments"\)/);
  assert.match(script, /function missingServiceDepartments\(records\)/);
  assert.match(script, /async function addDefaultDepartments\(\)/);
});

test('admin workspace uses readable dark surfaces and controls', () => {
  assert.match(styles, /body\.admin-page \.admin-topbar\s*\{[^}]*background:\s*rgba\(8, 15, 45, \.92\) !important;/);
  assert.match(styles, /body\.admin-page \.auth-brand\s*\{[^}]*background:\s*transparent !important;[^}]*background-image:\s*none !important;/);
  assert.match(styles, /body\.admin-page \.auth-card\s*\{[^}]*background:\s*linear-gradient\(135deg, rgba\(121, 82, 232, \.28\)/);
  assert.match(styles, /body\.admin-page \.form-control\s*\{[^}]*background:\s*rgba\(7, 16, 48, \.78\) !important;/);
  assert.match(styles, /body\.admin-page \.password-visibility-toggle\s*\{/);
});

test('admin dashboard isolates shared white theme styles and uses glass surfaces', () => {
  assert.match(styles, /body\.admin-page :is\(\.workspace, \.dashboard-view, \.module-view, \.search-view\)\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /body\.admin-page #adminSidebar \.nav-group-label\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /body\.admin-page :is\(\.dashboard-hero, \.metric-card, \.panel-card, \.table-card[^}]*backdrop-filter:\s*blur\(22px\)/);
  assert.match(styles, /body\.admin-page \.metric-card::after\s*\{[^}]*z-index:\s*0;/);
  assert.match(styles, /body\.admin-page #adminSidebar \.nav-text\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /body\.admin-page :is\(\.activity-row, \.recent-project-row\)\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /body\.admin-page \.topbar-actions\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /body\.admin-page \.panel-heading,[\s\S]*?body\.admin-page \.panel-subtitle\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});

test('attendance module renders a filtered dashboard using recorded attendance data', () => {
  for (const id of ['attendanceDashboard', 'attendanceRange', 'attendanceMetrics', 'attendanceChart', 'attendancePerformers', 'attendanceDepartmentFilter', 'attendanceStatusFilter', 'attendanceTableBody', 'attendanceTableScroll', 'attendanceExportButton', 'attendanceDetailDialog']) {
    assert.match(page, new RegExp(`id="${id}"`));
  }
  assert.match(script, /request\("\/api\/admin\/firebase\/attendance"\)/);
  assert.match(script, /request\("\/api\/admin\/firebase\/staff"\)/);
  assert.match(script, /No check-in record today; not an absence label/);
  assert.match(script, /Only explicitly marked late records/);
  assert.match(script, /function exportAttendanceReport\(\)/);
  assert.match(styles, /body\.admin-page \.attendance-dashboard\[hidden\]\s*\{\s*display:\s*none !important;/);
  assert.doesNotMatch(script, /id: `not-checked-in-/);
  assert.match(script, /attendanceTableSummary"\)\.textContent = `\$\{visibleRows\.length\} attendance records in this period\.`/);
  assert.match(styles, /body\.admin-page #moduleView\s*\{[^}]*max-width:\s*none;[^}]*padding:\s*0;/);
  assert.match(styles, /body\.admin-page \.attendance-dashboard\s*\{[^}]*max-width:\s*none;[^}]*padding:\s*0;/);
  assert.match(styles, /body\.admin-page \.attendance-details-card\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*100%;/);
  assert.match(script, /byId\("attendanceTableScroll"\)\.hidden = visibleRows\.length === 0;/);
  assert.match(script, /data-label="Employee"/);
  assert.match(styles, /@container attendance-register \(max-width: 940px\)/);
  assert.match(styles, /body\.admin-page \.attendance-table tbody tr\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/);
});

test('admin page overrides white theme surfaces in module toolbars and record tables', () => {
  assert.match(styles, /body\.admin-page \.table-toolbar\s*\{[^}]*background:\s*rgba\(7, 16, 48, \.62\) !important;/);
  assert.match(styles, /body\.admin-page :is\(table, td\)\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(styles, /body\.admin-page th\s*\{[^}]*background:\s*rgba\(7, 16, 48, \.88\) !important;/);
  assert.match(styles, /body\.admin-page :is\(\.department-service-directory, \.attendance-dashboard, \.pricing-admin[^}]*background:\s*transparent !important;/);
});

test('admin controls and sidebar elements override shared white theme surfaces', () => {
  assert.ok(styles.includes('body.admin-page :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea, select)'));
  assert.ok(styles.includes('background: rgba(7, 16, 48, .78) !important;'));
  assert.ok(styles.includes('body.admin-page #globalSearchInput'));
  assert.ok(styles.includes('body.admin-page #adminSidebar .user-card-copy'));
  assert.ok(styles.includes('body.admin-page #adminSidebar .sidebar-site-link i'));
  assert.ok(styles.includes('body.admin-page #adminSidebar .nav-link i'));
});

test('studio dashboard overrides shared light surfaces and contains table overflow', () => {
  assert.match(studioPage, /<body class="studio-dashboard">/);
  assert.ok(studioPage.indexOf('href="..\/css\/neon-theme.css"') < studioPage.indexOf('body.studio-dashboard .dash-sidebar'));
  assert.match(studioPage, /body\.studio-dashboard \.dash-sidebar\s*\{[^}]*background:\s*linear-gradient/);
  assert.match(studioPage, /body\.studio-dashboard \.dash-topbar\s*\{[^}]*background:\s*rgba\(8, 15, 45, \.78\) !important;/);
  assert.match(studioPage, /body\.studio-dashboard \.data-table thead th\s*\{[^}]*color:\s*#B8C6F0 !important;/);
  assert.match(studioPage, /body\.studio-dashboard \.act-btn\s*\{[^}]*background:\s*rgba\(9, 20, 57, \.78\) !important;/);
  assert.match(studioPage, /@media \(min-width: 821px\)[\s\S]*?body\.studio-dashboard \.dash-sidebar\s*\{[^}]*overflow-x:\s*hidden;/);
  assert.match(studioPage, /@media \(min-width: 561px\) and \(max-width: 1400px\)[\s\S]*?body\.studio-dashboard \.dash-tabs\s*\{[^}]*flex-wrap:\s*wrap;/);
  assert.match(studioPage, /@container studio-table \(min-width: 580px\) and \(max-width: 900px\)/);
});

test('client chat keeps its glass theme and readable controls over shared theme rules', () => {
  assert.match(chatPage, /<body class="client-chat-page">/);
  assert.ok(chatPage.indexOf('href="..\/css\/neon-theme.css"') < chatPage.indexOf('body.client-chat-page .chat-page'));
  assert.match(chatPage, /body\.client-chat-page \.chat-page\s*\{[^}]*background:\s*rgba\(8, 15, 45, \.92\) !important;/);
  assert.match(chatPage, /body\.client-chat-page \.chat-topbar\s*\{[^}]*background:\s*linear-gradient/);
  assert.match(chatPage, /body\.client-chat-page \.chat-input\s*\{[^}]*background:\s*rgba\(12, 21, 56, \.96\) !important;/);
  assert.match(chatPage, /body\.client-chat-page \.page-body \.chat-input \.input-field\[contenteditable="true"\]\s*\{[^}]*background:\s*transparent !important;/);
});

test('mobile chat back navigates for visitors and returns admins to conversations', () => {
  const backHandler = chatPage.match(/window\.backToConversations = \(\)=>\{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(backHandler);
  assert.match(backHandler, /if\(isOwner\)[\s\S]*?openSidebar\(\);[\s\S]*?return;/);
  assert.match(backHandler, /if\(adminMode\)[\s\S]*?openSidebar\(\);[\s\S]*?return;/);
  assert.match(backHandler, /window\.history\.length > 1[\s\S]*?window\.history\.back\(\)/);
  assert.match(backHandler, /window\.location\.assign\('\.\.\/index\.html#contact'\)/);
});

test('mobile chat sidebar toggle is beside the call action, not a floating control', () => {
  assert.match(chatPage, /id="topbarCall"[\s\S]*?<\/a>\s*<button class="btn-mobile-sidebar" id="mobileSidebarBtn"[^>]*aria-label="Open chat sidebar"/);
  assert.equal((chatPage.match(/<button class="btn-mobile-sidebar"/g) || []).length, 1);
  assert.match(chatPage, /\.btn-mobile-sidebar\s*\{\s*display:none;\s*position:static;/);
  assert.match(chatPage, /html:not\(\.admin-chat-mode\) \.btn-mobile-sidebar\{order:3;\}/);
});

test('project enquiries uses readable glass cards and a single-column mobile layout', () => {
  assert.match(enquiriesPage, /<body class="project-enquiries-page">/);
  assert.ok(enquiriesPage.indexOf('href="..\/css\/neon-theme.css"') < enquiriesPage.indexOf('body.project-enquiries-page .contact-card'));
  assert.match(enquiriesPage, /body\.project-enquiries-page \.contact-card\s*\{[^}]*background:\s*linear-gradient/);
  assert.match(enquiriesPage, /body\.project-enquiries-page :is\(\.filter-bar input, \.filter-select\)\s*\{[^}]*background:\s*rgba\(9, 20, 57, \.82\) !important;/);
  assert.match(enquiriesPage, /body\.project-enquiries-page \.cc-tags\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(enquiriesPage, /@media \(max-width: 760px\)[\s\S]*?body\.project-enquiries-page \.contacts-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);/);
});
