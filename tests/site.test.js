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

  it("satisfies partner <= World bounds and monthly-to-annual reconciliation", () => {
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
    const sum17 = idx17.reduce((s, i) => s + MO.World[i], 0);
    const gap = 1 - sum17 / A.World[A.years.indexOf(2017)];
    assert.ok(Math.abs(gap - soy.gap2017) < 1e-3, `2017 gap ${gap} vs declared ${soy.gap2017}`);
  });

  it("produces verified headline empirical metrics", () => {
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
  });
});

describe("End-to-end UI rendering in DOM sandbox", () => {
  function bootPage() {
    const byId = new Map();
    const makeEl = (tag, id = "", attrs = {}) => {
      const listeners = {};
      const el = {
        tagName: tag.toUpperCase(),
        id,
        dataset: { ...attrs },
        hidden: false,
        value: "",
        style: {},
        innerHTML: "",
        textContent: "",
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
    return { byId, ledgerTbody, segButtons, presetEls };
  }

  it("renders all sections, presets, and edge states with zero NaN/undefined/formula leaks", () => {
    const { byId, ledgerTbody, segButtons, presetEls } = bootPage();

    /* Initial boot populates every section */
    assert.ok(byId.get("svg-home").innerHTML.includes("<polygon"));
    assert.ok(byId.get("svg-world").innerHTML.includes("<polyline"));
    assert.ok(byId.get("svg-welfare").innerHTML.includes("<polyline"));
    assert.ok(byId.get("kpis").innerHTML.includes("57%"));
    assert.ok(byId.get("prob-list").innerHTML.includes("Tariff, large country"));
    assert.ok(byId.get("pit-list").innerHTML.includes("30 in-quota units"));
    assert.ok(byId.get("quiz-list").innerHTML.includes("1."));
    assert.ok(byId.get("pr-stages").innerHTML.includes("Stage 4"));

    const checkClean = label => {
      for (const id of ["svg-home", "svg-world", "svg-welfare", "facts", "story", "wc-note", "verdict"]) {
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

    /* Regression: large country quota with foreign licence holders must NOT say "price taker" */
    clickSeg("seg-policy", "quota");
    clickSeg("seg-size", "large");
    clickSeg("seg-rent", "foreign");
    checkClean("large quota foreign rent");
    assert.ok(!/price taker/i.test(byId.get("wc-note").textContent), `large country wrongly called price taker: ${byId.get("wc-note").textContent}`);

    /* Regression: switching back to tariff after foreign rent must NOT show "+ rent" in Foreign exporters row */
    clickSeg("seg-policy", "tariff");
    checkClean("large tariff after foreign rent");
    assert.ok(!/\+ rent/.test(ledgerTbody.innerHTML), `tariff ledger leaked '+ rent': ${ledgerTbody.innerHTML}`);

    /* Regression: TRQ with foreign rent displays accurate formula (not -(b+c+d)) */
    clickSeg("seg-policy", "trq");
    clickSeg("seg-size", "small");
    setSlider("pw", 30);
    setSlider("omega", 30);
    setSlider("tOver", 15);
    clickSeg("seg-rent", "foreign");
    checkClean("small TRQ foreign rent");
    assert.ok(ledgerTbody.innerHTML.includes("−(b+d) − rent"), `expected TRQ foreign-rent formula, got: ${ledgerTbody.innerHTML}`);

    /* Regression: TRQ prohibitive (Omega=0, tOver=40, pw=50) renders cleanly with prohibitive chip */
    setSlider("pw", 50);
    setSlider("omega", 0);
    setSlider("tOver", 40);
    checkClean("TRQ prohibitive");
    assert.ok(byId.get("facts").innerHTML.includes("prohibitive TRQ"));
    assert.ok(byId.get("facts").innerHTML.includes("Pd $70"));

    /* Regression: SVG text labels stay inside viewBox at extreme slider bounds */
    const assertSvgTextInBounds = (svgHtml, maxX, maxY, ctx) => {
      for (const m of svgHtml.matchAll(/<text\b[^>]*\bx="([^"]+)"[^>]*\by="([^"]+)"/g)) {
        const x = Number(m[1]), y = Number(m[2]);
        assert.ok(x >= 0 && x <= maxX, `${ctx}: text x=${x} outside [0, ${maxX}]`);
        assert.ok(y >= 0 && y <= maxY, `${ctx}: text y=${y} outside [0, ${maxY}]`);
      }
    };
    setSlider("pw", 60);
    setSlider("omega", 10);
    setSlider("tOver", 40);
    assertSvgTextInBounds(byId.get("svg-world").innerHTML, 520, 410, "small TRQ extreme");
    assertSvgTextInBounds(byId.get("svg-welfare").innerHTML, 520, 270, "welfare extreme TRQ");

    clickSeg("seg-policy", "quota");
    setSlider("q0", 100);
    assertSvgTextInBounds(byId.get("svg-world").innerHTML, 520, 410, "quota q0=100");
    assertSvgTextInBounds(byId.get("svg-welfare").innerHTML, 520, 270, "welfare quota q0=100");
  });
});
