# Trade Policy Lab (AREC 530)

Interactive partial-equilibrium trade policy simulator, stepped large-country tariff worksheet, and empirical China–US soybean tariff case study built for graduate agricultural trade policy instruction (**AREC 530**, *Trade Policies: Importing and Exporting Countries*, A. Muhammad).

**Live application:** <https://deluair.github.io/arec530-trade-policy-lab/>

## What This Solves

Static lecture slides separate domestic supply-demand panels, excess demand/supply diagrams, welfare-area accounting (`a, b, c, d, e, f, g`), and real-world trade diversion. This repository couples all four into a zero-dependency web lab:

- **Synchronized two-panel simulator:** Adjust tariffs (specific and *ad valorem*), import quotas, tariff-rate quotas (TRQs), and export subsidies under **small-country** (price-taker) and **large-country** (terms-of-trade) regimes, including domestic vs. foreign quota-licence incidence.
- **Exact live welfare ledger and welfare-vs-policy curve:** Every area (`a`, `b`, `c`, `d`, `e`, `f+g`), fiscal/rent split, and national/world welfare curve is computed directly from the closed-form linear equations in [src/model.js](src/model.js).
- **Interactive practice worksheet:** Four-stage large-country tariff solver covering 31 randomized parameter sets across both welfare-improving ($e > b + d$) and welfare-reducing ($e < b + d$) tariffs.
- **Empirical case study (UN Comtrade HS 1201):** Animated shipping-lane map and 48-month arrival series documenting China's 6 July 2018 25% tariff on US soybeans (annual 2014–2024; monthly 2017–2020).

## Architecture

```mermaid
flowchart LR
    UI["Controls & Presets (index.html)"] --> Solver["Closed-Form Linear Solver (src/model.js)"]
    Soy["Embedded UN Comtrade HS 1201 JSON (index.html)"] --> Metrics["Trade-Diversion Metrics (src/model.js)"]
    Solver --> Diagrams["Home & Trade Market SVGs + Welfare Curve"]
    Solver --> Ledger["Welfare Ledger, Worked Solutions & Worksheet"]
    Metrics --> Case["Shipping-Lane Canvas & Monthly Arrival SVG"]
    Solver --> Tests["Node Built-In Test Suite (tests/*.test.js)"]
    Soy --> Tests
    Tests --> Gate["Local Verification Gate (scripts/verify.sh)"]
```

| Path | Role |
| --- | --- |
| [index.html](index.html) | Self-contained static GitHub Pages interface (HTML/CSS, SVG diagrams, HTML5 Canvas shipping map, worked problems, worksheet, quiz, glossary, and embedded UN Comtrade HS 1201 JSON between `/*SOYDATA:start*/` and `/*SOYDATA:end*/` markers). |
| [src/model.js](src/model.js) | Universal (browser UMD + Node CommonJS) pure mathematical engine: import/export policy solvers (`solveImport`, `solveExport`, `solve`), practice generator (`solvePractice`, `PR_VARIANTS`), input parser (`parseNum`), formatters, and empirical soybean KPI aggregator (`computeSoyMetrics`). |
| [tests/model.test.js](tests/model.test.js) | Unit and property tests verifying all 6 lecture presets, tariff–quota and *ad valorem* equivalence, analytical optimal tariffs, TRQ prohibitive/slack edge cases, and 1,305 slider-domain welfare accounting invariants (1,260 import + 45 export states). |
| [tests/site.test.js](tests/site.test.js) | Integration tests verifying HTML script/anchor/preset integrity, UN Comtrade monthly-to-annual reconciliation, and sandboxed end-to-end UI rendering (including SVG viewBox label bounds and ledger formula accuracy). |
| [scripts/verify.sh](scripts/verify.sh) | Local CI verification gate: JS syntax/cleanliness checks, `node --test`, relative link validation, and privacy/path/secret/hosted-CI leak scans. |

## Economic Model Specification

### Market Equations

- **Home importing market** (tariffs, quotas, TRQs):
  - Domestic demand: $Q_d(P) = 160 - 1.5P$
  - Domestic supply: $Q_s(P) = 20 + 0.5P$
  - Excess demand (import demand): $ED(P) = 140 - 2P \iff P = 70 - \frac{1}{2}Q$ (autarky at $P_a = \$70$, $Q_a = 55$)
  - Large-country foreign excess supply: $ES(P) = -60 + 2P \iff P = 30 + \frac{1}{2}Q$ (free trade at $P_w = \$50$, $Q_T = 40$)
- **Home exporting market** (export subsidies):
  - Domestic demand: $Q_d(P) = 100 - P$; domestic supply: $Q_s(P) = 40 + P$
  - Home excess supply: $ES(P) = -60 + 2P$ facing foreign import demand $ED(P) = 140 - 2P$ (free trade at $P_w = \$50$, $X_0 = 40$)

### Analytical Optimal Large-Country Policy

For a large importer facing $ES(P) = -60 + 2P$ with domestic revenue/rent retention:

- **Optimal specific tariff:** $t^* = \frac{40}{3} \approx \$13.33/\text{unit}$ ($Q^* = \frac{80}{3} \approx 26.67$, $W_{\text{home}}^* = \frac{400}{3} \approx +\$133.33$).
- **Optimal *ad valorem* tariff:** $\tau^* = \frac{1}{\varepsilon_{ES}(Q^*)} = \frac{4}{13} \approx 30.77\%$, achieving the identical equilibrium and welfare gain.
- **Welfare zero-crossing:** $t = \frac{80}{3} \approx \$26.67/\text{unit}$, above which home deadweight loss $b + d$ exceeds the terms-of-trade gain $e$.

### Verified Lecture Presets

All six lecture examples in [src/model.js](src/model.js) are locked by exact assertions in [tests/model.test.js](tests/model.test.js):

| Preset | Instrument & Size | $P_w \to P_d$ ($P_w'$) | Trade $Q_0 \to Q_1$ | Revenue / Rent / Cost | Home Net Welfare | World Net Welfare |
| --- | --- | --- | --- | --- | ---: | ---: |
| `p1` | Specific tariff ($t=\$10$), small ($P_w=\$30$) | $\$30 \to \$40$ | $80 \to 60$ | Rev $\$600$ | $-\$100$ | $-\$100$ |
| `p2` | Specific tariff ($t=\$10$), large | $\$50 \to \$55$ ($\$45$) | $40 \to 30$ | Rev $\$300$ | $+\$125$ | $-\$50$ |
| `p3` | Import quota ($Q_0=35$), small ($P_w=\$40$) | $\$40 \to \$52.50$ | $60 \to 35$ | Rent $\$437.50$ | $-\$156.25$ | $-\$156.25$ |
| `p4` | Import quota ($Q_0=30$), large | $\$50 \to \$55$ ($\$45$) | $40 \to 30$ | Rent $\$300$ | $+\$125$ | $-\$50$ |
| `p5` | TRQ ($\Omega=30, t=\$15$), small ($P_w=\$30$) | $\$30 \to \$45$ | $80 \to 50$ | Rent $\$450$ + Rev $\$300$ | $-\$225$ | $-\$225$ |
| `p6` | Export subsidy ($s=\$10$), large | $\$50 \to \$55$ ($\$45$) | $40 \to 50$ | Cost $\$500$ | $-\$275$ | $-\$50$ |

## Empirical Case Study: 2018 China–US Soybean Tariff

Data source: **UN Comtrade** (`comtradeapi.un.org`), HS 1201 (*soya beans*), China imports as reported by China and US exports as reported by the United States, pulled **29 Oct 2026**. Verified headline metrics computed by `computeSoyMetrics()` in [src/model.js](src/model.js):

- **Pre-tariff exposure (2017):** **57%** of US soybean exports went to China (`31.7` of `55.4` Mt, US-reported).
- **Post-tariff seasonal collapse (Nov–Jan):** US soybean arrivals in China fell **−99%** (`15.8` Mt in 2017/18 to `0.21` Mt in 2018/19); full-year 2018 China imports from the US dropped **−49%** (`32.9` to `16.6` Mt).
- **Third-country diversion:** China's imports from Brazil rose **+30%** (`50.9` to `66.1` Mt in 2018), flipping Brazilian landed unit values at China's border from a **$\$14/\text{t}$ discount** in 2017 to a **$\$12/\text{t}$ premium** over US beans in 2018.
- **Terms-of-trade pass-through (area `e`):** Unit value of US exports to non-China destinations fell **−6%** (`$393` to `$368/t`, 2017 to 2018).
- **Reconciliation note:** China's 2018–2020 monthly series sum to within `0.01` of annual totals across tonnage and USD columns; China's 2017 monthly tonnage series sums `6.67%` below its revised annual total (`89.16` vs. `95.53` Mt) and is explicitly flagged in the page footnote.

## Quickstart & Local Verification

Zero build step and zero npm packages required. Requires **Node.js ≥ 18** (built-in `node:test`) and any static HTTP server (or opening `index.html` directly in a browser):

```bash
# 1. Run the full verification gate (syntax, lint, tests, link & privacy checks)
bash scripts/verify.sh

# 2. Run only the automated test suite
node --test tests/*.test.js

# 3. Preview the static site locally
python3 -m http.server 8000
# Open http://localhost:8000/
```

## Limitations & Scope

- **Linear partial equilibrium:** Domestic supply and demand curves are linear and fixed, omitting income effects, cross-commodity substitution (e.g., soymeal vs. corn/DDGS), and general-equilibrium factor reallocation.
- **Two-country baseline vs. third-country diversion:** The interactive simulator models one importer and one rest-of-world excess supply curve; third-country trade diversion (Brazil's export surge and border premium) is documented empirically in the soybean case rather than parameterized as a three-region Armington model.
- **Static comparative statics:** No dynamic storage/carryover inventories, shipping lags, exchange-rate pass-through, or retaliatory tariff cycles (the Phase One waiver period is annotated visually in the monthly chart).
- **Fixed data snapshot:** Soybean series reflect UN Comtrade records as pulled on 29 Oct 2026 (annual 2014–2024; monthly 2017–2020).
