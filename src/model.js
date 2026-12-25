(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TradePolicyModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const IMP = {
    D: P => 160 - 1.5 * P,
    S: P => 20 + 0.5 * P,
    ED: P => 140 - 2 * P,
    invED: Q => 70 - Q / 2,
    ES: P => -60 + 2 * P,
    invES: Q => 30 + Q / 2,
    pAutarky: 70,
    qmax: 140,
    wmax: 100,
    pmax: 90
  };

  const EXP = {
    D: P => 100 - P,
    S: P => 40 + P,
    ES: P => -60 + 2 * P,
    invES: Q => 30 + Q / 2,
    ED: P => 140 - 2 * P,
    invED: Q => 70 - Q / 2,
    pAutarky: 30,
    pChokeD: 100,
    qmax: 140,
    wmax: 100,
    pmax: 90
  };

  const DEFAULT = {
    policy: "tariff",
    size: "small",
    tMode: "specific",
    rentTo: "home",
    pw: 30,
    pwx: 50,
    t: 10,
    tau: 20,
    q0: 35,
    omega: 30,
    tOver: 15,
    s: 10
  };

  const PRESETS = {
    p1: { policy: "tariff", size: "small", tMode: "specific", pw: 30, t: 10 },
    p2: { policy: "tariff", size: "large", tMode: "specific", t: 10 },
    p3: { policy: "quota", size: "small", pw: 40, q0: 35, rentTo: "home" },
    p4: { policy: "quota", size: "large", q0: 30, rentTo: "home" },
    p5: { policy: "trq", size: "small", pw: 30, omega: 30, tOver: 15, rentTo: "home" },
    p6: { policy: "subsidy", size: "large", s: 10 }
  };

  const LECTURE_FOR = { tariff: "p1", quota: "p3", trq: "p5", subsidy: "p6" };

  const pos = x => Math.max(0, Number.isFinite(x) ? x : 0);
  const cleanZero = x => (Math.abs(x) < 1e-12 ? 0 : x);
  const normState = st => Object.assign({}, DEFAULT, st && typeof st === "object" ? st : null);

  /* Verified primary-source trade-policy benchmarks (checked 2026-12-25). */
  const POLICY_BENCHMARKS_2026 = Object.freeze({
    checkedOn: "2026-12-25",
    sec122: Object.freeze({
      proclamation: "Proclamation 11012 (91 FR 9339)",
      relatedOrder: "EO 14389 (91 FR 9437) terminated EO 14257 IEEPA reciprocal tariffs",
      ratePct: 10,
      limitDays: 150,
      effectiveDate: "2026-02-24",
      expiredDate: "2026-07-24",
      status: "expired"
    }),
    sec301Handoff: Object.freeze({
      citation: "USTR 91 FR 47318 (2026-15181) & Pres. Memo 91 FR 47717 (2026-15274)",
      effectiveDate: "2026-07-24",
      economies: 60,
      rateLowPct: 10,
      rateHighPct: 12.5,
      bangladeshRatePct: 10,
      bangladeshHts: "9903.05.26",
      trqDurationYears: 3,
      trqPartners: Object.freeze(["Bangladesh", "Cambodia", "Indonesia", "Malaysia"]),
      status: "active"
    }),
    sec301Proposed: Object.freeze({
      citation: "USTR 91 FR 78704 (2026-24548) & 91 FR 83074 (2026-25558)",
      economies: 15,
      determinationDates: Object.freeze(["2026-12-03", "2026-12-16"]),
      proposedRateLowPct: 18,
      proposedRateHighPct: 20,
      commentsDue: "2027-01-05",
      hearingsStart: "2027-01-25",
      status: "proposed"
    }),
    usBdArt: Object.freeze({
      citation: "USTR Fact Sheet & Final ART Letter (2026-02-09)",
      signedDate: "2026-02-09",
      agCommitmentsUsdBn: 3.5,
      agCommodities: Object.freeze(["wheat", "soybeans", "cotton"]),
      ustr2025BilateralUsdBn: 13.7,
      ustr2025UsImportsUsdBn: 9.5,
      ustr2025UsDeficitUsdBn: 7.1
    }),
    epbExports: Object.freeze({
      citation: "Export Promotion Bureau (EPB) Nov 2026 Summary & Country Workbooks",
      fy26TotalUsdM: 48001.91,
      fy26YoYPct: -0.58,
      fy26RmgUsdM: 38701.15,
      fy26RmgSharePct: 80.62,
      fy26UsUsdM: 9048.05,
      fy26UsSharePct: 18.85,
      fy27JulNovTotalUsdM: 21092.14,
      fy27JulNovYoYPct: 5.31,
      fy27JulNovRmgUsdM: 16874.86,
      fy27JulNovRmgSharePct: 80.01,
      fy27JulNovUsUsdM: 4118.74,
      fy27JulNovUsYoYPct: 10.01,
      fy27JulNovUsSharePct: 19.53
    }),
    globalTrade: Object.freeze({
      wtoGoodsBarometer: 103.2,
      wtoGoodsBarometerDate: "2026-12-11",
      wtoGtosMerchVol2026Pct: 3.9,
      wtoGtosMerchVol2027Pct: 4.1,
      wtoGtosDate: "2026-10-08",
      faoFoodPriceIndexNov2026: 132.0,
      faoCerealIndexNov2026: 113.6,
      faoVegOilIndexNov2026: 198.3,
      faoReleaseDate: "2026-12-04",
      wbRiceThai5Nov2026UsdMt: 512.0,
      wbWheatHrwNov2026UsdMt: 281.0,
      wbCottonCotlookNov2026UsdKg: 1.99,
      wbReleaseDate: "2026-12-02"
    })
  });

  function solveImport(rawSt) {
    const st = normState(rawSt);
    const L = st.size === "large";
    const P0 = L ? 50 : pos(st.pw);
    const Q0m = L ? 40 : pos(IMP.ED(P0));
    let Pd = P0, Pf = P0, Qm = Q0m, rev = 0, rent = 0, regime = "free";

    if (Q0m > 1e-9) {
      if (st.policy === "tariff") {
        if (st.tMode === "specific") {
          const t = pos(st.t);
          if (t > 0) {
            if (L) {
              Qm = pos(40 - t);
              Pf = IMP.invES(Qm);
              Pd = IMP.invED(Qm);
            } else {
              Pd = Math.min(P0 + t, IMP.pAutarky);
              Qm = pos(IMP.ED(Pd));
            }
          }
        } else {
          const tau = pos(st.tau) / 100;
          if (tau > 0) {
            if (L) {
              Qm = pos(2 * (40 - 30 * tau) / (2 + tau));
              Pf = IMP.invES(Qm);
              Pd = IMP.invED(Qm);
            } else {
              Pd = Math.min(P0 * (1 + tau), IMP.pAutarky);
              Qm = pos(IMP.ED(Pd));
            }
          }
        }
        rev = (Pd - Pf) * Qm;
        regime = Qm <= 1e-9 ? "prohibitive" : (Pd - P0 > 1e-9 ? "tariff" : "free");
      } else if (st.policy === "quota") {
        const q0 = pos(st.q0);
        Qm = Math.min(q0, Q0m);
        Pd = IMP.invED(Qm);
        Pf = L ? IMP.invES(Qm) : P0;
        rent = (Pd - Pf) * Qm;
        regime = q0 >= Q0m ? "slack" : (Qm <= 1e-9 ? "prohibitive" : "binding");
      } else if (st.policy === "trq") {
        const Om = pos(st.omega), t = pos(st.tOver);
        if (Q0m <= Om || t <= 0) {
          regime = "slack";
        } else {
          const Qa = L ? pos(40 - t) : pos(IMP.ED(P0 + t));
          if (Qa > Om) {
            Qm = Qa;
            Pf = L ? IMP.invES(Qa) : P0;
            Pd = IMP.invED(Qa);
            const wedge = Pd - Pf;
            rent = wedge * Om;
            rev = wedge * (Qa - Om);
            regime = "over";
          } else {
            Qm = Om;
            Pd = IMP.invED(Om);
            Pf = L ? IMP.invES(Om) : P0;
            rent = (Pd - Pf) * Om;
            regime = Qm <= 1e-9 ? "prohibitive" : "atlimit";
          }
        }
      }
    }

    const dP = cleanZero(Pd - P0);
    const Qs0 = IMP.S(P0), Qd0 = pos(IMP.D(P0)), Qs1 = IMP.S(Pd), Qd1 = pos(IMP.D(Pd));
    const b = 0.5 * dP * (Qs1 - Qs0);
    const a = dP * Qs0 + b;
    const c = dP * Qm;
    const d = 0.5 * dP * (Qd0 - Qd1);
    const e = cleanZero((P0 - Pf) * Qm);
    const csLoss = a + b + c + d;
    const rentHome = st.rentTo === "home";
    const home = cleanZero(-csLoss + a + rev + (rentHome ? rent : 0));
    const expLoss = (P0 - Pf) * (Q0m + Qm) / 2;
    const fg = cleanZero(expLoss - e);
    const foreign = cleanZero(-expLoss + (rentHome ? 0 : rent));
    const wedge = cleanZero(Pd - Pf);
    const ave = Pf > 1e-9 ? (wedge / Pf) * 100 : (wedge > 1e-9 ? null : 0);
    const passThrough = wedge > 1e-9 ? dP / wedge : null;
    const edElast = Qm > 1e-9 ? (-2 * Pd) / Qm : null;
    const esElast = L ? (Qm > 1e-9 ? (2 * Pf) / Qm : null) : Infinity;

    return {
      kind: "import", L, P0, Pd, Pf, Q0m, Qm, rev, rent, regime, dP,
      Qs0, Qd0, Qs1, Qd1, a, b, c, d, e, fg, csLoss, psGain: a,
      home, foreign, expLoss, world: cleanZero(home + foreign), rentHome,
      wedge, ave, passThrough, edElast, esElast
    };
  }

  function solveExport(rawSt) {
    const st = normState(rawSt);
    const L = st.size === "large";
    const P0 = L ? 50 : pos(st.pwx);
    const Pd0 = L ? 50 : Math.max(EXP.pAutarky, P0);
    const D0 = pos(EXP.D(Pd0));
    const S0 = EXP.S(Pd0);
    const X0 = S0 - D0;
    const s = pos(st.s);

    let Pd = Pd0, Pf = P0, X = X0, sEff = 0, regime = "free";
    if (L) {
      if (s > 0) {
        // Non-negative world price (Pf >= 0) caps exports at ED(0) = 140 and sEff at 100.
        sEff = Math.min(s, 100);
        X = 40 + sEff;
        Pd = EXP.invES(X);
        Pf = EXP.invED(X);
        regime = s >= 100 ? "floor" : "subsidy";
      }
    } else if (s > 0 && P0 + s > EXP.pAutarky) {
      sEff = s;
      Pd = P0 + s;
      Pf = P0;
      const D1tmp = pos(EXP.D(Pd));
      const S1tmp = EXP.S(Pd);
      X = S1tmp - D1tmp;
      regime = Pd >= EXP.pChokeD ? "choke" : "subsidy";
    }

    const dP = cleanZero(Pd - Pd0);
    const D1 = pos(EXP.D(Pd));
    const S1 = EXP.S(Pd);
    const a = dP * D1;
    // Exact consumption deadweight triangle across the domestic demand choke price (P = 100).
    const b = 0.5 * (Math.min(Pd, EXP.pChokeD) - Math.min(Pd0, EXP.pChokeD)) * (D0 - D1);
    const csLoss = a + b;
    const psGain = dP * (S0 + S1) / 2;
    const c = cleanZero(psGain - csLoss);
    const d = 0.5 * dP * (S1 - S0);
    const e = cleanZero((P0 - Pf) * X);
    const f = cleanZero(0.5 * (P0 - Pf) * (X - X0));
    const cost = cleanZero(sEff * X);
    const home = cleanZero(-csLoss + psGain - cost);
    const foreign = cleanZero((P0 - Pf) * (X0 + X) / 2);
    const wedge = regime === "free" ? 0 : cleanZero(Pd - Pf);
    const subsidyRate = Pf > 1e-9 ? (wedge / Pf) * 100 : (wedge > 1e-9 ? null : 0);
    const passThrough = wedge > 1e-9 ? dP / wedge : null;
    const esElast = X > 1e-9 ? ((Pd < EXP.pChokeD ? 2 : 1) * Pd) / X : null;
    const edElast = L ? (X > 1e-9 ? (-2 * Pf) / X : null) : -Infinity;

    return {
      kind: "export", L, P0, Pd0, Pd, Pf, X0, X, dP, regime,
      D0, D1, S0, S1, a, b, c, d, e, f,
      csLoss, psGain, cost, home, foreign, world: cleanZero(home + foreign),
      wedge, subsidyRate, passThrough, esElast, edElast
    };
  }

  function solve(rawSt) {
    const st = normState(rawSt);
    return st.policy === "subsidy" ? solveExport(st) : solveImport(st);
  }

  /**
   * Closed-form national welfare optimum along the active policy lever instrument(st).
   * Returns { key, kind, x, welfare, zeroCrossing } where kind is:
   *   - "interior": unique strict welfare maximum at x (welfare > 0)
   *   - "plateau":  large-country TRQ reaches constant maximum for all tOver >= x (access limit binds)
   *   - "slack":    access limit meets or exceeds free-trade imports (TRQ never binds)
   *   - "zero":     every binding restriction strictly reduces home welfare (free trade optimal)
   */
  function optimalPolicy(rawSt) {
    const st = normState(rawSt);
    const ins = instrument(st);
    const key = ins.key;
    if (st.policy === "subsidy" || st.size !== "large") {
      const freeX = st.policy === "quota" ? pos(IMP.ED(st.size === "large" ? 50 : pos(st.pw))) : 0;
      return { key, kind: "zero", x: freeX, welfare: 0, zeroCrossing: null };
    }
    if (st.policy === "tariff") {
      if (st.tMode === "specific") {
        return { key, kind: "interior", x: 40 / 3, welfare: 400 / 3, zeroCrossing: 80 / 3 };
      }
      // Optimal ad valorem tariff satisfies tau* = 1 / epsilon_ES(Q*) = 4/13; zero-crossing at 8/11.
      return { key, kind: "interior", x: (4 / 13) * 100, welfare: 400 / 3, zeroCrossing: (8 / 11) * 100 };
    }
    if (st.policy === "quota") {
      if (st.rentTo !== "home") {
        return { key, kind: "zero", x: 40, welfare: 0, zeroCrossing: null };
      }
      return { key, kind: "interior", x: 80 / 3, welfare: 400 / 3, zeroCrossing: 40 / 3 };
    }
    // Large-country TRQ sweeping tOver with access limit omega held fixed.
    const om = pos(st.omega);
    if (om >= 40) {
      return { key, kind: "slack", x: 0, welfare: 0, zeroCrossing: null };
    }
    if (st.rentTo === "home") {
      if (om <= 80 / 3) {
        return { key, kind: "interior", x: 40 / 3, welfare: 400 / 3, zeroCrossing: 80 / 3 };
      }
      const tBind = 40 - om;
      const wPlat = tBind * (3 * om - 40) / 4;
      return { key, kind: "plateau", x: tBind, welfare: wPlat, zeroCrossing: null };
    }
    // Foreign-held in-quota licences: home(t) = (20 - om)*t - 0.75*t^2 in over-quota regime.
    if (om < 20) {
      const gap = 20 - om;
      return {
        key,
        kind: "interior",
        x: (2 * gap) / 3,
        welfare: (gap * gap) / 3,
        zeroCrossing: (4 * gap) / 3
      };
    }
    return { key, kind: "zero", x: 0, welfare: 0, zeroCrossing: null };
  }

  function fmt(x, dp = 2) {
    if (!Number.isFinite(x)) return "—";
    const digits = Math.max(0, Math.min(12, Math.floor(Number.isFinite(dp) ? dp : 2)));
    const scale = Math.pow(10, digits);
    const rounded = Math.round(x * scale) / scale;
    const v = Math.abs(rounded) < 1e-12 ? 0 : rounded;
    return v.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }

  function fmtUsd(r) {
    const dp = Math.abs(r - Math.round(r)) < 1e-9 ? 0 : 2;
    return r.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: 2 });
  }

  function usd(x) {
    if (!Number.isFinite(x)) return "—";
    const r = Math.round(Math.abs(x) * 100) / 100;
    if (r < 1e-9) return "$0";
    return (x < 0 ? "−$" : "$") + fmtUsd(r);
  }

  function signed(x) {
    if (!Number.isFinite(x)) return "—";
    const r = Math.round(Math.abs(x) * 100) / 100;
    if (r < 1e-9) return "$0";
    return (x > 0 ? "+$" : "−$") + fmtUsd(r);
  }

  function instrument(rawS) {
    const s = normState(rawS);
    if (s.policy === "tariff") {
      return s.tMode === "specific"
        ? { key: "t", label: "Specific tariff t ($/unit)", min: 0, max: 40, unit: v => "$" + fmt(v) }
        : { key: "tau", label: "Ad valorem tariff τ (%)", min: 0, max: 100, unit: v => fmt(v) + "%" };
    }
    if (s.policy === "quota") {
      return { key: "q0", label: "Import quota (units)", min: 0, max: 100, unit: v => fmt(v) + " units" };
    }
    if (s.policy === "trq") {
      return { key: "tOver", label: "Over-quota tariff ($/unit), Ω held at " + fmt(s.omega), min: 0, max: 40, unit: v => "$" + fmt(v) };
    }
    return { key: "s", label: "Export subsidy s ($/unit)", min: 0, max: 20, unit: v => "$" + fmt(v) };
  }

  function niceTicks(lo, hi, n) {
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0];
    if (lo > hi) [lo, hi] = [hi, lo];
    const count = Math.max(1, Number.isFinite(n) ? n : 5);
    const span = hi - lo || 1;
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= count) || 10 * mag;
    const out = [];
    for (let v = Math.ceil((lo - 1e-12) / step) * step; v <= hi + 1e-9; v += step) out.push(cleanZero(+v.toFixed(10)));
    return out.length ? out : [cleanZero(+lo.toFixed(10))];
  }

  /* Home import demand Qm = 140 - 2P (from Qd = 160 - 1.5P, Qs = 20 + 0.5P); foreign excess supply Qx = k + 2P. */
  function solvePractice(k, t) {
    const kNum = Number.isFinite(k) ? k : -60;
    const Q0 = Math.min(IMP.ED(0), pos(70 + kNum / 2));
    const P0 = IMP.invED(Q0);
    const tEff = pos(t);
    const Q1 = pos(Q0 - tEff);
    const Pf = Q0 <= 1e-9 ? P0 : pos(-kNum / 2 + Q1 / 2);
    const Pd = IMP.invED(Q1);
    const Qd0 = pos(IMP.D(P0)), Qs0 = IMP.S(P0), Qd1 = pos(IMP.D(Pd)), Qs1 = IMP.S(Pd), dP = cleanZero(Pd - P0);
    const b = 0.5 * dP * (Qs1 - Qs0), a = dP * Qs0 + b, d = 0.5 * dP * (Qd0 - Qd1);
    const c = dP * Q1, e = cleanZero((P0 - Pf) * Q1);
    const net = cleanZero(e - (b + d));
    return {
      k: kNum, t: tEff, P0, Q0, Q1, Pf, Pd, Qd0, Qs0, Qd1, Qs1, dP,
      a, b, c, d, e, cs: a + b + c + d, net, better: net > 1e-9 ? "yes" : "no"
    };
  }

  const PR_VARIANTS = [];
  for (const k of [-60, -40, -80, -50, -70]) {
    for (const t of [6, 8, 10, 12, 14]) {
      if (70 + k / 2 - t > 4) PR_VARIANTS.push([k, t]);
    }
  }
  /* High-tariff variants where deadweight loss exceeds terms-of-trade gain (net < 0, better === "no"). */
  for (const pair of [[-60, 28], [-60, 30], [-80, 22], [-80, 24], [-70, 26], [-50, 32]]) {
    PR_VARIANTS.push(pair);
  }

  function parseNum(s) {
    if (s === null || s === undefined) return null;
    const cleaned = String(s).trim().replace(/[$,\s]/g, "").replace(/[−–]/g, "-");
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
    const v = Number(cleaned);
    return Number.isFinite(v) ? (v === 0 ? 0 : v) : null;
  }

  function computeSoyMetrics(soy) {
    if (!soy || !soy.annual || !soy.monthly || !soy.usx) return null;
    const A = soy.annual, MO = soy.monthly, UX = soy.usx;
    const ai = y => A.years.indexOf(y);
    const ui = y => UX.years.indexOf(y);
    const mi = s => MO.months.indexOf(s);
    const pct = (x, y) => (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) <= 1e-12 ? null : (y / x - 1) * 100);
    const uv = (usdBn, mt) => (!Number.isFinite(usdBn) || !Number.isFinite(mt) || mt <= 1e-12 ? null : (usdBn / mt) * 1000);
    const season = y0 => {
      const idxs = [mi(y0 + "-11"), mi(y0 + "-12"), mi((y0 + 1) + "-01")];
      if (idxs.some(i => i < 0)) return null;
      return idxs.reduce((sum, i) => sum + MO.US[i], 0);
    };
    const otherUV = y => {
      const idx = ui(y);
      if (idx < 0) return null;
      return uv(UX.World_usd[idx] - UX.China_usd[idx], UX.World[idx] - UX.China[idx]);
    };
    const cnUS = y => {
      const idx = ai(y);
      return idx < 0 ? null : uv(A.US_usd[idx], A.US[idx]);
    };
    const cnBR = y => {
      const idx = ai(y);
      return idx < 0 ? null : uv(A.Brazil_usd[idx], A.Brazil[idx]);
    };
    const shareUS = y => {
      const idx = ai(y);
      if (idx < 0 || !Number.isFinite(A.World[idx]) || A.World[idx] <= 1e-12) return null;
      return (A.US[idx] / A.World[idx]) * 100;
    };

    const u17 = ui(2017), a17 = ai(2017), a18 = ai(2018);
    const usShare17 = u17 >= 0 && UX.World[u17] > 1e-12 ? (UX.China[u17] / UX.World[u17]) * 100 : null;
    const s17 = season(2017), s18 = season(2018);
    const brUp = a17 >= 0 && a18 >= 0 ? pct(A.Brazil[a17], A.Brazil[a18]) : null;
    const usDown = a17 >= 0 && a18 >= 0 ? pct(A.US[a17], A.US[a18]) : null;
    const uv17 = otherUV(2017), uv18 = otherUV(2018);
    const cnUS17 = cnUS(2017), cnBR17 = cnBR(2017), cnUS18 = cnUS(2018), cnBR18 = cnBR(2018);

    return {
      ai, ui, mi, pct, uv, season, otherUV, cnUS, cnBR, shareUS,
      usShare17, s17, s18, seasonDropPct: pct(s17, s18),
      brUp, usDown, uv17, uv18, uvDropPct: pct(uv17, uv18),
      brDiscount17: cnUS17 !== null && cnBR17 !== null ? cnUS17 - cnBR17 : null,
      brPremium18: cnBR18 !== null && cnUS18 !== null ? cnBR18 - cnUS18 : null
    };
  }

  return {
    IMP, EXP, DEFAULT, PRESETS, LECTURE_FOR, POLICY_BENCHMARKS_2026,
    solveImport, solveExport, solve, optimalPolicy,
    fmt, usd, signed, instrument, niceTicks,
    solvePractice, PR_VARIANTS, parseNum,
    computeSoyMetrics
  };
});
