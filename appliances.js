/* ==========================================================================
   Enerlytics – My Appliances Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Tariffs = window.EnerlyticsTariffs;
  const Calc = window.EnerlyticsCalc;
  const App = window.EnerlyticsApp;

  const PRESETS = {
    ac: { name: 'Split Air Conditioner', category: 'Cooling and Heating', watts: 1500, quantity: 1, dailyHours: 6, daysPerMonth: 30, standbyWatts: 4, standbyHours: 18 },
    fridge: { name: 'Refrigerator', category: 'Kitchen Appliances', watts: 160, quantity: 1, dailyHours: 12, daysPerMonth: 30, standbyWatts: 0, standbyHours: 0 },
    fan: { name: 'Ceiling Fan', category: 'Cooling and Heating', watts: 75, quantity: 1, dailyHours: 10, daysPerMonth: 30, standbyWatts: 0, standbyHours: 0 },
    led: { name: 'LED Bulb', category: 'Lighting', watts: 9, quantity: 4, dailyHours: 5, daysPerMonth: 30, standbyWatts: 0, standbyHours: 0 },
    tv: { name: 'Television', category: 'Entertainment', watts: 110, quantity: 1, dailyHours: 4, daysPerMonth: 30, standbyWatts: 6, standbyHours: 20 },
    wm: { name: 'Washing Machine', category: 'Washing and Cleaning', watts: 500, quantity: 1, dailyHours: 1, daysPerMonth: 20, standbyWatts: 2, standbyHours: 8 },
    laptop: { name: 'Laptop', category: 'Computing and Electronics', watts: 65, quantity: 1, dailyHours: 8, daysPerMonth: 25, standbyWatts: 3, standbyHours: 12 },
    desktop: { name: 'Desktop Computer', category: 'Computing and Electronics', watts: 250, quantity: 1, dailyHours: 6, daysPerMonth: 25, standbyWatts: 5, standbyHours: 16 },
    geyser: { name: 'Water Heater', category: 'Cooling and Heating', watts: 2000, quantity: 1, dailyHours: 0.75, daysPerMonth: 30, standbyWatts: 0, standbyHours: 0 },
    microwave: { name: 'Microwave Oven', category: 'Kitchen Appliances', watts: 1200, quantity: 1, dailyHours: 0.5, daysPerMonth: 30, standbyWatts: 3, standbyHours: 23 }
  };

  function getFormValues() {
    return {
      id: document.getElementById('app-edit-id').value.trim(),
      name: document.getElementById('app-name').value.trim(),
      brand: document.getElementById('app-brand').value.trim(),
      model: document.getElementById('app-model').value.trim(),
      category: document.getElementById('app-category').value,
      watts: Number(document.getElementById('app-watts').value),
      quantity: Number(document.getElementById('app-qty').value),
      dailyHours: Number(document.getElementById('app-hours').value),
      daysPerMonth: Number(document.getElementById('app-days').value),
      standbyWatts: Number(document.getElementById('app-standby-watts').value || 0),
      standbyHours: Number(document.getElementById('app-standby-hours').value || 0),
      notes: document.getElementById('app-notes').value.trim()
    };
  }

  function validateForm(v) {
    if (!v.name) return 'Please enter an appliance name.';
    if (!Number.isFinite(v.watts) || v.watts <= 0) return 'Rated power (Watts) must be greater than 0.';
    if (!Number.isFinite(v.quantity) || v.quantity < 1 || !Number.isInteger(v.quantity)) return 'Quantity must be a whole number of at least 1.';
    if (!Number.isFinite(v.dailyHours) || v.dailyHours < 0 || v.dailyHours > 24) return 'Daily operating hours must be between 0 and 24.';
    if (!Number.isFinite(v.daysPerMonth) || v.daysPerMonth < 1 || v.daysPerMonth > 31) return 'Operating days per month must be between 1 and 31.';
    if (!Number.isFinite(v.standbyWatts) || v.standbyWatts < 0) return 'Standby power cannot be negative.';
    if (!Number.isFinite(v.standbyHours) || v.standbyHours < 0 || v.standbyHours > 24) return 'Standby hours must be between 0 and 24.';
    if (v.dailyHours + v.standbyHours > 24) return 'Active daily hours + standby hours cannot exceed 24 hours in a day.';
    return null;
  }

  function updateLivePreview() {
    const v = getFormValues();
    const m = Calc.calculateApplianceMetrics(v);
    const state = Storage.loadState();
    const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
    const currentUnits = state.tariffs.activeCategory === 'LT-IA' ? summary.totalBimonthlyKwh : summary.totalMonthlyKwh;
    const rateFallback = currentUnits > 0 && summary.billEstimate.effectiveRatePerUnit > 0
      ? summary.billEstimate.effectiveRatePerUnit
      : (state.tariffs.activeCategory === 'LT-IA' ? state.tariffs['LT-IA'].slab101to400 : Tariffs.calculateBill(m.monthlyKwh, state.tariffs).effectiveRatePerUnit);

    document.getElementById('prev-daily').textContent = App.formatKwh(m.dailyKwh);
    document.getElementById('prev-monthly').textContent = App.formatKwh(m.monthlyKwh);
    document.getElementById('prev-bimonthly').textContent = App.formatKwh(m.bimonthlyKwh);
    document.getElementById('prev-cost').textContent = App.formatCurrency(Calc.round2(m.monthlyKwh * rateFallback));
  }

  function resetForm() {
    document.getElementById('appliance-form').reset();
    document.getElementById('app-edit-id').value = '';
    document.getElementById('app-qty').value = '1';
    document.getElementById('app-days').value = '30';
    document.getElementById('app-standby-watts').value = '0';
    document.getElementById('app-standby-hours').value = '0';
    document.getElementById('appliance-form-title').textContent = 'Register New Appliance';
    document.getElementById('app-submit-btn').textContent = 'Save Appliance';
    document.getElementById('app-cancel-edit-btn').classList.add('hidden');
    document.getElementById('appliance-form-error').classList.add('hidden');
    document.getElementById('quick-preset-select').value = '';
    updateLivePreview();
  }

  function startEditAppliance(appliance) {
    document.getElementById('app-edit-id').value = appliance.id;
    document.getElementById('app-name').value = appliance.name || '';
    document.getElementById('app-brand').value = appliance.brand || '';
    document.getElementById('app-model').value = appliance.model || '';
    document.getElementById('app-category').value = appliance.category || 'Other';
    document.getElementById('app-watts').value = appliance.watts;
    document.getElementById('app-qty').value = appliance.quantity;
    document.getElementById('app-hours').value = appliance.dailyHours;
    document.getElementById('app-days').value = appliance.daysPerMonth;
    document.getElementById('app-standby-watts').value = appliance.standbyWatts || 0;
    document.getElementById('app-standby-hours').value = appliance.standbyHours || 0;
    document.getElementById('app-notes').value = appliance.notes || '';

    document.getElementById('appliance-form-title').textContent = 'Edit Appliance: ' + appliance.name;
    document.getElementById('app-submit-btn').textContent = 'Update Appliance';
    document.getElementById('app-cancel-edit-btn').classList.remove('hidden');
    document.getElementById('appliance-form-error').classList.add('hidden');
    updateLivePreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderTable() {
    const state = Storage.loadState();
    const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
    const search = (document.getElementById('appliance-search').value || '').trim().toLowerCase();
    const filterCat = document.getElementById('appliance-filter-category').value;
    const sortBy = document.getElementById('appliance-sort').value;

    document.getElementById('appliance-total-count').textContent = String(summary.count);
    document.getElementById('appliance-totals-summary').textContent =
      'Total Estimated: ' + App.formatKwh(summary.totalMonthlyKwh) + '/mo · ' +
      App.formatKwh(summary.totalBimonthlyKwh) + ' bi-monthly · Est. Bill ' +
      App.formatCurrency(state.tariffs.activeCategory === 'LT-IA' ? summary.estimatedBimonthlyBill : summary.estimatedMonthlyBill) +
      ' (' + state.tariffs.activeCategory + ')';

    const wrap = document.getElementById('appliance-table-wrap');
    const empty = document.getElementById('appliance-empty-state');
    const tbody = document.getElementById('appliance-table-body');

    if (summary.count === 0) {
      wrap.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    let list = summary.appliances.filter(function (a) {
      const matchesCat = filterCat === 'all' || a.category === filterCat;
      const hay = (a.name + ' ' + (a.brand || '') + ' ' + (a.model || '') + ' ' + (a.notes || '')).toLowerCase();
      return matchesCat && (!search || hay.indexOf(search) !== -1);
    });

    list.sort(function (a, b) {
      if (sortBy === 'kwh-asc') return a.metrics.monthlyKwh - b.metrics.monthlyKwh;
      if (sortBy === 'watts-desc') return (b.watts * b.quantity) - (a.watts * a.quantity);
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      return b.metrics.monthlyKwh - a.metrics.monthlyKwh;
    });

    wrap.classList.remove('hidden');
    empty.classList.add('hidden');

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--text-muted);">No appliances match your current search or category filter.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (a) {
      const brandModel = [a.brand, a.model].filter(Boolean).join(' · ');
      const standbyInfo = a.metrics.monthlyStandbyKwh > 0
        ? '<div class="text-muted" style="font-size:0.74rem;">+' + App.formatKwh(a.metrics.monthlyStandbyKwh) + ' standby</div>'
        : '';

      return (
        '<tr>' +
        '  <td>' +
        '    <strong>' + App.escapeHtml(a.name) + '</strong>' +
        (brandModel ? '<div class="text-muted" style="font-size:0.76rem;">' + App.escapeHtml(brandModel) + '</div>' : '') +
        (a.notes ? '<div class="text-muted" style="font-size:0.73rem;">' + App.escapeHtml(a.notes) + '</div>' : '') +
        '  </td>' +
        '  <td><span class="badge badge-neutral">' + App.escapeHtml(a.category) + '</span></td>' +
        '  <td class="text-right mono">' + a.watts + ' W × ' + a.quantity + '</td>' +
        '  <td class="text-right mono">' + a.dailyHours + 'h × ' + a.daysPerMonth + 'd<div class="text-muted" style="font-size:0.74rem;">' + App.formatKwh(a.metrics.dailyKwh) + '/day</div></td>' +
        '  <td class="text-right mono"><strong>' + App.formatKwh(a.metrics.monthlyKwh) + '</strong>' + standbyInfo + '</td>' +
        '  <td class="text-right mono">' + App.formatKwh(a.metrics.bimonthlyKwh) + '</td>' +
        '  <td class="text-right mono">' + App.formatCurrency(a.metrics.estimatedMonthlyCost) + '</td>' +
        '  <td class="text-right mono">' + a.metrics.sharePercent + '%</td>' +
        '  <td class="text-right">' +
        '    <div class="flex-center" style="justify-content:flex-end;">' +
        '      <button type="button" class="btn btn-sm btn-secondary" data-edit-id="' + App.escapeHtml(a.id) + '">Edit</button>' +
        '      <button type="button" class="btn btn-sm btn-danger" data-delete-id="' + App.escapeHtml(a.id) + '">Delete</button>' +
        '    </div>' +
        '  </td>' +
        '</tr>'
      );
    }).join('');

    tbody.querySelectorAll('[data-edit-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-id');
        const found = state.appliances.find(function (x) { return x.id === id; });
        if (found) startEditAppliance(found);
      });
    });

    tbody.querySelectorAll('[data-delete-id]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-delete-id');
        const found = state.appliances.find(function (x) { return x.id === id; });
        if (!found) return;
        const ok = await App.showConfirmModal({
          title: 'Delete Appliance?',
          message: 'Remove "' + found.name + '"? Dashboard totals and bill estimates will recalculate immediately.',
          confirmText: 'Delete',
          danger: true
        });
        if (!ok) return;
        Storage.updateState(function (s) {
          s.appliances = s.appliances.filter(function (x) { return x.id !== id; });
          return s;
        });
        if (document.getElementById('app-edit-id').value === id) resetForm();
        App.showToast('Deleted ' + found.name + '.');
        renderTable();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'appliances',
      title: 'My Appliances',
      subtitle: 'Register appliances and calculate exact kWh consumption',
      onDataChange: function () {
        renderTable();
        updateLivePreview();
        App.updateTopbarSampleBadge();
      }
    });

    const form = document.getElementById('appliance-form');
    form.querySelectorAll('input, select').forEach(function (el) {
      el.addEventListener('input', updateLivePreview);
    });

    document.getElementById('quick-preset-select').addEventListener('change', function (e) {
      const preset = PRESETS[e.target.value];
      if (!preset) return;
      document.getElementById('app-name').value = preset.name;
      document.getElementById('app-category').value = preset.category;
      document.getElementById('app-watts').value = preset.watts;
      document.getElementById('app-qty').value = preset.quantity;
      document.getElementById('app-hours').value = preset.dailyHours;
      document.getElementById('app-days').value = preset.daysPerMonth;
      document.getElementById('app-standby-watts').value = preset.standbyWatts;
      document.getElementById('app-standby-hours').value = preset.standbyHours;
      updateLivePreview();
    });

    document.getElementById('app-cancel-edit-btn').addEventListener('click', resetForm);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const values = getFormValues();
      const error = validateForm(values);
      const errEl = document.getElementById('appliance-form-error');

      if (error) {
        errEl.textContent = error;
        errEl.classList.remove('hidden');
        return;
      }
      errEl.classList.add('hidden');

      Storage.updateState(function (s) {
        s.initialized = true;
        if (values.id) {
          const idx = s.appliances.findIndex(function (x) { return x.id === values.id; });
          if (idx !== -1) {
            s.appliances[idx] = values;
          }
        } else {
          values.id = 'app-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
          s.appliances.push(values);
        }
        return s;
      });

      App.showToast(values.id && document.getElementById('app-edit-id').value ? 'Appliance updated.' : 'Appliance registered.');
      resetForm();
      renderTable();
    });

    ['appliance-search', 'appliance-filter-category', 'appliance-sort'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', renderTable);
      document.getElementById(id).addEventListener('change', renderTable);
    });

    updateLivePreview();
    renderTable();
    App.refreshIcons();
  });
})();
