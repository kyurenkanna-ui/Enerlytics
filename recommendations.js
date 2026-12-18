/* ==========================================================================
   Enerlytics – Smart Insights (PowerPrint, Standby & Recommendations)
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const Calc = window.EnerlyticsCalc;
  const App = window.EnerlyticsApp;

  function renderAnomalies(anomalies) {
    const sub = document.getElementById('powerprint-subtitle');
    const list = document.getElementById('anomaly-alerts-list');

    sub.textContent =
      'Alert threshold: +' + anomalies.thresholdPercent + '% | Configured normal baseline: ' +
      App.formatKwh(anomalies.baselineMonthlyKwh) + '/month | Current monthly-equivalent: ' +
      App.formatKwh(anomalies.currentMonthlyKwh) + '/month.';

    if (anomalies.alerts.length === 0) {
      list.innerHTML =
        '<div class="alert alert-success">' +
        '  <i data-lucide="check-circle-2" style="width:18px;height:18px;flex-shrink:0;margin-top:2px;"></i>' +
        '  <div><strong>No Abnormal Consumption Spikes Detected:</strong> Current usage is within your +' + anomalies.thresholdPercent + '% threshold compared with your previous period, historical average, and configured baseline.</div>' +
        '</div>';
      return;
    }

    list.innerHTML = anomalies.alerts.map(function (al) {
      const cls = al.severity === 'high' ? 'priority-high' : 'priority-medium';
      const badgeCls = al.severity === 'high' ? 'badge-danger' : 'badge-demo';
      return (
        '<article class="insight-card ' + cls + '">' +
        '  <div class="flex-between">' +
        '    <strong>' + App.escapeHtml(al.title) + '</strong>' +
        '    <span class="badge ' + badgeCls + '">' + App.escapeHtml(al.source) + '</span>' +
        '  </div>' +
        '  <p style="font-size:0.92rem;font-weight:600;">' + App.escapeHtml(al.message) + '</p>' +
        (al.contributor ? '<p class="text-muted" style="font-size:0.83rem;"><strong>Data-supported contributor:</strong> ' + App.escapeHtml(al.contributor) + '</p>' : '') +
        '  <div class="grid-2-equal" style="margin-bottom:0;gap:12px;">' +
        '    <div>' +
        '      <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Possible Reasons</div>' +
        '      <ul style="margin:4px 0 0 18px;font-size:0.82rem;color:var(--text-secondary);">' +
               al.reasons.map(function (r) { return '<li>' + App.escapeHtml(r) + '</li>'; }).join('') +
        '      </ul>' +
        '    </div>' +
        '    <div>' +
        '      <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Recommended Actions</div>' +
        '      <ul style="margin:4px 0 0 18px;font-size:0.82rem;color:var(--text-secondary);">' +
               al.actions.map(function (act) { return '<li>' + App.escapeHtml(act) + '</li>'; }).join('') +
        '      </ul>' +
        '    </div>' +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function renderStandbySection(summary) {
    const box = document.getElementById('standby-summary-box');
    const wrap = document.getElementById('standby-table-wrap');
    const empty = document.getElementById('standby-empty-state');
    const tbody = document.getElementById('standby-table-body');

    const annualSavedKwh = Calc.round2(summary.totalMonthlyStandbyKwh * 12);
    const annualSavedRs = Calc.round2(summary.standbyMonthlyCost * 12);

    box.innerHTML =
      '<div class="overview-item"><span class="overview-item-label">Estimated Monthly Standby Units</span><span class="overview-item-value mono">' + App.formatKwh(summary.totalMonthlyStandbyKwh) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Estimated Bi-Monthly Standby Units</span><span class="overview-item-value mono">' + App.formatKwh(summary.totalBimonthlyStandbyKwh) + '</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Estimated Monthly Standby Cost</span><span class="overview-item-value mono text-warning">' + App.formatCurrency(summary.standbyMonthlyCost) + '/mo</span></div>' +
      '<div class="overview-item"><span class="overview-item-label">Potential Annual Savings (Zero Standby)</span><span class="overview-item-value mono text-success">' + App.formatKwh(annualSavedKwh) + ' (' + App.formatCurrency(annualSavedRs) + '/yr)</span></div>';

    if (summary.count === 0) {
      wrap.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    wrap.classList.remove('hidden');
    empty.classList.add('hidden');

    tbody.innerHTML = summary.appliances.map(function (a) {
      return (
        '<tr>' +
        '  <td><strong>' + App.escapeHtml(a.name) + '</strong><div class="text-muted" style="font-size:0.74rem;">Active: ' + a.dailyHours + 'h/day</div></td>' +
        '  <td class="text-right"><input type="number" class="form-control" style="width:82px;margin-left:auto;" min="0" max="500" step="0.5" value="' + (a.standbyWatts || 0) + '" data-sb-w="' + App.escapeHtml(a.id) + '" aria-label="Standby watts for ' + App.escapeHtml(a.name) + '" /></td>' +
        '  <td class="text-right"><input type="number" class="form-control" style="width:82px;margin-left:auto;" min="0" max="' + (24 - a.dailyHours) + '" step="0.5" value="' + (a.standbyHours || 0) + '" data-sb-h="' + App.escapeHtml(a.id) + '" aria-label="Standby hours for ' + App.escapeHtml(a.name) + '" /></td>' +
        '  <td class="text-right mono">' + App.formatKwh(a.metrics.monthlyStandbyKwh) + '</td>' +
        '  <td class="text-right"><button type="button" class="btn btn-sm btn-secondary" data-sb-save="' + App.escapeHtml(a.id) + '">Update</button></td>' +
        '</tr>'
      );
    }).join('');

    tbody.querySelectorAll('[data-sb-save]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-sb-save');
        const w = Number(tbody.querySelector('[data-sb-w="' + id + '"]').value || 0);
        const h = Number(tbody.querySelector('[data-sb-h="' + id + '"]').value || 0);
        if (!Number.isFinite(w) || w < 0 || !Number.isFinite(h) || h < 0 || h > 24) {
          App.showToast('Please enter valid non-negative standby watts and hours.', 'error');
          return;
        }
        let invalidSum = false;
        Storage.updateState(function (s) {
          const item = s.appliances.find(function (x) { return x.id === id; });
          if (item) {
            if (Number(item.dailyHours) + h > 24) {
              invalidSum = true;
              return s;
            }
            item.standbyWatts = w;
            item.standbyHours = h;
          }
          return s;
        });
        if (invalidSum) {
          App.showToast('Active hours + standby hours cannot exceed 24 hours/day.', 'error');
          return;
        }
        App.showToast('Standby estimate updated.');
        renderAll();
      });
    });
  }

  function renderRecommendations(recs) {
    const badge = document.getElementById('total-recs-badge');
    const list = document.getElementById('recommendations-list');
    badge.textContent = recs.length + ' Recommendation' + (recs.length === 1 ? '' : 's');

    if (recs.length === 0) {
      list.innerHTML =
        '<div class="empty-state">' +
        '  <div class="empty-state-icon"><i data-lucide="sparkles"></i></div>' +
        '  <h3>No Personalized Recommendations Yet</h3>' +
        '  <p>Register your appliances and usage hours to generate calculated energy-saving recommendations.</p>' +
        '  <a href="appliances.html" class="btn btn-primary btn-sm">Add Appliances</a>' +
        '</div>';
      return;
    }

    list.innerHTML = recs.map(function (r) {
      const cls = r.priority === 'High' ? 'priority-high' : r.priority === 'Medium' ? 'priority-medium' : 'priority-low';
      const pBadge = r.priority === 'High' ? 'badge-danger' : r.priority === 'Medium' ? 'badge-demo' : 'badge-estimated';
      return (
        '<article class="insight-card ' + cls + '">' +
        '  <div class="flex-between">' +
        '    <strong style="font-size:0.98rem;">' + App.escapeHtml(r.title) + '</strong>' +
        '    <span class="badge ' + pBadge + '">' + App.escapeHtml(r.priority) + ' Priority</span>' +
        '  </div>' +
        '  <p style="font-size:0.86rem;color:var(--text-secondary);"><strong>Why:</strong> ' + App.escapeHtml(r.reason) + '</p>' +
        '  <p style="font-size:0.86rem;color:var(--text-primary);"><strong>Action:</strong> ' + App.escapeHtml(r.action) + '</p>' +
        '  <div class="flex-between" style="padding-top:6px;border-top:1px solid var(--border-color);font-size:0.83rem;">' +
        '    <span>Potential Units Saved: <strong class="mono text-success">' + App.formatKwh(r.savedMonthlyKwh) + '/month</strong></span>' +
        '    <span>Estimated Cost Savings: <strong class="mono text-success">' + App.formatCurrency(r.savedMonthlyRs) + '/month</strong> (' + App.formatCurrency(Calc.round2(r.savedMonthlyRs * 12)) + '/yr)</span>' +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function renderAll() {
    const state = Storage.loadState();
    const summary = Calc.summarizeAppliances(state.appliances, state.tariffs);
    const meterAnalysis = Calc.analyzeMeterReadings(state.meterReadings, summary, state.tariffs);
    const anomalies = Calc.detectAnomalies(summary, meterAnalysis, state.settings);
    const recs = Calc.generateRecommendations(summary, meterAnalysis, state.tariffs);

    renderAnomalies(anomalies);
    renderStandbySection(summary);
    renderRecommendations(recs);
    App.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'recommendations',
      title: 'Smart Insights',
      subtitle: 'PowerPrint anomaly detection, standby waste & calculated recommendations',
      onDataChange: function () {
        renderAll();
        App.updateTopbarSampleBadge();
      }
    });

    renderAll();
  });
})();
