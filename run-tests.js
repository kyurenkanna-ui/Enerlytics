/* ==========================================================================
   Enerlytics – Automated Unit & Integrity Test Suite
   Run with: node tests/run-tests.js
   ========================================================================== */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const Storage = require('../js/storage.js');
const Tariffs = require('../js/tariffs.js');
const Calc = require('../js/calculations.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (err) {
    console.error('FAIL:', name);
    console.error(err);
    process.exitCode = 1;
  }
}

test('Appliance consumption formula matches prompt example (1500W, 6h, 30d = 270 kWh)', () => {
  const m = Calc.calculateApplianceMetrics({
    watts: 1500,
    dailyHours: 6,
    daysPerMonth: 30,
    quantity: 1
  });
  assert.strictEqual(m.dailyKwh, 9);
  assert.strictEqual(m.monthlyKwh, 270);
  assert.strictEqual(m.bimonthlyKwh, 540);
});

test('Domestic LT-IA gives 200 free units for <= 200 units', () => {
  const tariffs = Storage.getDefaultTariffs();
  const bill = Tariffs.calculateBill(150, tariffs, { category: 'LT-IA' });
  assert.strictEqual(bill.freeUnits, 150);
  assert.strictEqual(bill.chargeableUnits, 0);
  assert.strictEqual(bill.totalBill, 0);
});

test('Domestic LT-IA preserves 200 free units when consumption crosses 500 units (540 units)', () => {
  const tariffs = Storage.getDefaultTariffs();
  const bill = Tariffs.calculateBill(540, tariffs, { category: 'LT-IA' });
  assert.strictEqual(bill.freeUnits, 200);
  assert.strictEqual(bill.chargeableUnits, 340);
  // 200*0 + 200*4.80 (960) + 100*6.45 (645) + 40*8.60 (344) = 1949.00
  assert.strictEqual(bill.energyCharges, 1949);
  assert.strictEqual(bill.totalBill, 1949);
  const sumSlabUnits = bill.slabBreakdown.reduce((s, r) => s + r.units, 0);
  assert.strictEqual(sumSlabUnits, 540);
});

test('Domestic LT-IA net chargeable method never double-counts units (1150 units)', () => {
  const tariffs = Storage.getDefaultTariffs();
  tariffs['LT-IA'].slabMethod = 'net';
  const bill = Tariffs.calculateBill(1150, tariffs, { category: 'LT-IA' });
  assert.strictEqual(bill.freeUnits, 200);
  assert.strictEqual(bill.chargeableUnits, 950);
  const sumSlabUnits = bill.slabBreakdown.reduce((s, r) => s + r.units, 0);
  assert.strictEqual(sumSlabUnits, 1150);
});

test('Commercial categories receive 0 free units and compute fixed/demand charges properly', () => {
  const tariffs = Storage.getDefaultTariffs();

  const ltv = Tariffs.calculateBill(250, tariffs, { category: 'LT-V', billingMonths: 1, contractedLoadKw: 10 });
  assert.strictEqual(ltv.freeUnits, 0);
  assert.strictEqual(ltv.chargeableUnits, 250);
  // 100*6.65 + 150*10.45 = 665 + 1567.50 = 2232.50; fixed = 10*110 = 1100
  assert.strictEqual(ltv.energyCharges, 2232.5);
  assert.strictEqual(ltv.fixedCharges, 1100);
  assert.strictEqual(ltv.totalBill, 3332.5);

  const ht3 = Tariffs.calculateBill(1000, tariffs, { category: 'HT-III', billingMonths: 1, contractedDemandKva: 50 });
  assert.strictEqual(ht3.freeUnits, 0);
  assert.strictEqual(ht3.energyCharges, 9400);
  assert.strictEqual(ht3.demandCharges, 30400);

  const lt3b = Tariffs.calculateBill(1000, tariffs, { category: 'LT-IIIB', billingMonths: 1, contractedLoadKw: 60 });
  assert.strictEqual(lt3b.freeUnits, 0);
  assert.strictEqual(lt3b.energyCharges, 8250);
  assert.strictEqual(lt3b.fixedCharges, 60 * 165);

  const ht1 = Tariffs.calculateBill(2000, tariffs, { category: 'HT-I', billingMonths: 2, contractedDemandKva: 100 });
  assert.strictEqual(ht1.freeUnits, 0);
  assert.strictEqual(ht1.energyCharges, 15000);
  assert.strictEqual(ht1.demandCharges, 100 * 608 * 2);
});

test('Sample dataset summarizes, detects 22%+ spike, and generates calculated recommendations', () => {
  const sample = Storage.getSampleDataset();
  const summary = Calc.summarizeAppliances(sample.appliances, sample.tariffs);
  assert.ok(summary.count === 8);
  assert.ok(summary.totalMonthlyKwh > 0);
  assert.ok(summary.totalMonthlyStandbyKwh > 0);

  const meterAnalysis = Calc.analyzeMeterReadings(sample.meterReadings, summary, sample.tariffs);
  assert.strictEqual(meterAnalysis.records.length, 5);
  // 16790 - 15810 = 980 vs prior 15810 - 15010 = 800 => +22.5%
  assert.strictEqual(meterAnalysis.latest.actualKwh, 980);
  assert.strictEqual(meterAnalysis.changeVsPreviousPct, 22.5);

  const anomalies = Calc.detectAnomalies(summary, meterAnalysis, sample.settings);
  assert.ok(anomalies.alerts.some((a) => a.id === 'anomaly-prev-period'));

  const recs = Calc.generateRecommendations(summary, meterAnalysis, sample.tariffs);
  assert.ok(recs.length >= 2);
  assert.ok(recs.every((r) => r.savedMonthlyKwh > 0 && Number.isFinite(r.savedMonthlyRs)));
});

test('JSON backup export and import round-trip & reject malformed input', () => {
  Storage.loadSampleData();
  const json = Storage.exportBackupJson();
  Storage.clearSampleOrResetAll(false);
  assert.strictEqual(Storage.loadState().appliances.length, 0);
  const restored = Storage.importBackupJson(json);
  assert.strictEqual(restored.appliances.length, 8);
  assert.throws(() => Storage.importBackupJson('{"bad":true}'));
});

test('All 8 HTML pages exist, reference valid assets/DOM IDs, and use relative paths', () => {
  const root = path.resolve(__dirname, '..');
  const pages = {
    'index.html': 'js/dashboard.js',
    'appliances.html': 'js/appliances.js',
    'analytics.html': 'js/analytics.js',
    'bill-calculator.html': 'js/bill-calculator.js',
    'recommendations.html': 'js/recommendations.js',
    'simulator.html': 'js/simulator.js',
    'reports.html': 'js/reports.js',
    'settings.html': 'js/settings.js'
  };

  const appJs = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  const shellIds = new Set([...appJs.matchAll(/id="([a-zA-Z0-9_-]+)"/g)].map((m) => m[1]));

  Object.entries(pages).forEach(([p, jsRel]) => {
    const html = fs.readFileSync(path.join(root, p), 'utf8');
    assert.ok(!/href="\/[^/]/i.test(html), p + ' has root-relative href');
    assert.ok(!/src="\/[^/]/i.test(html), p + ' has root-relative src');

    for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const ref = m[1];
      if (!ref.startsWith('http')) {
        assert.ok(fs.existsSync(path.join(root, ref)), `Missing asset ${ref} referenced in ${p}`);
      }
    }

    const htmlIds = new Set([...html.matchAll(/id="([a-zA-Z0-9_-]+)"/g)].map((m) => m[1]));
    shellIds.forEach((id) => htmlIds.add(id));

    const jsSrc = fs.readFileSync(path.join(root, jsRel), 'utf8');
    for (const m of jsSrc.matchAll(/getElementById\('([a-zA-Z0-9_-]+)'\)/g)) {
      assert.ok(htmlIds.has(m[1]), `Missing DOM id '${m[1]}' referenced in ${jsRel} (expected in ${p})`);
    }
  });
});

test('Every data-lucide icon in HTML and JS has an offline inline SVG fallback in app.js', () => {
  const root = path.resolve(__dirname, '..');
  const appJs = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  const definedIcons = new Set([...appJs.matchAll(/'([a-z0-9-]+)':\s*'<[^>]+>/g)].map((m) => m[1]));

  const files = [
    'index.html', 'appliances.html', 'analytics.html', 'bill-calculator.html',
    'recommendations.html', 'simulator.html', 'reports.html', 'settings.html',
    ...fs.readdirSync(path.join(root, 'js')).map((f) => 'js/' + f)
  ];

  files.forEach((rel) => {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    for (const m of content.matchAll(/data-lucide="([a-z0-9-]+)"/g)) {
      assert.ok(definedIcons.has(m[1]), `Missing SVG_ICONS entry for '${m[1]}' in ${rel}`);
    }
  });
});

console.log('\nTotal tests passed:', passed);
