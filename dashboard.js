/* ==========================================================================
   Enerlytics – Dashboard Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Calc = window.EnerlyticsCalc;
  const Charts = window.EnerlyticsCharts;
  const App = window.EnerlyticsApp;

  let currentTimeframe = 'monthly';
  let simTimer = null;
  let simRunning = false;
  let simElapsedSeconds = 0;
  let simAccumulatedKwh = 0;
  let simDevices = [];

  function initSimDevices(appliances) {
    if (appliances && appliances.length > 0) {
      simDevices = appliances.slice(0, 6).map(function (a, idx) {
        return {
          id: a.id,
          name: a.name,
          watts: Number(a.watts) * Number(a.quantity || 1),
          isOn: idx < 3
        };
      });
    } else {
      simDevices = [
        { id: 'demo-ac', name: 'AC', watts: 1500, isOn: true },
        { id: 'demo-fan', name: 'Fan', watts: 75, isOn: true },
        { id: 'demo-tv', name: 'Television', watts: 110, isOn: false },
        { id: 'demo-lights', name: 'Lights', watts: 54, isOn: true }
      ];
    }
  }

  function renderKpis(summary, meterAnalysis, recs, tariffs) {
    const container = document.getElementById('dashboard-kpis');
    if (!container) return;

    const category = (tariffs && tariffs.activeCategory) || 'LT-IA';
    const isBimonthly = category === 'LT-IA';
    const billValue = isBimonthly ? summary.estimatedBimonthlyBill : summary.estimatedMonthlyBill;
    const billPeriodLabel = isBimonthly ? 'Bi-monthly (' + category + ')' : 'Monthly (' + category + ')';

    const totalSavingsMonthlyKwh = recs.reduce(function (s, r) { return s + r.savedMonthlyKwh; }, 0);
    const totalSavingsMonthlyRs = recs.reduce(function (s, r) { return s + r.savedMonthlyRs; }, 0);

    let changeValue = 'N/A';
    let changeSub = 'Add 2+ meter readings to track';
    let changeBadgeClass = 'badge-neutral';
    if (meterAnalysis.changeVsPreviousPct !== null) {
      const pct = meterAnalysis.changeVsPreviousPct;
      changeValue = (pct > 0 ? '+' : '') + pct + '%';
      changeSub = 'vs ' + meterAnalysis.previous.periodLabel + ' (Actual Meter)';
      changeBadgeClass = pct > 0 ? 'badge-danger' : 'badge-actual';
    }

    const cards = [
      {
        label: 'Total Energy Consumption',
        value: App.formatKwh(summary.totalMonthlyKwh),
        icon: 'zap',
        badge: '<span class="badge badge-estimated">Calculated Estimate</span>',
        sub: App.formatKwh(summary.totalBimonthlyKwh) + ' bi-monthly'
      },
      {
        label: 'Estimated Electricity Bill',
        value: App.formatCurrency(billValue),
        icon: 'indian-rupee',
        badge: '<span class="badge badge-estimated">Estimated</span>',
        sub: billPeriodLabel
      },
      {
        label: 'Registered Appliances',
        value: String(summary.count),
        icon: 'plug-zap',
        badge: '<span class="badge badge-user">User-Entered</span>',
        sub: summary.byCategory.length + ' active categories'
      },
      {
        label: 'Average Daily Consumption',
        value: App.formatKwh(summary.totalDailyKwh),
        icon: 'activity',
        badge: '<span class="badge badge-estimated">Estimated</span>',
        sub: meterAnalysis.latest
          ? 'Actual meter avg: ' + App.formatKwh(meterAnalysis.latest.dailyAvgKwh) + '/day'
          : 'Based on appliance schedule'
      },
      {
        label: 'Potential Energy Savings',
        value: App.formatKwh(totalSavingsMonthlyKwh) + '/mo',
        icon: 'piggy-bank',
        badge: '<span class="badge badge-estimated">Rule-Based</span>',
        sub: 'Est. ' + App.formatCurrency(totalSavingsMonthlyRs) + '/month saveable'
      },
      {
        label: 'Change vs Previous Period',
        value: changeValue,
        icon: 'trending-up',
        badge: '<span class="badge ' + changeBadgeClass + '">' + (meterAnalysis.latest ? 'Actual Meter' : 'Pending Data') + '</span>',
        sub: changeSub
      }
    ];

    container.innerHTML = cards.map(function (c) {
      return (
        '<article class="kpi-card">' +
        '  <div class="kpi-top">' +
        '    <span class="kpi-label">' + App.escapeHtml(c.label) + '</span>' +
        '    <span class="kpi-icon"><i data-lucide="' + c.icon + '" style="width:18px;height:18px;"></i></span>' +
        '  </div>' +
        '  <div class="kpi-value tabular">' + App.escapeHtml(c.value) + '</div>' +
        '  <div class="kpi-meta">' +
        '    <span>' + App.escapeHtml(c.sub) + '</span>' +
             c.badge +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function renderCharts(summary, meterAnalysis) {
    const hasAppliances = summary.count > 0;
    const hasReadings = meterAnalysis.records.length > 0;

    const lineWrap = document.getElementById('consumption-chart-wrap');
    const lineEmpty = document.getElementById('consumption-chart-empty');
    const chartNote = document.getElementById('consumption-chart-note');

    if (!hasAppliances && !hasReadings) {
      lineWrap.classList.add('hidden');
      lineEmpty.classList.remove('hidden');
      Charts.destroyChart('dashboard-consumption-chart');
    } else {
      lineWrap.classList.remove('hidden');
      lineEmpty.classList.add('hidden');
      const series = Calc.buildConsumptionSeries(currentTimeframe, summary, meterAnalysis);
      if (chartNote) chartNote.textContent = series.note;
      Charts.renderConsumptionLineChart('dashboard-consumption-chart', series);
    }

    const doughWrap = document.getElementById('doughnut-chart-wrap');
    const doughEmpty = document.getElementById('doughnut-chart-empty');

    if (!hasAppliances) {
      doughWrap.classList.add('hidden');
      doughEmpty.classList.remove('hidden');
      Charts.destroyChart('dashboard-doughnut-chart');
    } else {
      doughWrap.classList.remove('hidden');
      doughEmpty.classList.add('hidden');
      Charts.renderApplianceDoughnutChart('dashboard-doughnut-chart', summary.appliances);
    }
  }

  function renderOverviewPanel(summary, meterAnalysis, settings) {
    const el = document.getElementById('energy-usage-overview');
    if (!el) return;

    const progress = Calc.getBillingPeriodProgress(settings);
    const highestText = summary.highestAppliance
      ? summary.highestAppliance.name + ' (' + App.formatKwh(summary.highestAppliance.metrics.monthlyKwh) + '/mo)'
      : 'No appliances registered';
    const lowestText = summary.lowestAppliance
      ? summary.lowestAppliance.name + ' (' + App.formatKwh(summary.lowestAppliance.metrics.monthlyKwh) + '/mo)'
      : 'No appliances registered';
    const wasteText = summary.totalMonthlyStandbyKwh > 0
      ? App.formatKwh(summary.totalMonthlyStandbyKwh) + '/mo standby (' + App.formatCurrency(summary.standbyMonthlyCost) + ')'
      : '0.00 kWh standby logged';

    let trendText = 'Add 2+ meter readings for trend';
    if (meterAnalysis.changeVsPreviousPct !== null) {
      const p = meterAnalysis.changeVsPreviousPct;
      trendText = p > 5 ? 'Rising (+' + p + '% vs prior)' : p < -5 ? 'Improving (' + p + '% vs prior)' : 'Stable (' + (p > 0 ? '+' : '') + p + '%)';
    }

    el.innerHTML =
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Highest-Consuming Appliance</div><span class="badge badge-estimated">Estimated</span></div>' +
      '  <div class="overview-item-value">' + App.escapeHtml(highestText) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Lowest-Consuming Appliance</div><span class="badge badge-estimated">Estimated</span></div>' +
      '  <div class="overview-item-value">' + App.escapeHtml(lowestText) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Estimated Standby Energy Waste</div><span class="badge badge-estimated">Standby</span></div>' +
      '  <div class="overview-item-value">' + App.escapeHtml(wasteText) + '</div>' +
      '</div>' +
      '<div class="overview-item">' +
      '  <div><div class="overview-item-label">Consumption Trend</div><span class="badge ' + (meterAnalysis.latest ? 'badge-actual' : 'badge-neutral') + '">' + (meterAnalysis.latest ? 'Actual Meter' : 'No Readings') + '</span></div>' +
      '  <div class="overview-item-value">' + App.escapeHtml(trendText) + '</div>' +
      '</div>' +
      '<div class="overview-item" style="flex-direction:column;align-items:stretch;">' +
      '  <div class="flex-between">' +
      '    <span class="overview-item-label">Current Billing Period Progress (' + App.escapeHtml(progress.label) + ')</span>' +
      '    <span class="mono" style="font-size:0.82rem;font-weight:700;">Day ' + progress.elapsedDays + ' / ' + progress.totalDays + ' (' + progress.percent + '%)</span>' +
      '  </div>' +
      '  <div class="progress-track"><div class="progress-fill" style="width:' + progress.percent + '%;"></div></div>' +
      '</div>';
  }

  function renderSimulationGrid() {
    const grid = document.getElementById('sim-device-grid');
    const liveKwEl = document.getElementById('sim-live-kw');
    if (!grid || !liveKwEl) return;

    const totalWatts = simDevices.reduce(function (s, d) {
      return s + (d.isOn ? d.watts : 0);
    }, 0);
    const totalKw = Calc.round2(totalWatts / 1000);
    liveKwEl.textContent = totalKw.toFixed(2) + ' kW | ' + simAccumulatedKwh.toFixed(4) + ' kWh (Simulated)';

    grid.innerHTML = simDevices.map(function (d, idx) {
      return (
        '<div class="sim-device-card' + (d.isOn ? ' is-on' : '') + '">' +
        '  <div class="flex-between">' +
        '    <strong style="font-size:0.88rem;">' + App.escapeHtml(d.name) + '</strong>' +
        '    <span class="badge ' + (d.isOn ? 'badge-actual' : 'badge-neutral') + '">' +
        '      <span class="status-dot' + (d.isOn ? ' on' : '') + '"></span>' +
               (d.isOn ? 'ON (Simulated)' : 'OFF (Simulated)') +
        '    </span>' +
        '  </div>' +
        '  <div class="flex-between" style="font-size:0.78rem;">' +
        '    <span class="mono text-muted">' + (d.isOn ? d.watts + ' W draw' : '0 W') + '</span>' +
        '    <button type="button" class="btn btn-sm btn-secondary" data-sim-toggle="' + idx + '">' + (d.isOn ? 'Turn Off' : 'Turn On') + '</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    grid.querySelectorAll('[data-sim-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const i = Number(btn.getAttribute('data-sim-toggle'));
        if (simDevices[i]) {
          simDevices[i].isOn = !simDevices[i].isOn;
          renderSimulationGrid();
        }
      });
    });
  }

  function setupSimulationControls() {
    const startBtn = document.getElementById('sim-start-btn');
    const pauseBtn = document.getElementById('sim-pause-btn');
    const resetBtn = document.getElementById('sim-reset-btn');

    function updateButtons() {
      startBtn.disabled = simRunning;
      pauseBtn.disabled = !simRunning;
    }

    startBtn.addEventListener('click', function () {
      if (simRunning) return;
      simRunning = true;
      updateButtons();
      simTimer = setInterval(function () {
        simElapsedSeconds += 1;
        const activeWatts = simDevices.reduce(function (s, d) {
          return s + (d.isOn ? d.watts : 0);
        }, 0);
        // Illustrative accelerated tick (1 sec = 1 simulated minute) clearly marked as simulated
        simAccumulatedKwh += (activeWatts / 1000) * (1 / 60);
        if (simElapsedSeconds % 6 === 0 && simDevices.length > 0) {
          const randIdx = simElapsedSeconds % simDevices.length;
          if (randIdx > 0) {
            simDevices[randIdx].isOn = !simDevices[randIdx].isOn;
          }
        }
        renderSimulationGrid();
      }, 1000);
    });

    pauseBtn.addEventListener('click', function () {
      simRunning = false;
      if (simTimer) clearInterval(simTimer);
      simTimer = null;
      updateButtons();
    });

    resetBtn.addEventListener('click', function () {
      simRunning = false;
      if (simTimer) clearInterval(simTimer);
      simTimer = null;
      simElapsedSeconds = 0;
      simAccumulatedKwh = 0;
      const state = Storage.loadState();
      initSimDevices(state.appliances);
      updateButtons();
      renderSimulationGrid();
    });

    updateButtons();
  }

  function renderDashboard() {
    const state = Storage.loadState();
    const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
    const meterAnalysis = Calc.analyzeMeterReadings(state.meterReadings, summary, state.tariffs);
    const recs = Calc.generateRecommendations(summary, meterAnalysis, state.tariffs);

    renderKpis(summary, meterAnalysis, recs, state.tariffs);
    renderCharts(summary, meterAnalysis);
    renderOverviewPanel(summary, meterAnalysis, state.settings);
    if (simDevices.length === 0) {
      initSimDevices(state.appliances);
    }
    renderSimulationGrid();
    App.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'dashboard',
      title: 'Energy Intelligence Dashboard',
      subtitle: 'Understand Energy. Optimize Savings.',
      onThemeChange: function () {
        renderDashboard();
      },
      onDataChange: function () {
        const state = Storage.loadState();
        initSimDevices(state.appliances);
        renderDashboard();
        App.updateTopbarSampleBadge();
      }
    });

    const tfSwitcher = document.getElementById('timeframe-switcher');
    if (tfSwitcher) {
      tfSwitcher.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-tf]');
        if (!btn) return;
        currentTimeframe = btn.getAttribute('data-tf');
        tfSwitcher.querySelectorAll('.segmented-btn').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        const state = Storage.loadState();
        const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
        const meterAnalysis = Calc.analyzeMeterReadings(state.meterReadings, summary, state.tariffs);
        renderCharts(summary, meterAnalysis);
      });
    }

    setupSimulationControls();
    renderDashboard();
  });
})();
