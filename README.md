# Enerlytics

**Understand Energy. Optimize Savings.**

Enerlytics is a software-only Smart Electricity Intelligence & Analytics Platform built with HTML5, CSS3, Vanilla JavaScript, Chart.js, and LocalStorage. It helps domestic and commercial electricity consumers model appliance-wise consumption, estimate Tamil Nadu electricity bills, compare appliance estimates against actual meter readings, detect abnormal consumption spikes, and simulate savings — without requiring any IoT hardware or external sensors.

---

## 1. Project Overview

Electricity bills often arrive as a single lump-sum figure, leaving households and small businesses guessing which appliances or habits drove the cost. Enerlytics bridges that gap by combining bottom-up appliance energy modeling with top-down meter reading tracking, transparent tariff slab breakdowns, and rule-based optimization insights in a responsive, GitHub Pages-compatible web dashboard.

## 2. Problem Statement

- Consumers rarely know how much individual appliances contribute to their monthly or bi-monthly electricity bill.
- Standard online calculators only multiply total units by a flat rate, ignoring progressive tariff slabs, free allowances, and fixed/demand charges.
- Without comparing registered appliance estimates against actual meter readings, phantom standby loads and unexpected consumption spikes go unnoticed.

## 3. Proposed Solution

Enerlytics provides a centralized, privacy-first browser application that:
- Calculates exact daily, monthly, and bi-monthly energy usage (`kWh`) per appliance.
- Models configurable Tamil Nadu Domestic (`LT-IA`) and Commercial (`LT-V`, `HT-III`, `LT-IIIB`, `HT-I`) electricity bills with transparent slab breakdowns.
- Compares user-entered meter readings (`Current − Previous`) against registered appliance estimates.
- Flags unusual consumption increases (**PowerPrint**) and estimates standby power waste.
- Lets users test usage reductions in a **What-If Simulator** and export CSV or print-ready reports.

## 4. Key Features

- **Dashboard Overview**: Real-time recalculated KPIs, timeframe-switchable Consumption Overview (`Daily`, `Weekly`, `Monthly`, `Bi-Monthly`), Appliance Distribution doughnut chart, billing-period progress, and an optional clearly labeled Demo Live Simulation panel (`DEMO SIMULATION – NOT CONNECTED TO REAL APPLIANCES`).
- **My Appliances**: Full CRUD appliance management with quick presets, live calculation preview, standby wattage/hours tracking, search, category filtering, and sorting.
- **Energy Analytics**: Manual meter reading log, Actual vs Estimated comparison cards, 8 interactive Chart.js visualizations, and multi-criteria filtering.
- **Bill Calculator**: Domestic (`LT-IA` bi-monthly with consistent 200-unit free allowance) and Commercial (`LT-V`, `HT-III`, `LT-IIIB`, `HT-I` with zero free units) calculators, editable rates, and slab-by-slab breakdown tables.
- **Smart Insights (PowerPrint)**: Abnormal consumption detection against previous period, historical average, and user-defined baseline; standby energy estimator; and mathematically derived recommendations.
- **What-If Simulator**: Interactive sliders to test reducing daily hours, operating days, or quantity with immediate tariff-aware savings calculations.
- **Reports**: Generate and export CSV files or print/PDF reports for Appliance Consumption, Monthly Energy, Bi-Monthly Bill Estimation, Actual vs Estimated Comparison, and Energy Savings.
- **Light & Dark Themes**: Persistent theme switching across all 8 pages without altering user data.
- **Data Portability**: JSON backup export/restore, sample demo data loader/clearer, and full reset with confirmation dialogs.

## 5. Technology Stack

- **HTML5**: Semantic multi-page structure with relative paths for GitHub Pages compatibility.
- **CSS3**: Custom design system with CSS variables (`themes.css`), modular dashboard/responsive stylesheets, and print styles.
- **Vanilla JavaScript**: Modular architecture (`storage.js`, `tariffs.js`, `calculations.js`, `charts.js`, `app.js`, and page controllers).
- **Chart.js (v4)**: Interactive, theme-aware line, doughnut, and bar charts.
- **LocalStorage**: Client-side state persistence.
- **Lucide Icons & Google Fonts**: `Plus Jakarta Sans`, `Inter`, and `JetBrains Mono`.

## 6. Folder Structure

```text
Enerlytics/
├── index.html
├── appliances.html
├── analytics.html
├── bill-calculator.html
├── recommendations.html
├── simulator.html
├── reports.html
├── settings.html
├── css/
│   ├── themes.css
│   ├── style.css
│   ├── dashboard.css
│   └── responsive.css
├── js/
│   ├── storage.js
│   ├── tariffs.js
│   ├── calculations.js
│   ├── charts.js
│   ├── app.js
│   ├── dashboard.js
│   ├── appliances.js
│   ├── analytics.js
│   ├── bill-calculator.js
│   ├── recommendations.js
│   ├── simulator.js
│   ├── reports.js
│   └── settings.js
├── assets/
│   ├── logo.svg
│   └── icons/
│       └── favicon.svg
├── tests/
│   └── run-tests.js
├── .gitignore
├── LICENSE
└── README.md
```

## 7. Screenshots

> Replace the placeholders below with captured screenshots before publishing to GitHub:

- `docs/screenshots/dashboard-light.png` — *Dashboard Overview (Light Theme)*
- `docs/screenshots/dashboard-dark.png` — *Dashboard Overview (Dark Theme)*
- `docs/screenshots/appliances.png` — *Appliance Registration & Live Preview*
- `docs/screenshots/bill-calculator.png` — *Tamil Nadu Bill Calculator & Slab Breakdown*
- `docs/screenshots/analytics.png` — *Actual vs Estimated Meter Comparison & Charts*

## 8. How to Run Locally

Because Enerlytics uses pure HTML, CSS, and Vanilla JavaScript with relative asset paths, no build step or package installation is required:

1. Clone or download this repository.
2. Open `index.html` directly in a modern browser, **or** serve locally with any static server:
   ```bash
   # Using Python
   python -m http.server 8080

   # Or using Node.js
   npx serve .
   ```
3. Visit `http://localhost:8080` in your browser.
4. To deploy on **GitHub Pages**, push to GitHub and enable Pages on the repository root (`/`). All paths are relative and work under `https://<username>.github.io/<repo>/`.

## 9. How Calculations Work

- **Daily Energy (kWh)**:
  `(Watts × Daily Operating Hours × Quantity) / 1000`
- **Monthly Energy (kWh)**:
  `(Watts × Daily Operating Hours × Operating Days per Month × Quantity) / 1000`
- **Bi-Monthly Energy (kWh)**:
  `Monthly Energy × 2`
- **Standby Energy (kWh/month)**:
  `(Standby Watts × Standby Hours/Day × Operating Days × Quantity) / 1000`
- **Actual Meter Consumption (kWh)**:
  `Current Meter Reading − Previous Meter Reading`
- **Percentage Variance**:
  `((Actual − Estimated) / Estimated) × 100`

## 10. Tariff Assumptions and Limitations

- **Domestic (`LT-IA`)**: Configured as a bi-monthly tariff where the **first 200 units remain free regardless of whether total consumption exceeds 500 units** (never dropping to 100 free units). Default slab rates are approximate user-configurable estimates (`101–400`: ₹4.80, `401–500`: ₹6.45, `501–600`: ₹8.60, `601–800`: ₹9.70, `801–1000`: ₹10.80, `>1000`: ₹11.85).
- **Configurable Slab Calculation Method**: Because tariff tables can be interpreted as either gross total-consumption brackets (`201–400` at Slab 1 rate) or net chargeable-unit brackets (deducting 200 free units first), Enerlytics explicitly supports and documents both methods in **Bill Calculator** and **Settings** without double-counting units.
- **Commercial (`LT-V`, `HT-III`, `LT-IIIB`, `HT-I`)**: Receive **0 free units**. Energy charges and monthly fixed (`kW`) / demand (`kVA`) charges are calculated separately and scale by billing duration.
- **Disclaimer**: Estimated bills are based on user-configured tariff values. Actual electricity bills may vary according to official utility tariff orders, electricity duties, power factor surcharges, or meter rent.

## 11. Data Privacy Explanation

Enerlytics runs 100% client-side in your browser. Registered appliances, meter readings, tariff settings, and theme preferences are stored in browser **LocalStorage** (`enerlytics_state_v1`, `enerlytics_theme`). No data is uploaded to any server or third-party analytics service. LocalStorage is browser-local persistence (not encrypted cloud storage), so users should export JSON backups from **Settings** before clearing browser data.

## 12. Future Enhancements

The modular JS architecture (`storage.js`, `tariffs.js`, `calculations.js`) is structured to support future extensions such as:
- Optional cloud account synchronization
- Utility bill PDF/CSV import & OCR bill reading
- Smart meter and IoT sub-meter API adapters
- Additional regional electricity board tariff presets
- AI-assisted load disaggregation recommendations

## 13. License

Released under the [MIT License](LICENSE).
