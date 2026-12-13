(function () {
  'use strict';

  const MOBILE_QUERY = '(max-width: 767.98px)';
  const preferredPrimary = ['dashboard', 'invoices', 'stock', 'bank-management'];
  const navMeta = {
    dashboard: { label: 'Home', icon: 'bi-house-door' },
    'mistri-dashboard': { label: 'Home', icon: 'bi-house-door' },
    invoices: { label: 'Sales', icon: 'bi-receipt-cutoff' },
    stock: { label: 'Stock', icon: 'bi-boxes' },
    'bank-management': { label: 'Bank', icon: 'bi-bank' },
    'mobile-banking': { label: 'Mobile Bank', icon: 'bi-phone' },
    loans: { label: 'Loan', icon: 'bi-cash-coin' },
    'reward-tokens': { label: 'Tokens', icon: 'bi-award' },
    'hr-management': { label: 'HR', icon: 'bi-person-vcard' },
    customers: { label: 'Customers', icon: 'bi-people' },
    suppliers: { label: 'Suppliers', icon: 'bi-truck' },
    purchases: { label: 'Purchase', icon: 'bi-box-seam' },
    expenses: { label: 'Expense', icon: 'bi-wallet2' },
    reports: { label: 'Reports', icon: 'bi-graph-up-arrow' },
    events: { label: 'Events', icon: 'bi-calendar-event' },
    mistris: { label: 'Mistri', icon: 'bi-person-gear' },
    settings: { label: 'Settings', icon: 'bi-sliders' }
  };

  let lastFocusedElement = null;

  function currentPage() {
    return document.body.dataset.page || '';
  }

  function cleanLabel(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  function collectVisibleLinks() {
    return Array.from(document.querySelectorAll('.sidebar-nav a[data-nav]'))
      .filter(link => {
        const style = window.getComputedStyle(link);
        return style.display !== 'none' && !link.hidden;
      })
      .map(link => {
        const nav = link.dataset.nav || '';
        const href = link.getAttribute('href') || '#';
        const originalIcon = link.querySelector('i');
        const meta = navMeta[nav] || {};
        return {
          nav,
          href,
          label: meta.label || cleanLabel(link.querySelector('span')?.textContent || link.textContent),
          fullLabel: cleanLabel(link.querySelector('span')?.textContent || link.textContent),
          icon: meta.icon || Array.from(originalIcon?.classList || []).find(name => name.startsWith('bi-')) || 'bi-grid'
        };
      });
  }

  function choosePrimary(links) {
    const byNav = new Map(links.map(item => [item.nav, item]));
    const selected = [];

    const page = currentPage();
    if (page === 'mistri-dashboard' && byNav.has('mistri-dashboard')) {
      selected.push(byNav.get('mistri-dashboard'));
    }

    preferredPrimary.forEach(nav => {
      const item = byNav.get(nav);
      if (item && !selected.some(existing => existing.nav === item.nav)) selected.push(item);
    });

    links.forEach(item => {
      if (selected.length < 4 && !selected.some(existing => existing.nav === item.nav)) selected.push(item);
    });

    return selected.slice(0, 4);
  }

  function navItemMarkup(item, page) {
    const active = item.nav === page;
    return `<a class="mobile-app-nav__item${active ? ' active' : ''}" href="${item.href}" data-mobile-nav="${item.nav}"${active ? ' aria-current="page"' : ''} aria-label="${item.fullLabel || item.label}">
      <i class="bi ${item.icon}" aria-hidden="true"></i>
      <span>${item.label}</span>
    </a>`;
  }

  function sheetLinkMarkup(item, page) {
    const active = item.nav === page;
    return `<a class="mobile-app-nav-sheet__link${active ? ' active' : ''}" href="${item.href}" data-mobile-sheet-nav="${item.nav}"${active ? ' aria-current="page"' : ''}>
      <i class="bi ${item.icon}" aria-hidden="true"></i>
      <span>${item.fullLabel || item.label}</span>
    </a>`;
  }

  function closeSheet(returnFocus) {
    document.body.classList.remove('mobile-app-nav-sheet-open');
    const moreButton = document.getElementById('mobileAppMoreButton');
    moreButton?.setAttribute('aria-expanded', 'false');
    if (returnFocus && lastFocusedElement instanceof HTMLElement) lastFocusedElement.focus();
  }

  function openSheet() {
    lastFocusedElement = document.activeElement;
    document.body.classList.add('mobile-app-nav-sheet-open');
    const moreButton = document.getElementById('mobileAppMoreButton');
    moreButton?.setAttribute('aria-expanded', 'true');
    window.setTimeout(() => document.getElementById('mobileAppSheetClose')?.focus(), 20);
  }

  function trapFocus(event) {
    if (event.key !== 'Tab' || !document.body.classList.contains('mobile-app-nav-sheet-open')) return;
    const sheet = document.getElementById('mobileAppNavSheet');
    if (!sheet) return;
    const focusable = Array.from(sheet.querySelectorAll('a[href], button:not([disabled])'))
      .filter(el => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function buildNavigation() {
    if (!window.matchMedia(MOBILE_QUERY).matches) return;
    if (document.querySelector('.mobile-app-nav')) return;

    const sidebar = document.querySelector('.sidebar');
    const links = collectVisibleLinks();
    if (!sidebar || !links.length) return;

    const page = currentPage();
    const primary = choosePrimary(links);
    const primaryNavs = new Set(primary.map(item => item.nav));
    const remaining = links.filter(item => !primaryNavs.has(item.nav));
    const moreIsActive = !primaryNavs.has(page);

    const nav = document.createElement('nav');
    nav.className = 'mobile-app-nav';
    nav.setAttribute('aria-label', 'Mobile application navigation');
    nav.style.setProperty('--mobile-nav-columns', String(primary.length + 1));
    nav.innerHTML = primary.map(item => navItemMarkup(item, page)).join('') + `
      <button class="mobile-app-nav__item${moreIsActive ? ' active' : ''}" type="button" id="mobileAppMoreButton" aria-haspopup="dialog" aria-expanded="false" aria-controls="mobileAppNavSheet">
        <i class="bi bi-grid" aria-hidden="true"></i>
        <span>More</span>
      </button>`;

    const backdrop = document.createElement('div');
    backdrop.className = 'mobile-app-nav-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');

    const sheet = document.createElement('section');
    sheet.className = 'mobile-app-nav-sheet';
    sheet.id = 'mobileAppNavSheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'mobileAppNavSheetTitle');
    sheet.innerHTML = `
      <div class="mobile-app-nav-sheet__handle" aria-hidden="true"></div>
      <div class="mobile-app-nav-sheet__header">
        <div>
          <h2 id="mobileAppNavSheetTitle">All Modules</h2>
          <p>Choose where you want to go</p>
        </div>
        <button class="mobile-app-nav-sheet__close" type="button" id="mobileAppSheetClose" aria-label="Close menu"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
      </div>
      <div class="mobile-app-nav-sheet__list">
        ${remaining.map(item => sheetLinkMarkup(item, page)).join('')}
        <button class="mobile-app-nav-sheet__link mobile-app-nav-sheet__link--logout" type="button" id="mobileAppLogoutButton">
          <i class="bi bi-box-arrow-left" aria-hidden="true"></i>
          <span>Logout</span>
        </button>
      </div>`;

    document.body.append(backdrop, sheet, nav);
    document.body.classList.remove('sidebar-drawer-open');
    document.body.classList.add('mobile-bottom-nav-ready');

    document.getElementById('mobileAppMoreButton')?.addEventListener('click', openSheet);
    document.getElementById('mobileAppSheetClose')?.addEventListener('click', () => closeSheet(true));
    backdrop.addEventListener('click', () => closeSheet(true));
    sheet.querySelectorAll('a[href]').forEach(link => link.addEventListener('click', () => closeSheet(false)));
    document.getElementById('mobileAppLogoutButton')?.addEventListener('click', () => {
      closeSheet(false);
      document.getElementById('logoutBtn')?.click();
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && document.body.classList.contains('mobile-app-nav-sheet-open')) {
        event.preventDefault();
        closeSheet(true);
      }
      trapFocus(event);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const mobileMedia = window.matchMedia(MOBILE_QUERY);
    window.requestAnimationFrame(() => window.requestAnimationFrame(buildNavigation));
    const handleViewportChange = event => {
      if (event.matches) {
        window.requestAnimationFrame(buildNavigation);
      } else {
        closeSheet(false);
      }
    };
    if (typeof mobileMedia.addEventListener === 'function') mobileMedia.addEventListener('change', handleViewportChange);
    else if (typeof mobileMedia.addListener === 'function') mobileMedia.addListener(handleViewportChange);
  });
})();
