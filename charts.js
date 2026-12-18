/* ==========================================================================
   Enerlytics – Theme-Aware Chart.js Registry & Rendering Helpers
   ========================================================================== */

(function (global) {
  'use strict';

  const chartInstances = {};

  function getChartColors() {
    const style = getComputedStyle(document.documentElement);
    return {
      text: (style.getPropertyValue('--chart-text') || '#475569').trim(),
      grid: (style.getPropertyValue('--chart-grid') || 'rgba(148,163,184,0.2)').trim(),
      tooltipBg: (style.getPropertyValue('--chart-tooltip-bg') || '#0f172a').trim(),
      tooltipText: (style.getPropertyValue('--chart-tooltip-text') || '#f8fafc').trim(),
      accentPrimary: (style.getPropertyValue('--accent-primary') || '#059669').trim(),
      accentSecondary: (style.getPropertyValue('--accent-secondary') || '#0d9488').trim(),
      accentCyan: (style.getPropertyValue('--accent-cyan') || '#0891b2').trim(),
      warning: (style.getPropertyValue('--warning') || '#d97706').trim(),
      danger: (style.getPropertyValue('--danger') || '#dc2626').trim(),
      palette: [
        '#10b981',
        '#06b6d4',
        '#0d9488',
        '#3b82f6',
        '#f59e0b',
        '#8b5cf6',
        '#ec4899',
        '#64748b'
      ]
    };
  }

  function destroyChart(canvasId) {
    if (chartInstances[canvasId]) {
      chartInstances[canvasId].destroy();
      delete chartInstances[canvasId];
    }
  }

  function createOrUpdateChart(canvasId, configBuilder) {
    if (typeof global.Chart === 'undefined') {
      return null;
    }
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;

    destroyChart(canvasId);
    const colors = getChartColors();
    const cfg = configBuilder(colors);
    const chart = new global.Chart(canvas.getContext('2d'), cfg);
    chartInstances[canvasId] = chart;
    return chart;
  }

  function baseScaleOptions(colors, yTitle) {
    return {
      x: {
        grid: { color: colors.grid, drawBorder: false },
        ticks: { color: colors.text, font: { family: 'Inter, sans-serif', size: 11 } }
      },
      y: {
        beginAtZero: true,
        grid: { color: colors.grid, drawBorder: false },
        ticks: { color: colors.text, font: { family: 'JetBrains Mono, monospace', size: 11 } },
        title: yTitle
          ? { display: true, text: yTitle, color: colors.text, font: { size: 11, weight: '600' } }
          : { display: false }
      }
    };
  }

  function basePluginOptions(colors, showLegend) {
    return {
      legend: {
        display: showLegend !== false,
        labels: {
          color: colors.text,
          usePointStyle: true,
          boxWidth: 8,
          font: { family: 'Inter, sans-serif', size: 12 }
        }
      },
      tooltip: {
        backgroundColor: colors.tooltipBg,
        titleColor: colors.tooltipText,
        bodyColor: colors.tooltipText,
        padding: 10,
        cornerRadius: 8
      }
    };
  }

  function renderConsumptionLineChart(canvasId, seriesData) {
    return createOrUpdateChart(canvasId, function (colors) {
      const datasets = [
        {
          label: 'Estimated Appliance Usage (' + seriesData.unitLabel + ')',
          data: seriesData.estimatedSeries,
          borderColor: colors.accentPrimary,
          backgroundColor: 'rgba(16, 185, 129, 0.14)',
          borderWidth: 2.5,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        }
      ];

      if (Array.isArray(seriesData.actualSeries) && seriesData.actualSeries.length > 0) {
        datasets.push({
          label: 'Actual Meter Consumption (' + seriesData.unitLabel + ')',
          data: seriesData.actualSeries,
          borderColor: colors.accentCyan,
          backgroundColor: 'rgba(6, 182, 212, 0.1)',
          borderWidth: 2.5,
          borderDash: [5, 4],
          tension: 0.25,
          fill: false,
          pointRadius: 4,
          pointHoverRadius: 6
        });
      }

      return {
        type: 'line',
        data: {
          labels: seriesData.labels,
          datasets: datasets
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePluginOptions(colors, true),
          scales: baseScaleOptions(colors, 'Energy (kWh)')
        }
      };
    });
  }

  function renderApplianceDoughnutChart(canvasId, appliances) {
    return createOrUpdateChart(canvasId, function (colors) {
      const sorted = (appliances || []).slice().sort(function (a, b) {
        return b.metrics.monthlyKwh - a.metrics.monthlyKwh;
      });
      const labels = sorted.map(function (a) { return a.name; });
      const data = sorted.map(function (a) { return a.metrics.monthlyKwh; });

      return {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: data,
            backgroundColor: labels.map(function (_, i) {
              return colors.palette[i % colors.palette.length];
            }),
            borderWidth: 2,
            borderColor: 'transparent',
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: Object.assign(basePluginOptions(colors, true), {
            legend: {
              position: 'bottom',
              labels: {
                color: colors.text,
                usePointStyle: true,
                padding: 12,
                font: { size: 11 }
              }
            }
          })
        }
      };
    });
  }

  function renderBarComparisonChart(canvasId, config) {
    return createOrUpdateChart(canvasId, function (colors) {
      return {
        type: 'bar',
        data: {
          labels: config.labels,
          datasets: config.datasets.map(function (ds, idx) {
            const defaultColor = idx === 0 ? colors.accentPrimary : idx === 1 ? colors.accentCyan : colors.warning;
            return Object.assign({
              backgroundColor: ds.color || defaultColor,
              borderRadius: 6,
              maxBarThickness: 44
            }, ds);
          })
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: config.horizontal ? 'y' : 'x',
          plugins: basePluginOptions(colors, config.datasets.length > 1),
          scales: baseScaleOptions(colors, config.yTitle || '')
        }
      };
    });
  }

  global.EnerlyticsCharts = {
    getChartColors,
    destroyChart,
    createOrUpdateChart,
    renderConsumptionLineChart,
    renderApplianceDoughnutChart,
    renderBarComparisonChart
  };
})(typeof window !== 'undefined' ? window : globalThis);
