/* ==========================================================================
   Enerlytics – Shared App Shell, Navigation, Theme & UI Helpers
   ========================================================================== */

(function (global) {
  'use strict';

  const Storage = global.EnerlyticsStorage;

  const NAV_ITEMS = [
    { id: 'dashboard', label: 'Dashboard', href: 'index.html', icon: 'layout-dashboard', section: 'Core' },
    { id: 'appliances', label: 'My Appliances', href: 'appliances.html', icon: 'plug-zap', section: 'Core' },
    { id: 'analytics', label: 'Energy Analytics', href: 'analytics.html', icon: 'line-chart', section: 'Core' },
    { id: 'bill-calculator', label: 'Bill Calculator', href: 'bill-calculator.html', icon: 'receipt', section: 'Core' },
    { id: 'recommendations', label: 'Smart Insights', href: 'recommendations.html', icon: 'sparkles', section: 'Intelligence' },
    { id: 'simulator', label: 'What-If Simulator', href: 'simulator.html', icon: 'sliders-horizontal', section: 'Intelligence' },
    { id: 'reports', label: 'Reports', href: 'reports.html', icon: 'file-spreadsheet', section: 'Management' },
    { id: 'settings', label: 'Settings', href: 'settings.html', icon: 'settings', section: 'Management' }
  ];

  // Apply theme immediately on script load to prevent flash
  if (Storage) {
    Storage.setTheme(Storage.getTheme());
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(val) {
    const n = Number(val);
    const safe = Number.isFinite(n) ? n : 0;
    return '₹' + safe.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatKwh(val, decimals) {
    const n = Number(val);
    const safe = Number.isFinite(n) ? n : 0;
    const d = decimals !== undefined ? decimals : 2;
    return safe.toLocaleString('en-IN', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    }) + ' kWh';
  }

  function showToast(message, type) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = 'toast' + (type === 'error' ? ' toast-error' : type === 'warning' ? ' toast-warning' : '');
    toast.innerHTML = '<span>' + escapeHtml(message) + '</span>' +
      '<button type="button" class="btn btn-sm btn-secondary" aria-label="Dismiss">&times;</button>';
    toast.querySelector('button').addEventListener('click', function () {
      toast.remove();
    });
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.remove();
    }, 4200);
  }

  function showConfirmModal(options) {
    return new Promise(function (resolve) {
      const existing = document.getElementById('enerlytics-confirm-modal');
      if (existing) existing.remove();

      const modal = document.createElement('div');
      modal.id = 'enerlytics-confirm-modal';
      modal.className = 'modal-backdrop open';
      modal.innerHTML =
        '<div class="modal-dialog" role="dialog" aria-modal="true">' +
        '  <div class="modal-header">' +
        '    <h3>' + escapeHtml(options.title || 'Confirm Action') + '</h3>' +
        '    <button type="button" class="btn btn-sm btn-secondary" data-close>&times;</button>' +
        '  </div>' +
        '  <div class="modal-body">' +
        '    <p>' + escapeHtml(options.message || 'Are you sure you want to continue?') + '</p>' +
        '  </div>' +
        '  <div class="modal-footer">' +
        '    <button type="button" class="btn btn-secondary" data-cancel>' + escapeHtml(options.cancelText || 'Cancel') + '</button>' +
        '    <button type="button" class="btn ' + (options.danger ? 'btn-danger' : 'btn-primary') + '" data-confirm>' + escapeHtml(options.confirmText || 'Confirm') + '</button>' +
        '  </div>' +
        '</div>';

      function cleanup(result) {
        modal.remove();
        resolve(result);
      }

      modal.querySelector('[data-close]').addEventListener('click', function () { cleanup(false); });
      modal.querySelector('[data-cancel]').addEventListener('click', function () { cleanup(false); });
      modal.querySelector('[data-confirm]').addEventListener('click', function () { cleanup(true); });
      modal.addEventListener('click', function (e) {
        if (e.target === modal) cleanup(false);
      });

      document.body.appendChild(modal);
    });
  }

  function renderWelcomeModalIfNeeded(onDataChange) {
    const state = Storage.loadState();
    if (state.initialized || state.appliances.length > 0 || state.meterReadings.length > 0) {
      return;
    }

    const existing = document.getElementById('enerlytics-welcome-modal');
    if (existing) return;

    const modal = document.createElement('div');
    modal.id = 'enerlytics-welcome-modal';
    modal.className = 'modal-backdrop open';
    modal.innerHTML =
      '<div class="modal-dialog" role="dialog" aria-modal="true">' +
      '  <div class="modal-header">' +
      '    <div class="flex-center">' +
      '      <img src="https://kyurenkanna-ui.github.io/Enerlytics/logo.svg" alt="Enerlytics" width="32" height="32" />' +
      '      <div>' +
      '        <h3>Welcome to Enerlytics</h3>' +
      '        <p class="text-muted" style="font-size:0.78rem;">Understand Energy. Optimize Savings.</p>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="modal-body">' +
      '    <p style="margin-bottom:12px;">Enerlytics helps domestic and commercial consumers calculate appliance-wise energy usage, estimate Tamil Nadu electricity bills, compare actual meter readings, and simulate savings.</p>' +
      '    <div class="alert alert-info" style="margin-bottom:14px;">' +
      '      <div><strong>Local Browser Privacy:</strong> All appliances, meter readings, and tariff preferences are saved locally in your browser\'s LocalStorage. No data is sent to any external server.</div>' +
      '    </div>' +
      '    <p style="font-size:0.86rem;color:var(--text-secondary);">Choose how you would like to begin:</p>' +
      '  </div>' +
      '  <div class="modal-footer">' +
      '    <button type="button" class="btn btn-secondary" id="welcome-start-fresh">Start Fresh (Empty)</button>' +
      '    <button type="button" class="btn btn-primary" id="welcome-load-sample">Load Sample Demo Data</button>' +
      '  </div>' +
      '</div>';

    document.body.appendChild(modal);

    document.getElementById('welcome-start-fresh').addEventListener('click', function () {
      Storage.updateState(function (s) {
        s.initialized = true;
        s.isSampleData = false;
        return s;
      });
      modal.remove();
      showToast('Started with a clean workspace. Add your first appliance anytime!');
      if (typeof onDataChange === 'function') onDataChange();
    });

    document.getElementById('welcome-load-sample').addEventListener('click', function () {
      Storage.loadSampleData();
      modal.remove();
      showToast('Sample dataset loaded! You can clear it anytime from the top bar or Settings.');
      if (typeof onDataChange === 'function') onDataChange();
    });
  }

  const SVG_ICONS = {
    'layout-dashboard': '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    'plug-zap': '<path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="m2 22 3-3"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m18 3-4 4h6l-4 4"/>',
    'line-chart': '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
    'receipt': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    'sparkles': '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>',
    'sliders-horizontal': '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    'file-spreadsheet': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M8 13h2"/><path d="M14 13h2"/><path d="M8 17h2"/><path d="M14 17h2"/>',
    'settings': '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    'panel-left-close': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
    'menu': '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    'zap': '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    'indian-rupee': '<path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>',
    'activity': '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    'piggy-bank': '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/>',
    'trending-up': '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'alert-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'check-circle-2': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'gauge': '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    'pie-chart': '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
    'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>'
  };

  function refreshIcons() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('i[data-lucide]').forEach(function (el) {
      const name = el.getAttribute('data-lucide');
      const inner = SVG_ICONS[name];
      if (!inner) return;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const styleAttr = el.getAttribute('style');
      if (styleAttr) {
        svg.setAttribute('style', styleAttr);
      } else {
        svg.setAttribute('width', '18');
        svg.setAttribute('height', '18');
      }
      svg.innerHTML = inner;
      el.replaceWith(svg);
    });
    if (global.lucide && typeof global.lucide.createIcons === 'function') {
      global.lucide.createIcons();
    }
  }

  function buildSidebarHtml(activePageId) {
    let lastSection = '';
    const navHtml = NAV_ITEMS.map(function (item) {
      let sectionMarkup = '';
      if (item.section !== lastSection) {
        lastSection = item.section;
        sectionMarkup = '<div class="sidebar-section-title">' + escapeHtml(item.section) + '</div>';
      }
      const activeClass = item.id === activePageId ? ' active' : '';
      return (
        sectionMarkup +
        '<a href="' + item.href + '" class="nav-item' + activeClass + '" title="' + escapeHtml(item.label) + '">' +
        '  <span class="nav-icon"><i data-lucide="' + item.icon + '"></i></span>' +
        '  <span class="nav-label">' + escapeHtml(item.label) + '</span>' +
        '</a>'
      );
    }).join('');

    return (
      '<aside class="sidebar" id="app-sidebar" aria-label="Primary Navigation">' +
      '  <div class="sidebar-header">' +
      '    <a href="index.html" class="brand-link">' +
      '      <img src="https://kyurenkanna-ui.github.io/Enerlytics/logo.svg" alt="Enerlytics Logo" class="brand-logo" />' +
      '      <div class="brand-text">' +
      '        <span class="brand-name">Enerlytics</span>' +
      '        <span class="brand-tagline">Understand Energy. Optimize Savings.</span>' +
      '      </div>' +
      '    </a>' +
      '    <button type="button" class="btn btn-icon no-print" id="sidebar-collapse-btn" title="Toggle sidebar" aria-label="Toggle sidebar">' +
      '      <i data-lucide="panel-left-close"></i>' +
      '    </button>' +
      '  </div>' +
      '  <nav class="sidebar-nav">' + navHtml + '</nav>' +
      '  <div class="sidebar-footer">' +
      '    <div class="sidebar-footer-card">' +
      '      <strong>Software-Only Analytics</strong>' +
      '      <span>Data stored locally in your browser. Zero hardware required.</span>' +
      '    </div>' +
      '  </div>' +
      '</aside>' +
      '<div class="sidebar-overlay" id="sidebar-overlay"></div>'
    );
  }

  function buildTopbarHtml(pageTitle, pageSubtitle, state) {
    const theme = Storage.getTheme();
    const isDark = theme === 'dark';
    const sampleBadge = state.isSampleData
      ? '<button type="button" class="btn btn-sm btn-secondary" id="clear-sample-topbar-btn" title="Remove sample data and start fresh">' +
        '  <span class="badge badge-demo">Sample Data</span>' +
        '  <span class="btn-label">Clear Sample</span>' +
        '</button>'
      : '';

    return (
      '<header class="topbar">' +
      '  <div class="topbar-left">' +
      '    <button type="button" class="btn btn-icon" id="mobile-menu-btn" aria-label="Open navigation menu">' +
      '      <i data-lucide="menu"></i>' +
      '    </button>' +
      '    <div class="topbar-title-group">' +
      '      <h1 class="page-title">' + escapeHtml(pageTitle) + '</h1>' +
      '      <p class="page-subtitle">' + escapeHtml(pageSubtitle) + '</p>' +
      '    </div>' +
      '  </div>' +
      '  <div class="topbar-actions">' +
      sampleBadge +
      '    <a href="appliances.html" class="btn btn-sm btn-primary">' +
      '      <i data-lucide="plus" style="width:15px;height:15px;"></i>' +
      '      <span class="btn-label">Add Appliance</span>' +
      '    </a>' +
      '    <button type="button" class="btn btn-icon" id="theme-toggle-btn" title="Switch Light / Dark Theme" aria-label="Toggle color theme">' +
      '      <i data-lucide="' + (isDark ? 'sun' : 'moon') + '"></i>' +
      '    </button>' +
      '  </div>' +
      '</header>'
    );
  }

  function buildFooterHtml() {
    return (
      '<footer class="app-footer">' +
      '  <span><strong>Enerlytics</strong> – Smart Electricity Intelligence Platform</span>' +
      '  <span>Calculations are software estimates stored locally in your browser (LocalStorage).</span>' +
      '</footer>'
    );
  }

  function initShell(config) {
    const cfg = config || {};
    const activePage = cfg.activePage || 'dashboard';
    const title = cfg.title || 'Dashboard';
    const subtitle = cfg.subtitle || 'Understand Energy. Optimize Savings.';
    const onThemeChange = cfg.onThemeChange;
    const onDataChange = cfg.onDataChange;

    const appRoot = document.getElementById('app-shell');
    const pageBody = document.getElementById('page-content');
    if (!appRoot || !pageBody) return;

    if (Storage.getSidebarCollapsed()) {
      document.body.classList.add('sidebar-collapsed');
    }

    const state = Storage.loadState();

    // Inject sidebar before main-wrapper and topbar/footer inside main-wrapper
    const mainWrapper = document.createElement('div');
    mainWrapper.className = 'main-wrapper';
    mainWrapper.innerHTML = buildTopbarHtml(title, subtitle, state);

    pageBody.parentNode.removeChild(pageBody);
    mainWrapper.appendChild(pageBody);
    mainWrapper.insertAdjacentHTML('beforeend', buildFooterHtml());

    appRoot.innerHTML = buildSidebarHtml(activePage);
    appRoot.appendChild(mainWrapper);

    // Wire sidebar collapse (desktop)
    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', function () {
        if (window.innerWidth <= 960) {
          document.body.classList.remove('mobile-sidebar-open');
          return;
        }
        const collapsed = document.body.classList.toggle('sidebar-collapsed');
        Storage.setSidebarCollapsed(collapsed);
      });
    }

    // Wire mobile drawer
    const mobileBtn = document.getElementById('mobile-menu-btn');
    const overlay = document.getElementById('sidebar-overlay');
    if (mobileBtn) {
      mobileBtn.addEventListener('click', function () {
        if (window.innerWidth <= 960) {
          document.body.classList.toggle('mobile-sidebar-open');
        } else {
          const collapsed = document.body.classList.toggle('sidebar-collapsed');
          Storage.setSidebarCollapsed(collapsed);
        }
      });
    }
    if (overlay) {
      overlay.addEventListener('click', function () {
        document.body.classList.remove('mobile-sidebar-open');
      });
    }

    // Wire theme toggle (never resets user data!)
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        const next = Storage.getTheme() === 'dark' ? 'light' : 'dark';
        Storage.setTheme(next);
        themeBtn.innerHTML = '<i data-lucide="' + (next === 'dark' ? 'sun' : 'moon') + '"></i>';
        refreshIcons();
        if (typeof onThemeChange === 'function') {
          onThemeChange(next);
        }
        document.dispatchEvent(new CustomEvent('enerlytics:themechange', { detail: { theme: next } }));
      });
    }

    // Wire clear sample data button in topbar if visible
    const clearSampleBtn = document.getElementById('clear-sample-topbar-btn');
    if (clearSampleBtn) {
      clearSampleBtn.addEventListener('click', async function () {
        const ok = await showConfirmModal({
          title: 'Clear Sample Demo Data?',
          message: 'This will remove the sample appliances and sample meter readings while keeping your tariff settings and theme preference.',
          confirmText: 'Clear Sample Data',
          danger: true
        });
        if (!ok) return;
        Storage.clearSampleOrResetAll(true);
        clearSampleBtn.remove();
        showToast('Sample data cleared. Workspace is ready for your own entries.');
        if (typeof onDataChange === 'function') {
          onDataChange();
        } else {
          window.location.reload();
        }
      });
    }

    refreshIcons();
    renderWelcomeModalIfNeeded(function () {
      if (typeof onDataChange === 'function') {
        onDataChange();
      } else {
        window.location.reload();
      }
    });
  }

  function updateTopbarSampleBadge() {
    const state = Storage.loadState();
    const existing = document.getElementById('clear-sample-topbar-btn');
    if (!state.isSampleData && existing) {
      existing.remove();
    }
  }

  global.EnerlyticsApp = {
    NAV_ITEMS,
    initShell,
    refreshIcons,
    escapeHtml,
    formatCurrency,
    formatKwh,
    showToast,
    showConfirmModal,
    updateTopbarSampleBadge
  };
})(typeof window !== 'undefined' ? window : globalThis);
