// ═══════════════════════════════════════════════════
//  Shared Navbar — injected on every page
// ═══════════════════════════════════════════════════

import { auth, OWNER_EMAILS } from './firebase-config.js';
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db } from './firebase-config.js';
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { SERVICES, formatServicePrice } from './service-catalog.js';

export function injectNavbar(activePage = 'home') {
  const isSubpage = window.location.pathname.includes('/pages/');
  const root = isSubpage ? '../' : './';
  let stopNotificationListeners = null;

  // ─── HTML INJECT ───
  document.body.insertAdjacentHTML('afterbegin', `
    <a class="skip-link" href="#main-content">Skip to main content</a>
  `);

  if (!document.getElementById('main-content')) {
    const mainContent = document.querySelector('main') || document.querySelector('.page-body');
    if (mainContent) mainContent.id = 'main-content';
  }

  document.body.insertAdjacentHTML('afterbegin', `

    <!-- TOP NAV -->
    <nav class="top-nav">
      <a href="${root}index.html" class="logo" aria-label="Jexolyt home">
        <img class="brand-lockup-icon" src="${root}assets/jexolyt-icon-red.png" alt="" aria-hidden="true">
        <span class="brand-wordmark"><img class="brand-lockup-wordmark" src="${root}assets/jexolyt-wordmark-red.png" alt="JEXOLYT"></span>
      </a>
      <ul class="top-nav-links" aria-label="Primary navigation">
        <li><a href="${root}index.html#home" class="${activePage === 'home' ? 'active' : ''}">Home</a></li>
        <li><a href="${activePage === 'home' ? `${root}index.html#services` : `${root}services.html`}" class="${activePage === 'services' ? 'active' : ''}">Services</a></li>
        <li><a href="${root}index.html#about" class="${activePage === 'about' ? 'active' : ''}">Why Jexolyt</a></li>
        <li><a href="${root}index.html#contact" class="${activePage === 'contact' ? 'active' : ''}">Contact</a></li>
      </ul>
      <div class="search-wrap">
        <button type="button" class="search-icon" id="globalSearchButton" aria-label="Open search suggestions" aria-controls="globalSearchPanel" aria-expanded="false">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
        </button>
        <input type="search" id="globalSearch" aria-label="Search services, team members, projects, and sections" aria-controls="globalSearchPanel" aria-expanded="false" aria-autocomplete="list" autocomplete="off" placeholder="Search services, projects, team…" />
        ${activePage === 'home' ? '<kbd class="search-shortcut" aria-hidden="true">⌘K</kbd>' : ''}
        <section class="nav-search-panel" id="globalSearchPanel" role="dialog" aria-label="Search JEXOLYT" hidden>
          <div class="nav-search-panel-heading">
            <div><span>JEXOLYT QUICK SEARCH</span><strong id="globalSearchHeading">Popular services</strong></div>
            <div class="nav-search-panel-actions"><span>↑↓ to browse · Esc to close</span><button type="button" id="globalSearchClear" aria-label="Clear search" hidden>×</button></div>
          </div>
          <div class="nav-search-results" id="globalSearchResults" role="list"></div>
          <p class="nav-search-status" id="globalSearchStatus" role="status" aria-live="polite"></p>
        </section>
      </div>

      <!-- Hamburger — sirf mobile pe dikhega -->
      <button class="menu-toggle" id="menuToggle" type="button" aria-label="Toggle navigation" aria-controls="bottomNav" aria-expanded="false">&#9776;</button>

      <div class="nav-actions">
        <div class="home-nav-actions">
          <a class="home-nav-join" href="${root}pages/join.html">Join Us</a>
          <a class="home-nav-signin" href="${root}pages/login.html">Sign In</a>
        </div>
        <button class="icon-btn" id="notifBtn" title="Notifications" aria-label="Notifications" aria-expanded="false" aria-controls="notificationPanel" style="display:none;">
          <span class="notif-badge" id="notifBadge" style="display:none;"></span>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
        </button>
        <div class="notification-panel" id="notificationPanel" hidden>
          <div class="notification-panel-header">
            <strong>Notifications</strong>
            <span id="notifCountLabel">No unread notifications</span>
          </div>
          <div class="notification-items" id="notificationItems">
            <p class="notification-empty">Loading notifications…</p>
          </div>
          <a class="notification-all" href="${root}pages/dashboard.html">Open admin dashboard</a>
        </div>
        <div class="profile-wrap" style="position:relative;">
          <a href="${root}pages/login.html" class="profile-btn" id="profileBtn" title="Team sign in">R</a>
          <div class="profile-dropdown" id="profileDropdown" style="display:none;">
            <div class="pd-email" id="pdEmail"></div>
            <div class="pd-divider"></div>
            <a class="pd-item" id="clientAccountLink" href="${root}pages/client-account.html">My Account</a>
            <button class="pd-item" onclick="window._profileLogout()">Sign Out</button>
          </div>
        </div>
      </div>
    </nav>
    <div class="nav-search-backdrop" id="globalSearchBackdrop" hidden></div>

    <!-- BOTTOM NAV -->
    <nav class="bottom-nav" id="bottomNav">
      <ul class="nav-links" id="navLinks">
        <li><a href="${root}pages/professionals.html" class="${activePage === 'team' ? 'active' : ''}">Our Team</a></li>
        <li><a href="${root}pages/projects.html" class="${activePage === 'projects' ? 'active' : ''}">Projects</a></li>
        <li><a href="${root}pages/service-pricing.html" class="${activePage === 'project-planner' ? 'active' : ''}">Plan a Project</a></li>
        <li><a href="${root}pages/chat - Copy.html">Project Chat</a></li>
        <li><a href="${root}pages/member-dashboard.html" id="memberDashboardLink" style="display:none;">Member Dashboard</a></li>
        <li><a href="${root}pages/dashboard.html" class="${activePage === 'dashboard' ? 'active' : ''}" id="dashLink" style="display:none;">Dashboard</a></li>
         <li><a href="${root}pages/staff-dashboard.html" class="${activePage==='team'?'active':''}" id="teamLink" style="display:none;">Staff workspace</a></li>
        <li><a href="${root}pages/your-contact.html" class="${activePage === 'your-contact' ? 'active' : ''}" id="yourContactLink" style="display:none;">Your Contact</a></li>
      </ul>
    </nav>

    <!-- TOAST CONTAINER -->
    <div class="toast-container" id="toastContainer"></div>
  `);

  // ─── MOBILE TOGGLE — HTML inject hone ke TURANT baad ───
  const menuToggle = document.getElementById('menuToggle');
  const bottomNav  = document.getElementById('bottomNav');
  const globalSearch = document.getElementById('globalSearch');
  const globalSearchButton = document.getElementById('globalSearchButton');
  const globalSearchPanel = document.getElementById('globalSearchPanel');
  const globalSearchBackdrop = document.getElementById('globalSearchBackdrop');
  const globalSearchResults = document.getElementById('globalSearchResults');
  const globalSearchHeading = document.getElementById('globalSearchHeading');
  const globalSearchStatus = document.getElementById('globalSearchStatus');
  const globalSearchClear = document.getElementById('globalSearchClear');
  const serviceRoutes = {
    graphics: 'graphic-design.html',
    website: 'website-development.html',
    webapp: 'full-stack-web-apps.html',
    design: 'uiux-design.html',
    maintenance: 'website-maintenance.html'
  };
  const searchPages = [
    { title: 'Graphic design services', category: 'Design & Creative', text: 'Social media graphics, branding, thumbnails, and promotional design.', href: 'pages/graphic-design.html', terms: 'logo instagram facebook linkedin carousel youtube poster banner brochure flyer' },
    { title: 'Website development services', category: 'Web & Technology', text: 'Business websites, landing pages, portfolios, and website packages.', href: 'pages/website-development.html', terms: 'portfolio landing company agency startup school college restaurant blog' },
    { title: 'Full-stack web apps', category: 'Web & Technology', text: 'Custom applications, management systems, dashboards, and portals.', href: 'pages/full-stack-web-apps.html', terms: 'crm erp lms admin dashboard management api database authentication' },
    { title: 'UI/UX design packages', category: 'Design & Creative', text: 'Figma screens, wireframes, prototypes, and design systems.', href: 'pages/uiux-design.html', terms: 'figma wireframe prototype dashboard mobile app redesign' },
    { title: 'Website maintenance plans', category: 'Web & Technology', text: 'Monthly website care, annual plans, and one-time support services.', href: 'pages/website-maintenance.html', terms: 'care support bug fix speed security backup updates hosting emergency malware seo' },
    { title: 'All services', category: 'Services', text: 'Browse every JEXOLYT service and starting price.', href: 'services.html', terms: 'catalog' },
    { title: 'Plan your project', category: 'Project planning', text: 'Compare packages, add services, and request a project estimate.', href: 'pages/service-pricing.html', terms: 'estimate quote package budget' },
    { title: 'Projects', category: 'Portfolio', text: 'Explore work shared by our professional community.', href: 'pages/projects.html', terms: 'portfolio work case study' },
    { title: 'Our professionals', category: 'Team', text: 'Meet the people and skills in the JEXOLYT network.', href: 'pages/professionals.html', terms: 'team people freelancers' },
    { title: 'Contact JEXOLYT', category: 'Contact', text: 'Share your project brief with the JEXOLYT team.', href: 'index.html#contact', terms: 'message enquiry email' },
    { title: 'Join JEXOLYT', category: 'Join the team', text: 'Explore opportunities to work with the JEXOLYT professional network.', href: 'pages/join.html', terms: 'join us freelancer professional work opportunity' },
    { title: 'Sign in', category: 'Account', text: 'Sign in to your JEXOLYT account and workspace.', href: 'pages/login.html', terms: 'login log in client staff member account' },
    { title: 'Create a client account', category: 'Account', text: 'Register to manage project requests, quotes, and payments.', href: 'pages/client-register.html', terms: 'sign up signup register new customer client' },
    { title: 'My client account', category: 'Account', text: 'Review your project requests, quotations, and payment status.', href: 'pages/client-account.html', terms: 'orders quotation payment request account client' },
    { title: 'Project chat', category: 'Project support', text: 'Open your project conversations and messages.', href: 'pages/chat%20-%20Copy.html', terms: 'chat conversation message support project client' }
  ];
  const normalizeSearch = value => value.toLowerCase()
    .replace(/[₹,]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b([a-z]+)s\b/g, '$1')
    .trim();

  const addSearchResult = match => {
    const link = document.createElement('a');
    link.className = 'nav-search-result';
    link.href = match.href;
    link.setAttribute('role', 'listitem');
    const icon = document.createElement('span');
    icon.className = 'nav-search-result-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = match.icon || '↗';
    const content = document.createElement('span');
    content.className = 'nav-search-result-copy';
    const category = document.createElement('small');
    category.textContent = match.category;
    const title = document.createElement('strong');
    title.textContent = match.title;
    const description = document.createElement('span');
    description.textContent = match.text;
    content.append(category, title, description);
    const arrow = document.createElement('span');
    arrow.className = 'nav-search-result-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    link.append(icon, content, arrow);
    link.addEventListener('click', closeGlobalSearch);
    globalSearchResults.append(link);
  };

  function renderGlobalSearch() {
    const term = globalSearch.value.trim();
    const normalized = normalizeSearch(term);
    const queryTerms = normalized.split(' ').filter(Boolean);
    const includesQuery = value => {
      const searchableText = normalizeSearch(value);
      return queryTerms.every(queryTerm => searchableText.includes(queryTerm));
    };
    const serviceResults = normalized ? SERVICES
      .filter(service => includesQuery(`${service.name} ${service.category} ${service.description} ${formatServicePrice(service)}`))
      .map(service => ({
        title: service.name,
        category: service.category,
        icon: service.icon,
        href: `${root}pages/${serviceRoutes[service.id] || `service-pricing.html?service=${encodeURIComponent(service.id)}`}`,
        text: `${service.description} Starting at ${formatServicePrice(service)}.`
      })) : [];
    const pageResults = normalized ? searchPages
      .filter(page => !serviceResults.some(service => service.href === `${root}${page.href}`) &&
        includesQuery(`${page.title} ${page.category} ${page.text} ${page.terms}`))
      .map(page => ({ ...page, href: `${root}${page.href}`, icon: '↗' })) : [];
    const popularIds = ['website', 'graphics', 'maintenance', 'webapp'];
    const matches = normalized
      ? [...serviceResults, ...pageResults].sort((first, second) => {
        const score = item => {
          const title = normalizeSearch(item.title);
          if (title === normalized) return 100;
          if (title.startsWith(normalized)) return 80;
          if (title.includes(normalized)) return 60;
          return 20;
        };
        return score(second) - score(first);
      })
      : popularIds.map(id => SERVICES.find(service => service.id === id)).filter(Boolean).map(service => ({
        title: service.name,
        category: service.category,
        icon: service.icon,
        href: `${root}pages/${serviceRoutes[service.id] || `service-pricing.html?service=${encodeURIComponent(service.id)}`}`,
        text: `${service.description} Starting at ${formatServicePrice(service)}.`
      }));

    globalSearchResults.replaceChildren();
    globalSearchHeading.textContent = normalized ? 'Search results' : 'Popular services';
    globalSearchClear.hidden = !term;
    globalSearchStatus.textContent = normalized
      ? `${matches.length} result${matches.length === 1 ? '' : 's'} for “${term}”.`
      : 'Type to search services, pricing, projects, and more.';
    globalSearch.setAttribute('aria-expanded', 'true');
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'nav-search-empty';
      empty.textContent = 'No matches yet. Try a service name, project type, or team search.';
      globalSearchResults.append(empty);
      return;
    }
    matches.forEach(addSearchResult);
  }

  function openGlobalSearch() {
    globalSearchPanel.hidden = false;
    globalSearchBackdrop.hidden = false;
    globalSearchButton.setAttribute('aria-expanded', 'true');
    renderGlobalSearch();
  }

  function closeGlobalSearch() {
    globalSearchPanel.hidden = true;
    globalSearchBackdrop.hidden = true;
    globalSearchButton.setAttribute('aria-expanded', 'false');
    globalSearch.setAttribute('aria-expanded', 'false');
  }

  globalSearchButton.addEventListener('click', () => {
    openGlobalSearch();
    globalSearch.focus();
  });
  globalSearch.addEventListener('focus', openGlobalSearch);
  globalSearch.addEventListener('input', openGlobalSearch);
  globalSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeGlobalSearch();
      globalSearch.blur();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      globalSearchResults.querySelector('.nav-search-result')?.focus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      globalSearchResults.querySelector('.nav-search-result')?.focus();
    }
  });
  globalSearchResults.addEventListener('keydown', event => {
    const results = [...globalSearchResults.querySelectorAll('.nav-search-result')];
    const currentIndex = results.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      closeGlobalSearch();
      globalSearchButton.focus();
    } else if (results.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      results[(currentIndex + direction + results.length) % results.length].focus();
    }
  });
  globalSearchClear.addEventListener('click', () => {
    globalSearch.value = '';
    renderGlobalSearch();
    globalSearch.focus();
  });
  globalSearchBackdrop.addEventListener('click', closeGlobalSearch);
  document.addEventListener('click', event => {
    if (!document.querySelector('.search-wrap').contains(event.target)) closeGlobalSearch();
  });

  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && globalSearch.offsetParent !== null) {
      event.preventDefault();
      openGlobalSearch();
      globalSearch.focus();
    }
  });

  if (menuToggle && bottomNav) {
    menuToggle.addEventListener('click', () => {
      bottomNav.classList.toggle('open');
      const isOpen = bottomNav.classList.contains('open');
      menuToggle.textContent = isOpen ? '✕' : '☰';
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    // Kisi bhi link pe click karo — menu band ho jaye
    document.querySelectorAll('#navLinks a, .top-nav-links a').forEach(link => {
      link.addEventListener('click', () => {
        bottomNav.classList.remove('open');
        menuToggle.textContent = '☰';
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && bottomNav.classList.contains('open')) {
        bottomNav.classList.remove('open');
        menuToggle.textContent = '☰';
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 768) {
        bottomNav.classList.remove('open');
        menuToggle.textContent = '☰';
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  const notifBtn = document.getElementById('notifBtn');
  const notificationPanel = document.getElementById('notificationPanel');
  if (notifBtn && notificationPanel) {
    notifBtn.addEventListener('click', () => {
      const isOpen = !notificationPanel.hidden;
      notificationPanel.hidden = isOpen;
      notifBtn.setAttribute('aria-expanded', String(!isOpen));
    });

    document.addEventListener('click', (event) => {
      if (!notifBtn.contains(event.target) && !notificationPanel.contains(event.target)) {
        notificationPanel.hidden = true;
        notifBtn.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        notificationPanel.hidden = true;
        notifBtn.setAttribute('aria-expanded', 'false');
      }
    });

    notificationPanel.addEventListener('click', async (event) => {
      const markReadButton = event.target instanceof Element
        ? event.target.closest('[data-notification-id]')
        : null;
      if (!markReadButton) return;

      markReadButton.disabled = true;
      try {
        await updateDoc(
          doc(db, markReadButton.dataset.notificationCollection, markReadButton.dataset.notificationId),
          { read: true }
        );
      } catch (error) {
        markReadButton.disabled = false;
        console.error('Could not mark notification as read:', error);
        showToast('Could not mark notification as read. Please try again.', 'error');
      }
    });
  }

  // ─── PROFILE DROPDOWN STYLES ───
  if (!document.getElementById('navDropdownStyle')) {
    const s = document.createElement('style');
    s.id = 'navDropdownStyle';
    s.textContent = `
      .profile-wrap { position: relative; }
      .profile-dropdown {
        position: absolute; top: calc(100% + 8px); right: 0;
        background: var(--white); border: 1px solid var(--border);
        border-radius: 12px; box-shadow: 0 8px 32px rgba(26,20,16,0.12);
        padding: 6px; min-width: 180px; z-index: 200;
      }
      .pd-email { padding: 8px 10px; font-size: 0.9rem; color: var(--muted); word-break: break-all; }
      .pd-divider { height: 1px; background: var(--border-soft); margin: 4px 0; }
      .pd-item {
        display: block; width: 100%; padding: 8px 10px; border-radius: 8px; border: none;
        background: transparent; font-family: var(--font-body);
        font-size: 0.9rem; font-weight: 500; color: var(--text);
        cursor: pointer; text-align: left; text-decoration: none; transition: background 0.15s;
      }
      .pd-item:hover { background: var(--light); }
    `;
    document.head.appendChild(s);
  }

  // ─── AUTH STATE ───
  onAuthStateChanged(auth, (user) => {
    const profileBtn       = document.getElementById('profileBtn');
    const dashLink         = document.getElementById('dashLink');
    const memberDashboardLink = document.getElementById('memberDashboardLink');
    const teamLink         = document.getElementById('teamLink');
    const yourContactLink  = document.getElementById('yourContactLink');
    const notifBtn         = document.getElementById('notifBtn');

    if (stopNotificationListeners) {
      stopNotificationListeners();
      stopNotificationListeners = null;
    }
    [dashLink, memberDashboardLink, teamLink, yourContactLink, notifBtn].forEach((link) => {
      if (link) link.style.display = 'none';
    });
    const notificationPanel = document.getElementById('notificationPanel');
    if (notificationPanel) notificationPanel.hidden = true;
    if (notifBtn) notifBtn.setAttribute('aria-expanded', 'false');

    if (user && !user.isAnonymous) {
      const profileName = user.displayName?.trim();
      const profileInitials = profileName
        ? profileName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
        : (user.email?.[0] || 'J').toUpperCase();
      profileBtn.replaceChildren();
      if (user.photoURL) {
        const avatar = document.createElement('img');
        avatar.className = 'profile-avatar';
        avatar.src = user.photoURL;
        avatar.alt = '';
        avatar.setAttribute('aria-hidden', 'true');
        profileBtn.appendChild(avatar);
      } else {
        profileBtn.textContent = profileInitials;
      }
      profileBtn.title       = profileName || user.email || 'Jexolyt profile';
      profileBtn.setAttribute('aria-label', `Open profile menu${profileName ? ` for ${profileName}` : ''}`);
      profileBtn.style.background = 'linear-gradient(135deg, var(--brand-primary), var(--brand-hover))';
      profileBtn.href        = '#';
      document.querySelector('.profile-wrap')?.classList.add('is-signed-in');
      const homeSignIn = document.querySelector('.home-nav-signin');
      if (homeSignIn) homeSignIn.style.display = 'none';

      profileBtn.onclick = (e) => {
        e.preventDefault();
        const pd      = document.getElementById('profileDropdown');
        const pdEmail = document.getElementById('pdEmail');
        pdEmail.textContent = user.email || profileName || 'Signed in to Jexolyt';
        pd.style.display = pd.style.display === 'none' ? 'block' : 'none';
        profileBtn.setAttribute('aria-expanded', String(pd.style.display !== 'none'));
      };

      document.addEventListener('click', (e) => {
        const wrap = document.querySelector('.profile-wrap');
        if (wrap && !wrap.contains(e.target)) {
          const pd = document.getElementById('profileDropdown');
          if (pd) {
            pd.style.display = 'none';
            profileBtn.setAttribute('aria-expanded', 'false');
          }
        }
      });

      window._profileLogout = () => {
        if (confirm('Sign out of your JEXOLYT account?')) {
          signOut(auth).then(() => { window.location.href = root + 'index.html'; });
        }
      };


      // happy birthday
      const isOwner = OWNER_EMAILS.map(e => e.toLowerCase()).includes((user.email || '').toLowerCase());
      if (isOwner) {
        if (dashLink)        dashLink.style.display       = 'block';
        if (yourContactLink) yourContactLink.style.display = 'block';
        if (notifBtn)        notifBtn.style.display        = 'flex';
        stopNotificationListeners = listenNotifications(notifBtn);
      }

      (async () => {
        try {
          const staffSnapshot = user.email
            ? await getDoc(doc(db, 'team', user.email.toLowerCase()))
            : null;
          if (staffSnapshot?.exists() && staffSnapshot.data().active !== false) {
            if (teamLink) teamLink.style.display = 'block';
            return;
          }

          const memberSnapshot = await getDoc(doc(db, 'members', user.uid));
          if (memberDashboardLink && memberSnapshot.exists()) {
            memberDashboardLink.style.display = 'block';
            if (memberSnapshot.data().accountStatus === 'approved') {
              memberDashboardLink.classList.add('active');
            }
          }
        } catch (error) {
          console.error('Could not load account workspace navigation state:', error);
        }
      })();

    } else {
      if (profileBtn) {
        profileBtn.replaceChildren();
        profileBtn.textContent      = 'R';
        profileBtn.title            = 'Jexolyt team sign in';
        profileBtn.setAttribute('aria-label', 'Sign in to Jexolyt');
        profileBtn.setAttribute('aria-expanded', 'false');
        profileBtn.style.background = 'var(--text-strong)';
        profileBtn.href             = root + 'pages/login.html';
        profileBtn.onclick          = null;
      }
      document.querySelector('.profile-wrap')?.classList.remove('is-signed-in');
      const homeSignIn = document.querySelector('.home-nav-signin');
      if (homeSignIn) homeSignIn.style.display = '';
    }
  });

}

// ─── NOTIFICATIONS ───
function listenNotifications(btn) {
  const badge = document.getElementById('notifBadge');
  const panel = document.getElementById('notificationItems');
  const countLabel = document.getElementById('notifCountLabel');
  const sourceNames = ['notifications', 'contacts', 'applications'];
  const notificationsBySource = new Map(sourceNames.map((name) => [name, []]));
  const loadingSources = new Set(sourceNames);
  const failedSources = new Set();

  const renderNotifications = () => {
    const unread = sourceNames
      .flatMap((source) => notificationsBySource.get(source).map((notification) => ({ ...notification, source })))
      .sort((a, b) => (b.data.createdAt?.toMillis?.() || 0) - (a.data.createdAt?.toMillis?.() || 0));

    badge.style.display = unread.length > 0 ? 'grid' : 'none';
    badge.textContent = unread.length > 99 ? '99+' : String(unread.length);
    badge.title = unread.length > 0 ? `${unread.length} unread` : '';
    btn.setAttribute('aria-label', unread.length ? `Notifications, ${unread.length} unread` : 'Notifications');
    countLabel.textContent = unread.length
      ? `${unread.length} unread`
      : failedSources.size
        ? 'Unable to load notifications'
        : 'No unread notifications';
    panel.replaceChildren();

    if (!unread.length) {
      const empty = document.createElement('p');
      empty.className = 'notification-empty';
      empty.textContent = loadingSources.size
        ? 'Loading notifications…'
        : failedSources.size
          ? 'Notifications could not be loaded. Please try again later.'
          : 'You’re all caught up.';
      if (failedSources.size) empty.classList.add('notification-error');
      panel.appendChild(empty);
      return;
    }

    unread.slice(0, 5).forEach((notification) => {
      const item = document.createElement('div');
      item.className = 'notification-item';

      const message = document.createElement('p');
      message.className = 'notification-message';
      const data = notification.data;
      if (notification.source === 'contacts') {
        message.textContent = `${data.name || 'A visitor'} sent a new enquiry${data.service ? ` about ${data.service}` : ''}.`;
      } else if (notification.source === 'applications') {
        message.textContent = `${data.name || 'Someone'} applied to join${data.role ? ` as ${data.role}` : ''}.`;
      } else {
        message.textContent = typeof data.message === 'string'
          ? data.message
          : 'You have a new notification.';
      }

      const time = document.createElement('time');
      time.className = 'notification-time';
      const createdAt = data.createdAt?.toDate?.();
      if (createdAt) {
        time.dateTime = createdAt.toISOString();
        time.textContent = createdAt.toLocaleString('en-IN');
      }

      const markReadButton = document.createElement('button');
      markReadButton.type = 'button';
      markReadButton.className = 'notification-mark-read';
      markReadButton.dataset.notificationId = notification.id;
      markReadButton.dataset.notificationCollection = notification.source;
      markReadButton.textContent = 'Mark read';

      item.append(message, time, markReadButton);
      panel.appendChild(item);
    });
  };

  const unsubscribe = sourceNames.map((source) => onSnapshot(
    query(collection(db, source), where('read', '==', false)),
    (snap) => {
      notificationsBySource.set(source, snap.docs.map((notification) => ({
        id: notification.id,
        data: notification.data()
      })));
      loadingSources.delete(source);
      failedSources.delete(source);
      renderNotifications();
    },
    (error) => {
      loadingSources.delete(source);
      failedSources.add(source);
      console.error(`Could not load ${source} notifications:`, error);
      renderNotifications();
    }
  ));

  return () => unsubscribe.forEach((stop) => stop());
}

// ─── TOAST ───
export function showToast(message, type = 'default') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = document.createElement('span');
  icon.textContent = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
  toast.append(icon, document.createTextNode(` ${message}`));
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}