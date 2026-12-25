"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const model = require("../src/model.js");

const ROOT = path.resolve(__dirname, "..");
const HTML_PATH = path.join(ROOT, "index.html");
const html = fs.readFileSync(HTML_PATH, "utf8");

function extractInlineScript(source) {
  const matches = [...source.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(matches.length, 1, "expected exactly one inline <script> block in index.html");
  return matches[0][1];
}

function extractSoyData(source) {
  const m = source.match(/\/\*SOYDATA:start\*\/([\s\S]*?)\/\*SOYDATA:end\*\//);
  assert.ok(m, "missing /*SOYDATA:start*/.../*SOYDATA:end*/ payload in index.html");
  return JSON.parse(m[1]);
}

describe("HTML structure, script syntax, and asset integrity", () => {
  it("loads src/model.js via classic relative script tag and file exists on disk", () => {
    assert.match(html, /<script\s+src="src\/model\.js"><\/script>/);
    assert.ok(fs.existsSync(path.join(ROOT, "src", "model.js")));
  });

  it("inline script compiles cleanly with zero syntax errors", () => {
    const code = extractInlineScript(html);
    assert.doesNotThrow(() => new vm.Script(code, { filename: "index.html#inline" }));
  });

  it("all internal #anchor links resolve to existing element IDs", () => {
    const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
    const hrefs = [...html.matchAll(/\bhref="#([^"]+)"/g)].map(m => m[1]);
    assert.ok(hrefs.length >= 9);
    const missing = hrefs.filter(h => !ids.has(h));
    assert.deepEqual(missing, [], `broken internal anchors: ${missing.join(", ")}`);
  });

  it("all data-preset attributes map to valid PRESETS keys", () => {
    const presets = [...html.matchAll(/\bdata-preset="([^"]+)"/g)].map(m => m[1]);
    assert.ok(presets.length >= 5);
    for (const p of presets) {
      assert.ok(model.PRESETS[p], `unknown data-preset="${p}"`);
    }
  });

  it("every static <button> declares type=\"button\"", () => {
    const buttons = [...html.matchAll(/<button\b([^>]*)>/g)].map(m => m[1]);
    assert.ok(buttons.length >= 10);
    const missingType = buttons.filter(attrs => !/\btype="button"/.test(attrs));
    assert.deepEqual(missingType, [], "static buttons missing explicit type=\"button\"");
  });
});

describe("Embedded UN Comtrade HS 1201 soybean dataset integrity", () => {
  const soy = extractSoyData(html);

  it("has aligned annual (2014-2024), US export (2014-2024), and monthly (2017-2020) series", () => {
    assert.equal(soy.annual.years.length, 11);
    assert.equal(soy.annual.years[0], 2014);
    assert.equal(soy.annual.years[10], 2024);
    assert.deepEqual(soy.usx.years, soy.annual.years);
    assert.equal(soy.monthly.months.length, 48);
    assert.equal(soy.monthly.months[0], "2017-01");
    assert.equal(soy.monthly.months[47], "2020-12");

    for (const [group, len] of [["annual", 11], ["usx", 11], ["monthly", 48]]) {
      for (const [k, arr] of Object.entries(soy[group])) {
        assert.equal(arr.length, len, `${group}.${k} length mismatch`);
        if (k !== "years" && k !== "months") {
          for (const v of arr) {
            assert.ok(typeof v === "number" && Number.isFinite(v) && v >= 0, `invalid value in ${group}.${k}`);
          }
        }
      }
    }
  });

  it("satisfies partner <= World bounds and monthly-to-annual reconciliation (including 2017 USD exact match)", () => {
    const A = soy.annual, MO = soy.monthly;
    for (let i = 0; i < A.years.length; i++) {
      assert.ok(A.US[i] + A.Brazil[i] + A.Argentina[i] <= A.World[i] + 1e-6, `annual partners exceed World in ${A.years[i]}`);
    }
    for (let i = 0; i < MO.months.length; i++) {
      assert.ok(MO.US[i] + MO.Brazil[i] <= MO.World[i] + 1e-6, `monthly partners exceed World in ${MO.months[i]}`);
    }
    for (const y of [2018, 2019, 2020]) {
      const ai = A.years.indexOf(y);
      const idxs = MO.months.map((m, i) => m.startsWith(String(y)) ? i : -1).filter(i => i >= 0);
      for (const col of ["World", "US", "Brazil", "World_usd", "US_usd", "Brazil_usd"]) {
        const sum = idxs.reduce((s, i) => s + MO[col][i], 0);
        assert.ok(Math.abs(sum - A[col][ai]) < 0.01, `${y} ${col} monthly sum ${sum} vs annual ${A[col][ai]}`);
      }
    }
    const idx17 = MO.months.map((m, i) => m.startsWith("2017") ? i : -1).filter(i => i >= 0);
    const ai17 = A.years.indexOf(2017);
    const sum17 = idx17.reduce((s, i) => s + MO.World[i], 0);
    const gap = 1 - sum17 / A.World[ai17];
    assert.ok(Math.abs(gap - soy.gap2017) < 1e-3, `2017 tonnage gap ${gap} vs declared ${soy.gap2017}`);
    for (const col of ["World_usd", "US_usd", "Brazil_usd"]) {
      const sumUsd = idx17.reduce((s, i) => s + MO[col][i], 0);
      assert.ok(Math.abs(sumUsd - A[col][ai17]) < 0.01, `2017 ${col} monthly USD sum ${sumUsd} vs annual ${A[col][ai17]}`);
    }
  });

  it("produces verified headline empirical metrics and H1/H2 2018 tariff break", () => {
    const m = model.computeSoyMetrics(soy);
    assert.equal(Math.round(m.usShare17), 57);
    assert.equal(Math.round(m.seasonDropPct), -99);
    assert.equal(Math.round(m.brUp), 30);
    assert.equal(Math.round(m.usDown), -49);
    assert.equal(Math.round(m.uv17), 393);
    assert.equal(Math.round(m.uv18), 368);
    assert.equal(Math.round(m.uvDropPct), -6);
    assert.equal(Math.round(m.brDiscount17), 14);
    assert.equal(Math.round(m.brPremium18), 12);

    const MO = soy.monthly;
    const h1 = MO.months.reduce((s, mo, i) => (mo >= "2018-01" && mo <= "2018-06" ? s + MO.US[i] : s), 0);
    const h2 = MO.months.reduce((s, mo, i) => (mo >= "2018-07" && mo <= "2018-12" ? s + MO.US[i] : s), 0);
    assert.ok(h1 / (h1 + h2) > 0.94, "over 94% of 2018 China US soybean imports arrived before the July tariff");
  });
});

describe("End-to-end UI rendering in DOM sandbox", () => {
  function bootPage() {
    const byId = new Map();
    const makeEl = (tag, id = "", attrs = {}) => {
      const listeners = {};
      let _innerHTML = "";
      let _textContent = "";
      const el = {
        tagName: tag.toUpperCase(),
        id,
        dataset: { ...attrs },
        hidden: false,
        value: "",
        style: {},
        get innerHTML() { return _innerHTML; },
        set innerHTML(v) { _innerHTML = String(v); _textContent = _innerHTML.replace(/<[^>]+>/g, ""); },
        get textContent() { return _textContent; },
        set textContent(v) { _textContent = String(v); },
        attributes: {},
        classList: {
          set: new Set(),
          add(c) { this.set.add(c); },
          toggle(c, v) { v ? this.set.add(c) : this.set.delete(c); }
        },
        setAttribute(k, v) { this.attributes[k] = String(v); },
        getAttribute(k) { return this.attributes[k]; },
        addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
        dispatch(type, evt) { for (const fn of listeners[type] || []) fn(evt); },
        closest(sel) {
          if (sel === "button" && this.tagName === "BUTTON") return this;
          if (sel === "button[data-bench]" && this.tagName === "BUTTON" && this.dataset.bench) return this;
          return null;
        },
        querySelectorAll() { return []; },
        querySelector() { return makeEl("div"); },
        scrollIntoView() {},
        getBoundingClientRect() { return { width: 800, height: 420 }; },
        getScreenCTM() { return null; },
        getContext() {
          const noop = () => {};
          return {
            setTransform: noop, fillRect: noop, stroke: noop, beginPath: noop,
            ellipse: noop, moveTo: noop, lineTo: noop, arc: noop, fill: noop,
            strokeText: noop, fillText: noop, setLineDash: noop,
            createRadialGradient() { return { addColorStop: noop }; }
          };
        }
      };
      if (id) byId.set(id, el);
      return el;
    };

    /* Register every id present in index.html */
    for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
      if (!byId.has(m[1])) makeEl("div", m[1]);
    }
    const ledgerTbody = makeEl("tbody");
    const segButtons = {};
    for (const segId of ["seg-policy", "seg-size", "seg-tmode", "seg-rent"]) {
      const segEl = byId.get(segId);
      const secMatch = html.match(new RegExp(`id="${segId}"[^>]*>([\\s\\S]*?)</div>`));
      const btns = [...secMatch[1].matchAll(/data-v="([^"]+)"/g)].map(m => makeEl("button", "", { v: m[1] }));
      segButtons[segId] = btns;
      segEl.querySelectorAll = () => btns;
    }

    const showEls = [...html.matchAll(/data-show="([^"]+)"/g)].map(m => makeEl("div", "", { show: m[1] }));
    const presetEls = [...html.matchAll(/data-preset="([^"]+)"/g)].map(m => makeEl("button", "", { preset: m[1] }));

    const document = {
      documentElement: makeEl("html"),
      getElementById(id) {
        if (!byId.has(id)) makeEl("div", id);
        return byId.get(id);
      },
      querySelector(sel) {
        if (sel === "#ledger tbody") return ledgerTbody;
        return makeEl("div");
      },
      querySelectorAll(sel) {
        if (sel === "[data-show]") return showEls;
        if (sel === "[data-preset]") return presetEls;
        const m = sel.match(/^#(seg-[a-z]+) button$/);
        if (m) return segButtons[m[1]] || [];
        return [];
      }
    };

    const windowObj = {
      TradePolicyModel: model,
      devicePixelRatio: 1,
      matchMedia: () => ({ matches: true }),
      addEventListener() {},
      self: null,
      top: null
    };
    windowObj.self = windowObj;
    windowObj.top = windowObj;

    const sandbox = {
      window: windowObj,
      document,
      performance: { now: () => 0 },
      requestAnimationFrame: () => 0,
      cancelAnimationFrame: () => {},
      setInterval: () => 0,
      clearInterval: () => {},
      Math, Number, String, Object, Array, Set, Date, JSON, parseFloat, isFinite
    };

    const code = extractInlineScript(html);
    vm.runInNewContext(code, sandbox, { filename: "index.html#inline" });
    return { byId, ledgerTbody, segButtons, presetEls, makeEl };
  }

  it("renders all sections, presets, and edge states with zero NaN/undefined/formula leaks", () => {
    const { byId, ledgerTbody, segButtons, presetEls } = bootPage();

    /* Initial boot populates every section */
    assert.ok(byId.get("svg-home").innerHTML.includes("<polygon"));
    assert.ok(byId.get("svg-world").innerHTML.includes("<polyline"));
    assert.ok(byId.get("svg-welfare").innerHTML.includes("<polyline"));
    assert.ok(byId.get("kpis").innerHTML.includes("57%"));
    assert.ok(byId.get("prob-list").innerHTML.includes("Tariff, large country"));
    assert.ok(byId.get("prob-list").innerHTML.includes("−$175"), "p4 solution must address foreign-held quota rent incidence");
    assert.ok(byId.get("pit-list").innerHTML.includes("30 in-quota units"));
    assert.ok(byId.get("quiz-list").innerHTML.includes("1."));
    assert.ok(byId.get("pr-stages").innerHTML.includes("Stage 4"));

    const checkClean = label => {
      for (const id of ["svg-home", "svg-world", "svg-welfare", "facts", "story", "wc-note", "verdict", "cap-home", "cap-world"]) {
        const text = byId.get(id).innerHTML + " " + byId.get(id).textContent;
        assert.ok(!/\bNaN\b|\bundefined\b|\bInfinity\b/.test(text), `dirty output in #${id} (${label}): ${text}`);
      }
      assert.ok(!/\bNaN\b|\bundefined\b/.test(ledgerTbody.innerHTML), `dirty ledger (${label})`);
    };

    checkClean("initial");

    /* Click every preset button */
    for (const btn of presetEls) {
      btn.dispatch("click", { target: btn });
      checkClean("preset " + btn.dataset.preset);
    }

    const clickSeg = (segId, val) => {
      const btn = segButtons[segId].find(b => b.dataset.v === val);
      byId.get(segId).dispatch("click", { target: btn });
    };
    const setSlider = (id, val) => {
      byId.get(id).dispatch("input", { target: { value: String(val) } });
    };

    /* Large country quota with foreign licences: accurate wording and clear rent incidence */
    clickSeg("seg-policy", "quota");
    clickSeg("seg-size", "large");
    clickSeg("seg-rent", "foreign");
    checkClean("large quota foreign rent");
    assert.ok(!/price taker/i.test(byId.get("wc-note").textContent), `large country wrongly called price taker: ${byId.get("wc-note").textContent}`);
    assert.ok(ledgerTbody.innerHTML.includes("Home share of quota rent (foreign licences)"));
    assert.ok(ledgerTbody.innerHTML.includes("leaves home"));

    /* Switching back to tariff after foreign rent must NOT show "+ rent" in Foreign exporters row */
    clickSeg("seg-policy", "tariff");
    checkClean("large tariff after foreign rent");
    assert.ok(!/\+ rent/.test(ledgerTbody.innerHTML), `tariff ledger leaked '+ rent': ${ledgerTbody.innerHTML}`);

    /* Large ad valorem tariff at tau = 100% labels ES'=(1+tau)ES cleanly inside plot area */
    clickSeg("seg-tmode", "adval");
    setSlider("tau", 100);
    checkClean("large ad valorem tau=100");
    assert.ok(byId.get("svg-world").innerHTML.includes("ES′ = (1 + τ)ES"));
    assert.ok(byId.get("wc-note").textContent.includes("30.77%"), "exact analytical ad valorem optimum expected");

    /* Small prohibitive tariff renders ES' above autarky $70 */
    clickSeg("seg-size", "small");
    clickSeg("seg-tmode", "specific");
    setSlider("pw", 40);
    setSlider("t", 35);
    checkClean("small prohibitive tariff");
    assert.ok(byId.get("facts").innerHTML.includes("prohibitive tariff"));
    assert.ok(byId.get("svg-world").innerHTML.includes("ES′"));

    /* Large TRQ plateau (Omega=30, home rent) vs foreign-rent interior optimum (Omega=10) */
    clickSeg("seg-policy", "trq");
    clickSeg("seg-size", "large");
    clickSeg("seg-rent", "home");
    setSlider("omega", 30);
    setSlider("tOver", 15);
    checkClean("large TRQ plateau");
    assert.ok(byId.get("wc-note").textContent.includes("plateaus at $125"), `expected plateau note, got: ${byId.get("wc-note").textContent}`);

    clickSeg("seg-rent", "foreign");
    setSlider("omega", 10);
    checkClean("large TRQ foreign rent Omega=10");
    assert.ok(byId.get("wc-note").textContent.includes("$6.67"), `expected interior optimum $6.67 for Omega=10, got: ${byId.get("wc-note").textContent}`);

    /* Small TRQ foreign rent formula check */
    clickSeg("seg-size", "small");
    setSlider("pw", 30);
    setSlider("omega", 30);
    setSlider("tOver", 15);
    checkClean("small TRQ foreign rent");
    assert.ok(ledgerTbody.innerHTML.includes("−(b+d) − rent"), `expected TRQ foreign-rent formula, got: ${ledgerTbody.innerHTML}`);

    /* TRQ prohibitive (Omega=0, tOver=40, pw=50) renders cleanly with prohibitive chip */
    setSlider("pw", 50);
    setSlider("omega", 0);
    setSlider("tOver", 40);
    checkClean("TRQ prohibitive");
    assert.ok(byId.get("facts").innerHTML.includes("prohibitive TRQ"));
    assert.ok(byId.get("facts").innerHTML.includes("Pd $70"));

    /* Export subsidy: exact e-f / f diagram, ledger, and caption */
    clickSeg("seg-policy", "subsidy");
    clickSeg("seg-size", "large");
    setSlider("s", 10);
    checkClean("large export subsidy");
    assert.ok(byId.get("svg-world").innerHTML.includes("e−f"), "export trade panel must label e−f");
    assert.ok(byId.get("svg-world").innerHTML.includes(">f<"), "export trade panel must label foreign DWL f");
    assert.ok(byId.get("svg-home").innerHTML.includes("Pw′+s"), "large exporter must label domestic price Pw′+s");
    assert.ok(ledgerTbody.innerHTML.includes("+(e−f)"), "export ledger must show +(e−f)");
    assert.ok(ledgerTbody.innerHTML.includes("−(b+d+f)"), "export ledger must show −(b+d+f)");
    assert.ok(!/pocket area e\b/i.test(byId.get("cap-world").innerHTML), "export caption must distinguish e−f from full e");

    /* Small export subsidy: Pw+s label (no Pw′) and zero ES / ES − s collision at small s */
    clickSeg("seg-size", "small");
    setSlider("pwx", 50);
    setSlider("s", 0.5);
    checkClean("small export subsidy small s");
    assert.ok(byId.get("svg-home").innerHTML.includes("Pw+s") && !byId.get("svg-home").innerHTML.includes("Pw′+s"), "small exporter must label domestic price Pw+s without Pw′");
    const esBaseM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES</);
    const esLowM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES − s</);
    assert.ok(esBaseM && esLowM, "expected both ES and ES − s labels at s=0.5");
    assert.ok(Math.abs(Number(esBaseM[1]) - Number(esLowM[1])) >= 15, `ES vs ES − s collision at s=0.5: ${esBaseM[1]} vs ${esLowM[1]}`);

    /* Small export subsidy extreme (pwx=60, s=20): ED (foreign) and ES - s must not share exact y coordinate */
    setSlider("pwx", 60);
    setSlider("s", 20);
    checkClean("small export subsidy extreme");
    const edM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ED \(foreign\)</);
    const esM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES − s</);
    assert.ok(edM && esM, "expected both ED (foreign) and ES − s labels");
    assert.ok(Math.abs(Number(edM[1]) - Number(esM[1])) >= 15, `label collision at small export extreme: ${edM[1]} vs ${esM[1]}`);

    /* Small tariff & TRQ at tiny wedge (t=1): ES and ES′ must not collide */
    clickSeg("seg-policy", "tariff");
    clickSeg("seg-size", "small");
    clickSeg("seg-tmode", "specific");
    setSlider("pw", 30);
    setSlider("t", 1);
    const esTarM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES</);
    const esPrM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES′</);
    assert.ok(esTarM && esPrM && Math.abs(Number(esTarM[1]) - Number(esPrM[1])) >= 15, "ES and ES′ must not collide at t=1");

    clickSeg("seg-policy", "trq");
    setSlider("omega", 10);
    setSlider("tOver", 1);
    const esTrqBaseM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES</);
    const esTrqPrM = byId.get("svg-world").innerHTML.match(/y="([^"]+)"[^>]*>ES′ \(TRQ\)</);
    assert.ok(esTrqBaseM && esTrqPrM && Math.abs(Number(esTrqBaseM[1]) - Number(esTrqPrM[1])) >= 15, "ES and ES′ (TRQ) must not collide at tOver=1");

    /* SVG text labels stay inside viewBox at extreme slider bounds */
    const assertSvgTextInBounds = (svgHtml, maxX, maxY, ctx) => {
      for (const m of svgHtml.matchAll(/<text\b[^>]*\bx="([^"]+)"[^>]*\by="([^"]+)"/g)) {
        const x = Number(m[1]), y = Number(m[2]);
        assert.ok(x >= 0 && x <= maxX, `${ctx}: text x=${x} outside [0, ${maxX}]`);
        assert.ok(y >= 0 && y <= maxY, `${ctx}: text y=${y} outside [0, ${maxY}]`);
      }
    };
    clickSeg("seg-policy", "trq");
    setSlider("pw", 60);
    setSlider("omega", 10);
    setSlider("tOver", 40);
    assertSvgTextInBounds(byId.get("svg-world").innerHTML, 520, 410, "small TRQ extreme");
    assertSvgTextInBounds(byId.get("svg-welfare").innerHTML, 520, 270, "welfare extreme TRQ");

    clickSeg("seg-policy", "quota");
    setSlider("q0", 100);
    assertSvgTextInBounds(byId.get("svg-world").innerHTML, 520, 410, "quota q0=100");
    assertSvgTextInBounds(byId.get("svg-welfare").innerHTML, 520, 270, "welfare quota q0=100");

    clickSeg("seg-policy", "tariff");
    clickSeg("seg-size", "large");
    clickSeg("seg-tmode", "adval");
    setSlider("tau", 100);
    assertSvgTextInBounds(byId.get("svg-world").innerHTML, 520, 410, "large adval tau=100");
  });

  it("renders accurate prohibitive autarky wording (no phantom area e) and small-TRQ above-axis label", () => {
    const { byId, segButtons } = bootPage();
    const clickSeg = (segId, val) => byId.get(segId).dispatch("click", { target: segButtons[segId].find(b => b.dataset.v === val) });
    const setSlider = (id, val) => byId.get(id).dispatch("input", { target: { value: String(val) } });

    // Large-country prohibitive tariff, import ban, and prohibitive TRQ
    const cases = [
      () => { clickSeg("seg-policy", "tariff"); clickSeg("seg-size", "large"); clickSeg("seg-tmode", "specific"); setSlider("t", 40); },
      () => { clickSeg("seg-policy", "quota"); clickSeg("seg-size", "large"); setSlider("q0", 0); },
      () => { clickSeg("seg-policy", "trq"); clickSeg("seg-size", "large"); setSlider("omega", 0); setSlider("tOver", 40); }
    ];
    for (const apply of cases) {
      apply();
      const story = byId.get("story").textContent;
      const capW = byId.get("cap-world").innerHTML;
      assert.ok(story.includes("area e vanishes"), `expected autarky area-e wording in story: ${story}`);
      assert.ok(!story.includes("absorb part of the wedge"), `prohibitive story must not claim exporters absorb wedge: ${story}`);
      assert.ok(capW.includes("area e vanishes"), `expected autarky caption in cap-world: ${capW}`);
    }

    // Small-country TRQ above y-axis ceiling (pw=60 + tOver=40 = $100 > $90)
    clickSeg("seg-policy", "trq");
    clickSeg("seg-size", "small");
    setSlider("pw", 60);
    setSlider("omega", 10);
    setSlider("tOver", 40);
    assert.ok(byId.get("svg-world").innerHTML.includes("ES′ (TRQ) = $100 (above axis)"));
  });

  it("renders verified 2026 primary-source benchmarks panel (incl. Part 14 LDC/EU/RMG) and loads statutory tariff scenarios", () => {
    const { byId, makeEl } = bootPage();
    const benchHtml = byId.get("benchmarks-2026").innerHTML;
    const benchSrcHtml = byId.get("benchmarks-source").innerHTML;
    const benchSrc = byId.get("benchmarks-source").textContent;

    assert.ok(!/\bNaN\b|\bundefined\b/.test(benchHtml + " " + benchSrc));
    for (const token of [
      "Proclamation 11012", "150-day", "9903.05.26", "$48,001.91M", "$21,092.14M", "103.2", "132.0",
      "A/RES/81/8", "2029-11-24", "Regulation (EU) 2026/1395", "2032-11-24", "37%", "6%",
      "2026-01-01", "7,379", "SOR/2023-207", "COULD_NOT_CONFIRM",
      "12.5%", "$6.67B", "10.37%", "€15.13B", "19.02%"
    ]) {
      assert.ok(benchHtml.includes(token), `missing verified 2026 benchmark token "${token}"`);
    }
    assert.ok(benchSrc.includes("2026-12-25"), "benchmark source note must state check date");
    for (const urlFragment of ["docs.un.org/en/A/RES/81/8", "eur-lex.europa.eu", "federalregister.gov", "ec.europa.eu/eurostat", "comtradeapi.un.org"]) {
      assert.ok(benchSrcHtml.includes(urlFragment), `missing primary URL fragment "${urlFragment}" in benchmark sources`);
    }

    // Click sec122 (10%), sec301vnm (12.5%), eumfn (12%), and sec301p (20%) scenario buttons
    const host = byId.get("benchmarks-2026");
    host.dispatch("click", { target: makeEl("button", "", { bench: "sec122" }) });
    assert.ok(byId.get("facts").innerHTML.includes("AVE 10%"));
    assert.ok(byId.get("story").textContent.includes("10% ad valorem tariff"));

    host.dispatch("click", { target: makeEl("button", "", { bench: "sec301vnm" }) });
    assert.ok(byId.get("facts").innerHTML.includes("AVE 12.5%"));

    host.dispatch("click", { target: makeEl("button", "", { bench: "eumfn" }) });
    assert.ok(byId.get("facts").innerHTML.includes("AVE 12%"));

    host.dispatch("click", { target: makeEl("button", "", { bench: "sec301p" }) });
    assert.ok(byId.get("facts").innerHTML.includes("AVE 20%"));
    assert.ok(byId.get("story").textContent.includes("20% ad valorem tariff"));
  });
});
