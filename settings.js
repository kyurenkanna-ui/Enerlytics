/* ==========================================================================
   Enerlytics – Settings, Tariffs & Backup/Restore Controller
   ========================================================================== */

(function () {
  'use strict';

  const Storage = window.EnerlyticsStorage;
  const App = window.EnerlyticsApp;

  function populateForms() {
    const state = Storage.loadState();
    const s = state.settings;
    const t = state.tariffs;

    document.getElementById('set-profile-name').value = s.profileName || '';
    document.getElementById('set-threshold').value = s.anomalyThresholdPercent;
    document.getElementById('set-baseline').value = s.normalMonthlyBaselineKwh;
    document.getElementById('set-cycle-day').value = s.billingCycleDay || 1;
    document.getElementById('set-theme-select').value = Storage.getTheme();

    document.getElementById('tar-active-cat').value = t.activeCategory || 'LT-IA';
    document.getElementById('tar-load-kw').value = t.contractedLoadKw;
    document.getElementById('tar-demand-kva').value = t.contractedDemandKva;

    const lt1a = t['LT-IA'];
    document.getElementById('tar-lt1a-free').value = lt1a.freeUnits;
    document.getElementById('tar-lt1a-method').value = lt1a.slabMethod || 'gross';
    document.getElementById('tar-lt1a-fixed').value = lt1a.fixedChargePerPeriod || 0;
    document.getElementById('tar-lt1a-s1').value = lt1a.slab101to400;
    document.getElementById('tar-lt1a-s2').value = lt1a.slab401to500;
    document.getElementById('tar-lt1a-s3').value = lt1a.slab501to600;
    document.getElementById('tar-lt1a-s4').value = lt1a.slab601to800;
    document.getElementById('tar-lt1a-s5').value = lt1a.slab801to1000;
    document.getElementById('tar-lt1a-s6').value = lt1a.slabAbove1000;

    document.getElementById('tar-lt5-r1').value = t['LT-V'].rateUpTo100;
    document.getElementById('tar-lt5-r2').value = t['LT-V'].rateAbove100;
    document.getElementById('tar-lt5-f1').value = t['LT-V'].fixedUpTo50Kw;
    document.getElementById('tar-ht3-rate').value = t['HT-III'].ratePerUnit;
    document.getElementById('tar-ht3-dem').value = t['HT-III'].demandChargePerKva;
    document.getElementById('tar-lt3b-rate').value = t['LT-IIIB'].ratePerUnit;
    document.getElementById('tar-ht1-rate').value = t['HT-I'].ratePerUnit;
    document.getElementById('tar-ht1-dem').value = t['HT-I'].demandChargePerKva;
  }

  document.addEventListener('DOMContentLoaded', function () {
    App.initShell({
      activePage: 'settings',
      title: 'Settings',
      subtitle: 'Configure Tamil Nadu tariff slabs, PowerPrint thresholds & data backups',
      onThemeChange: function (theme) {
        document.getElementById('set-theme-select').value = theme;
      },
      onDataChange: function () {
        populateForms();
        App.updateTopbarSampleBadge();
      }
    });

    populateForms();

    document.getElementById('set-theme-select').addEventListener('change', function (e) {
      Storage.setTheme(e.target.value);
      const topBtn = document.getElementById('theme-toggle-btn');
      if (topBtn) {
        topBtn.innerHTML = '<i data-lucide="' + (e.target.value === 'dark' ? 'sun' : 'moon') + '"></i>';
        App.refreshIcons();
      }
      App.showToast('Theme switched to ' + e.target.value + ' mode (data preserved).');
    });

    document.getElementById('general-settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const threshold = Number(document.getElementById('set-threshold').value);
      const baseline = Number(document.getElementById('set-baseline').value);
      const cycleDay = Number(document.getElementById('set-cycle-day').value);

      if (!Number.isFinite(threshold) || threshold < 1 || !Number.isFinite(baseline) || baseline < 0 || !Number.isFinite(cycleDay) || cycleDay < 1 || cycleDay > 28) {
        App.showToast('Please enter valid numeric values for threshold, baseline, and cycle day.', 'error');
        return;
      }

      Storage.updateState(function (st) {
        st.initialized = true;
        st.settings.profileName = document.getElementById('set-profile-name').value.trim() || 'Home / Workspace';
        st.settings.anomalyThresholdPercent = threshold;
        st.settings.normalMonthlyBaselineKwh = baseline;
        st.settings.billingCycleDay = Math.round(cycleDay);
        return st;
      });
      App.showToast('General preferences saved.');
    });

    document.getElementById('tariff-settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const activeCategory = document.getElementById('tar-active-cat').value;
      const numericIds = [
        'tar-load-kw', 'tar-demand-kva', 'tar-lt1a-free', 'tar-lt1a-fixed',
        'tar-lt1a-s1', 'tar-lt1a-s2', 'tar-lt1a-s3', 'tar-lt1a-s4', 'tar-lt1a-s5', 'tar-lt1a-s6',
        'tar-lt5-r1', 'tar-lt5-r2', 'tar-lt5-f1', 'tar-ht3-rate', 'tar-ht3-dem',
        'tar-lt3b-rate', 'tar-ht1-rate', 'tar-ht1-dem'
      ];
      for (let i = 0; i < numericIds.length; i++) {
        const val = Number(document.getElementById(numericIds[i]).value);
        if (!Number.isFinite(val) || val < 0) {
          App.showToast('Tariff values cannot be negative.', 'error');
          return;
        }
      }

      Storage.updateState(function (st) {
        st.initialized = true;
        st.tariffs.activeCategory = activeCategory;
        st.tariffs.activeConnectionType = activeCategory === 'LT-IA' ? 'domestic' : 'commercial';
        st.tariffs.contractedLoadKw = Number(document.getElementById('tar-load-kw').value);
        st.tariffs.contractedDemandKva = Number(document.getElementById('tar-demand-kva').value);

        st.tariffs['LT-IA'].freeUnits = Number(document.getElementById('tar-lt1a-free').value);
        st.tariffs['LT-IA'].slabMethod = document.getElementById('tar-lt1a-method').value;
        st.tariffs['LT-IA'].fixedChargePerPeriod = Number(document.getElementById('tar-lt1a-fixed').value);
        st.tariffs['LT-IA'].slab101to400 = Number(document.getElementById('tar-lt1a-s1').value);
        st.tariffs['LT-IA'].slab401to500 = Number(document.getElementById('tar-lt1a-s2').value);
        st.tariffs['LT-IA'].slab501to600 = Number(document.getElementById('tar-lt1a-s3').value);
        st.tariffs['LT-IA'].slab601to800 = Number(document.getElementById('tar-lt1a-s4').value);
        st.tariffs['LT-IA'].slab801to1000 = Number(document.getElementById('tar-lt1a-s5').value);
        st.tariffs['LT-IA'].slabAbove1000 = Number(document.getElementById('tar-lt1a-s6').value);

        st.tariffs['LT-V'].rateUpTo100 = Number(document.getElementById('tar-lt5-r1').value);
        st.tariffs['LT-V'].rateAbove100 = Number(document.getElementById('tar-lt5-r2').value);
        st.tariffs['LT-V'].fixedUpTo50Kw = Number(document.getElementById('tar-lt5-f1').value);
        st.tariffs['HT-III'].ratePerUnit = Number(document.getElementById('tar-ht3-rate').value);
        st.tariffs['HT-III'].demandChargePerKva = Number(document.getElementById('tar-ht3-dem').value);
        st.tariffs['LT-IIIB'].ratePerUnit = Number(document.getElementById('tar-lt3b-rate').value);
        st.tariffs['HT-I'].ratePerUnit = Number(document.getElementById('tar-ht1-rate').value);
        st.tariffs['HT-I'].demandChargePerKva = Number(document.getElementById('tar-ht1-dem').value);
        return st;
      });

      App.showToast('Tariff configuration saved.');
    });

    document.getElementById('reset-tariffs-btn').addEventListener('click', async function () {
      const ok = await App.showConfirmModal({
        title: 'Reset Tariff Rates?',
        message: 'Restore all Tamil Nadu Domestic & Commercial tariff rates to their default configurable estimates?',
        confirmText: 'Reset Tariffs'
      });
      if (!ok) return;
      Storage.updateState(function (st) {
        st.tariffs = Storage.getDefaultTariffs();
        return st;
      });
      populateForms();
      App.showToast('Tariff rates reset to defaults.');
    });

    document.getElementById('load-sample-btn').addEventListener('click', async function () {
      const ok = await App.showConfirmModal({
        title: 'Load Sample Demo Data?',
        message: 'This loads sample appliances and 5 historical meter reading periods so you can test all charts and analytics.',
        confirmText: 'Load Sample Data'
      });
      if (!ok) return;
      Storage.loadSampleData();
      populateForms();
      App.showToast('Sample demo data loaded.');
      setTimeout(function () { window.location.reload(); }, 400);
    });

    document.getElementById('clear-sample-btn').addEventListener('click', async function () {
      const ok = await App.showConfirmModal({
        title: 'Clear Appliances & Readings?',
        message: 'Remove appliances and meter readings while keeping your tariff configuration and theme?',
        confirmText: 'Start Fresh',
        danger: true
      });
      if (!ok) return;
      Storage.clearSampleOrResetAll(true);
      populateForms();
      App.showToast('Workspace cleared. Ready for fresh entries.');
      setTimeout(function () { window.location.reload(); }, 400);
    });

    document.getElementById('export-json-btn').addEventListener('click', function () {
      const json = Storage.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'enerlytics-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      App.showToast('JSON backup downloaded.');
    });

    document.getElementById('import-json-input').addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          Storage.importBackupJson(String(reader.result));
          populateForms();
          App.showToast('Backup restored successfully.');
          setTimeout(function () { window.location.reload(); }, 400);
        } catch (err) {
          App.showToast('Restore failed: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    });

    document.getElementById('reset-all-btn').addEventListener('click', async function () {
      const ok = await App.showConfirmModal({
        title: 'Reset All Enerlytics Data?',
        message: 'This will permanently erase all appliances, meter readings, custom tariff settings, and preferences stored in this browser.',
        confirmText: 'Reset Everything',
        danger: true
      });
      if (!ok) return;
      Storage.clearSampleOrResetAll(false);
      populateForms();
      App.showToast('All data has been reset.');
      setTimeout(function () { window.location.reload(); }, 400);
    });

    App.refreshIcons();
  });
})();
