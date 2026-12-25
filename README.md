# Trade Policy Lab (AREC 530)

Interactive partial-equilibrium trade policy simulator, stepped large-country tariff worksheet, and empirical China–US soybean tariff case study built for graduate agricultural trade policy instruction (**AREC 530**, *Trade Policies: Importing and Exporting Countries*, A. Muhammad).

**Live application:** <https://deluair.github.io/arec530-trade-policy-lab/>

## What This Solves

Static lecture slides separate domestic supply-demand panels, excess demand/supply diagrams, welfare-area accounting (`a, b, c, d, e, f, g`), and empirical trade diversion. This repository couples all four into a zero-dependency open-science teaching lab:

- **Synchronized two-panel simulator:** Adjust tariffs (specific and *ad valorem*), import quotas, tariff-rate quotas (TRQs), and export subsidies under **small-country** (price-taker) and **large-country** (terms-of-trade) regimes, including domestic vs. foreign quota-licence incidence.
- **Exact closed-form welfare ledger, elasticities, and optimal-policy curve:** Every area (`a`, `b`, `c`, `d`, `e`, `f+g` / `f`), ad valorem equivalent (`AVE`), foreign export-supply elasticity (`ε_ES`), and analytical national welfare optimum (`optimalPolicy`) is computed directly from the closed-form linear equations in [src/model.js](src/model.js).
- **Interactive practice worksheet:** Four-stage large-country tariff solver covering 31 randomized parameter sets across both welfare-improving ($e > b + d$) and welfare-reducing ($e < b + d$) tariffs, with `Enter`-to-check keyboard flow and worked step reveals.
- **Empirical case study & 2026 live benchmarks:** Animated shipping-lane map and 48-month UN Comtrade HS 1201 series documenting China's 6 July 2018 25% tariff on US soybeans (annual 2014–2024; monthly 2017–2020), paired with verified December 2026 Federal Register, USTR, WTO, FAO, World Bank, and EPB trade-policy benchmarks (`POLICY_BENCHMARKS_2026`).

## Architecture

```mermaid
flowchart LR
    UI["Controls & Presets (index.html)"] --> Solver["Closed-Form Linear Solver & Analytical Optima (src/model.js)"]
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
| [index.html](index.html) | Self-contained static GitHub Pages interface (HTML/CSS, SVG diagrams, HTML5 Canvas shipping map, worked problems, stepped worksheet, quiz, glossary, and embedded UN Comtrade HS 1201 JSON between `/*SOYDATA:start*/` and `/*SOYDATA:end*/` markers). |
| [src/model.js](src/model.js) | Universal (browser UMD + Node CommonJS) pure mathematical engine: import/export policy solvers (`solveImport`, `solveExport`, `solve`), exact analytical optimizer (`optimalPolicy`), practice generator (`solvePractice`, `PR_VARIANTS`), input parser (`parseNum`), formatters, empirical soybean KPI aggregator (`computeSoyMetrics`), and frozen December 2026 primary-source statutory benchmarks (`POLICY_BENCHMARKS_2026`). |
| [tests/model.test.js](tests/model.test.js) | Unit and property tests verifying all 6 lecture presets, tariff–quota and *ad valorem* equivalence, Bickerdike–Graaff–Johnson inverse-elasticity rule, exact `optimalPolicy` across all regimes (verified against 1,000-point grid search), partial/null/non-finite/division-by-zero edge-case guards, `POLICY_BENCHMARKS_2026` primary-source reconciliation, and 1,305 slider-domain accounting & incidence invariants (1,260 import + 45 export states). |
| [tests/site.test.js](tests/site.test.js) | Integration tests verifying HTML script/anchor/preset/button integrity, UN Comtrade monthly-to-annual reconciliation (including 2017 USD exact match and H1/H2 2018 arrival break), prohibitive autarky wording, 2026 primary-source benchmark panel rendering, and sandboxed end-to-end DOM rendering (SVG viewBox label bounds, zero label collisions, and exact ledger formulas). |
| [scripts/verify.sh](scripts/verify.sh) | Local 4-stage CI verification gate: JS syntax/cleanliness checks, `node --test`, relative link validation, and privacy/path/secret/hosted-CI leak scans. |

## Economic Model Specification

### Market Equations & Boundary Conditions

- **Home importing market** (tariffs, quotas, TRQs):
  - Domestic demand: $Q_d(P) = 160 - 1.5P$; domestic supply: $Q_s(P) = 20 + 0.5P$.
  - Excess demand (import demand): $ED(P) = \max(0, 140 - 2P) \iff P = 70 - \frac{1}{2}Q$ (autarky at $P_a = \$70$, $Q_a = 55$).
  - Large-country foreign excess supply: $ES(P) = -60 + 2P \iff P = 30 + \frac{1}{2}Q$ (free trade at $P_w = \$50$, $Q_T = 40$).
  - Linear pass-through of any binding price wedge $P_d - P_f$ to domestic buyers is $100\%$ for a small country and $50\%$ for a large country (equal $|\text{slope}| = 2$ on $ED$ and $ES$).
- **Home exporting market** (export subsidies):
  - Domestic demand: $Q_d(P) = \max(0, 100 - P)$ (choke price $P = \$100$); domestic supply: $Q_s(P) = 40 + P$ (autarky at $P_a = \$30$, $Q_a = 70$).
  - Home excess supply: $ES(P) = -60 + 2P$ for $P \in [30, 100]$, facing foreign import demand $ED(P) = \max(0, 140 - 2P)$ (free trade at $P_w = \$50$, $X_0 = 40$; world price floor $P_f \ge 0$ caps $X \le 140$).
  - Trade-market welfare decomposition under a large-country export subsidy: taxpayers pay $s \cdot X' = b + c + d + e$; home loses $-(b + d + e)$; foreign importers gain the trapezoid $e - f = \frac{1}{2}(P_0 - P_f)(X_0 + X)$ while $f = \frac{1}{2}(P_0 - P_f)(X - X_0)$ is foreign-side deadweight loss; world welfare falls by $-(b + d + f)$.

### Analytical Optimal Large-Country Policies (`optimalPolicy`)

For a large importer facing $ES(P) = -60 + 2P$ ($Q_T = 40$ under free trade):

- **Specific tariff:** $t^* = \frac{40}{3} \approx \$13.33/\text{unit}$ ($Q^* = \frac{80}{3} \approx 26.67$, $W_{\text{home}}^* = \frac{400}{3} \approx +\$133.33$); welfare turns negative above $t = \frac{80}{3} \approx \$26.67$.
- ***Ad valorem* tariff (Bickerdike–Graaff–Johnson rule):** $\tau^* = \frac{1}{\varepsilon_{ES}(Q^*)} = \frac{4}{13} \approx 30.77\%$ ($\varepsilon_{ES} = \frac{13}{4} = 3.25$), matching $W_{\text{home}}^* = \frac{400}{3}$; welfare turns negative above $\tau = \frac{8}{11} \approx 72.73\%$.
- **Import quota:** With domestic licence retention, $Q_0^* = \frac{80}{3} \approx 26.67$ ($W_{\text{home}}^* = \frac{400}{3}$; welfare turns negative below $Q_0 = \frac{40}{3} \approx 13.33$). With foreign licence holders (VER), every binding quota lowers home welfare by $-(b + c + d)$.
- **Tariff-rate quota (sweeping $t_{\text{over}}$ with access limit $\Omega$ fixed):**
  - *Domestic licence retention:* interior optimum $t^* = \frac{40}{3}$ ($W^* = \frac{400}{3}$) when $\Omega \le \frac{80}{3}$; flat plateau $W = \frac{1}{4}(40 - \Omega)(3\Omega - 40)$ for all $t_{\text{over}} \ge 40 - \Omega$ when $\frac{80}{3} < \Omega < 40$; slack when $\Omega \ge 40$.
  - *Foreign licence retention:* interior optimum $t^* = \frac{2}{3}(20 - \Omega)$ with positive gain $W^* = \frac{1}{3}(20 - \Omega)^2$ (zero-crossing at $\frac{4}{3}(20 - \Omega)$) whenever $\Omega < 20$, because over-quota tariff revenue dominates leaked in-quota rent; strictly non-positive for all $\Omega \ge 20$.

### Verified Lecture Presets

All six lecture examples in [src/model.js](src/model.js) are locked by exact assertions in [tests/model.test.js](tests/model.test.js):

| Preset | Instrument & Size | $P_w \to P_d$ ($P_w'$) | Trade $Q_0 \to Q_1$ | AVE / Rate | Revenue / Rent / Cost | Home Net Welfare | World Net Welfare |
| --- | --- | --- | --- | ---: | --- | ---: | ---: |
| `p1` | Specific tariff ($t=\$10$), small ($P_w=\$30$) | $\$30 \to \$40$ | $80 \to 60$ | $33.3\%$ | Rev $\$600$ | $-\$100$ | $-\$100$ |
| `p2` | Specific tariff ($t=\$10$), large | $\$50 \to \$55$ ($\$45$) | $40 \to 30$ | $22.2\%$ | Rev $\$300$ | $+\$125$ | $-\$50$ |
| `p3` | Import quota ($Q_0=35$), small ($P_w=\$40$) | $\$40 \to \$52.50$ | $60 \to 35$ | $31.3\%$ | Rent $\$437.50$ | $-\$156.25$ | $-\$156.25$ |
| `p4` | Import quota ($Q_0=30$), large | $\$50 \to \$55$ ($\$45$) | $40 \to 30$ | $22.2\%$ | Rent $\$300$ | $+\$125$ ($-\$175$ if foreign) | $-\$50$ |
| `p5` | TRQ ($\Omega=30, t=\$15$), small ($P_w=\$30$) | $\$30 \to \$45$ | $80 \to 50$ | $50.0\%$ | Rent $\$450$ + Rev $\$300$ | $-\$225$ | $-\$225$ |
| `p6` | Export subsidy ($s=\$10$), large | $\$50 \to \$55$ ($\$45$) | $40 \to 50$ | $22.2\%$ | Cost $\$500$ | $-\$275$ | $-\$50$ |

## Empirical Case Study: 2018 China–US Soybean Tariff

Data source: **UN Comtrade** (`comtradeapi.un.org`), HS 1201 (*soya beans*), China imports as reported by China and US exports as reported by the United States, pulled **29 Oct 2026**. Verified headline metrics computed by `computeSoyMetrics()` in [src/model.js](src/model.js):

- **Pre-tariff exposure (2017):** **57%** of US soybean exports went to China (`31.7` of `55.4` Mt, US-reported).
- **Post-tariff seasonal collapse (Nov–Jan):** US soybean arrivals in China fell **−99%** (`15.8` Mt in 2017/18 to `0.21` Mt in 2018/19); **94.9%** (`15.80` of `16.64` Mt) of China's full-year 2018 US imports landed in Jan–Jun before the 6 July 2018 tariff, pulling full-year US arrivals down **−49%** (`32.9` to `16.6` Mt).
- **Third-country diversion:** China's imports from Brazil rose **+30%** (`50.9` to `66.1` Mt in 2018), flipping Brazilian landed unit values at China's border from a **$\$14/\text{t}$ discount** in 2017 to a **$\$12/\text{t}$ premium** over US beans in 2018.
- **Terms-of-trade pass-through (area `e`):** Unit value of US exports to non-China destinations fell **−6%** (`$393` to `$368/t`, 2017 to 2018).
- **Reconciliation note:** China's 2018–2020 monthly series sum to within `0.01` of annual totals across both tonnage and USD columns; in 2017, monthly USD columns match annual USD totals within `0.01` while monthly tonnage sums `6.67%` below the revised annual total (`89.16` vs. `95.53` Mt) and is explicitly flagged in the page footnote.

## 2026 Primary-Source Trade-Policy Benchmarks (Checked 2026-12-25)

Frozen in `POLICY_BENCHMARKS_2026` ([src/model.js](src/model.js)), rendered in the page's Side-by-Side section, and arithmetically reconciled in [tests/model.test.js](tests/model.test.js):

| Benchmark | Verified Value / Window | Primary Source |
| --- | --- | --- |
| **U.S. Section 122 temporary surcharge** | `10%` *ad valorem*, statutory `150`-day limit (`2026-02-24` to `2026-07-24`, **expired**); EO 14389 (`91 FR 9437`) ended EO 14257 IEEPA reciprocal tariffs | Federal Register, Proclamation 11012 (`91 FR 9339`, pub. `2026-02-25`) |
| **U.S. Section 301 handoff & cotton TRQs** | `10%`–`12.5%` *ad valorem* across `60` economies eff. `2026-07-24` (**active**; Bangladesh `10%`, HTS `9903.05.26`); `3`-year textile/apparel TRQs tied to U.S. cotton/textile imports; `2026-02-09` U.S.–Bangladesh ART (`$3.5B` U.S. wheat, soy, cotton deals) | Federal Register (`91 FR 47318`, `91 FR 47717`, pub. `2026-07-28`); USTR ART (`2026-02-09`) |
| **Dec 2026 Section 301 excess-capacity proposals** | Affirmative determinations across `15` economies (`2026-12-03` & `2026-12-16`), proposing up to `18%`–`20%` *ad valorem* net of existing Section 301 duties; comments due `2027-01-05`, USITC hearings `2027-01-25` | Federal Register (`91 FR 78704`, `91 FR 83074`) |
| **Bangladesh merchandise export baseline** | FY26 `$48,001.91M` (`-0.58%` YoY; RMG `$38,701.15M`, `80.62%`; US `$9,048.05M`, `18.85%`); Jul–Nov FY27 `$21,092.14M` (`+5.31%` YoY; RMG `$16,874.86M`, `80.01%`; US `$4,118.74M`, `+10.01%`, `19.53%`) | Export Promotion Bureau (EPB) Nov 2026 Summary & Country Workbooks |
| **WTO & global food-price backdrop** | WTO Goods Trade Barometer `103.2` (`2026-12-11`, baseline `100`); GTOS merchandise volume `+3.9%` (2026), `+4.1%` (2027); FAO FFPI `132.0` (Nov 2026, `2026-12-04`; Veg Oils `198.3`); World Bank Pink Sheet Rice `$512/t`, US HRW Wheat `$281/t`, Cotton `$1.99/kg` (`2026-12-02`) | WTO (`2026-12-11`, `2026-10-08`), FAO (`2026-12-04`), World Bank (`2026-12-02`) |

## Quickstart & Local Verification

Zero build step and zero npm packages required. Requires **Node.js ≥ 18** (built-in `node:test`) and any static HTTP server (or opening [index.html](index.html) directly in a browser):

```bash
# 1. Run the full 4-stage local verification gate (syntax, tests, links, leak/CI scan)
bash scripts/verify.sh

# 2. Run only the automated unit & DOM integration suite (39 tests across 9 suites)
node --test tests/*.test.js

# 3. Preview the static site locally
python3 -m http.server 8000
# Open http://localhost:8000/
```

## Limitations & Scope

- **Linear partial equilibrium:** Domestic supply and demand curves are linear and fixed, omitting income effects, cross-commodity substitution (e.g., soymeal vs. corn/DDGS), and general-equilibrium factor reallocation.
- **Two-country baseline vs. third-country diversion:** The interactive simulator models one importer and one rest-of-world excess supply curve; third-country trade diversion (Brazil's export surge and border premium) is documented empirically in the soybean case rather than parameterized as a three-region Armington model.
- **Static comparative statics:** No dynamic storage/carryover inventories, shipping lags, exchange-rate pass-through, or retaliatory tariff cycles (the Phase One waiver period is annotated visually in the monthly chart).
- **Fixed data snapshots:** Historical soybean series reflect UN Comtrade records as pulled on 29 Oct 2026 (annual 2014–2024; monthly 2017–2020); `POLICY_BENCHMARKS_2026` reflects primary Federal Register, USTR, WTO, FAO, World Bank, and EPB releases verified on 25 Dec 2026.
