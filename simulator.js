/* ==========================================================================
   Enerlytics – What-If Simulator Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Tariffs = window.EnerlyticsTariffs;
  const Calc = window.EnerlyticsCalc;
  const Charts = window.EnerlyticsCharts;
  const App = window.EnerlyticsApp;

  let selectedApplianceId = null;

  function loadSelectedApplianceToControls(appliance) {
    if (!appliance) return;
    document.getElementById('sim-hours-range').value = appliance.dailyHours;
    document.getElementById('sim-days-range').value = appliance.daysPerMonth;
    document.getElementById('sim-qty-input').value = appliance.quantity;
    document.getElementById('sim-original-specs').innerHTML =
      '<div class="overview-item"><span class="overview-item-label">Rated Power</span><span class="overview-item-value mono">' + appliance.watts + ' W</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Current Schedule</span><span class="overview-item-value mono">' + appliance.dailyHours + 'h/day · ' + appliance.daysPerMonth + ' days/mo · Qty ' + appliance.quantity + '</span></div>';
  }

  function updateSimulation() {
    const state = Storage.loadState();
    const emptyEl = document.getElementById('sim-empty-state');
    const wsEl = document.getElementById('sim-workspace');

    if (state.appliances.length === 0) {
      emptyEl.classList.remove('hidden');
      wsEl.classList.add('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    wsEl.classList.remove('hidden');

    const appliance = state.appliances.find(function (a) { return a.id === selectedApplianceId; }) || state.appliances[0];
    selectedApplianceId = appliance.id;

    const proposedHours = Number(document.getElementById('sim-hours-range').value);
    const proposedDays = Number(document.getElementById('sim-days-range').value);
    const proposedQty = Math.max(0, Number(document.getElementById('sim-qty-input').value || 0));

    document.getElementById('sim-hours-val').textContent = proposedHours + ' h/day';
    document.getElementById('sim-days-val').textContent = proposedDays + ' days/mo';

    const origMetrics = Calc.calculateApplianceMetrics(appliance);
    const proposedAppliance = Object.assign({}, appliance, {
      dailyHours: proposedHours,
      daysPerMonth: proposedDays,
      quantity: proposedQty
    });
    const newMetrics = Calc.calculateApplianceMetrics(proposedAppliance);

    // Compute exact tariff-aware total bill difference across the entire household/business
    const summaryOrig = Calc.summarizeAppliances(state.appliances, state.tariffs);
    const modifiedList = state.appliances.map(function (a) {
      return a.id === appliance.id ? proposedAppliance : a;
    });
    const summaryNew = Calc.summarizeAppliances(modifiedList, state.tariffs);

    const unitsDeltaMonthly = Calc.round2(origMetrics.monthlyKwh - newMetrics.monthlyKwh);
    const moneyDeltaMonthly = Calc.round2(summaryOrig.estimatedMonthlyBill - summaryNew.estimatedMonthlyBill);
    const pctChange = origMetrics.monthlyKwh > 0
      ? Calc.round2((unitsDeltaMonthly / origMetrics.monthlyKwh) * 100)
      : 0;

    const isSaving = unitsDeltaMonthly >= 0;
    const kpiHtml = [
      {
        label: 'Original Monthly Usage',
        val: App.formatKwh(origMetrics.monthlyKwh),
        sub: App.formatKwh(origMetrics.bimonthlyKwh) + ' bi-monthly'
      },
      {
        label: 'Proposed Monthly Usage',
        val: App.formatKwh(newMetrics.monthlyKwh),
        sub: App.formatKwh(newMetrics.bimonthlyKwh) + ' bi-monthly'
      },
      {
        label: isSaving ? 'Monthly Units Saved' : 'Additional Monthly Units',
        val: (isSaving ? '' : '+') + App.formatKwh(Math.abs(unitsDeltaMonthly)),
        sub: (isSaving ? '-' : '+') + Math.abs(pctChange) + '% vs original'
      },
      {
        label: isSaving ? 'Estimated Money Saved' : 'Estimated Extra Cost',
        val: App.formatCurrency(Math.abs(moneyDeltaMonthly)) + '/mo',
        sub: App.formatCurrency(Math.abs(Calc.round2(moneyDeltaMonthly * 12))) + '/year (' + state.tariffs.activeCategory + ')'
      }
    ].map(function (k) {
      return (
        '<div class="kpi-card" style="padding:14px;">' +
        '  <div class="kpi-label">' + App.escapeHtml(k.label) + '</div>' +
        '  <div class="kpi-value mono" style="font-size:1.3rem;">' + App.escapeHtml(k.val) + '</div>' +
        '  <div class="kpi-meta"><span>' + App.escapeHtml(k.sub) + '</span></div>' +
        '</div>'
      );
    }).join('');

    document.getElementById('sim-result-kpis').innerHTML = kpiHtml;

    Charts.renderBarComparisonChart('sim-comparison-chart', {
      labels: ['Monthly Consumption (kWh)', 'Bi-Monthly Consumption (kWh)'],
      datasets: [
        { label: 'Original (' + appliance.name + ')', data: [origMetrics.monthlyKwh, origMetrics.bimonthlyKwh] },
        { label: 'Proposed Scenario', data: [newMetrics.monthlyKwh, newMetrics.bimonthlyKwh] }
      ],
      yTitle: 'kWh'
    });
  }

  function populateSelectAndRun() {
    const state = Storage.loadState();
    const sel = document.getElementById('sim-appliance-select');
    if (state.appliances.length === 0) {
      updateSimulation();
      return;
    }

    sel.innerHTML = state.appliances.map(function (a) {
      return '<option value="' + App.escapeHtml(a.id) + '">' + App.escapeHtml(a.name) + ' (' + a.watts + ' W, ' + a.dailyHours + 'h/day)</option>';
    }).join('');

    const target = state.appliances.find(function (a) { return a.id === selectedApplianceId; }) || state.appliances[0];
    selectedApplianceId = target.id;
    sel.value = target.id;
    loadSelectedApplianceToControls(target);
    updateSimulation();
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'simulator',
      title: 'What-If Simulator',
      subtitle: 'Model usage reductions and preview exact bill savings before applying',
      onThemeChange: updateSimulation,
      onDataChange: function () {
        populateSelectAndRun();
        App.updateTopbarSampleBadge();
      }
    });

    document.getElementById('sim-appliance-select').addEventListener('change', function (e) {
      selectedApplianceId = e.target.value;
      const state = Storage.loadState();
      const target = state.appliances.find(function (a) { return a.id === selectedApplianceId; });
      loadSelectedApplianceToControls(target);
      updateSimulation();
    });

    ['sim-hours-range', 'sim-days-range', 'sim-qty-input'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', updateSimulation);
    });

    document.getElementById('sim-reset-inputs-btn').addEventListener('click', function () {
      const state = Storage.loadState();
      const target = state.appliances.find(function (a) { return a.id === selectedApplianceId; });
      loadSelectedApplianceToControls(target);
      updateSimulation();
    });

    document.getElementById('sim-apply-btn').addEventListener('click', async function () {
      const state = Storage.loadState();
      const target = state.appliances.find(function (a) { return a.id === selectedApplianceId; });
      if (!target) return;

      const proposedHours = Number(document.getElementById('sim-hours-range').value);
      const proposedDays = Number(document.getElementById('sim-days-range').value);
      const proposedQty = Math.max(1, Math.round(Number(document.getElementById('sim-qty-input').value || 1)));

      const ok = await App.showConfirmModal({
        title: 'Apply Proposed Changes?',
        message: 'Update "' + target.name + '" to ' + proposedHours + ' hrs/day, ' + proposedDays + ' days/month, Quantity ' + proposedQty + '? This will update your saved appliance and dashboard totals.',
        confirmText: 'Apply Changes'
      });
      if (!ok) return;

      Storage.updateState(function (s) {
        const item = s.appliances.find(function (a) { return a.id === target.id; });
        if (item) {
          item.dailyHours = proposedHours;
          item.daysPerMonth = proposedDays;
          item.quantity = proposedQty;
        }
        return s;
      });

      App.showToast('Updated ' + target.name + ' with simulated schedule.');
      populateSelectAndRun();
    });

    populateSelectAndRun();
    App.refreshIcons();
  });
})();
