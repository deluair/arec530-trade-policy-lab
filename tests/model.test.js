"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const model = require("../src/model.js");

const {
  IMP, EXP, DEFAULT, PRESETS, LECTURE_FOR,
  solveImport, solveExport, solve,
  fmt, usd, signed, instrument, niceTicks,
  solvePractice, PR_VARIANTS, parseNum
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
  });

  it("p4: large-country import quota (Q0=30) matches p2 tariff", () => {
    const rTariff = solve({ ...DEFAULT, ...PRESETS.p2 });
    const rQuota = solve({ ...DEFAULT, ...PRESETS.p4 });
    assert.equal(rQuota.regime, "binding");
    for (const k of ["P0", "Pd", "Pf", "Q0m", "Qm", "a", "b", "c", "d", "e", "csLoss", "psGain", "home", "foreign", "world"]) {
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
  });

  it("p6: large-country export subsidy (s=$10)", () => {
    const r = solve({ ...DEFAULT, ...PRESETS.p6 });
    assert.equal(r.kind, "export");
    assert.equal(r.L, true);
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
    approx(r.csLoss, 237.5);
    approx(r.psGain, 462.5);
    approx(r.cost, 500);
    approx(r.home, -275);
    approx(r.foreign, 225);
    approx(r.world, -50);
  });
});

describe("Trade-theory theorems and analytical optima", () => {
  it("optimal large-country specific tariff: t* = 40/3, W* = 400/3, zero-crossing at t = 80/3", () => {
    const tStar = 40 / 3;
    const opt = solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: tStar });
    const left = solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: tStar - 0.1 });
    const right = solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: tStar + 0.1 });
    approx(opt.home, 400 / 3, 1e-9);
    assert.ok(opt.home > left.home && opt.home > right.home, "t* must be a strict local maximum");
    const zero = solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: 80 / 3 });
    approx(zero.home, 0, 1e-9);
  });

  it("optimal large-country ad valorem tariff satisfies tau* = 1 / epsilon_ES = 4/13", () => {
    const tauStarPct = (4 / 13) * 100;
    const opt = solve({ ...DEFAULT, policy: "tariff", size: "large", tMode: "adval", tau: tauStarPct });
    approx(opt.Qm, 80 / 3, 1e-9);
    approx(opt.Pf, 130 / 3, 1e-9);
    approx(opt.Pd, 170 / 3, 1e-9);
    approx(opt.Pd / opt.Pf - 1, 4 / 13, 1e-9);
    approx(opt.home, 400 / 3, 1e-9);
  });

  it("foreign quota licences strictly reduce home welfare by full rent (c + e)", () => {
    const homeRent = solve({ ...DEFAULT, policy: "quota", size: "large", q0: 30, rentTo: "home" });
    const foreignRent = solve({ ...DEFAULT, policy: "quota", size: "large", q0: 30, rentTo: "foreign" });
    approx(homeRent.home - foreignRent.home, homeRent.c + homeRent.e, 1e-9);
    approx(foreignRent.foreign - homeRent.foreign, homeRent.c + homeRent.e, 1e-9);
    approx(homeRent.world, foreignRent.world, 1e-9);
    assert.ok(foreignRent.home < 0, "foreign-held quota licences eliminate terms-of-trade gain");
  });

  it("TRQ collapses to tariff when Omega = 0 and to quota when over-quota tariff is prohibitive", () => {
    const trqAsTariff = solve({ ...DEFAULT, policy: "trq", size: "small", pw: 30, omega: 0, tOver: 10 });
    const tariff = solve({ ...DEFAULT, policy: "tariff", size: "small", tMode: "specific", pw: 30, t: 10 });
    for (const k of ["Pd", "Pf", "Qm", "csLoss", "psGain", "rev", "home", "world"]) {
      approx(trqAsTariff[k], tariff[k], 1e-9, `TRQ(Omega=0) vs tariff ${k}`);
    }

    const trqAsQuota = solve({ ...DEFAULT, policy: "trq", size: "large", omega: 30, tOver: 25, rentTo: "home" });
    const quota = solve({ ...DEFAULT, policy: "quota", size: "large", q0: 30, rentTo: "home" });
    assert.equal(trqAsQuota.regime, "atlimit");
    for (const k of ["Pd", "Pf", "Qm", "rent", "home", "foreign", "world"]) {
      approx(trqAsQuota[k], quota[k], 1e-9, `TRQ(atlimit) vs quota ${k}`);
    }
  });
});

describe("TRQ & boundary regression tests", () => {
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

  it("Prohibitive specific tariff for large country (t = 40) reaches autarky cleanly", () => {
    const r = solveImport({ ...DEFAULT, policy: "tariff", size: "large", tMode: "specific", t: 40 });
    assert.equal(r.regime, "prohibitive");
    approx(r.Qm, 0);
    approx(r.Pd, 70);
    approx(r.Pf, 30);
    approx(r.rev, 0);
    approx(r.home, -400);
    approx(r.foreign, -400);
    approx(r.world, -800);
  });
});

describe("Exhaustive welfare invariant sweep across entire UI slider domain", () => {
  it("satisfies every import-market accounting identity across all 1,260 grid states", () => {
    let checked = 0;
    const check = st => {
      const r = solve(st);
      checked++;
      for (const [k, v] of Object.entries(r)) {
        if (typeof v === "number") assert.ok(Number.isFinite(v), `non-finite ${k}`);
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

  it("satisfies every export-subsidy accounting identity across all 45 grid states", () => {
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
          approx(r.world, -0.5 * s * (r.X - r.X0), 1e-7);
          assert.ok(r.home <= 1e-7 && r.world <= 1e-7);
          assert.ok(r.D1 > 0 && r.S1 > r.D1);
        }
      }
    }
    assert.equal(checked, 45);
  });
});

describe("Practice worksheet & formatting utilities", () => {
  it("solvePractice(-60, 10) matches lecture preset p2 exactly", () => {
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
    assert.equal(parseNum("-1,250.5"), -1250.5);
    assert.equal(parseNum(".5"), 0.5);
    assert.equal(parseNum(""), null);
    assert.equal(parseNum("abc"), null);
    assert.equal(parseNum("12-34"), null);
    assert.equal(parseNum("12.3.4"), null);
  });

  it("fmt, usd, signed, niceTicks, instrument, and LECTURE_FOR behave consistently", () => {
    assert.equal(fmt(-1e-12), "0");
    assert.equal(usd(-125), "−$125");
    assert.equal(signed(125), "+$125");
    assert.equal(signed(-125), "−$125");
    assert.equal(signed(0), "$0");
    assert.ok(niceTicks(-100, 150, 5).length >= 3);
    for (const key of Object.values(LECTURE_FOR)) {
      assert.ok(PRESETS[key], `missing LECTURE_FOR preset ${key}`);
    }
    assert.equal(instrument({ ...DEFAULT, policy: "tariff", tMode: "adval" }).key, "tau");
    assert.equal(instrument({ ...DEFAULT, policy: "subsidy" }).key, "s");
  });
});
