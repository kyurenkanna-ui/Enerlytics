/* ==========================================================================
   Enerlytics – Electricity Bill Calculator Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Tariffs = window.EnerlyticsTariffs;
  const Calc = window.EnerlyticsCalc;
  const App = window.EnerlyticsApp;

  const CATEGORIES_BY_CONN = {
    domestic: [
      { value: 'LT-IA', label: 'LT-IA – Domestic (Bi-Monthly, 200 Free Units)' }
    ],
    commercial: [
      { value: 'LT-V', label: 'LT-V – Shops, Offices & Private Clinics' },
      { value: 'HT-III', label: 'HT-III – Malls, Hotels & Private Hospitals' },
      { value: 'LT-IIIB', label: 'LT-IIIB – Small & Medium Factories' },
      { value: 'HT-I', label: 'HT-I – HT Factories & IT Services' }
    ]
  };

  let currentConnType = 'domestic';

  function populateCategoryOptions(connType, preferredCategory) {
    const sel = document.getElementById('bill-category');
    const list = CATEGORIES_BY_CONN[connType] || CATEGORIES_BY_CONN.domestic;
    sel.innerHTML = list.map(function (c) {
      return '<option value="' + c.value + '">' + App.escapeHtml(c.label) + '</option>';
    }).join('');
    if (preferredCategory && list.some(function (c) { return c.value === preferredCategory; })) {
      sel.value = preferredCategory;
    }
    updateFieldVisibility();
  }

  function updateFieldVisibility() {
    const cat = document.getElementById('bill-category').value;
    const kwGroup = document.getElementById('group-contracted-kw');
    const kvaGroup = document.getElementById('group-demand-kva');
    const slabGroup = document.getElementById('group-slab-method');
    const durSelect = document.getElementById('bill-duration');
    const ruleNote = document.getElementById('tariff-rule-note');

    if (cat === 'LT-IA') {
      kwGroup.classList.add('hidden');
      kvaGroup.classList.add('hidden');
      slabGroup.classList.remove('hidden');
      durSelect.value = '2';
      ruleNote.innerHTML =
        '<div><strong>Domestic LT-IA Rule:</strong> The first <strong>200 units are always free</strong> even when consumption exceeds 500 units. Units are never double-counted across slabs.</div>';
    } else if (cat === 'LT-V' || cat === 'LT-IIIB') {
      kwGroup.classList.remove('hidden');
      kvaGroup.classList.add('hidden');
      slabGroup.classList.add('hidden');
      ruleNote.innerHTML =
        '<div><strong>Commercial (' + App.escapeHtml(cat) + '):</strong> Commercial connections receive <strong>0 free units</strong>. Fixed charges scale with Contracted Load (kW) and billing duration.</div>';
    } else {
      kwGroup.classList.add('hidden');
      kvaGroup.classList.remove('hidden');
      slabGroup.classList.add('hidden');
      ruleNote.innerHTML =
        '<div><strong>High Tension (' + App.escapeHtml(cat) + '):</strong> Commercial HT connections receive <strong>0 free units</strong>. Demand charges are calculated per kVA per month.</div>';
    }
  }

  function calculateAndRender() {
    const state = Storage.loadState();
    const category = document.getElementById('bill-category').value;
    const units = Number(document.getElementById('bill-units').value);
    const billingMonths = Number(document.getElementById('bill-duration').value);
    const loadKw = Number(document.getElementById('bill-load-kw').value);
    const demandKva = Number(document.getElementById('bill-demand-kva').value);
    const slabMethod = document.getElementById('bill-slab-method').value;
    const errEl = document.getElementById('bill-form-error');

    if (!Number.isFinite(units) || units < 0) {
      errEl.textContent = 'Consumption units must be 0 or greater.';
      errEl.classList.remove('hidden');
      return;
    }
    if (!Number.isFinite(loadKw) || loadKw < 0 || !Number.isFinite(demandKva) || demandKva < 0) {
      errEl.textContent = 'Contracted load/demand cannot be negative.';
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');

    // Clone tariffs and apply active simulator/calculator overrides without mutating saved rates unless user saves in Settings
    const tariffsClone = JSON.parse(JSON.stringify(state.tariffs));
    tariffsClone['LT-IA'].slabMethod = slabMethod;

    const result = Tariffs.calculateBill(units, tariffsClone, {
      category: category,
      billingMonths: billingMonths,
      contractedLoadKw: loadKw,
      contractedDemandKva: demandKva
    });

    document.getElementById('bill-out-cat-label').textContent = result.categoryName + ' · ' + result.billingMonths + ' Month(s)';
    document.getElementById('bill-out-total').textContent = App.formatCurrency(result.totalBill);

    document.getElementById('bill-output-summary').innerHTML =
      '<div class="overview-item"><span class="overview-item-label">Total Consumption</span><span class="overview-item-value mono">' + App.formatKwh(result.totalUnits) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Free Units Allowance</span><span class="overview-item-value mono text-success">' + App.formatKwh(result.freeUnits) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Chargeable Units</span><span class="overview-item-value mono">' + App.formatKwh(result.chargeableUnits) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Energy Charges</span><span class="overview-item-value mono">' + App.formatCurrency(result.energyCharges) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Fixed Charges</span><span class="overview-item-value mono">' + App.formatCurrency(result.fixedCharges) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Demand Charges</span><span class="overview-item-value mono">' + App.formatCurrency(result.demandCharges) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Other Configured Charges</span><span class="overview-item-value mono">' + App.formatCurrency(result.otherCharges) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Effective Average Cost / Unit</span><span class="overview-item-value mono">' + App.formatCurrency(result.effectiveRatePerUnit) + '/kWh</span></div>';

    const tbody = document.getElementById('bill-slab-tbody');
    if (result.slabBreakdown.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);">0 units entered.</td></tr>';
    } else {
      tbody.innerHTML = result.slabBreakdown.map(function (row) {
        return (
          '<tr>' +
          '  <td>' + App.escapeHtml(row.label) + (row.isFree ? ' <span class="badge badge-actual">Free</span>' : '') + '</td>' +
          '  <td class="text-right mono">' + row.units.toFixed(2) + '</td>' +
          '  <td class="text-right mono">' + App.formatCurrency(row.rate) + '</td>' +
          '  <td class="text-right mono"><strong>' + App.formatCurrency(row.amount) + '</strong></td>' +
          '</tr>'
        );
      }).join('');
    }

    document.getElementById('bill-disclaimer').textContent = Tariffs.DISCLAIMER + ' ' + result.notes.join(' ');
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'bill-calculator',
      title: 'Electricity Bill Calculator',
      subtitle: 'Tamil Nadu Domestic (LT-IA) & Commercial tariff estimator',
      onDataChange: function () {
        calculateAndRender();
        App.updateTopbarSampleBadge();
      }
    });

    const state = Storage.loadState();
    currentConnType = state.tariffs.activeConnectionType || 'domestic';
    document.getElementById('bill-load-kw').value = state.tariffs.contractedLoadKw || 10;
    document.getElementById('bill-demand-kva').value = state.tariffs.contractedDemandKva || 50;
    document.getElementById('bill-slab-method').value = (state.tariffs['LT-IA'] && state.tariffs['LT-IA'].slabMethod) || 'gross';

    const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
    if (summary.count > 0) {
      document.getElementById('bill-units').value = state.tariffs.activeCategory === 'LT-IA'
        ? summary.totalBimonthlyKwh
        : summary.totalMonthlyKwh;
    }

    const switcher = document.getElementById('conn-type-switcher');
    switcher.querySelectorAll('.segmented-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-conn') === currentConnType);
    });
    populateCategoryOptions(currentConnType, state.tariffs.activeCategory);

    switcher.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-conn]');
      if (!btn) return;
      currentConnType = btn.getAttribute('data-conn');
      switcher.querySelectorAll('.segmented-btn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      populateCategoryOptions(currentConnType);
      if (currentConnType === 'commercial') {
        document.getElementById('bill-duration').value = '1';
      }
      calculateAndRender();
    });

    document.getElementById('bill-category').addEventListener('change', function () {
      updateFieldVisibility();
      calculateAndRender();
    });

    ['bill-units', 'bill-duration', 'bill-load-kw', 'bill-demand-kva', 'bill-slab-method'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', calculateAndRender);
      document.getElementById(id).addEventListener('change', calculateAndRender);
    });

    document.getElementById('bill-calc-form').addEventListener('submit', function (e) {
      e.preventDefault();
      calculateAndRender();
    });

    document.getElementById('fill-from-appliances-btn').addEventListener('click', function () {
      const latestState = Storage.loadState();
      const s = Calc.summarizeAppliances(latestState.appliances, latestState.tariffs);
      if (s.count === 0) {
        App.showToast('No appliances registered yet. Add appliances first.', 'warning');
        return;
      }
      const months = Number(document.getElementById('bill-duration').value);
      document.getElementById('bill-units').value = months === 2 ? s.totalBimonthlyKwh : s.totalMonthlyKwh;
      calculateAndRender();
      App.showToast('Loaded ' + (months === 2 ? 'bi-monthly' : 'monthly') + ' units from registered appliances.');
    });

    calculateAndRender();
    App.refreshIcons();
  });
})();
