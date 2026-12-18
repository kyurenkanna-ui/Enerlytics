/* ==========================================================================
   Enerlytics – Reports & CSV / Print Export Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Tariffs = window.EnerlyticsTariffs;
  const Calc = window.EnerlyticsCalc;
  const App = window.EnerlyticsApp;

  let currentCsvRows = [];
  let currentFilename = 'enerlytics-report.csv';

  function csvEscape(val) {
    const s = String(val === null || val === undefined ? '' : val);
    if (/[",\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function buildReportModel(type, state, fromDate, toDate) {
    const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
    const filteredReadings = state.meterReadings.filter(function (r) {
      const okFrom = !fromDate || r.currentDate >= fromDate;
      const okTo = !toDate || r.currentDate <= toDate;
      return okFrom && okTo;
    });
    const meterAnalysis = Calc.analyzeMeterReadings(filteredReadings, summary, state.tariffs);
    const recs = Calc.generateRecommendations(summary, meterAnalysis, state.tariffs);
    const activeCat = state.tariffs.activeCategory || 'LT-IA';

    if (type === 'monthly') {
      const billMonthly = Tariffs.calculateBill(summary.totalMonthlyKwh, state.tariffs, { billingMonths: 1 });
      return {
        title: 'Monthly Energy Report',
        filename: 'enerlytics-monthly-energy-report.csv',
        kpis: [
          { label: 'Est. Monthly Usage', value: App.formatKwh(summary.totalMonthlyKwh) },
          { label: 'Daily Average', value: App.formatKwh(summary.totalDailyKwh) },
          { label: 'Est. Monthly Bill', value: App.formatCurrency(summary.estimatedMonthlyBill) },
          { label: 'Standby Load', value: App.formatKwh(summary.totalMonthlyStandbyKwh) }
        ],
        headers: ['Category', 'Appliances Count', 'Monthly Usage (kWh)', 'Standby (kWh)', 'Estimated Monthly Cost (₹)'],
        rows: summary.byCategory.map(function (c) {
          return [c.category, c.count, c.monthlyKwh.toFixed(2), c.standbyMonthlyKwh.toFixed(2), c.costMonthly.toFixed(2)];
        }),
        notes: 'Monthly energy report aggregated by appliance category. Active tariff: ' + activeCat + '. Formula: (Watts × Hours × Days × Qty) / 1000. Single-month direct estimate: ' + App.formatCurrency(billMonthly.totalBill) + '.'
      };
    }

    if (type === 'bimonthly-bill') {
      const bill = summary.billEstimate;
      return {
        title: 'Bi-Monthly Bill Estimation Report',
        filename: 'enerlytics-bimonthly-bill-report.csv',
        kpis: [
          { label: 'Bi-Monthly Units', value: App.formatKwh(summary.totalBimonthlyKwh) },
          { label: 'Free Units', value: App.formatKwh(bill.freeUnits) },
          { label: 'Chargeable Units', value: App.formatKwh(bill.chargeableUnits) },
          { label: 'Est. Bi-Monthly Bill', value: App.formatCurrency(summary.estimatedBimonthlyBill) }
        ],
        headers: ['Slab / Component', 'Units (kWh)', 'Rate (₹/unit)', 'Amount (₹)'],
        rows: bill.slabBreakdown.map(function (b) {
          return [b.label, b.units.toFixed(2), b.rate.toFixed(2), b.amount.toFixed(2)];
        }).concat([
          ['Fixed Charges', '-', '-', bill.fixedCharges.toFixed(2)],
          ['Demand Charges', '-', '-', bill.demandCharges.toFixed(2)],
          ['Other Configured Charges', '-', '-', bill.otherCharges.toFixed(2)],
          ['Estimated Total Bill', bill.totalUnits.toFixed(2), '-', bill.totalBill.toFixed(2)]
        ]),
        notes: Tariffs.DISCLAIMER + ' ' + (bill.notes || []).join(' ')
      };
    }

    if (type === 'actual-vs-estimated') {
      return {
        title: 'Actual vs Estimated Comparison Report',
        filename: 'enerlytics-actual-vs-estimated-report.csv',
        kpis: [
          { label: 'Periods Recorded', value: String(meterAnalysis.records.length) },
          { label: 'Hist. Monthly Avg', value: App.formatKwh(meterAnalysis.historicalAvgMonthlyKwh) },
          { label: 'Est. Monthly Load', value: App.formatKwh(summary.totalMonthlyKwh) },
          { label: 'Latest Variance', value: meterAnalysis.latest ? (meterAnalysis.latest.diffKwh > 0 ? '+' : '') + meterAnalysis.latest.diffKwh + ' kWh' : 'N/A' }
        ],
        headers: ['Period', 'Billing Type', 'From Date', 'To Date', 'Actual (kWh)', 'Estimated (kWh)', 'Difference (kWh)', 'Diff (%)', 'Est. Bill (₹)'],
        rows: meterAnalysis.records.map(function (r) {
          return [
            r.periodLabel,
            r.billingPeriod,
            r.previousDate,
            r.currentDate,
            r.actualKwh.toFixed(2),
            r.estimatedKwh.toFixed(2),
            r.diffKwh.toFixed(2),
            r.diffPercent !== null ? r.diffPercent.toFixed(2) + '%' : 'N/A',
            r.estimatedBill.toFixed(2)
          ];
        }),
        notes: 'Actual Consumption = Current Reading − Previous Reading. Estimated values are calculated from registered appliances and may differ due to weather, standby usage, and duty cycles.'
      };
    }

    if (type === 'energy-saving') {
      const totalSaveKwh = Calc.round2(recs.reduce(function (s, r) { return s + r.savedMonthlyKwh; }, 0));
      const totalSaveRs = Calc.round2(recs.reduce(function (s, r) { return s + r.savedMonthlyRs; }, 0));
      return {
        title: 'Energy-Saving & Standby Report',
        filename: 'enerlytics-energy-saving-report.csv',
        kpis: [
          { label: 'Recommendations', value: String(recs.length) },
          { label: 'Saveable Units/Mo', value: App.formatKwh(totalSaveKwh) },
          { label: 'Saveable Cost/Mo', value: App.formatCurrency(totalSaveRs) },
          { label: 'Standby Waste/Mo', value: App.formatKwh(summary.totalMonthlyStandbyKwh) }
        ],
        headers: ['Priority', 'Recommendation', 'Reason', 'Potential Units Saved (kWh/mo)', 'Est. Savings (₹/mo)', 'Est. Annual Savings (₹/yr)'],
        rows: recs.map(function (r) {
          return [r.priority, r.title, r.reason, r.savedMonthlyKwh.toFixed(2), r.savedMonthlyRs.toFixed(2), (r.savedMonthlyRs * 12).toFixed(2)];
        }),
        notes: 'All savings figures are derived mathematically from your registered appliances, standby entries, and configured ' + activeCat + ' tariff slabs.'
      };
    }

    // Default: Appliance Consumption Report
    return {
      title: 'Appliance Consumption Report',
      filename: 'enerlytics-appliance-consumption-report.csv',
      kpis: [
        { label: 'Appliances Count', value: String(summary.count) },
        { label: 'Daily Total', value: App.formatKwh(summary.totalDailyKwh) },
        { label: 'Monthly Total', value: App.formatKwh(summary.totalMonthlyKwh) },
        { label: 'Bi-Monthly Total', value: App.formatKwh(summary.totalBimonthlyKwh) }
      ],
      headers: ['Appliance', 'Brand/Model', 'Category', 'Watts', 'Qty', 'Hrs/Day', 'Days/Mo', 'Daily (kWh)', 'Monthly (kWh)', 'Bi-Monthly (kWh)', 'Est. Monthly Cost (₹)', 'Share (%)'],
      rows: summary.appliances.map(function (a) {
        return [
          a.name,
          [a.brand, a.model].filter(Boolean).join(' ') || '-',
          a.category,
          a.watts,
          a.quantity,
          a.dailyHours,
          a.daysPerMonth,
          a.metrics.dailyKwh.toFixed(2),
          a.metrics.monthlyKwh.toFixed(2),
          a.metrics.bimonthlyKwh.toFixed(2),
          a.metrics.estimatedMonthlyCost.toFixed(2),
          a.metrics.sharePercent.toFixed(2) + '%'
        ];
      }),
      notes: 'Formula: Monthly kWh = (Watts × Daily Hours × Operating Days × Quantity) / 1000. Active tariff: ' + activeCat + '. Costs reflect proportional share of estimated electricity bill.'
    };
  }

  function renderReport() {
    const state = Storage.loadState();
    const type = document.getElementById('report-type').value;
    const fromDate = document.getElementById('report-from-date').value;
    const toDate = document.getElementById('report-to-date').value;
    const model = buildReportModel(type, state, fromDate, toDate);

    document.getElementById('rep-doc-title').textContent = model.title;
    document.getElementById('rep-doc-meta').textContent =
      'Profile: ' + (state.settings.profileName || 'Home / Workspace') +
      ' · Generated on ' + new Date().toLocaleString('en-IN');
    document.getElementById('rep-tariff-label').textContent = state.tariffs.activeCategory || 'LT-IA';
    document.getElementById('rep-date-range-label').textContent =
      (fromDate || toDate) ? (fromDate || 'Start') + ' to ' + (toDate || 'Present') : 'All Recorded Dates';

    document.getElementById('rep-summary-cards').innerHTML = model.kpis.map(function (k) {
      return (
        '<div class="kpi-card" style="padding:12px 14px;">' +
        '  <div class="kpi-label">' + App.escapeHtml(k.label) + '</div>' +
        '  <div class="kpi-value mono" style="font-size:1.22rem;">' + App.escapeHtml(k.value) + '</div>' +
        '</div>'
      );
    }).join('');

    document.getElementById('rep-thead').innerHTML =
      '<tr>' + model.headers.map(function (h) { return '<th>' + App.escapeHtml(h) + '</th>'; }).join('') + '</tr>';

    if (model.rows.length === 0) {
      document.getElementById('rep-tbody').innerHTML =
        '<tr><td colspan="' + model.headers.length + '" style="text-align:center;padding:24px;color:var(--text-muted);">No records available for this report and date range.</td></tr>';
    } else {
      document.getElementById('rep-tbody').innerHTML = model.rows.map(function (r) {
        return '<tr>' + r.map(function (cell) { return '<td>' + App.escapeHtml(cell) + '</td>'; }).join('') + '</tr>';
      }).join('');
    }

    document.getElementById('rep-notes-box').innerHTML =
      '<div><strong>Calculation &amp; Tariff Notes:</strong> ' + App.escapeHtml(model.notes) + '</div>';

    currentFilename = model.filename;
    currentCsvRows = [
      ['Enerlytics Report', model.title],
      ['Generated At', new Date().toISOString()],
      ['Tariff Category', state.tariffs.activeCategory || 'LT-IA'],
      ['Date Range', (fromDate || 'All') + ' to ' + (toDate || 'All')],
      [],
      model.headers
    ].concat(model.rows).concat([[], ['Notes', model.notes]]);
  }

  function downloadCsv() {
    const csvContent = currentCsvRows.map(function (row) {
      return row.map(csvEscape).join(',');
    }).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = currentFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    App.showToast('Downloaded ' + currentFilename);
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'reports',
      title: 'Reports',
      subtitle: 'Export CSV datasets and print-ready energy & bill reports',
      onDataChange: function () {
        renderReport();
        App.updateTopbarSampleBadge();
      }
    });

    ['report-type', 'report-from-date', 'report-to-date'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', renderReport);
    });

    document.getElementById('report-download-csv-btn').addEventListener('click', downloadCsv);
    document.getElementById('report-print-btn').addEventListener('click', function () {
      window.print();
    });

    renderReport();
    App.refreshIcons();
  });
})();
