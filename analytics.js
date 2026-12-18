/* ==========================================================================
   Enerlytics – Energy Analytics & Actual vs Estimated Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Calc = window.EnerlyticsCalc;
  const Charts = window.EnerlyticsCharts;
  const App = window.EnerlyticsApp;

  function populateApplianceFilter(appliances) {
    const sel = document.getElementById('flt-appliance');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="all">All Appliances</option>' +
      appliances.map(function (a) {
        return '<option value="' + App.escapeHtml(a.id) + '">' + App.escapeHtml(a.name) + '</option>';
      }).join('');
    if (Array.from(sel.options).some(function (o) { return o.value === prev; })) {
      sel.value = prev;
    }
  }

  function getFilteredData(state) {
    const startDate = document.getElementById('flt-start-date').value;
    const endDate = document.getElementById('flt-end-date').value;
    const billingPeriod = document.getElementById('flt-billing-period').value;
    const category = document.getElementById('flt-category').value;
    const applianceId = document.getElementById('flt-appliance').value;

    const filteredAppliances = state.appliances.filter(function (a) {
      const catOk = category === 'all' || a.category === category;
      const appOk = applianceId === 'all' || a.id === applianceId;
      return catOk && appOk;
    });

    const filteredReadings = state.meterReadings.filter(function (r) {
      const periodOk = billingPeriod === 'all' || r.billingPeriod === billingPeriod;
      const startOk = !startDate || r.currentDate >= startDate;
      const endOk = !endDate || r.currentDate <= endDate;
      return periodOk && startOk && endOk;
    });

    return {
      appliances: filteredAppliances,
      readings: filteredReadings
    };
  }

  function renderComparisonSummary(summary, meterAnalysis) {
    const el = document.getElementById('actual-vs-est-summary');
    if (!el) return;

    const latest = meterAnalysis.latest;
    if (!latest) {
      el.innerHTML =
        '<div class="empty-state" style="padding:24px;">' +
        '  <h3>No Meter Readings Logged</h3>' +
        '  <p>Enter a previous and current meter reading on the left to see Actual vs Estimated variance.</p>' +
        '</div>';
      return;
    }

    const diffSign = latest.diffKwh > 0 ? '+' : '';
    const pctText = latest.diffPercent !== null
      ? (latest.diffPercent > 0 ? '+' : '') + latest.diffPercent + '%'
      : 'N/A (Add appliances)';

    el.innerHTML =
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Latest Period (' + App.escapeHtml(latest.periodLabel) + ')</div><span class="badge badge-actual">Actual Meter</span></div>' +
      '  <div class="overview-item-value mono">' + App.formatKwh(latest.actualKwh) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Estimated Appliance Usage (' + App.escapeHtml(latest.billingPeriod) + ')</div><span class="badge badge-estimated">Estimated</span></div>' +
      '  <div class="overview-item-value mono">' + App.formatKwh(latest.estimatedKwh) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Difference (Actual − Estimated)</div></div>' +
      '  <div class="overview-item-value mono ' + (latest.diffKwh > 0 ? 'text-warning' : 'text-success') + '">' + diffSign + App.formatKwh(latest.diffKwh) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Percentage Difference</div></div>' +
      '  <div class="overview-item-value mono">' + App.escapeHtml(pctText) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Estimated Bill on Actual Units</div></div>' +
      '  <div class="overview-item-value mono">' + App.formatCurrency(latest.estimatedBill) + '</div>' +
      '</div>';
  }

  function renderTrendAnalysis(summary, meterAnalysis) {
    const el = document.getElementById('trend-analysis-box');
    if (!el) return;

    const records = meterAnalysis.records;
    const avg = meterAnalysis.historicalAvgMonthlyKwh;
    const changePct = meterAnalysis.changeVsPreviousPct;
    const topCategory = summary.byCategory.length > 0 ? summary.byCategory[0] : null;

    let direction = 'Insufficient meter history (add 2+ readings)';
    if (changePct !== null) {
      direction = changePct > 5
        ? 'Upward (+' + changePct + '% vs prior period)'
        : changePct < -5
          ? 'Downward (' + changePct + '% vs prior period)'
          : 'Stable (' + (changePct > 0 ? '+' : '') + changePct + '% vs prior period)';
    }

    el.innerHTML =
      '<div class="overview-item">' +
      '  <span class="overview-item-label">Periods Analyzed</span>' +
      '  <span class="overview-item-value mono">' + records.length + '</span>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <span class="overview-item-label">Historical Avg (Monthly Normalized)</span>' +
      '  <span class="overview-item-value mono">' + App.formatKwh(avg) + '/mo</span>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <span class="overview-item-label">Recent Consumption Direction</span>' +
      '  <span class="overview-item-value">' + App.escapeHtml(direction) + '</span>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <span class="overview-item-label">Highest-Load Category (Estimated)</span>' +
      '  <span class="overview-item-value">' + (topCategory ? App.escapeHtml(topCategory.category) + ' (' + App.formatKwh(topCategory.monthlyKwh) + '/mo)' : 'None') + '</span>' +
      '</div>';
  }

  function renderMeterTable(meterAnalysis) {
    const wrap = document.getElementById('meter-table-wrap');
    const empty = document.getElementById('meter-empty-state');
    const tbody = document.getElementById('meter-table-body');

    if (meterAnalysis.records.length === 0) {
      wrap.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    wrap.classList.remove('hidden');
    empty.classList.add('hidden');

    tbody.innerHTML = meterAnalysis.records.slice().reverse().map(function (r) {
      const sign = r.diffKwh > 0 ? '+' : '';
      const pct = r.diffPercent !== null ? ' (' + (r.diffPercent > 0 ? '+' : '') + r.diffPercent + '%)' : '';
      return (
        '<tr>' +
        '  <td><strong>' + App.escapeHtml(r.periodLabel) + '</strong><div><span class="badge badge-neutral">' + App.escapeHtml(r.billingPeriod) + '</span></div></td>' +
        '  <td class="mono" style="font-size:0.78rem;">' + App.escapeHtml(r.previousDate) + ' → ' + App.escapeHtml(r.currentDate) + '<div class="text-muted">' + r.days + ' days</div></td>' +
        '  <td class="text-right mono">' + r.previousReading + '</td>' +
        '  <td class="text-right mono">' + r.currentReading + '</td>' +
        '  <td class="text-right mono"><strong>' + App.formatKwh(r.actualKwh) + '</strong></td>' +
        '  <td class="text-right mono">' + App.formatKwh(r.estimatedKwh) + '</td>' +
        '  <td class="text-right mono">' + sign + r.diffKwh + ' kWh' + App.escapeHtml(pct) + '</td>' +
        '  <td class="text-right mono">' + App.formatCurrency(r.estimatedBill) + '</td>' +
        '  <td class="text-right"><button type="button" class="btn btn-sm btn-danger" data-del-mr="' + App.escapeHtml(r.id) + '">Delete</button></td>' +
        '</tr>'
      );
    }).join('');

    tbody.querySelectorAll('[data-del-mr]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const id = btn.getAttribute('data-del-mr');
        const ok = await App.showConfirmModal({
          title: 'Delete Meter Reading?',
          message: 'Remove this meter reading entry from your history?',
          confirmText: 'Delete',
          danger: true
        });
        if (!ok) return;
        Storage.updateState(function (s) {
          s.meterReadings = s.meterReadings.filter(function (x) { return x.id !== id; });
          return s;
        });
        App.showToast('Meter reading deleted.');
        renderAll();
      });
    });
  }

  function renderAll() {
    const state = Storage.loadState();
    populateApplianceFilter(state.appliances);

    const filtered = getFilteredData(state);
    const summary = Calc.summarizeAppliances(filtered.appliances, state.tariffs);
    const meterAnalysis = Calc.analyzeMeterReadings(filtered.readings, summary, state.tariffs);

    renderComparisonSummary(summary, meterAnalysis);
    renderTrendAnalysis(summary, meterAnalysis);
    renderMeterTable(meterAnalysis);

    // 1. Daily
    Charts.renderConsumptionLineChart('chart-daily', Calc.buildConsumptionSeries('daily', summary, meterAnalysis));
    // 2. Weekly
    Charts.renderConsumptionLineChart('chart-weekly', Calc.buildConsumptionSeries('weekly', summary, meterAnalysis));
    // 3. Monthly
    Charts.renderConsumptionLineChart('chart-monthly', Calc.buildConsumptionSeries('monthly', summary, meterAnalysis));
    // 4. Bi-Monthly
    Charts.renderConsumptionLineChart('chart-bimonthly', Calc.buildConsumptionSeries('bimonthly', summary, meterAnalysis));

    // 5. Appliance-wise bar
    const sortedApps = summary.appliances.slice().sort(function (a, b) {
      return b.metrics.monthlyKwh - a.metrics.monthlyKwh;
    });
    Charts.renderBarComparisonChart('chart-appliance-bar', {
      horizontal: true,
      labels: sortedApps.length > 0 ? sortedApps.map(function (a) { return a.name; }) : ['No Appliances'],
      datasets: [{
        label: 'Monthly Estimated kWh',
        data: sortedApps.length > 0 ? sortedApps.map(function (a) { return a.metrics.monthlyKwh; }) : [0]
      }],
      yTitle: ''
    });

    // 6. Actual vs Estimated bar
    const recs = meterAnalysis.records;
    Charts.renderBarComparisonChart('chart-actual-vs-est', {
      labels: recs.length > 0 ? recs.map(function (r) { return r.periodLabel; }) : ['Current Estimate'],
      datasets: [
        {
          label: 'Actual Meter (kWh)',
          data: recs.length > 0 ? recs.map(function (r) { return r.actualKwh; }) : [0]
        },
        {
          label: 'Estimated Appliances (kWh)',
          data: recs.length > 0 ? recs.map(function (r) { return r.estimatedKwh; }) : [summary.totalBimonthlyKwh]
        }
      ],
      yTitle: 'kWh'
    });

    // 7. Historical Bill comparison
    Charts.renderBarComparisonChart('chart-historical-bills', {
      labels: recs.length > 0 ? recs.map(function (r) { return r.periodLabel; }) : ['Current Estimate'],
      datasets: [{
        label: 'Estimated Bill (₹)',
        data: recs.length > 0 ? recs.map(function (r) { return r.estimatedBill; }) : [summary.estimatedBimonthlyBill]
      }],
      yTitle: 'Amount (₹)'
    });

    App.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'analytics',
      title: 'Energy Analytics',
      subtitle: 'Historical consumption trends & actual meter vs appliance comparison',
      onThemeChange: renderAll,
      onDataChange: function () {
        renderAll();
        App.updateTopbarSampleBadge();
      }
    });

    const prevInput = document.getElementById('mr-prev-val');
    const currInput = document.getElementById('mr-curr-val');
    const liveDiff = document.getElementById('mr-live-diff');

    function updateDiffPreview() {
      const p = Number(prevInput.value || 0);
      const c = Number(currInput.value || 0);
      const diff = c >= p ? Calc.round2(c - p) : 0;
      liveDiff.textContent = 'Actual units: ' + App.formatKwh(diff);
    }
    prevInput.addEventListener('input', updateDiffPreview);
    currInput.addEventListener('input', updateDiffPreview);

    document.getElementById('meter-reading-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const label = document.getElementById('mr-label').value.trim();
      const billingPeriod = document.getElementById('mr-period').value;
      const previousDate = document.getElementById('mr-prev-date').value;
      const currentDate = document.getElementById('mr-curr-date').value;
      const previousReading = Number(document.getElementById('mr-prev-val').value);
      const currentReading = Number(document.getElementById('mr-curr-val').value);
      const notes = document.getElementById('mr-notes').value.trim();
      const errEl = document.getElementById('mr-form-error');

      let err = null;
      if (!label) err = 'Please enter a period label (e.g., Jan–Feb 2027).';
      else if (!previousDate || !currentDate) err = 'Please select both previous and current reading dates.';
      else if (currentDate < previousDate) err = 'Current reading date cannot be earlier than the previous reading date.';
      else if (!Number.isFinite(previousReading) || previousReading < 0) err = 'Previous reading must be 0 or greater.';
      else if (!Number.isFinite(currentReading) || currentReading < previousReading) err = 'Current meter reading must be greater than or equal to the previous reading.';

      if (err) {
        errEl.textContent = err;
        errEl.classList.remove('hidden');
        return;
      }
      errEl.classList.add('hidden');

      Storage.updateState(function (s) {
        s.initialized = true;
        s.meterReadings.push({
          id: 'mr-' + Date.now(),
          periodLabel: label,
          billingPeriod: billingPeriod,
          previousDate: previousDate,
          currentDate: currentDate,
          previousReading: previousReading,
          currentReading: currentReading,
          notes: notes
        });
        return s;
      });

      e.target.reset();
      updateDiffPreview();
      App.showToast('Meter reading saved.');
      renderAll();
    });

    ['flt-start-date', 'flt-end-date', 'flt-billing-period', 'flt-category', 'flt-appliance'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', renderAll);
    });

    document.getElementById('analytics-reset-filters').addEventListener('click', function () {
      document.getElementById('flt-start-date').value = '';
      document.getElementById('flt-end-date').value = '';
      document.getElementById('flt-billing-period').value = 'all';
      document.getElementById('flt-category').value = 'all';
      document.getElementById('flt-appliance').value = 'all';
      renderAll();
    });

    renderAll();
  });
})();
