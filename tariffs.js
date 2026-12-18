/* ==========================================================================
   Enerlytics – Tamil Nadu Domestic & Commercial Tariff Engine
   ========================================================================== */

(function (global) {
  'use strict';

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function clampNonNegative(n) {
    const num = Number(n);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  /**
   * Calculates Domestic LT-IA bi-monthly bill.
   * Rule:
   * - First 200 units are ALWAYS free, even if consumption exceeds 500 units.
   * - Never double-counts units across slabs.
   * - Supports two documented, configurable slab methods:
   *   1) 'gross': Total consumption brackets (1-200 Free, 201-400 at Slab1, 401-500 at Slab2, ...)
   *   2) 'net': Deduct 200 free units first, then apply progressive slab widths to remaining chargeable units.
   */
  function calculateDomesticLTIA(unitsInput, cfg, options) {
    const units = clampNonNegative(unitsInput);
    const opts = options || {};
    const freeLimit = clampNonNegative(cfg.freeUnits !== undefined ? cfg.freeUnits : 200);
    const method = cfg.slabMethod === 'net' ? 'net' : 'gross';

    const freeUnits = Math.min(units, freeLimit);
    const chargeableUnits = Math.max(0, round2(units - freeUnits));

    const slabRows = [];
    let energyCharges = 0;

    if (units > 0) {
      slabRows.push({
        label: '1 – ' + freeLimit + ' units (Free Allowance)',
        units: round2(freeUnits),
        rate: 0,
        amount: 0,
        isFree: true
      });
    }

    if (method === 'gross') {
      const brackets = [
        { from: freeLimit, to: 400, label: (freeLimit + 1) + ' – 400 units (101–400 slab)', rate: clampNonNegative(cfg.slab101to400) },
        { from: 400, to: 500, label: '401 – 500 units', rate: clampNonNegative(cfg.slab401to500) },
        { from: 500, to: 600, label: '501 – 600 units', rate: clampNonNegative(cfg.slab501to600) },
        { from: 600, to: 800, label: '601 – 800 units', rate: clampNonNegative(cfg.slab601to800) },
        { from: 800, to: 1000, label: '801 – 1000 units', rate: clampNonNegative(cfg.slab801to1000) },
        { from: 1000, to: Infinity, label: 'Above 1000 units', rate: clampNonNegative(cfg.slabAbove1000) }
      ];

      brackets.forEach(function (b) {
        if (units > b.from) {
          const upper = Math.min(units, b.to);
          const slabUnits = round2(upper - b.from);
          if (slabUnits > 0) {
            const amount = round2(slabUnits * b.rate);
            energyCharges = round2(energyCharges + amount);
            slabRows.push({
              label: b.label,
              units: slabUnits,
              rate: b.rate,
              amount: amount,
              isFree: false
            });
          }
        }
      });
    } else {
      // 'net' progressive: apply slab widths to remaining chargeableUnits
      const netBrackets = [
        { width: 200, label: 'Next 200 chargeable units (Slab 1)', rate: clampNonNegative(cfg.slab101to400) },
        { width: 100, label: 'Next 100 chargeable units (Slab 2)', rate: clampNonNegative(cfg.slab401to500) },
        { width: 100, label: 'Next 100 chargeable units (Slab 3)', rate: clampNonNegative(cfg.slab501to600) },
        { width: 200, label: 'Next 200 chargeable units (Slab 4)', rate: clampNonNegative(cfg.slab601to800) },
        { width: 200, label: 'Next 200 chargeable units (Slab 5)', rate: clampNonNegative(cfg.slab801to1000) },
        { width: Infinity, label: 'Remaining chargeable units (Slab 6)', rate: clampNonNegative(cfg.slabAbove1000) }
      ];

      let remaining = chargeableUnits;
      netBrackets.forEach(function (b) {
        if (remaining > 0) {
          const slabUnits = round2(Math.min(remaining, b.width));
          const amount = round2(slabUnits * b.rate);
          energyCharges = round2(energyCharges + amount);
          remaining = round2(remaining - slabUnits);
          slabRows.push({
            label: b.label,
            units: slabUnits,
            rate: b.rate,
            amount: amount,
            isFree: false
          });
        }
      });
    }

    const billingMonths = opts.billingMonths !== undefined ? clampNonNegative(opts.billingMonths) : 2;
    const periodFactor = billingMonths > 0 ? billingMonths / 2 : 1;
    const fixedCharges = round2(clampNonNegative(cfg.fixedChargePerPeriod) * periodFactor);
    const pctCharge = round2(energyCharges * (clampNonNegative(cfg.otherChargesPercent) / 100));
    const otherCharges = round2(clampNonNegative(cfg.otherChargesFlat) * periodFactor + pctCharge);
    const totalBill = round2(energyCharges + fixedCharges + otherCharges);

    return {
      category: 'LT-IA',
      categoryName: cfg.label || 'Domestic – LT-IA',
      connectionType: 'domestic',
      billingMonths: billingMonths || 2,
      totalUnits: round2(units),
      freeUnits: round2(freeUnits),
      chargeableUnits: round2(chargeableUnits),
      energyCharges: round2(energyCharges),
      fixedCharges: fixedCharges,
      demandCharges: 0,
      otherCharges: otherCharges,
      totalBill: totalBill,
      effectiveRatePerUnit: units > 0 ? round2(totalBill / units) : 0,
      slabMethod: method,
      slabBreakdown: slabRows,
      notes: [
        'First ' + freeLimit + ' units are always deducted as free allowance, even when total consumption exceeds 500 units.',
        method === 'gross'
          ? 'Gross bracket method: units 201–400 use the 101–400 slab rate, 401–500 use 401–500 rate, and so on without double-counting.'
          : 'Net chargeable method: 200 free units are subtracted first, then progressive slab widths apply to remaining units.'
      ]
    };
  }

  /**
   * Calculates Commercial Tariff Bills (zero free units).
   * Categories: LT-V, HT-III, LT-IIIB, HT-I
   */
  function calculateCommercialBill(category, unitsInput, cfg, options) {
    const units = clampNonNegative(unitsInput);
    const opts = options || {};
    const billingMonths = clampNonNegative(opts.billingMonths) || 1;
    const loadKw = clampNonNegative(opts.contractedLoadKw !== undefined ? opts.contractedLoadKw : 5);
    const demandKva = clampNonNegative(opts.contractedDemandKva !== undefined ? opts.contractedDemandKva : 50);

    const slabRows = [];
    let energyCharges = 0;
    let fixedCharges = 0;
    let demandCharges = 0;
    const notes = ['Commercial connections receive 0 free units.'];

    if (category === 'LT-V') {
      const rate1 = clampNonNegative(cfg.rateUpTo100);
      const rate2 = clampNonNegative(cfg.rateAbove100);
      const first100 = round2(Math.min(units, 100));
      const above100 = round2(Math.max(0, units - 100));

      if (first100 > 0) {
        const amt1 = round2(first100 * rate1);
        energyCharges = round2(energyCharges + amt1);
        slabRows.push({ label: '0 – 100 units', units: first100, rate: rate1, amount: amt1, isFree: false });
      }
      if (above100 > 0) {
        const amt2 = round2(above100 * rate2);
        energyCharges = round2(energyCharges + amt2);
        slabRows.push({ label: 'Above 100 units', units: above100, rate: rate2, amount: amt2, isFree: false });
      }

      let fixedRatePerKw = clampNonNegative(cfg.fixedUpTo50Kw);
      let tierLabel = 'Up to 50 kW';
      if (loadKw > 112) {
        fixedRatePerKw = clampNonNegative(cfg.fixedAbove112Kw);
        tierLabel = 'Above 112 kW';
      } else if (loadKw > 50) {
        fixedRatePerKw = clampNonNegative(cfg.fixed51To112Kw);
        tierLabel = '51 – 112 kW';
      }
      fixedCharges = round2(loadKw * fixedRatePerKw * billingMonths);
      notes.push('LT-V fixed charge: ' + loadKw + ' kW × ₹' + fixedRatePerKw + '/kW/month (' + tierLabel + ') × ' + billingMonths + ' month(s).');
    } else if (category === 'LT-IIIB') {
      const rate = clampNonNegative(cfg.ratePerUnit);
      energyCharges = round2(units * rate);
      if (units > 0) {
        slabRows.push({ label: 'All units (LT-IIIB flat rate)', units: round2(units), rate: rate, amount: energyCharges, isFree: false });
      }

      let fixedRatePerKw = clampNonNegative(cfg.fixedUpTo50Kw);
      let tierLabel = 'Up to 50 kW';
      if (loadKw > 112) {
        fixedRatePerKw = clampNonNegative(cfg.fixedAbove112Kw);
        tierLabel = 'Above 112 kW';
      } else if (loadKw > 50) {
        fixedRatePerKw = clampNonNegative(cfg.fixed50To112Kw);
        tierLabel = '50 – 112 kW';
      }
      fixedCharges = round2(loadKw * fixedRatePerKw * billingMonths);
      notes.push('LT-IIIB fixed charge: ' + loadKw + ' kW × ₹' + fixedRatePerKw + '/kW/month (' + tierLabel + ') × ' + billingMonths + ' month(s).');
    } else if (category === 'HT-III' || category === 'HT-I') {
      const rate = clampNonNegative(cfg.ratePerUnit);
      const demandRate = clampNonNegative(cfg.demandChargePerKva);
      energyCharges = round2(units * rate);
      if (units > 0) {
        slabRows.push({ label: 'All units (' + category + ' rate)', units: round2(units), rate: rate, amount: energyCharges, isFree: false });
      }
      demandCharges = round2(demandKva * demandRate * billingMonths);
      notes.push(category + ' demand charge: ' + demandKva + ' kVA × ₹' + demandRate + '/kVA/month × ' + billingMonths + ' month(s).');
    } else {
      throw new Error('Unsupported commercial tariff category: ' + category);
    }

    const pctCharge = round2(energyCharges * (clampNonNegative(cfg.otherChargesPercent) / 100));
    const otherCharges = round2(clampNonNegative(cfg.otherChargesFlat) * billingMonths + pctCharge);
    const totalBill = round2(energyCharges + fixedCharges + demandCharges + otherCharges);

    return {
      category: category,
      categoryName: cfg.label || category,
      connectionType: 'commercial',
      billingMonths: billingMonths,
      totalUnits: round2(units),
      freeUnits: 0,
      chargeableUnits: round2(units),
      energyCharges: energyCharges,
      fixedCharges: fixedCharges,
      demandCharges: demandCharges,
      otherCharges: otherCharges,
      totalBill: totalBill,
      effectiveRatePerUnit: units > 0 ? round2(totalBill / units) : 0,
      slabMethod: 'commercial',
      slabBreakdown: slabRows,
      notes: notes
    };
  }

  /**
   * Unified bill calculation entry point using stored tariff config.
   */
  function calculateBill(units, tariffsConfig, overrideOptions) {
    const tariffs = tariffsConfig || {};
    const opts = overrideOptions || {};
    const category = opts.category || tariffs.activeCategory || 'LT-IA';

    if (category === 'LT-IA') {
      return calculateDomesticLTIA(units, tariffs['LT-IA'] || {}, opts);
    }

    return calculateCommercialBill(category, units, tariffs[category] || {}, {
      billingMonths: opts.billingMonths !== undefined ? opts.billingMonths : 1,
      contractedLoadKw: opts.contractedLoadKw !== undefined ? opts.contractedLoadKw : tariffs.contractedLoadKw,
      contractedDemandKva: opts.contractedDemandKva !== undefined ? opts.contractedDemandKva : tariffs.contractedDemandKva
    });
  }

  const TariffsAPI = {
    calculateDomesticLTIA,
    calculateCommercialBill,
    calculateBill,
    DISCLAIMER: 'Estimated bill based on configured tariff values. Actual electricity bills may vary according to the applicable official tariff order and additional charges.'
  };

  global.EnerlyticsTariffs = TariffsAPI;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TariffsAPI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
