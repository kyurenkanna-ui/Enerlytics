/* ==========================================================================
   Enerlytics – Core Energy Calculations, Analytics & PowerPrint Engine
   ========================================================================== */

(function (global) {
  'use strict';

  const Tariffs =
    global.EnerlyticsTariffs ||
    (typeof require !== 'undefined' ? require('./tariffs.js') : null);

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function num(n, fallback) {
    const parsed = Number(n);
    return Number.isFinite(parsed) ? parsed : (fallback || 0);
  }

  /**
   * Calculates active & standby consumption for a single appliance.
   * Formula: Monthly kWh = (Watts * Daily Hours * Operating Days * Quantity) / 1000
   */
  function calculateApplianceMetrics(appliance) {
    const watts = Math.max(0, num(appliance.watts));
    const quantity = Math.max(0, num(appliance.quantity, 1));
    const dailyHours = Math.min(24, Math.max(0, num(appliance.dailyHours)));
    const daysPerMonth = Math.min(31, Math.max(0, num(appliance.daysPerMonth, 30)));
    const standbyWatts = Math.max(0, num(appliance.standbyWatts));
    const standbyHours = Math.min(24, Math.max(0, num(appliance.standbyHours)));

    const dailyKwh = round2((watts * dailyHours * quantity) / 1000);
    const monthlyKwh = round2((watts * dailyHours * daysPerMonth * quantity) / 1000);
    const bimonthlyKwh = round2(monthlyKwh * 2);

    const dailyStandbyKwh = round2((standbyWatts * standbyHours * quantity) / 1000);
    const monthlyStandbyKwh = round2((standbyWatts * standbyHours * daysPerMonth * quantity) / 1000);
    const bimonthlyStandbyKwh = round2(monthlyStandbyKwh * 2);

    return {
      dailyKwh: dailyKwh,
      monthlyKwh: monthlyKwh,
      bimonthlyKwh: bimonthlyKwh,
      dailyStandbyKwh: dailyStandbyKwh,
      monthlyStandbyKwh: monthlyStandbyKwh,
      bimonthlyStandbyKwh: bimonthlyStandbyKwh,
      totalMonthlyWithStandbyKwh: round2(monthlyKwh + monthlyStandbyKwh)
    };
  }

  /**
   * Summarizes all registered appliances and assigns proportional bill shares.
   */
  function summarizeAppliances(appliances, tariffsConfig) {
    const list = Array.isArray(appliances) ? appliances : [];
    const enriched = list.map(function (app) {
      const m = calculateApplianceMetrics(app);
      return Object.assign({}, app, { metrics: m });
    });

    const totalDailyKwh = round2(enriched.reduce(function (s, a) { return s + a.metrics.dailyKwh; }, 0));
    const totalMonthlyKwh = round2(enriched.reduce(function (s, a) { return s + a.metrics.monthlyKwh; }, 0));
    const totalBimonthlyKwh = round2(enriched.reduce(function (s, a) { return s + a.metrics.bimonthlyKwh; }, 0));
    const totalMonthlyStandbyKwh = round2(enriched.reduce(function (s, a) { return s + a.metrics.monthlyStandbyKwh; }, 0));
    const totalBimonthlyStandbyKwh = round2(enriched.reduce(function (s, a) { return s + a.metrics.bimonthlyStandbyKwh; }, 0));

    const category = (tariffsConfig && tariffsConfig.activeCategory) || 'LT-IA';
    const isBimonthly = category === 'LT-IA';
    const billInputUnits = isBimonthly ? totalBimonthlyKwh : totalMonthlyKwh;
    const billEstimate = Tariffs
      ? Tariffs.calculateBill(billInputUnits, tariffsConfig, { billingMonths: isBimonthly ? 2 : 1 })
      : { totalBill: 0, energyCharges: 0, effectiveRatePerUnit: 0 };

    const effectiveEnergyRate = billInputUnits > 0
      ? billEstimate.energyCharges / billInputUnits
      : 0;
    const effectiveAllInRate = billInputUnits > 0
      ? billEstimate.totalBill / billInputUnits
      : 0;

    // Proportional cost allocation & percentage share
    enriched.forEach(function (item) {
      const share = totalMonthlyKwh > 0 ? (item.metrics.monthlyKwh / totalMonthlyKwh) : 0;
      item.metrics.sharePercent = round2(share * 100);
      item.metrics.estimatedMonthlyCost = round2(item.metrics.monthlyKwh * effectiveAllInRate);
      item.metrics.estimatedBimonthlyCost = round2(item.metrics.bimonthlyKwh * effectiveAllInRate);
      item.metrics.estimatedMonthlyStandbyCost = round2(item.metrics.monthlyStandbyKwh * effectiveEnergyRate);
    });

    const sortedByMonthly = enriched.slice().sort(function (a, b) {
      return b.metrics.monthlyKwh - a.metrics.monthlyKwh;
    });

    const highestAppliance = sortedByMonthly.length > 0 ? sortedByMonthly[0] : null;
    const lowestAppliance = sortedByMonthly.length > 0 ? sortedByMonthly[sortedByMonthly.length - 1] : null;

    // Category aggregation
    const byCategoryMap = {};
    enriched.forEach(function (a) {
      const cat = a.category || 'Other';
      if (!byCategoryMap[cat]) {
        byCategoryMap[cat] = { category: cat, monthlyKwh: 0, bimonthlyKwh: 0, standbyMonthlyKwh: 0, costMonthly: 0, count: 0 };
      }
      byCategoryMap[cat].monthlyKwh = round2(byCategoryMap[cat].monthlyKwh + a.metrics.monthlyKwh);
      byCategoryMap[cat].bimonthlyKwh = round2(byCategoryMap[cat].bimonthlyKwh + a.metrics.bimonthlyKwh);
      byCategoryMap[cat].standbyMonthlyKwh = round2(byCategoryMap[cat].standbyMonthlyKwh + a.metrics.monthlyStandbyKwh);
      byCategoryMap[cat].costMonthly = round2(byCategoryMap[cat].costMonthly + a.metrics.estimatedMonthlyCost);
      byCategoryMap[cat].count += 1;
    });

    const byCategory = Object.values(byCategoryMap).sort(function (a, b) {
      return b.monthlyKwh - a.monthlyKwh;
    });

    // Standby cost & estimated avoidable waste
    const standbyMonthlyCost = round2(totalMonthlyStandbyKwh * effectiveEnergyRate);
    const standbyBimonthlyCost = round2(totalBimonthlyStandbyKwh * effectiveEnergyRate);

    return {
      appliances: enriched,
      count: enriched.length,
      totalDailyKwh: totalDailyKwh,
      totalMonthlyKwh: totalMonthlyKwh,
      totalBimonthlyKwh: totalBimonthlyKwh,
      totalMonthlyStandbyKwh: totalMonthlyStandbyKwh,
      totalBimonthlyStandbyKwh: totalBimonthlyStandbyKwh,
      standbyMonthlyCost: standbyMonthlyCost,
      standbyBimonthlyCost: standbyBimonthlyCost,
      billEstimate: billEstimate,
      estimatedMonthlyBill: isBimonthly ? round2(billEstimate.totalBill / 2) : billEstimate.totalBill,
      estimatedBimonthlyBill: isBimonthly ? billEstimate.totalBill : round2(billEstimate.totalBill * 2),
      highestAppliance: highestAppliance,
      lowestAppliance: lowestAppliance,
      byCategory: byCategory
    };
  }

  /**
   * Computes actual meter consumption and compares against estimated appliance consumption.
   */
  function analyzeMeterReadings(meterReadings, applianceSummary, tariffsConfig) {
    const list = Array.isArray(meterReadings) ? meterReadings.slice() : [];
    // Sort chronologically by currentDate
    list.sort(function (a, b) {
      return new Date(a.currentDate) - new Date(b.currentDate);
    });

    const records = list.map(function (r) {
      const prev = Math.max(0, num(r.previousReading));
      const curr = Math.max(prev, num(r.currentReading));
      const actualKwh = round2(curr - prev);
      const isBimonthly = r.billingPeriod !== 'monthly';
      const estimatedKwh = isBimonthly
        ? applianceSummary.totalBimonthlyKwh
        : applianceSummary.totalMonthlyKwh;
      const diffKwh = round2(actualKwh - estimatedKwh);
      const diffPercent = estimatedKwh > 0 ? round2((diffKwh / estimatedKwh) * 100) : null;

      const bill = Tariffs
        ? Tariffs.calculateBill(actualKwh, tariffsConfig, { billingMonths: isBimonthly ? 2 : 1 })
        : { totalBill: 0 };

      let days = 0;
      if (r.previousDate && r.currentDate) {
        const ms = new Date(r.currentDate) - new Date(r.previousDate);
        days = Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)) + 1);
      } else {
        days = isBimonthly ? 60 : 30;
      }

      const monthlyNormalizedKwh = isBimonthly ? round2(actualKwh / 2) : actualKwh;

      return Object.assign({}, r, {
        actualKwh: actualKwh,
        estimatedKwh: estimatedKwh,
        diffKwh: diffKwh,
        diffPercent: diffPercent,
        estimatedBill: bill.totalBill,
        days: days,
        dailyAvgKwh: round2(actualKwh / days),
        monthlyNormalizedKwh: monthlyNormalizedKwh
      });
    });

    const latest = records.length > 0 ? records[records.length - 1] : null;
    const previous = records.length > 1 ? records[records.length - 2] : null;

    let changeVsPreviousPct = null;
    let changeVsPreviousKwh = null;
    if (latest && previous && previous.monthlyNormalizedKwh > 0) {
      changeVsPreviousKwh = round2(latest.monthlyNormalizedKwh - previous.monthlyNormalizedKwh);
      changeVsPreviousPct = round2((changeVsPreviousKwh / previous.monthlyNormalizedKwh) * 100);
    }

    const avgMonthlyNormalized = records.length > 0
      ? round2(records.reduce(function (s, r) { return s + r.monthlyNormalizedKwh; }, 0) / records.length)
      : 0;

    return {
      records: records,
      latest: latest,
      previous: previous,
      changeVsPreviousPct: changeVsPreviousPct,
      changeVsPreviousKwh: changeVsPreviousKwh,
      historicalAvgMonthlyKwh: avgMonthlyNormalized
    };
  }

  /**
   * PowerPrint Anomaly Detection Engine.
   * Compares current usage against previous period, historical average, and user baseline.
   */
  function detectAnomalies(applianceSummary, meterAnalysis, settings) {
    const threshold = Math.max(1, num(settings && settings.anomalyThresholdPercent, 15));
    const baselineMonthly = Math.max(0, num(settings && settings.normalMonthlyBaselineKwh, 0));
    const alerts = [];

    const latest = meterAnalysis.latest;
    const previous = meterAnalysis.previous;

    const currentMonthlyKwh = latest
      ? latest.monthlyNormalizedKwh
      : applianceSummary.totalMonthlyKwh;
    const dataSourceLabel = latest ? 'actual meter reading (' + latest.periodLabel + ')' : 'estimated appliance profile';

    // 1. Previous billing period comparison
    if (latest && previous && previous.monthlyNormalizedKwh > 0) {
      const pct = meterAnalysis.changeVsPreviousPct;
      if (pct >= threshold) {
        alerts.push({
          id: 'anomaly-prev-period',
          severity: pct >= threshold * 1.8 ? 'high' : 'medium',
          title: 'Consumption Spike vs Previous Billing Period',
          message: 'Your electricity consumption is ' + pct + '% higher than your previous billing period (' + previous.periodLabel + ').',
          source: 'Actual Meter Readings',
          contributor: applianceSummary.highestAppliance
            ? applianceSummary.highestAppliance.name + ' (' + applianceSummary.highestAppliance.metrics.sharePercent + '% of estimated load)'
            : null,
          reasons: [
            'Increased operating duration of high-wattage appliances (e.g., cooling or water heating)',
            'Seasonal ambient temperature changes affecting compressor duty cycles',
            'Additional occupancy, guests, or unlogged temporary appliances'
          ],
          actions: [
            'Verify whether high-power appliance daily hours increased during ' + latest.periodLabel,
            'Compare actual meter units (' + latest.actualKwh + ' kWh) against registered appliance estimate (' + latest.estimatedKwh + ' kWh)',
            'Use the What-If Simulator to test trimming peak-load runtime'
          ]
        });
      }
    }

    // 2. Historical average comparison
    if (meterAnalysis.records.length >= 3 && meterAnalysis.historicalAvgMonthlyKwh > 0) {
      const priorRecords = meterAnalysis.records.slice(0, -1);
      const priorAvg = priorRecords.reduce(function (s, r) { return s + r.monthlyNormalizedKwh; }, 0) / priorRecords.length;
      if (priorAvg > 0) {
        const pctVsHist = round2(((currentMonthlyKwh - priorAvg) / priorAvg) * 100);
        if (pctVsHist >= threshold) {
          alerts.push({
            id: 'anomaly-hist-avg',
            severity: 'medium',
            title: 'Above Historical Consumption Average',
            message: 'Latest monthly-equivalent usage (' + currentMonthlyKwh + ' kWh/mo) is ' + pctVsHist + '% above your prior historical average (' + round2(priorAvg) + ' kWh/mo).',
            source: 'Historical Meter Trend',
            contributor: applianceSummary.byCategory.length > 0
              ? applianceSummary.byCategory[0].category + ' category (' + applianceSummary.byCategory[0].monthlyKwh + ' kWh/mo estimated)'
              : null,
            reasons: [
              'Sustained upward drift in baseline household or commercial demand',
              'Extended operating days or higher standby loads'
            ],
            actions: [
              'Review your Energy Analytics trend chart across recent billing cycles',
              'Audit standby power consumption on always-plugged electronics'
            ]
          });
        }
      }
    }

    // 3. User-defined normal consumption baseline comparison
    if (baselineMonthly > 0 && currentMonthlyKwh > 0) {
      const pctVsBaseline = round2(((currentMonthlyKwh - baselineMonthly) / baselineMonthly) * 100);
      if (pctVsBaseline >= threshold) {
        alerts.push({
          id: 'anomaly-baseline',
          severity: pctVsBaseline >= 30 ? 'high' : 'medium',
          title: 'Exceeds Configured Normal Baseline',
          message: 'Your ' + dataSourceLabel + ' (' + currentMonthlyKwh + ' kWh/mo) is ' + pctVsBaseline + '% higher than your configured normal baseline (' + baselineMonthly + ' kWh/mo).',
          source: latest ? 'Meter Reading vs Baseline' : 'Estimated Profile vs Baseline',
          contributor: applianceSummary.highestAppliance
            ? applianceSummary.highestAppliance.name + ' (' + applianceSummary.highestAppliance.metrics.monthlyKwh + ' kWh/mo estimated)'
            : null,
          reasons: [
            'Registered runtime hours exceed your target monthly budget',
            'Unaccounted loads or inefficient appliance settings'
          ],
          actions: [
            'Review the top-consuming categories in Smart Insights',
            'Adjust your normal baseline in Settings if household/office capacity expanded'
          ]
        });
      }
    }

    // 4. Actual vs Estimated discrepancy check
    if (latest && latest.estimatedKwh > 0 && latest.diffPercent !== null && latest.diffPercent >= threshold) {
      alerts.push({
        id: 'anomaly-meter-gap',
        severity: 'medium',
        title: 'Actual Meter Reading Exceeds Appliance Estimate',
        message: 'Actual meter consumption (' + latest.actualKwh + ' kWh) is ' + latest.diffPercent + '% higher than your registered appliance estimate (' + latest.estimatedKwh + ' kWh) for ' + latest.periodLabel + '.',
        source: 'Actual vs Estimated Comparison',
        contributor: 'Unaccounted appliances, standby draw, or longer-than-entered daily hours',
        reasons: [
          'Some active appliances may not be registered in My Appliances yet',
          'Actual daily hours or thermostat duty cycles exceed entered averages',
          'Standby power consumption not yet entered for electronics'
        ],
        actions: [
          'Check for missing devices (routers, chargers, water pumps, kitchen mixers)',
          'Update standby watts and hours on electronics'
        ]
      });
    }

    return {
      thresholdPercent: threshold,
      baselineMonthlyKwh: baselineMonthly,
      currentMonthlyKwh: currentMonthlyKwh,
      alerts: alerts
    };
  }

  /**
   * Rule-Based Personalized Recommendations Engine (strictly calculated, never arbitrary).
   */
  function generateRecommendations(applianceSummary, meterAnalysis, tariffsConfig) {
    const recs = [];
    const appliances = applianceSummary.appliances || [];
    if (appliances.length === 0) return recs;

    const category = (tariffsConfig && tariffsConfig.activeCategory) || 'LT-IA';
    const isBimonthly = category === 'LT-IA';
    const currentUnits = isBimonthly ? applianceSummary.totalBimonthlyKwh : applianceSummary.totalMonthlyKwh;
    const currentBill = applianceSummary.billEstimate.totalBill;

    function calcSavedBill(unitsToRemoveForPeriod) {
      const reducedUnits = Math.max(0, round2(currentUnits - unitsToRemoveForPeriod));
      const newBill = Tariffs
        ? Tariffs.calculateBill(reducedUnits, tariffsConfig, { billingMonths: isBimonthly ? 2 : 1 }).totalBill
        : 0;
      const savedCurrency = Math.max(0, round2(currentBill - newBill));
      return isBimonthly ? round2(savedCurrency / 2) : savedCurrency;
    }

    // Rule 1: Cooling & Heating optimization (reduce by 1 hr/day if dailyHours >= 3)
    appliances.forEach(function (a) {
      if (a.category === 'Cooling and Heating' && num(a.watts) >= 800 && num(a.dailyHours) >= 3) {
        const reduceHours = 1;
        const savedMonthlyKwh = round2((num(a.watts) * reduceHours * num(a.daysPerMonth, 30) * num(a.quantity, 1)) / 1000);
        const savedPeriodUnits = isBimonthly ? savedMonthlyKwh * 2 : savedMonthlyKwh;
        const savedMonthlyRs = calcSavedBill(savedPeriodUnits);
        recs.push({
          id: 'rec-cooling-' + a.id,
          title: 'Reduce ' + a.name + ' runtime by 1 hour/day',
          reason: a.name + ' (' + a.watts + ' W) currently runs ' + a.dailyHours + ' hrs/day, consuming ' + a.metrics.monthlyKwh + ' kWh/month (' + a.metrics.sharePercent + '% of total).',
          action: 'Raise thermostat setpoint by 1–2 °C, use timer/sleep mode, or pair with ceiling fans to cut 1 hour/day of compressor runtime.',
          savedMonthlyKwh: savedMonthlyKwh,
          savedMonthlyRs: savedMonthlyRs,
          priority: a.metrics.sharePercent >= 30 ? 'High' : 'Medium'
        });
      }
    });

    // Rule 2: Standby power elimination
    if (applianceSummary.totalMonthlyStandbyKwh > 0.5) {
      const savedMonthlyKwh = applianceSummary.totalMonthlyStandbyKwh;
      const savedPeriodUnits = isBimonthly ? savedMonthlyKwh * 2 : savedMonthlyKwh;
      const savedMonthlyRs = calcSavedBill(savedPeriodUnits);
      recs.push({
        id: 'rec-standby',
        title: 'Eliminate standby phantom loads at wall switches',
        reason: 'Registered standby settings account for ' + savedMonthlyKwh + ' kWh/month across idle appliances.',
        action: 'Switch off TV, AC, chargers, and workstation power strips completely overnight instead of leaving them on standby.',
        savedMonthlyKwh: savedMonthlyKwh,
        savedMonthlyRs: savedMonthlyRs,
        priority: savedMonthlyKwh >= 8 ? 'High' : 'Medium'
      });
    }

    // Rule 3: High-wattage lighting check (watts >= 35W per bulb/tube)
    const highWattLights = appliances.filter(function (a) {
      return a.category === 'Lighting' && num(a.watts) >= 35;
    });
    if (highWattLights.length > 0) {
      let savedKwh = 0;
      highWattLights.forEach(function (l) {
        const targetWatts = 12;
        const diffW = Math.max(0, num(l.watts) - targetWatts);
        savedKwh += (diffW * num(l.dailyHours) * num(l.daysPerMonth, 30) * num(l.quantity, 1)) / 1000;
      });
      savedKwh = round2(savedKwh);
      if (savedKwh > 0) {
        const savedPeriodUnits = isBimonthly ? savedKwh * 2 : savedKwh;
        recs.push({
          id: 'rec-lighting-upgrade',
          title: 'Upgrade legacy lighting to 12 W LED fixtures',
          reason: 'One or more lighting entries are rated at 35 W+ per fixture.',
          action: 'Replacing older incandescent/CFL/tubelight fixtures with 9–12 W LEDs directly cuts lighting load.',
          savedMonthlyKwh: savedKwh,
          savedMonthlyRs: calcSavedBill(savedPeriodUnits),
          priority: 'Medium'
        });
      }
    } else {
      // Suggest trimming 1 hr/day on lighting if total lighting hours >= 5
      const longLights = appliances.filter(function (a) {
        return a.category === 'Lighting' && num(a.dailyHours) >= 5;
      });
      if (longLights.length > 0) {
        let savedKwh = 0;
        longLights.forEach(function (l) {
          savedKwh += (num(l.watts) * 1 * num(l.daysPerMonth, 30) * num(l.quantity, 1)) / 1000;
        });
        savedKwh = round2(savedKwh);
        if (savedKwh > 0) {
          const savedPeriodUnits = isBimonthly ? savedKwh * 2 : savedKwh;
          recs.push({
            id: 'rec-lighting-hours',
            title: 'Trim unnecessary daytime/corridor lighting by 1 hour/day',
            reason: 'Lighting fixtures run ' + longLights[0].dailyHours + '+ hours/day.',
            action: 'Maximize natural daylight and turn off unoccupied room lights.',
            savedMonthlyKwh: savedKwh,
            savedMonthlyRs: calcSavedBill(savedPeriodUnits),
            priority: 'Low'
          });
        }
      }
    }

    // Rule 4: Tariff slab-boundary optimization (Domestic LT-IA)
    if (isBimonthly && currentUnits > 400) {
      const thresholds = [400, 500, 600, 800, 1000];
      for (let i = thresholds.length - 1; i >= 0; i--) {
        const t = thresholds[i];
        if (currentUnits > t && currentUnits - t <= 80) {
          const trimBiMonthly = round2(currentUnits - t);
          const trimMonthly = round2(trimBiMonthly / 2);
          recs.push({
            id: 'rec-slab-boundary-' + t,
            title: 'Stay below the ' + t + '-unit bi-monthly slab boundary',
            reason: 'Your bi-monthly estimate (' + currentUnits + ' kWh) crosses the ' + t + '-unit bracket by ' + trimBiMonthly + ' units.',
            action: 'Reducing consumption by ' + trimMonthly + ' kWh/month avoids higher-tier slab charges on those overflow units.',
            savedMonthlyKwh: trimMonthly,
            savedMonthlyRs: calcSavedBill(trimBiMonthly),
            priority: 'High'
          });
          break;
        }
      }
    }

    // Rule 5: Top consumer 15% efficiency review (if highest > 35% of load and not already covered by Rule 1)
    const top = applianceSummary.highestAppliance;
    if (top && top.metrics.sharePercent >= 35 && !(top.category === 'Cooling and Heating' && num(top.watts) >= 800 && num(top.dailyHours) >= 3)) {
      const savedMonthlyKwh = round2(top.metrics.monthlyKwh * 0.15);
      const savedPeriodUnits = isBimonthly ? savedMonthlyKwh * 2 : savedMonthlyKwh;
      recs.push({
        id: 'rec-top-consumer',
        title: 'Optimize top energy consumer: ' + top.name,
        reason: top.name + ' represents ' + top.metrics.sharePercent + '% (' + top.metrics.monthlyKwh + ' kWh/month) of your total estimated load.',
        action: 'A 15% reduction in runtime or upgrading to a higher BEE star-rated unit yields immediate savings.',
        savedMonthlyKwh: savedMonthlyKwh,
        savedMonthlyRs: calcSavedBill(savedPeriodUnits),
        priority: 'High'
      });
    }

    // Rule 6: Unaccounted meter gap
    if (meterAnalysis.latest && meterAnalysis.latest.diffKwh > 20) {
      const gapMonthly = meterAnalysis.latest.billingPeriod === 'monthly'
        ? meterAnalysis.latest.diffKwh
        : round2(meterAnalysis.latest.diffKwh / 2);
      recs.push({
        id: 'rec-meter-gap',
        title: 'Audit ' + gapMonthly + ' kWh/month of unattributed meter usage',
        reason: 'Actual meter reading (' + meterAnalysis.latest.actualKwh + ' kWh) exceeded appliance estimates (' + meterAnalysis.latest.estimatedKwh + ' kWh) by ' + meterAnalysis.latest.diffKwh + ' kWh.',
        action: 'Log missing appliances (water pump, iron, induction stove) and verify daily operating hours.',
        savedMonthlyKwh: round2(gapMonthly * 0.25),
        savedMonthlyRs: calcSavedBill(isBimonthly ? gapMonthly * 0.5 : gapMonthly * 0.25),
        priority: 'Medium'
      });
    }

    return recs.sort(function (a, b) {
      const rank = { High: 3, Medium: 2, Low: 1 };
      return (rank[b.priority] || 0) - (rank[a.priority] || 0) || b.savedMonthlyRs - a.savedMonthlyRs;
    });
  }

  /**
   * Builds non-random time-series points (Daily, Weekly, Monthly, Bi-Monthly)
   * strictly derived from registered appliances and stored meter readings.
   */
  function buildConsumptionSeries(timeframe, applianceSummary, meterAnalysis) {
    const tf = timeframe || 'monthly';
    const dailyEst = applianceSummary.totalDailyKwh;
    const weeklyEst = round2(dailyEst * 7);
    const monthlyEst = applianceSummary.totalMonthlyKwh;
    const bimonthlyEst = applianceSummary.totalBimonthlyKwh;

    if (tf === 'daily') {
      // 7-day breakdown derived from appliances' active days/month schedule
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const values = dayNames.map(function (_, idx) {
        let daySum = 0;
        applianceSummary.appliances.forEach(function (a) {
          const daysPerWeek = Math.min(7, (num(a.daysPerMonth, 30) / 30) * 7);
          if (idx < Math.round(daysPerWeek)) {
            daySum += a.metrics.dailyKwh;
          }
        });
        return round2(daySum);
      });
      return {
        labels: dayNames,
        estimatedSeries: values,
        actualSeries: null,
        unitLabel: 'kWh / day',
        note: 'Calculated from each appliance’s rated wattage, daily hours, and operating days per month.'
      };
    }

    if (tf === 'weekly') {
      const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      const values = weeks.map(function (_, i) {
        if (i < 3) return weeklyEst;
        // Week 4 reflects remaining days of a 30-day month (~9 days -> 9/7 * weekly or exact remainder)
        return round2(Math.max(0, monthlyEst - weeklyEst * 3));
      });
      return {
        labels: weeks,
        estimatedSeries: values,
        actualSeries: null,
        unitLabel: 'kWh / week',
        note: 'Weekly distribution summing to your monthly appliance estimate (' + monthlyEst + ' kWh).'
      };
    }

    if (tf === 'bimonthly') {
      if (meterAnalysis.records.length > 0) {
        return {
          labels: meterAnalysis.records.map(function (r) { return r.periodLabel || r.currentDate; }),
          estimatedSeries: meterAnalysis.records.map(function (r) { return r.estimatedKwh; }),
          actualSeries: meterAnalysis.records.map(function (r) { return r.actualKwh; }),
          unitLabel: 'kWh / period',
          note: 'Actual meter readings plotted alongside your registered bi-monthly appliance estimate.'
        };
      }
      return {
        labels: ['Current Bi-Monthly Estimate'],
        estimatedSeries: [bimonthlyEst],
        actualSeries: null,
        unitLabel: 'kWh / 2 months',
        note: 'Calculated from registered appliances. Add meter readings in Energy Analytics to compare actual bills.'
      };
    }

    // Default: 'monthly'
    if (meterAnalysis.records.length > 0) {
      return {
        labels: meterAnalysis.records.map(function (r) { return r.periodLabel || r.currentDate; }),
        estimatedSeries: meterAnalysis.records.map(function () { return monthlyEst; }),
        actualSeries: meterAnalysis.records.map(function (r) { return r.monthlyNormalizedKwh; }),
        unitLabel: 'kWh / month',
        note: 'Monthly-normalized actual meter consumption vs current monthly appliance estimate.'
      };
    }

    return {
      labels: ['Current Monthly Estimate'],
      estimatedSeries: [monthlyEst],
      actualSeries: null,
      unitLabel: 'kWh / month',
      note: 'Calculated from registered appliances. Add meter readings in Energy Analytics for historical comparison.'
    };
  }

  /**
   * Computes current billing period progress based on cycle day and current date.
   */
  function getBillingPeriodProgress(settings, nowDate) {
    const now = nowDate ? new Date(nowDate) : new Date();
    const months = Math.max(1, num(settings && settings.billingPeriodMonths, 2));
    const totalDays = months === 2 ? 60 : 30;
    const cycleDay = Math.min(28, Math.max(1, num(settings && settings.billingCycleDay, 1)));

    const dayOfMonth = now.getDate();
    let elapsed = dayOfMonth >= cycleDay ? (dayOfMonth - cycleDay + 1) : (30 - cycleDay + dayOfMonth + 1);
    if (months === 2 && (now.getMonth() % 2 === 1)) {
      elapsed += 30;
    }
    elapsed = Math.min(totalDays, Math.max(1, elapsed));
    const pct = round2((elapsed / totalDays) * 100);

    return {
      elapsedDays: elapsed,
      totalDays: totalDays,
      percent: pct,
      label: months === 2 ? 'Bi-Monthly Cycle' : 'Monthly Cycle'
    };
  }

  const CalculationsAPI = {
    round2,
    calculateApplianceMetrics,
    summarizeAppliances,
    analyzeMeterReadings,
    detectAnomalies,
    generateRecommendations,
    buildConsumptionSeries,
    getBillingPeriodProgress
  };

  global.EnerlyticsCalc = CalculationsAPI;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CalculationsAPI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
