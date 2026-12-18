/* ==========================================================================
   Enerlytics – LocalStorage Persistence & State Management
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'enerlytics_state_v1';
  const THEME_KEY = 'enerlytics_theme';
  const SIDEBAR_KEY = 'enerlytics_sidebar_collapsed';

  function getDefaultTariffs() {
    return {
      activeConnectionType: 'domestic', // 'domestic' | 'commercial'
      activeCategory: 'LT-IA',          // 'LT-IA' | 'LT-V' | 'HT-III' | 'LT-IIIB' | 'HT-I'
      contractedLoadKw: 5,
      contractedDemandKva: 50,
      'LT-IA': {
        label: 'Domestic – LT-IA (Bi-Monthly)',
        billingPeriod: 'bimonthly',
        freeUnits: 200,
        slabMethod: 'gross', // 'gross' | 'net'
        slab101to400: 4.80,
        slab401to500: 6.45,
        slab501to600: 8.60,
        slab601to800: 9.70,
        slab801to1000: 10.80,
        slabAbove1000: 11.85,
        fixedChargePerPeriod: 0,
        otherChargesFlat: 0,
        otherChargesPercent: 0
      },
      'LT-V': {
        label: 'LT-V – Shops, Offices & Private Clinics',
        rateUpTo100: 6.65,
        rateAbove100: 10.45,
        fixedUpTo50Kw: 110,
        fixed51To112Kw: 332,
        fixedAbove112Kw: 608,
        otherChargesFlat: 0,
        otherChargesPercent: 0
      },
      'HT-III': {
        label: 'HT-III – Malls, Hotels & Private Hospitals',
        ratePerUnit: 9.40,
        demandChargePerKva: 608,
        otherChargesFlat: 0,
        otherChargesPercent: 0
      },
      'LT-IIIB': {
        label: 'LT-IIIB – Small & Medium Factories',
        ratePerUnit: 8.25,
        fixedUpTo50Kw: 84,
        fixed50To112Kw: 165,
        fixedAbove112Kw: 608,
        otherChargesFlat: 0,
        otherChargesPercent: 0
      },
      'HT-I': {
        label: 'HT-I – HT Factories & IT Services',
        ratePerUnit: 7.50,
        demandChargePerKva: 608,
        otherChargesFlat: 0,
        otherChargesPercent: 0
      }
    };
  }

  function getDefaultSettings() {
    return {
      profileName: 'Home / Workspace',
      anomalyThresholdPercent: 15,
      normalMonthlyBaselineKwh: 320,
      billingCycleDay: 1,
      billingPeriodMonths: 2, // 2 = bi-monthly default for TN domestic
      currencySymbol: '₹'
    };
  }

  function getEmptyState() {
    return {
      version: 1,
      initialized: false,
      isSampleData: false,
      appliances: [],
      meterReadings: [],
      tariffs: getDefaultTariffs(),
      settings: getDefaultSettings()
    };
  }

  function getSampleDataset() {
    const base = getEmptyState();
    base.initialized = true;
    base.isSampleData = true;
    base.appliances = [
      {
        id: 'app-ac-1',
        name: 'Split Air Conditioner',
        brand: 'Daikin',
        model: 'FTKF50UV',
        category: 'Cooling and Heating',
        watts: 1500,
        quantity: 1,
        dailyHours: 6,
        daysPerMonth: 30,
        standbyWatts: 4,
        standbyHours: 18,
        notes: 'Bedroom inverter AC (sample entry)'
      },
      {
        id: 'app-fridge-1',
        name: 'Double-Door Refrigerator',
        brand: 'LG',
        model: 'GL-T292RPZY',
        category: 'Kitchen Appliances',
        watts: 160,
        quantity: 1,
        dailyHours: 12,
        daysPerMonth: 30,
        standbyWatts: 0,
        standbyHours: 0,
        notes: 'Duty-cycle average 12h compressor runtime/day'
      },
      {
        id: 'app-fan-1',
        name: 'Ceiling Fan',
        brand: 'Crompton',
        model: 'Energion HS',
        category: 'Cooling and Heating',
        watts: 75,
        quantity: 3,
        dailyHours: 10,
        daysPerMonth: 30,
        standbyWatts: 0,
        standbyHours: 0,
        notes: 'Living room and 2 bedrooms'
      },
      {
        id: 'app-led-1',
        name: 'LED Bulb',
        brand: 'Philips',
        model: 'Stellar 9W',
        category: 'Lighting',
        watts: 9,
        quantity: 6,
        dailyHours: 5,
        daysPerMonth: 30,
        standbyWatts: 0,
        standbyHours: 0,
        notes: 'Evening indoor lighting'
      },
      {
        id: 'app-tv-1',
        name: 'Smart LED Television',
        brand: 'Sony',
        model: 'KD-43X75',
        category: 'Entertainment',
        watts: 110,
        quantity: 1,
        dailyHours: 4,
        daysPerMonth: 30,
        standbyWatts: 6,
        standbyHours: 20,
        notes: 'Often left in standby overnight'
      },
      {
        id: 'app-wm-1',
        name: 'Washing Machine',
        brand: 'Bosch',
        model: 'WAJ2426WIN',
        category: 'Washing and Cleaning',
        watts: 500,
        quantity: 1,
        dailyHours: 1,
        daysPerMonth: 20,
        standbyWatts: 2,
        standbyHours: 8,
        notes: '5 wash cycles per week'
      },
      {
        id: 'app-laptop-1',
        name: 'Workstation Laptop',
        brand: 'Dell',
        model: 'Latitude 5440',
        category: 'Computing and Electronics',
        watts: 65,
        quantity: 1,
        dailyHours: 8,
        daysPerMonth: 24,
        standbyWatts: 3,
        standbyHours: 12,
        notes: 'Work-from-home setup'
      },
      {
        id: 'app-geyser-1',
        name: 'Storage Water Heater',
        brand: 'AO Smith',
        model: 'HSE-HAS-015',
        category: 'Cooling and Heating',
        watts: 2000,
        quantity: 1,
        dailyHours: 0.75,
        daysPerMonth: 30,
        standbyWatts: 0,
        standbyHours: 0,
        notes: '45 minutes morning heating'
      }
    ];

    base.meterReadings = [
      {
        id: 'mr-1',
        periodLabel: 'Mar–Apr 2026',
        billingPeriod: 'bimonthly',
        previousDate: '2026-03-01',
        currentDate: '2026-04-30',
        previousReading: 12400,
        currentReading: 13220,
        notes: 'Mild spring weather (sample reading)'
      },
      {
        id: 'mr-2',
        periodLabel: 'May–Jun 2026',
        billingPeriod: 'bimonthly',
        previousDate: '2026-05-01',
        currentDate: '2026-06-30',
        previousReading: 13220,
        currentReading: 14180,
        notes: 'Peak summer AC usage (sample reading)'
      },
      {
        id: 'mr-3',
        periodLabel: 'Jul–Aug 2026',
        billingPeriod: 'bimonthly',
        previousDate: '2026-07-01',
        currentDate: '2026-08-31',
        previousReading: 14180,
        currentReading: 15010,
        notes: 'Moderate monsoon period (sample reading)'
      },
      {
        id: 'mr-4',
        periodLabel: 'Sep–Oct 2026',
        billingPeriod: 'bimonthly',
        previousDate: '2026-09-01',
        currentDate: '2026-10-31',
        previousReading: 15010,
        currentReading: 15810,
        notes: 'Standard household usage (sample reading)'
      },
      {
        id: 'mr-5',
        periodLabel: 'Nov–Dec 2026',
        billingPeriod: 'bimonthly',
        previousDate: '2026-11-01',
        currentDate: '2026-12-31',
        previousReading: 15810,
        currentReading: 16790,
        notes: 'Extra cooling/heating + guests (sample reading)'
      }
    ];

    base.settings.normalMonthlyBaselineKwh = 410;
    return base;
  }

  function deepMerge(target, source) {
    const out = Object.assign({}, target);
    if (!source || typeof source !== 'object') return out;
    Object.keys(source).forEach(function (key) {
      if (
        source[key] &&
        typeof source[key] === 'object' &&
        !Array.isArray(source[key]) &&
        target[key] &&
        typeof target[key] === 'object' &&
        !Array.isArray(target[key])
      ) {
        out[key] = deepMerge(target[key], source[key]);
      } else {
        out[key] = source[key];
      }
    });
    return out;
  }

  function hasLocalStorage() {
    try {
      return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
    } catch (e) {
      return false;
    }
  }

  let memoryFallbackState = getEmptyState();

  function loadState() {
    if (!hasLocalStorage()) {
      return deepMerge(getEmptyState(), memoryFallbackState);
    }
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return getEmptyState();
      const parsed = JSON.parse(raw);
      return deepMerge(getEmptyState(), parsed);
    } catch (err) {
      console.warn('Enerlytics: Failed to parse saved state, returning defaults.', err);
      return getEmptyState();
    }
  }

  function saveState(state) {
    const merged = deepMerge(getEmptyState(), state);
    memoryFallbackState = merged;
    if (hasLocalStorage()) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch (err) {
        console.error('Enerlytics: Failed to save to LocalStorage.', err);
      }
    }
    return merged;
  }

  function updateState(mutatorFn) {
    const current = loadState();
    const updated = mutatorFn(current) || current;
    return saveState(updated);
  }

  function loadSampleData() {
    const sample = getSampleDataset();
    return saveState(sample);
  }

  function clearSampleOrResetAll(preserveTariffsAndSettings) {
    const current = loadState();
    const next = getEmptyState();
    next.initialized = true;
    next.isSampleData = false;
    if (preserveTariffsAndSettings) {
      next.tariffs = current.tariffs;
      next.settings = current.settings;
    }
    return saveState(next);
  }

  function exportBackupJson() {
    const state = loadState();
    return JSON.stringify({
      app: 'Enerlytics',
      exportedAt: new Date().toISOString(),
      data: state
    }, null, 2);
  }

  function importBackupJson(jsonString) {
    const parsed = JSON.parse(jsonString);
    const candidate = parsed && parsed.data ? parsed.data : parsed;
    if (!candidate || !Array.isArray(candidate.appliances) || !Array.isArray(candidate.meterReadings)) {
      throw new Error('Invalid Enerlytics backup file: missing appliances or meterReadings arrays.');
    }
    const clean = deepMerge(getEmptyState(), candidate);
    clean.initialized = true;
    return saveState(clean);
  }

  function getTheme() {
    if (!hasLocalStorage()) return 'light';
    const saved = global.localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function setTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    if (hasLocalStorage()) {
      global.localStorage.setItem(THEME_KEY, normalized);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', normalized);
    }
    return normalized;
  }

  function getSidebarCollapsed() {
    if (!hasLocalStorage()) return false;
    return global.localStorage.getItem(SIDEBAR_KEY) === 'true';
  }

  function setSidebarCollapsed(collapsed) {
    if (hasLocalStorage()) {
      global.localStorage.setItem(SIDEBAR_KEY, collapsed ? 'true' : 'false');
    }
  }

  const StorageAPI = {
    STORAGE_KEY,
    THEME_KEY,
    getDefaultTariffs,
    getDefaultSettings,
    getEmptyState,
    getSampleDataset,
    loadState,
    saveState,
    updateState,
    loadSampleData,
    clearSampleOrResetAll,
    exportBackupJson,
    importBackupJson,
    getTheme,
    setTheme,
    getSidebarCollapsed,
    setSidebarCollapsed
  };

  global.EnerlyticsStorage = StorageAPI;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = StorageAPI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
