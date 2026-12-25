"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const model = require("../src/model.js");

const {
  IMP, EXP, DEFAULT, PRESETS, LECTURE_FOR, POLICY_BENCHMARKS_2026,
  solveImport, solveExport, solve, optimalPolicy,
  computeTariffStack, evaluateEuSafeguard2026,
  fmt, usd, signed, instrument, niceTicks,
  solvePractice, PR_VARIANTS, parseNum, computeSoyMetrics
} = model;

const approx = (actual, expected, tol = 1e-7, msg) => {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg || "value mismatch"}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`
  );
};

describe("Lecture presets (AREC 530 slides exact verification)", () => {
  it("p1: small-country specific tariff ($10 at Pw=$30)", () => {
    const r = solve({ ...DEFAULT, ...PRESETS.p1 });
    assert.equal(r.kind, "import");
    assert.equal(r.L, false);
    assert.equal(r.regime, "tariff");
    approx(r.P0, 30);
    approx(r.Pd, 40);
    approx(r.Pf, 30);
    approx(r.Q0m, 80);
    approx(r.Qm, 60);
    approx(r.a, 375);
    approx(r.b, 25);
    approx(r.c, 600);
    approx(r.d, 75);
    approx(r.e, 0);
    approx(r.rev, 600);
    approx(r.csLoss, 1075);
    approx(r.home, -100);
    approx(r.foreign, 0);
    approx(r.world, -100);
    approx(r.ave, 100 / 3);
    approx(r.passThrough, 1);
    approx(r.edElast, -4 / 3);
    assert.equal(r.esElast, Infinity);
  });

  it("p2: large-country specific tariff ($10)", () => {
    const r = solve({ ...DEFAULT, ...PRESETS.p2 });
    assert.equal(r.L, true);
    assert.equal(r.regime, "tariff");
    approx(r.P0, 50);
    approx(r.Pd, 55);
    approx(r.Pf, 45);
    approx(r.Q0m, 40);
    approx(r.Qm, 30);
    approx(r.a, 231.25);
    approx(r.b, 6.25);
    approx(r.c, 150);
    approx(r.d, 18.75);
    approx(r.e, 150);
    approx(r.rev, 300);
    approx(r.csLoss, 406.25);
    approx(r.home, 125);
    approx(r.foreign, -175);
    approx(r.world, -50);
    approx(r.ave, (10 / 45) * 100);
    approx(r.passThrough, 0.5);
    approx(r.esElast, 3);
    approx(r.edElast, -11 / 3);
  });

  it("p3: small-country import quota (Q0=35 at Pw=$40)", () => {
    const r = solve({ ...DEFAULT, ...PRESETS.p3 });
    assert.equal(r.regime, "binding");
    approx(r.P0, 40);
    approx(r.Pd, 52.5);
    approx(r.Pf, 40);
    approx(r.Q0m, 60);
    approx(r.Qm, 35);
    approx(r.a, 539.0625);
    approx(r.b, 39.0625);
    approx(r.c, 437.5);
    approx(r.d, 117.1875);
    approx(r.rent, 437.5);
    approx(r.csLoss, 1132.8125);
    approx(r.home, -156.25);
    approx(r.world, -156.25);
    approx(r.ave, 31.25);
    approx(r.passThrough, 1);
  });

  it("p4: large-country import quota (Q0=30) matches p2 tariff", () => {
    const rTariff = solve({ ...DEFAULT, ...PRESETS.p2 });
    const rQuota = solve({ ...DEFAULT, ...PRESETS.p4 });
    assert.equal(rQuota.regime, "binding");
    for (const k of ["P0", "Pd", "Pf", "Q0m", "Qm", "a", "b", "c", "d", "e", "csLoss", "psGain", "home", "foreign", "world", "ave", "passThrough", "esElast", "edElast"]) {
      approx(rQuota[k], rTariff[k], 1e-9, `p4 vs p2 ${k}`);
    }
    approx(rQuota.rent, rTariff.rev);
    approx(rQuota.rev, 0);
  });

  it("p5: small-country TRQ (Omega=30, tOver=$15 at Pw=$30)", () => {
    const r = solve({ ...DEFAULT, ...PRESETS.p5 });
    assert.equal(r.regime, "over");
    approx(r.P0, 30);
    approx(r.Pd, 45);
    approx(r.Pf, 30);
    approx(r.Q0m, 80);
    approx(r.Qm, 50);
    approx(r.a, 581.25);
    approx(r.b, 56.25);
    approx(r.c, 750);
    approx(r.d, 168.75);
    approx(r.rent, 450);
    approx(r.rev, 300);
    approx(r.csLoss, 1556.25);
    approx(r.home, -225);
    approx(r.world, -225);
    approx(r.ave, 50);
    approx(r.passThrough, 1);
  });

  it("p6: large-country export subsidy (s=$10)", () => {
    const r = solve({ ...DEFAULT, ...PRESETS.p6 });
    assert.equal(r.kind, "export");
    assert.equal(r.L, true);
    assert.equal(r.regime, "subsidy");
    approx(r.P0, 50);
    approx(r.Pd, 55);
    approx(r.Pf, 45);
    approx(r.X0, 40);
    approx(r.X, 50);
    approx(r.a, 225);
    approx(r.b, 12.5);
    approx(r.c, 225);
    approx(r.d, 12.5);
    approx(r.e, 250);
    approx(r.f, 25);
    approx(r.csLoss, 237.5);
    approx(r.psGain, 462.5);
    approx(r.cost, 500);
    approx(r.home, -275);
    approx(r.foreign, 225);
    approx(r.e - r.f, r.foreign);
    approx(r.world, -50);
    approx(r.world, -(r.b + r.d + r.f));
    approx(r.subsidyRate, (10 / 45) * 100);
    approx(r.passThrough, 0.5);
  });
});

describe("Trade-theory theorems, elasticities, and analytical optima", () => {
  it("optimal large-country specific tariff: t* = 40/3, W* = 400/3, zero-crossing at t = 80/3", () => {
    const base = { ...DEFAULT, policy: "tariff", size: "large", tMode: "specific" };
    const meta = optimalPolicy(base);
    assert.equal(meta.kind, "interior");
    approx(meta.x, 40 / 3, 1e-9);
    approx(meta.welfare, 400 / 3, 1e-9);
    approx(meta.zeroCrossing, 80 / 3, 1e-9);

    const opt = solve({ ...base, t: meta.x });
    const left = solve({ ...base, t: meta.x - 0.1 });
    const right = solve({ ...base, t: meta.x + 0.1 });
    approx(opt.home, meta.welfare, 1e-9);
    assert.ok(opt.home > left.home && opt.home > right.home, "t* must be a strict local maximum");
    approx(solve({ ...base, t: meta.zeroCrossing }).home, 0, 1e-9);
  });

  it("optimal large-country ad valorem tariff satisfies Bickerdike-Graaff-Johnson rule tau* = 1 / epsilon_ES = 4/13", () => {
    const base = { ...DEFAULT, policy: "tariff", size: "large", tMode: "adval" };
    const meta = optimalPolicy(base);
    assert.equal(meta.kind, "interior");
    approx(meta.x, (4 / 13) * 100, 1e-9);
    approx(meta.zeroCrossing, (8 / 11) * 100, 1e-9);

    const opt = solve({ ...base, tau: meta.x });
    approx(opt.Qm, 80 / 3, 1e-9);
    approx(opt.Pf, 130 / 3, 1e-9);
    approx(opt.Pd, 170 / 3, 1e-9);
    approx(opt.esElast, 13 / 4, 1e-9);
    approx(opt.ave / 100, 1 / opt.esElast, 1e-9, "AVE must equal 1 / epsilon_ES at optimum");
    approx(opt.home, 400 / 3, 1e-9);
    approx(solve({ ...base, tau: meta.zeroCrossing }).home, 0, 1e-9);
  });

  it("foreign quota licences strictly reduce home welfare by full rent (c + e)", () => {
    const homeRent = solve({ ...DEFAULT, policy: "quota", size: "large", q0: 30, rentTo: "home" });
    const foreignRent = solve({ ...DEFAULT, policy: "quota", size: "large", q0: 30, rentTo: "foreign" });
    approx(homeRent.home - foreignRent.home, homeRent.c + homeRent.e, 1e-9);
    approx(foreignRent.foreign - homeRent.foreign, homeRent.c + homeRent.e, 1e-9);
    approx(homeRent.world, foreignRent.world, 1e-9);
    assert.ok(foreignRent.home < 0, "foreign-held quota licences eliminate terms-of-trade gain");
    assert.equal(optimalPolicy({ ...DEFAULT, policy: "quota", size: "large", rentTo: "foreign" }).kind, "zero");
  });

  it("TRQ collapses to tariff when Omega = 0 and to quota when over-quota tariff is prohibitive", () => {
    const trqAsTariff = solve({ ...DEFAULT, policy: "trq", size: "small", pw: 30, omega: 0, tOver: 10 });
    const tariff = solve({ ...DEFAULT, policy: "tariff", size: "small", tMode: "specific", pw: 30, t: 10 });
    for (const k of ["Pd", "Pf", "Qm", "csLoss", "psGain", "rev", "home", "world", "ave"]) {
      approx(trqAsTariff[k], tariff[k], 1e-9, `TRQ(Omega=0) vs tariff ${k}`);
    }

    const trqAsQuota = solve({ ...DEFAULT, policy: "trq", size: "large", omega: 30, tOver: 25, rentTo: "home" });
    const quota = solve({ ...DEFAULT, policy: "quota", size: "large", q0: 30, rentTo: "home" });
    assert.equal(trqAsQuota.regime, "atlimit");
    for (const k of ["Pd", "Pf", "Qm", "rent", "home", "foreign", "world", "ave"]) {
      approx(trqAsQuota[k], quota[k], 1e-9, `TRQ(atlimit) vs quota ${k}`);
    }
  });

  it("optimalPolicy classifies all large-country TRQ regimes (interior, plateau, slack, foreign-rent interior & zero)", () => {
    // Home rent, Omega <= 80/3 -> unconstrained interior optimum at t* = 40/3
    const trqInt = optimalPolicy({ ...DEFAULT, policy: "trq", size: "large", rentTo: "home", omega: 20 });
    assert.equal(trqInt.kind, "interior");
    approx(trqInt.x, 40 / 3, 1e-9);
    approx(trqInt.welfare, 400 / 3, 1e-9);

    // Home rent, 80/3 < Omega < 40 -> plateau at tOver >= 40 - Omega
    const trqPlat = optimalPolicy({ ...DEFAULT, policy: "trq", size: "large", rentTo: "home", omega: 30 });
    assert.equal(trqPlat.kind, "plateau");
    approx(trqPlat.x, 10, 1e-9);
    approx(trqPlat.welfare, 125, 1e-9);
    for (const tOver of [10, 15, 25, 40]) {
      approx(solve({ ...DEFAULT, policy: "trq", size: "large", rentTo: "home", omega: 30, tOver }).home, 125, 1e-9);
    }

    // Home rent, Omega >= 40 -> slack
    assert.equal(optimalPolicy({ ...DEFAULT, policy: "trq", size: "large", rentTo: "home", omega: 40 }).kind, "slack");

    // Foreign rent, Omega < 20 -> strict positive interior optimum at t* = 2(20-Omega)/3
    for (const omega of [0, 5, 10, 15]) {
      const base = { ...DEFAULT, policy: "trq", size: "large", rentTo: "foreign", omega };
      const meta = optimalPolicy(base);
      assert.equal(meta.kind, "interior");
      approx(meta.x, (2 * (20 - omega)) / 3, 1e-9);
      approx(meta.welfare, ((20 - omega) ** 2) / 3, 1e-9);
      const opt = solve({ ...base, tOver: meta.x });
      const left = solve({ ...base, tOver: meta.x - 0.1 });
      const right = solve({ ...base, tOver: meta.x + 0.1 });
      approx(opt.home, meta.welfare, 1e-9);
      assert.ok(opt.home > left.home && opt.home > right.home, `foreign-rent TRQ Omega=${omega} strict maximum`);
      approx(solve({ ...base, tOver: meta.zeroCrossing }).home, 0, 1e-9);
    }

    // Foreign rent, Omega >= 20 -> every binding tariff lowers home welfare
    for (const omega of [20, 30]) {
      const base = { ...DEFAULT, policy: "trq", size: "large", rentTo: "foreign", omega };
      assert.equal(optimalPolicy(base).kind, "zero");
      for (let tOver = 1; tOver <= 40; tOver += 3) {
        assert.ok(solve({ ...base, tOver }).home <= 1e-9, `expected non-positive home welfare for Omega=${omega}, tOver=${tOver}`);
      }
    }
  });

  it("optimalPolicy matches fine-grid global search across all policy configurations", () => {
    const configs = [
      { ...DEFAULT, policy: "tariff", size: "large", tMode: "specific" },
      { ...DEFAULT, policy: "tariff", size: "large", tMode: "adval" },
      { ...DEFAULT, policy: "quota", size: "large", rentTo: "home" },
      { ...DEFAULT, policy: "quota", size: "large", rentTo: "foreign" },
      { ...DEFAULT, policy: "trq", size: "large", rentTo: "home", omega: 15 },
      { ...DEFAULT, policy: "trq", size: "large", rentTo: "home", omega: 35 },
      { ...DEFAULT, policy: "trq", size: "large", rentTo: "foreign", omega: 10 },
      { ...DEFAULT, policy: "trq", size: "large", rentTo: "foreign", omega: 25 },
      { ...DEFAULT, policy: "tariff", size: "small", tMode: "specific", pw: 30 },
      { ...DEFAULT, policy: "subsidy", size: "large" }
    ];
    for (const cfg of configs) {
      const ins = instrument(cfg);
      const opt = optimalPolicy(cfg);
      let bestW = -Infinity;
      for (let i = 0; i <= 1000; i++) {
        const v = ins.min + (ins.max - ins.min) * i / 1000;
        const w = solve({ ...cfg, [ins.key]: v }).home;
        if (w > bestW) bestW = w;
      }
      approx(opt.welfare, bestW, 1e-3, `grid max vs optimalPolicy for ${JSON.stringify(cfg)}`);
    }
  });
});

describe("Boundary, choke-price, and invalid-input regression tests", () => {
  it("TRQ with Omega = 0 and prohibitive tOver clamps Pd to autarky ($70)", () => {
    for (const pw of [30, 40, 50, 60]) {
      const r = solveImport({ ...DEFAULT, policy: "trq", size: "small", pw, omega: 0, tOver: 40 });
      assert.equal(r.regime, "prohibitive");
      approx(r.Qm, 0);
      approx(r.Pd, 70);
      approx(r.Qd1, 55);
      approx(r.Qs1, 55);
      approx(r.rev, 0);
      approx(r.rent, 0);
      approx(r.b + r.d, 0.5 * (70 - pw) * IMP.ED(pw));
      approx(r.home, -(r.b + r.d));
    }
  });

  it("TRQ with tOver = 0 is slack (free trade)", () => {
    const r = solveImport({ ...DEFAULT, policy: "trq", size: "small", pw: 30, omega: 20, tOver: 0 });
    assert.equal(r.regime, "slack");
    approx(r.Pd, 30);
    approx(r.Qm, 80);
    approx(r.home, 0);
  });

  it("Prohibitive specific and ad valorem tariffs for large country reach autarky cleanly", () => {
    for (const cfg of [
      { ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: 40 },
      { ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: 55 },
      { ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau: 150 }
    ]) {
      const r = solveImport(cfg);
      assert.equal(r.regime, "prohibitive");
      approx(r.Qm, 0);
      approx(r.Pd, 70);
      approx(r.Pf, 30);
      approx(r.rev, 0);
      approx(r.home, -400);
      approx(r.foreign, -400);
      approx(r.world, -800);
    }
  });

  it("solveImport guards negative tariffs and small-country Pw at or above autarky ($70)", () => {
    const negT = solveImport({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: -10 });
    assert.equal(negT.regime, "free");
    approx(negT.Pd, 50);
    approx(negT.Pf, 50);
    approx(negT.home, 0);

    const negTau = solveImport({ ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau: -25 });
    assert.equal(negTau.regime, "free");
    approx(negTau.home, 0);

    for (const policy of ["tariff", "quota", "trq"]) {
      const aboveAut = solveImport({ ...DEFAULT, policy, size: "small", pw: 80, t: 10, q0: 20, omega: 10, tOver: 15 });
      assert.equal(aboveAut.regime, "free");
      approx(aboveAut.Q0m, 0);
      approx(aboveAut.Qm, 0);
      approx(aboveAut.dP, 0);
      approx(aboveAut.home, 0);
      approx(aboveAut.world, 0);
    }
  });

  it("solveExport enforces non-negative domestic consumption across choke price (P = $100), non-negative Pf, and autarky floor (P = $30)", () => {
    // Small exporter pushed past demand choke price P = 100 (pwx=60, s=50 -> Pd=110)
    const choke = solveExport({ ...DEFAULT, policy: "subsidy", size: "small", pwx: 60, s: 50 });
    assert.equal(choke.regime, "choke");
    approx(choke.D1, 0);
    approx(choke.S1, 150);
    approx(choke.X, 150);
    approx(choke.csLoss, 800);
    approx(choke.psGain, 6250);
    approx(choke.cost, 7500);
    approx(choke.cost, choke.b + choke.c + choke.d + choke.e);
    approx(choke.home, -2050);
    approx(choke.home, -(choke.b + choke.d + choke.e));

    // Large exporter with extreme subsidy s=120 floors world price at Pf=0 (ED(0)=140)
    const floor = solveExport({ ...DEFAULT, policy: "subsidy", size: "large", s: 120 });
    assert.equal(floor.regime, "floor");
    approx(floor.Pf, 0);
    approx(floor.Pd, 100);
    approx(floor.D1, 0);
    approx(floor.X, 140);
    approx(floor.cost, floor.b + floor.c + floor.d + floor.e);
    approx(floor.home, -(floor.b + floor.d + floor.e));
    approx(floor.foreign, floor.e - floor.f);
    approx(floor.world, -(floor.b + floor.d + floor.f));

    // Small exporter with world price below autarky (pwx=25, Pa=30)
    const subAutNoExp = solveExport({ ...DEFAULT, policy: "subsidy", size: "small", pwx: 25, s: 4 });
    assert.equal(subAutNoExp.regime, "free");
    approx(subAutNoExp.Pd, 30);
    approx(subAutNoExp.X, 0);
    approx(subAutNoExp.home, 0);

    const subAutExp = solveExport({ ...DEFAULT, policy: "subsidy", size: "small", pwx: 25, s: 10 });
    approx(subAutExp.Pd0, 30);
    approx(subAutExp.Pd, 35);
    approx(subAutExp.X0, 0);
    approx(subAutExp.X, 10);
    approx(subAutExp.csLoss, 337.5);
    approx(subAutExp.psGain, 362.5);
    approx(subAutExp.cost, 100);
    approx(subAutExp.home, -75);
  });
});

describe("Exhaustive welfare invariant sweep across entire UI slider domain", () => {
  it("satisfies every import-market accounting and incidence identity across all 1,260 grid states", () => {
    let checked = 0;
    const check = st => {
      const r = solve(st);
      checked++;
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === "number" && k !== "esElast") assert.ok(Number.isFinite(v), `non-finite ${k}`);
      }
      assert.ok(r.Pd <= 70 + 1e-7, `Pd exceeded autarky: ${r.Pd} for ${JSON.stringify(st)}`);
      assert.ok(r.Qs1 <= r.Qd1 + 1e-7, `Qs1 > Qd1 for ${JSON.stringify(st)}`);
      approx(r.Qd1 - r.Qs1, r.Qm, 1e-7, "market clearing Qd1 - Qs1 = Qm");
      approx(r.csLoss, 0.5 * r.dP * (r.Qd0 + r.Qd1), 1e-7, "CS trapezoid");
      approx(r.psGain, 0.5 * r.dP * (r.Qs0 + r.Qs1), 1e-7, "PS trapezoid");
      approx(r.b + r.d, 0.5 * r.dP * (r.Q0m - r.Qm), 1e-7, "home DWL triangle");
      approx(r.rev + r.rent, r.c + r.e, 1e-7, "wedge accounting rev + rent = c + e");
      assert.ok(r.world <= 1e-7, `world welfare > 0: ${r.world}`);
      if (!r.L) assert.ok(r.home <= 1e-7, `small country gained: ${r.home}`);
      approx(r.world, -(r.b + r.d + r.fg), 1e-7, "world = -(b+d+f+g)");
      assert.ok(r.fg >= -1e-7, `negative foreign DWL: ${r.fg}`);
      if (r.wedge > 1e-7) {
        approx(r.passThrough, r.L ? 0.5 : 1, 1e-7, "linear pass-through");
      }
    };

    for (const size of ["small", "large"]) {
      const pws = size === "small" ? [20, 30, 40, 50, 60] : [30];
      for (const pw of pws) {
        for (let t = 0; t <= 40; t += 2) {
          check({ ...DEFAULT, policy: "tariff", size, tMode: "specific", pw, t });
        }
        for (let tau = 0; tau <= 100; tau += 5) {
          check({ ...DEFAULT, policy: "tariff", size, tMode: "adval", pw, tau });
        }
        for (const rentTo of ["home", "foreign"]) {
          for (let q0 = 0; q0 <= 100; q0 += 5) {
            check({ ...DEFAULT, policy: "quota", size, rentTo, pw, q0 });
          }
          for (const omega of [0, 10, 20, 30, 40, 60, 80]) {
            for (const tOver of [0, 5, 10, 15, 20, 25, 30, 35, 40]) {
              check({ ...DEFAULT, policy: "trq", size, rentTo, pw, omega, tOver });
            }
          }
        }
      }
    }
    assert.equal(checked, 1260);
  });

  it("satisfies every export-subsidy accounting and e-f decomposition identity across all 45 grid states", () => {
    let checked = 0;
    for (const size of ["small", "large"]) {
      const pwxs = size === "small" ? [35, 40, 50, 60] : [50];
      for (const pwx of pwxs) {
        for (let s = 0; s <= 20; s += 2.5) {
          const r = solveExport({ ...DEFAULT, policy: "subsidy", size, pwx, s });
          checked++;
          approx(r.S1 - r.D1, r.X, 1e-7);
          approx(r.cost, r.b + r.c + r.d + r.e, 1e-7);
          approx(r.home, -(r.b + r.d + r.e), 1e-7);
          approx(r.foreign, r.e - r.f, 1e-7);
          approx(r.world, -(r.b + r.d + r.f), 1e-7);
          approx(r.world, -0.5 * s * (r.X - r.X0), 1e-7);
          assert.ok(r.home <= 1e-7 && r.world <= 1e-7 && r.f >= -1e-7);
          assert.ok(r.D1 > 0 && r.S1 > r.D1);
          if (r.wedge > 1e-7) {
            approx(r.passThrough, r.L ? 0.5 : 1, 1e-7);
          }
        }
      }
    }
    assert.equal(checked, 45);
  });
});

describe("Practice worksheet & formatting utilities", () => {
  it("solvePractice(-60, 10) matches lecture preset p2 exactly and clamps prohibitive tariffs", () => {
    const pr = solvePractice(-60, 10);
    const r2 = solve({ ...DEFAULT, ...PRESETS.p2 });
    approx(pr.P0, r2.P0);
    approx(pr.Q0, r2.Q0m);
    approx(pr.Q1, r2.Qm);
    approx(pr.Pf, r2.Pf);
    approx(pr.Pd, r2.Pd);
    approx(pr.cs, r2.csLoss);
    approx(pr.net, r2.home);
    assert.equal(pr.better, "yes");

    const proh = solvePractice(-60, 50);
    approx(proh.Q1, 0);
    approx(proh.Pd, 70);
    approx(proh.Pf, 30);
    approx(proh.net, -400);
    assert.equal(proh.better, "no");
  });

  it("PR_VARIANTS covers both positive and negative net welfare outcomes with valid interior equilibria", () => {
    let yes = 0, no = 0;
    for (const [k, t] of PR_VARIANTS) {
      const p = solvePractice(k, t);
      assert.ok(p.Q1 > 4, `Q1 too small for (${k}, ${t})`);
      assert.ok(p.Pd < 70 && p.Pf > 0, `non-interior prices for (${k}, ${t})`);
      approx(p.Qd0 - p.Qs0, p.Q0);
      approx(p.Qd1 - p.Qs1, p.Q1);
      approx(p.cs, 0.5 * p.dP * (p.Qd0 + p.Qd1));
      assert.ok(Math.abs(p.net) > 1, `ambiguous zero-welfare variant (${k}, ${t})`);
      if (p.better === "yes") yes++; else no++;
    }
    assert.ok(yes >= 20 && no >= 5, `expected balanced variants, got yes=${yes} no=${no}`);
  });

  it("parseNum parses valid student currency/signed formats and rejects malformed input", () => {
    assert.equal(parseNum("55"), 55);
    assert.equal(parseNum("$406.25"), 406.25);
    assert.equal(parseNum("+$125"), 125);
    assert.equal(parseNum("−$75.50"), -75.5);
    assert.equal(parseNum("–$75.50"), -75.5);
    assert.equal(parseNum("-1,250.5"), -1250.5);
    assert.equal(parseNum(".5"), 0.5);
    assert.equal(parseNum(""), null);
    assert.equal(parseNum(null), null);
    assert.equal(parseNum("."), null);
    assert.equal(parseNum("-"), null);
    assert.equal(parseNum("abc"), null);
    assert.equal(parseNum("12-34"), null);
    assert.equal(parseNum("12.3.4"), null);
  });

  it("fmt, usd, signed, niceTicks (including degenerate spans), instrument, and LECTURE_FOR behave consistently", () => {
    assert.equal(fmt(-1e-12), "0");
    assert.equal(usd(-125), "−$125");
    assert.equal(usd(437.5), "$437.50");
    assert.equal(usd(-0.001), "$0");
    assert.equal(signed(125), "+$125");
    assert.equal(signed(237.5), "+$237.50");
    assert.equal(signed(-125), "−$125");
    assert.equal(signed(-237.5), "−$237.50");
    assert.equal(signed(0), "$0");
    assert.equal(signed(-0.004), "$0");
    assert.ok(niceTicks(-100, 150, 5).length >= 3);
    assert.deepEqual(niceTicks(3.3, 3.3, 5), [3.3]);
    assert.ok(niceTicks(50, 0, 5).length >= 2);
    assert.ok(niceTicks(0, 10, 0).length >= 1);
    for (const key of Object.values(LECTURE_FOR)) {
      assert.ok(PRESETS[key], `missing LECTURE_FOR preset ${key}`);
    }
    assert.equal(instrument({ ...DEFAULT, policy: "tariff", tMode: "adval" }).key, "tau");
    assert.equal(instrument({ ...DEFAULT, policy: "subsidy" }).key, "s");
  });
});

describe("Wave 6B hardening: edge-case resilience, invariants, and 2026 primary benchmarks", () => {
  it("normalizes null, undefined, partial states, non-finite inputs, and negative zeros safely", () => {
    const defSolved = solve(null);
    assert.equal(defSolved.kind, "import");
    approx(defSolved.home, -100);
    assert.equal(optimalPolicy(undefined).kind, "zero");
    assert.equal(instrument(null).key, "t");

    // Partial states retain DEFAULT.tMode ("specific") and DEFAULT.rentTo ("home")
    const partTariff = solve({ policy: "tariff", size: "large", t: 10 });
    approx(partTariff.home, 125);
    approx(partTariff.rev, 300);

    const partQuota = solve({ policy: "quota", size: "large", q0: 30 });
    assert.equal(partQuota.rentHome, true);
    approx(partQuota.home, 125);

    const partTrq = solve({ policy: "trq", size: "large", omega: 20, tOver: 10 });
    assert.equal(partTrq.rentHome, true);
    approx(partTrq.home, 125);

    // Formatters guard NaN/Infinity and eliminate "-0"
    assert.equal(fmt(-0.0001, 2), "0");
    assert.equal(fmt(-0.004, 2), "0");
    assert.equal(fmt(NaN), "—");
    assert.equal(fmt(Infinity), "—");
    assert.equal(usd(NaN), "—");
    assert.equal(usd(-Infinity), "—");
    assert.equal(signed(NaN), "—");
    assert.deepEqual(niceTicks(NaN, 10, 5), [0]);
    assert.deepEqual(niceTicks(-Infinity, Infinity, 5), [0]);
    assert.ok(Object.is(parseNum("−$0.00"), 0), "parseNum must normalize -0 to +0");

    // solvePractice handles NaN k, k > 0 (positive intercept), and k <= -140 (no trade) cleanly
    const prNan = solvePractice(NaN, 10);
    assert.equal(prNan.k, -60);
    approx(prNan.net, 125);

    const prPosK = solvePractice(200, 10);
    assert.ok(prPosK.P0 >= 0 && prPosK.Pf >= 0 && prPosK.Pd >= 0, "prices must stay non-negative");
    approx(prPosK.Qd1 - prPosK.Qs1, prPosK.Q1);

    const prNoTrade = solvePractice(-160, 10);
    approx(prNoTrade.Q0, 0);
    approx(prNoTrade.Q1, 0);
    assert.ok(Object.is(prNoTrade.e, 0) && Object.is(prNoTrade.net, 0));
  });

  it("enforces zero-price AVE nullability, non-negative demand above choke price, and sub-autarky zero wedge", () => {
    const zeroPw = solveImport({ ...DEFAULT, policy: "tariff", size: "small", tMode: "specific", pw: 0, t: 10 });
    approx(zeroPw.wedge, 10);
    assert.equal(zeroPw.ave, null, "AVE is undefined (null) when Pf = 0 and wedge > 0");

    const aboveChoke = solveImport({ ...DEFAULT, policy: "tariff", size: "small", pw: 120, t: 10 });
    assert.equal(aboveChoke.regime, "free");
    assert.equal(aboveChoke.Qd0, 0);
    assert.equal(aboveChoke.Qd1, 0);

    for (const s of [0, 4]) {
      const subAut = solveExport({ ...DEFAULT, policy: "subsidy", size: "small", pwx: 25, s });
      assert.equal(subAut.regime, "free");
      approx(subAut.X, 0);
      approx(subAut.wedge, 0);
      approx(subAut.subsidyRate, 0);
      assert.equal(subAut.passThrough, null);
    }

    const zeroPwxFree = solveExport({ ...DEFAULT, policy: "subsidy", size: "small", pwx: 0, s: 10 });
    assert.equal(zeroPwxFree.regime, "free");
    approx(zeroPwxFree.wedge, 0);
    approx(zeroPwxFree.subsidyRate, 0);
  });

  it("verifies exact optimum equivalence and prohibitive autarky invariance across all three import instruments", () => {
    const optSpecs = [
      solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: 40 / 3 }),
      solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau: (4 / 13) * 100 }),
      solve({ ...DEFAULT, policy: "quota", size: "large", q0: 80 / 3, rentTo: "home" }),
      solve({ ...DEFAULT, policy: "trq", size: "large", omega: 20, tOver: 40 / 3, rentTo: "home" })
    ];
    for (const r of optSpecs) {
      approx(r.Qm, 80 / 3, 1e-9);
      approx(r.Pf, 130 / 3, 1e-9);
      approx(r.Pd, 170 / 3, 1e-9);
      approx(r.home, 400 / 3, 1e-9);
      approx(r.world, -800 / 9, 1e-9);
      approx(r.ave / 100, 1 / r.esElast, 1e-9);
    }

    const prohSpecs = [
      solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: 40 }),
      solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau: 140 }),
      solve({ ...DEFAULT, policy: "quota", size: "large", q0: 0, rentTo: "home" }),
      solve({ ...DEFAULT, policy: "trq", size: "large", omega: 0, tOver: 40, rentTo: "home" })
    ];
    for (const r of prohSpecs) {
      assert.equal(r.regime, "prohibitive");
      approx(r.Qm, 0);
      approx(r.Pd, 70);
      approx(r.Pf, 30);
      approx(r.e, 0);
      approx(r.rev, 0);
      approx(r.rent, 0);
      approx(r.home, -400);
      approx(r.foreign, -400);
      approx(r.world, -800);
    }
  });

  it("guards computeSoyMetrics against division-by-zero, null inputs, and missing periods", () => {
    assert.equal(computeSoyMetrics(null), null);
    const degenerateSoy = {
      annual: {
        years: [2017, 2018],
        World: [0, 10],
        World_usd: [0, 4],
        US: [0, 0],
        US_usd: [0, 0],
        Brazil: [0, 10],
        Brazil_usd: [0, 4]
      },
      monthly: {
        months: ["2017-11", "2017-12"],
        US: [0, 0]
      },
      usx: {
        years: [2017, 2018],
        World: [10, 10],
        World_usd: [4, 4],
        China: [10, 5],
        China_usd: [4, 2]
      }
    };
    const m = computeSoyMetrics(degenerateSoy);
    assert.equal(m.pct(0, 10), null);
    assert.equal(m.pct(NaN, 10), null);
    assert.equal(m.uv(0, 0), null);
    assert.equal(m.uv(5, 0), null);
    assert.equal(m.season(2017), null);
    assert.equal(m.season(2025), null);
    assert.equal(m.cnUS(2017), null);
    assert.equal(m.cnUS(1999), null);
    assert.equal(m.cnBR(1999), null);
    assert.equal(m.shareUS(2017), null);
    assert.equal(m.shareUS(1999), null);
    assert.equal(m.otherUV(2017), null);
    approx(m.otherUV(2018), 400);
    assert.equal(m.brDiscount17, null);
    assert.equal(m.brPremium18, null);
  });

  it("reconciles POLICY_BENCHMARKS_2026 primary-source arithmetic, immutability, and statutory tariff simulations", () => {
    const B = POLICY_BENCHMARKS_2026;
    assert.ok(Object.isFrozen(B) && Object.isFrozen(B.sec122) && Object.isFrozen(B.epbExports) && Object.isFrozen(B.globalTrade));
    assert.equal(B.checkedOn, "2026-12-25");

    // Exact 150-day calendar span for Proclamation 11012 Section 122 surcharge (2026-02-24 to 2026-07-24)
    const spanDays = (Date.parse(B.sec122.expiredDate) - Date.parse(B.sec122.effectiveDate)) / 86400000;
    assert.equal(spanDays, B.sec122.limitDays);
    assert.equal(B.sec122.limitDays, 150);
    assert.equal(B.sec122.status, "expired");
    assert.equal(B.sec301Handoff.effectiveDate, B.sec122.expiredDate);

    // EPB FY26 and Jul-Nov FY27 internal ratio reconciliation (within 0.01 pp)
    const E = B.epbExports;
    approx((E.fy26RmgUsdM / E.fy26TotalUsdM) * 100, E.fy26RmgSharePct, 0.01);
    approx((E.fy26UsUsdM / E.fy26TotalUsdM) * 100, E.fy26UsSharePct, 0.01);
    approx((E.fy27JulNovRmgUsdM / E.fy27JulNovTotalUsdM) * 100, E.fy27JulNovRmgSharePct, 0.01);
    approx((E.fy27JulNovUsUsdM / E.fy27JulNovTotalUsdM) * 100, E.fy27JulNovUsSharePct, 0.01);
    assert.ok(B.globalTrade.wtoGoodsBarometer > 100 && B.globalTrade.faoFoodPriceIndexNov2026 > 100);

    // Simulate statutory ad valorem rates (10% Sec. 122 / Sec. 301 and 20% proposed Dec 2026 Sec. 301)
    for (const tau of [B.sec122.ratePct, B.sec301Proposed.proposedRateHighPct]) {
      const large = solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau });
      const small = solve({ ...DEFAULT, policy: "tariff", size: "small", tMode: "adval", pw: 30, tau });
      approx(large.ave, tau, 1e-7);
      assert.ok(large.home > 0 && large.home < 400 / 3, `large-country ${tau}% tariff is below optimal 30.77%`);
      assert.ok(large.world < 0 && small.home < 0);
    }
  });
});

describe("Wave 11 Part 14 calibration & core solver edge-case invariants", () => {
  it("enforces UNGA A/RES/81/8 (2029-11-24) LDC deferral, CDP 2026 margins, cohort, and WTO TRIPS extension", () => {
    const L = POLICY_BENCHMARKS_2026.ldcGraduation;
    assert.ok(Object.isFrozen(L) && Object.isFrozen(L.cdp2026) && Object.isFrozen(L.wtoMc14) && Object.isFrozen(L.tripsWaiver));
    assert.equal(L.ungaResolution, "A/RES/81/8");
    assert.equal(L.ungaAdoptionDate, "2026-10-29");
    assert.equal(L.originalGraduationDate, "2026-11-24");
    assert.equal(L.newGraduationDate, "2029-11-24");
    assert.equal(L.extensionYears, 3);
    assert.equal(L.nepalNewGraduationDate, "2029-11-24");
    assert.equal(L.laoPdrGraduatedDate, "2026-11-24");
    assert.equal(L.activeUnLdcCount, 43);

    // Re-derive 2026 CDP Report E/2026/33 graduation margins independently
    const C = L.cdp2026;
    approx(((C.gniPerCapitaUsd - C.gniThresholdUsd) / C.gniThresholdUsd) * 100, C.gniMarginPct, 0.01);
    approx(C.haiScore - C.haiThreshold, C.haiMarginPts, 1e-9);
    approx(C.eviThresholdMax - C.eviScore, C.eviBufferBelowMaxPts, 1e-9);
    assert.ok(C.gniPerCapitaUsd > C.gniThresholdUsd && C.haiScore > C.haiThreshold && C.eviScore < C.eviThresholdMax);

    // WTO MC14 did not extend post-graduation waivers, so A/RES/81/8 shifts Bangladesh TRIPS expiry to 2029-11-24
    assert.equal(L.wtoMc14.postGradPackageAdopted, false);
    assert.equal(L.tripsWaiver.pharmaLdcCeilingDate, "2033-01-01");
    assert.equal(L.tripsWaiver.generalArt66_1LdcCeilingDate, "2034-07-01");
    assert.equal(L.tripsWaiver.priorBangladeshExpiryDate, L.originalGraduationDate);
    assert.equal(L.tripsWaiver.bangladeshEffectiveExpiryDate, L.newGraduationDate);
    assert.equal(L.tripsWaiver.extraYearsViaDeferral, 3);
    assert.match(L.primaryUrl, /^https:\/\/www\.un\.org\/ldcportal\//);
    assert.match(L.resolutionUrl, /^https:\/\/docs\.un\.org\/en\/A\/RES\/81\/8$/);
  });

  it("enforces EU Reg. (EU) 2026/1395 37%/6% safeguard, UK DCTS 2026 RoO, Japan EPA, Canada LDCT, and Australia null guard", () => {
    const P = POLICY_BENCHMARKS_2026.preferenceRegimes;
    assert.ok(Object.isFrozen(P) && Object.isFrozen(P.eu) && Object.isFrozen(P.uk) && Object.isFrozen(P.japan) && Object.isFrozen(P.canada) && Object.isFrozen(P.australia));
    assert.equal(P.eu.regulationId, "Regulation (EU) 2026/1395");
    assert.equal(P.eu.ebaProjectedExpiryDate, "2032-11-24");
    assert.equal(P.eu.gspPlusImportShare7_4CapAbolished, true);
    assert.equal(P.eu.safeguardGspShareThresholdPct, 37);
    assert.equal(P.eu.safeguardExtraEuDeMinimisPct, 6);
    assert.equal(P.eu.mfnAvgApparelTariffPct, 12);

    // evaluateEuSafeguard2026 exact rule invariants
    const eba = evaluateEuSafeguard2026(50, 19.02, "EBA");
    assert.equal(eba.exempt, true);
    assert.equal(eba.safeguardTriggered, false);
    assert.equal(eba.effectiveApparelDutyPct, 0);

    const gspPlusHit = evaluateEuSafeguard2026(45, 19.02, "GSP+");
    assert.equal(gspPlusHit.safeguardTriggered, true);
    assert.equal(gspPlusHit.effectiveApparelDutyPct, 12);

    const stdGspHit = evaluateEuSafeguard2026(37.01, 6.01, "Standard GSP");
    assert.equal(stdGspHit.safeguardTriggered, true);
    assert.equal(stdGspHit.effectiveApparelDutyPct, 12);

    // Thresholds require strictly exceeding BOTH 37% GSP share AND 6% extra-EU share
    assert.equal(evaluateEuSafeguard2026(37, 19.02, "GSP+").safeguardTriggered, false);
    assert.equal(evaluateEuSafeguard2026(37, 19.02, "GSP+").effectiveApparelDutyPct, 0);
    assert.equal(evaluateEuSafeguard2026(55, 6, "GSP+").safeguardTriggered, false);
    assert.equal(evaluateEuSafeguard2026(NaN, 19.02, "GSP+"), null);
    assert.equal(evaluateEuSafeguard2026(40, -1, "GSP+"), null);
    assert.equal(evaluateEuSafeguard2026(105, 10, "GSP+"), null);
    assert.equal(evaluateEuSafeguard2026(40, 10, "UNKNOWN"), null);

    // UK DCTS, Japan EPA, Canada LDCT, and Australia COULD_NOT_CONFIRM (must remain null, never fabricated)
    assert.equal(P.uk.comprehensiveProjectedExpiryDate, "2032-11-24");
    assert.equal(P.uk.rooLiberalizationEffectiveDate, "2026-01-01");
    assert.equal(P.uk.doubleStageRemoved, true);
    assert.equal(P.uk.asiaCumulationCountries, 18);
    assert.equal(P.japan.gspTransitionYears, 3);
    assert.equal(P.japan.epaSignedDate, "2026-02-06");
    assert.equal(P.japan.epaDutyFreeLines, 7379);
    assert.equal(P.japan.epaDutyFreeSharePct, 97);
    assert.equal(P.canada.regulation, "SOR/2023-207");
    assert.equal(P.canada.statutoryAutomatic, false);
    assert.equal(P.canada.renewalExpiryDate, "2034-12-31");
    assert.equal(P.australia.activeLdcDfqfVerified, true);
    assert.equal(P.australia.codifiedPostGradTransitionYears, null);
    assert.equal(P.australia.status, "COULD_NOT_CONFIRM");
  });

  it("enforces active U.S. Sec. 301 (+10% BD vs +12.5% VNM), proposed Dec 3 caps, and tariff-stack compounding bounds", () => {
    const H = POLICY_BENCHMARKS_2026.sec301Handoff;
    const PR = POLICY_BENCHMARKS_2026.sec301Proposed;
    assert.equal(POLICY_BENCHMARKS_2026.sec122.activeOnCheckedDate, false);
    assert.equal(H.frDoc, "2026-15181");
    assert.equal(H.bangladeshRatePct, 10);
    assert.equal(H.indiaRatePct, 10);
    assert.equal(H.vietnamRatePct, 12.5);
    assert.equal(H.chinaForcedLaborRatePct, 12.5);
    approx(H.bangladeshRatePct - H.vietnamRatePct, H.bangladeshVsVietnamSpreadPp, 1e-9);
    approx(H.bangladeshPre2025MfnPct + H.bangladeshRatePct, H.bangladeshEstEffectiveStackPct, 1e-9);
    assert.equal(PR.inForceOnCheckedDate, false);
    assert.equal(PR.netOfExistingSec301, true);
    assert.equal(PR.proposedRateLowPct, 18);
    assert.equal(PR.proposedRateHighPct, 20);
    assert.equal(PR.indiaProposedMaxPct, 25);
    assert.equal(PR.indiaArtTargetPct, 17);
    assert.equal(PR.vietnamProposedMaxPct, 35);
    assert.equal(PR.vietnamArtTargetPct, 20);

    // Statutory HTS additive vs compounded bounds and net-of-existing-Sec-301 cap (no double-counting)
    const bdActive = computeTariffStack(H.bangladeshPre2025MfnPct, [H.bangladeshRatePct]);
    approx(bdActive.additivePct, 25, 1e-9);
    approx(bdActive.compoundedPct, 26.5, 1e-9);
    approx(bdActive.compoundSpreadPct, 1.5, 1e-9);
    assert.ok(bdActive.compoundedPct >= bdActive.additivePct);

    const bdProposedNet = computeTariffStack(H.bangladeshPre2025MfnPct, [H.bangladeshRatePct], { netCapPct: PR.proposedRateLowPct });
    approx(bdProposedNet.netIncrementalPct, 8, 1e-9);
    approx(bdProposedNet.cappedAdditivePct, 33, 1e-9);
    assert.ok(bdProposedNet.cappedCompoundedPct > bdProposedNet.cappedAdditivePct);

    const capBelowExisting = computeTariffStack(15, [10], { netCapPct: 8 });
    approx(capBelowExisting.netIncrementalPct, 0, 1e-9);
    approx(capBelowExisting.cappedAdditivePct, 25, 1e-9);

    assert.equal(computeTariffStack(NaN, [10]), null);
    assert.equal(computeTariffStack(15, [-1]), null);
    assert.equal(computeTariffStack(15, [Infinity]), null);
    assert.equal(computeTariffStack(15, [10], { netCapPct: -5 }), null);

    // Every calibrated rate (active 10%, VNM 12.5%, EU MFN 12%, BD stack 25%, net proposed 33%) solves cleanly within bounds
    for (const tau of [H.bangladeshRatePct, H.vietnamRatePct, 12, bdActive.additivePct, bdProposedNet.cappedAdditivePct]) {
      const r = solveImport({ ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau });
      assert.ok(Number.isFinite(r.home) && Number.isFinite(r.world));
      assert.ok(r.Qm >= 0 && r.Qm <= r.Q0m && r.Pf <= r.Pd && r.Pd <= IMP.pAutarky);
      approx(r.ave, tau, 1e-7);
    }
  });

  it("reconciles Jan-Oct 2026 U.S. ($6.67B / 10.37%) and EU-27 (EUR 15.13B / 19.02%) HS 61-62 RMG demand shares & bounds", () => {
    const { us, eu27 } = POLICY_BENCHMARKS_2026.rmgDemand2026Ytd;
    assert.ok(Object.isFrozen(us) && Object.isFrozen(us.peers) && Object.isFrozen(eu27) && Object.isFrozen(eu27.peers));

    // U.S. HS 61-62 FOB & OTEXA MFA reconciliation
    approx(((us.totalFobUsdBn / us.totalPriorFobUsdBn) - 1) * 100, us.totalYoYPct, 0.02);
    approx(((us.bgdFobUsdBn / us.bgdPriorFobUsdBn) - 1) * 100, us.bgdYoYPct, 0.02);
    approx((us.bgdFobUsdBn / us.totalFobUsdBn) * 100, us.bgdSharePct, 0.02);
    approx((us.otexaMfaBgdUsdBn / us.otexaMfaTotalUsdBn) * 100, us.otexaMfaBgdSharePct, 0.02);
    assert.equal(us.bgdRank, 3);
    assert.ok(us.bgdSharePct > us.bgdPriorSharePct, "Bangladesh gained U.S. apparel market share in Jan-Oct 2026");

    let usPeerShareSum = 0;
    for (const peer of Object.values(us.peers)) {
      approx((peer.fobUsdBn / us.totalFobUsdBn) * 100, peer.sharePct, 0.02);
      usPeerShareSum += peer.sharePct;
    }
    assert.ok(usPeerShareSum > 50 && usPeerShareSum < 100, `U.S. top-6 peer share sum out of bounds: ${usPeerShareSum}`);

    // EU-27 Extra-EU HS 61-62 Eurostat Comext reconciliation
    approx(((eu27.totalEurBn / eu27.totalPriorEurBn) - 1) * 100, eu27.totalYoYPct, 0.02);
    approx(((eu27.bgdEurBn / eu27.bgdPriorEurBn) - 1) * 100, eu27.bgdYoYPct, 0.02);
    approx(eu27.bgdHs61KnitEurBn + eu27.bgdHs62WovenEurBn, eu27.bgdEurBn, 1e-4);
    approx((eu27.bgdEurBn / eu27.totalEurBn) * 100, eu27.bgdSharePct, 0.02);
    approx((eu27.bgdSharePct - eu27.bgdPriorSharePct) * 100, eu27.bgdShareDeltaBps, 1);
    assert.equal(eu27.bgdRank, 2);

    let euPeerShareSum = 0;
    for (const peer of Object.values(eu27.peers)) {
      approx((peer.eurBn / eu27.totalEurBn) * 100, peer.sharePct, 0.02);
      euPeerShareSum += peer.sharePct;
    }
    assert.ok(euPeerShareSum > 50 && euPeerShareSum < 100, `EU-27 top-6 peer share sum out of bounds: ${euPeerShareSum}`);
  });

  it("fixes core solver edge-case defects: solvePractice Pf=0 wedge floor, normState undefined keys, and niceTicks tiny/overflow spans", () => {
    // solvePractice when Pf hits 0 lower bound (k=130, t=10 and k=200, t=10) must preserve exact tariff wedge Pd - Pf = t
    for (const k of [130, 200]) {
      const p = solvePractice(k, 10);
      approx(p.Pf, 0, 1e-9);
      approx(p.Pd, 10, 1e-9);
      approx(p.Pd - p.Pf, 10, 1e-9);
      approx(p.Q1, 120, 1e-9);
      approx(p.Qd1 - p.Qs1, p.Q1, 1e-9);
    }
    const prohFloor = solvePractice(130, 80);
    approx(prohFloor.Pf, 0, 1e-9);
    approx(prohFloor.Pd, 70, 1e-9);
    approx(prohFloor.Q1, 0, 1e-9);

    // normState ignores undefined properties instead of silently corrupting DEFAULT.rentTo or DEFAULT.t
    const qUndef = solve({ policy: "quota", size: "large", q0: 30, rentTo: undefined });
    assert.equal(qUndef.rentHome, true);
    approx(qUndef.home, 125, 1e-9);
    const tUndef = solve({ policy: "tariff", size: "large", t: undefined });
    approx(tUndef.home, 125, 1e-9);

    // niceTicks handles sub-1e-11 spans without runaway loops and guards floating-point span overflow
    const tiny = niceTicks(0, 1e-12, 5);
    assert.ok(tiny.length >= 1 && tiny.length <= 10 && tiny.every(Number.isFinite));
    assert.deepEqual(niceTicks(-1e308, 1e308, 5), [0]);
  });
});
