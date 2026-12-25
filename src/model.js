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
  const normState = st => {
    const out = Object.assign({}, DEFAULT);
    if (st && typeof st === "object" && !Array.isArray(st)) {
      for (const k of Object.keys(st)) {
        if (st[k] !== undefined) out[k] = st[k];
      }
    }
    return out;
  };

  /* Verified primary-source trade-policy benchmarks (checked 2026-12-25; incl. Part 14 LDC/RMG pack). */
  const POLICY_BENCHMARKS_2026 = Object.freeze({
    checkedOn: "2026-12-25",
    sec122: Object.freeze({
      proclamation: "Proclamation 11012 (91 FR 9339)",
      frDoc: "2026-03824",
      relatedOrder: "EO 14389 (91 FR 9437) terminated EO 14257 IEEPA reciprocal tariffs",
      ratePct: 10,
      limitDays: 150,
      effectiveDate: "2026-02-24",
      expiredDate: "2026-07-24",
      activeOnCheckedDate: false,
      status: "expired",
      primaryUrl: "https://www.federalregister.gov/documents/2026/02/25/2026-03824/imposing-a-temporary-import-surcharge-to-address-fundamental-international-payments-problems"
    }),
    sec301Handoff: Object.freeze({
      citation: "USTR 91 FR 47318 (2026-15181) & Pres. Memo 91 FR 47717 (2026-15274)",
      frDoc: "2026-15181",
      effectiveDate: "2026-07-24",
      economies: 60,
      rateLowPct: 10,
      rateHighPct: 12.5,
      bangladeshRatePct: 10,
      indiaRatePct: 10,
      cambodiaRatePct: 10,
      indonesiaRatePct: 10,
      vietnamRatePct: 12.5,
      chinaForcedLaborRatePct: 12.5,
      bangladeshPre2025MfnPct: 15,
      bangladeshEstEffectiveStackPct: 25,
      bangladeshVsVietnamSpreadPp: -2.5,
      bangladeshHts: "9903.05.26",
      trqDurationYears: 3,
      trqPartners: Object.freeze(["Bangladesh", "Cambodia", "Indonesia", "Malaysia"]),
      status: "active",
      primaryUrl: "https://www.federalregister.gov/documents/2026/07/28/2026-15181/notice-of-actions-in-section-301-investigations-of-acts-policies-and-practices-of-various-economies"
    }),
    sec301Proposed: Object.freeze({
      citation: "USTR 91 FR 78704 (2026-24548) & 91 FR 83074 (2026-25558)",
      frDocs: Object.freeze({ Bangladesh: "2026-24548", Vietnam: "2026-24545", India: "2026-24550" }),
      economies: 15,
      determinationDates: Object.freeze(["2026-12-03", "2026-12-16"]),
      proposedRateLowPct: 18,
      proposedRateHighPct: 20,
      bangladeshArtCapPct: 19,
      vietnamProposedMaxPct: 35,
      vietnamArtTargetPct: 20,
      indiaProposedMaxPct: 25,
      indiaArtTargetPct: 17,
      netOfExistingSec301: true,
      inForceOnCheckedDate: false,
      commentsDue: "2027-01-05",
      hearingsStart: "2027-01-25",
      status: "proposed",
      primaryUrl: "https://www.federalregister.gov/documents/2026/12/03/2026-24548/notice-of-determination-and-request-for-comments-concerning-proposed-action-in-the-section-301"
    }),
    usBdArt: Object.freeze({
      citation: "USTR Fact Sheet & Final ART Letter (2026-02-09)",
      signedDate: "2026-02-09",
      reciprocalCapPct: 19,
      agCommitmentsUsdBn: 3.5,
      agCommodities: Object.freeze(["wheat", "soybeans", "cotton"]),
      ustr2025BilateralUsdBn: 13.7,
      ustr2025UsImportsUsdBn: 9.5,
      ustr2025UsDeficitUsdBn: 7.1,
      primaryUrl: "https://ustr.gov/about/policy-offices/press-office/fact-sheets/2026/february/fact-sheet-united-states-and-bangladesh-reach-agreement-reciprocal-trade"
    }),
    ldcGraduation: Object.freeze({
      statusAsOfCheckedDate: "Active LDC (Graduation Deferred)",
      ungaResolution: "A/RES/81/8",
      ungaDraftSymbol: "A/81/L.8",
      ungaAdoptionDate: "2026-10-29",
      ecosocDecisionDate: "2026-07-21",
      bgdRequestDate: "2026-02-18",
      priorResolution: "A/RES/76/8",
      originalGraduationDate: "2026-11-24",
      newGraduationDate: "2029-11-24",
      extensionYears: 3,
      nepalNewGraduationDate: "2029-11-24",
      laoPdrGraduatedDate: "2026-11-24",
      activeUnLdcCount: 43,
      cdp2026: Object.freeze({
        report: "E/2026/33",
        gniPerCapitaUsd: 2921,
        gniThresholdUsd: 1346,
        gniMarginPct: 117.01,
        haiScore: 79.4,
        haiThreshold: 66.0,
        haiMarginPts: 13.4,
        eviScore: 23.7,
        eviThresholdMax: 32.0,
        eviBufferBelowMaxPts: 8.3
      }),
      wtoMc14: Object.freeze({
        location: "Yaounde",
        dates: "2026-03-26 to 2026-03-30",
        postGradPackageAdopted: false,
        proposalDoc: "WT/MIN(26)/W/7",
        standingMc13ExtensionYears: 3,
        standingMc13Doc: "WT/MIN(24)/34",
        primaryUrl: "https://www.wto.org/english/thewto_e/minist_e/mc14_e/mc14_e.htm"
      }),
      tripsWaiver: Object.freeze({
        pharmaLdcCeilingDate: "2033-01-01",
        generalArt66_1LdcCeilingDate: "2034-07-01",
        priorBangladeshExpiryDate: "2026-11-24",
        bangladeshEffectiveExpiryDate: "2029-11-24",
        extraYearsViaDeferral: 3,
        primaryUrl: "https://www.wto.org/english/tratop_e/trips_e/ldc_e.htm"
      }),
      primaryUrl: "https://www.un.org/ldcportal/en/content/bangladesh-graduation-status",
      resolutionUrl: "https://docs.un.org/en/A/RES/81/8",
      cdpUrl: "https://policy.desa.un.org/sites/default/files/2026-06/bangladesh-cdp-crisis-assessment.pdf"
    }),
    preferenceRegimes: Object.freeze({
      eu: Object.freeze({
        regulationId: "Regulation (EU) 2026/1395",
        adoptedDate: "2026-06-17",
        effectiveDate: "2027-01-01",
        endDate: "2036-12-31",
        ebaTransitionArticle: "Article 17(2)",
        ebaTransitionYears: 3,
        priorEbaExpiryDate: "2029-11-24",
        ebaProjectedExpiryDate: "2032-11-24",
        ebaApparelDutyPct: 0,
        ebaApparelRoo: "Single-stage transformation",
        gspPlusImportShare7_4CapAbolished: true,
        gspPlusDiversificationThresholdPct: 75,
        safeguardArticle: "Article 33 & Annex IV point 3",
        safeguardGspShareThresholdPct: 37,
        priorSafeguardThresholdPct: 47.2,
        safeguardExtraEuDeMinimisPct: 6,
        safeguardAppliesToStandardAndGspPlus: true,
        safeguardExemptsEba: true,
        mfnAvgApparelTariffPct: 12,
        primaryUrl: "https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202601395"
      }),
      uk: Object.freeze({
        scheme: "DCTS",
        comprehensiveTransitionYears: 3,
        comprehensiveProjectedExpiryDate: "2032-11-24",
        postTransitionTier: "Enhanced Preferences",
        enhancedApparelDutyPct: 0,
        rooLiberalizationEffectiveDate: "2026-01-01",
        doubleStageRemoved: true,
        singleStageParityWithLdc: true,
        asiaCumulationCountries: 18,
        vietnamOneWayCumulation: true,
        primaryUrl: "https://www.gov.uk/guidance/preference-tiers-under-the-developing-countries-trading-scheme",
        rooUrl: "https://www.gov.uk/government/publications/rules-of-origin-under-the-developing-countries-trading-scheme-dcts-are-improving/rules-of-origin-under-the-developing-countries-trading-scheme-dcts-are-improving-july-2025"
      }),
      japan: Object.freeze({
        gspTransitionYears: 3,
        wtoNotification: "WT/COMTD/N/2/Add.20",
        gspDfqfCoveragePct: 97.9,
        gspProjectedExpiryDate: "2032-11-24",
        epaSignedDate: "2026-02-06",
        epaDutyFreeLines: 7379,
        epaDutyFreeSharePct: 97,
        primaryUrl: "https://www.customs.go.jp/english/c-answer_e/imtsukan/1503_e.htm"
      }),
      canada: Object.freeze({
        regulation: "SOR/2023-207",
        renewalExpiryDate: "2034-12-31",
        intendedTransitionYears: 3,
        statutoryAutomatic: false,
        singleStageApparelRooEffectiveDate: "2025-01-01",
        dfqfCoveragePct: 98.5,
        projectedLdctExpiryDate: "2032-11-24",
        primaryUrl: "https://gazette.gc.ca/rp-pr/p2/2023/2023-10-25/html/sor-dors207-eng.html"
      }),
      australia: Object.freeze({
        activeLdcDfqfVerified: true,
        codifiedPostGradTransitionYears: null,
        status: "COULD_NOT_CONFIRM",
        primaryUrl: "https://www.abf.gov.au/importing-exporting-and-manufacturing/tariff-classification/current-tariff/schedule-1"
      })
    }),
    rmgDemand2026Ytd: Object.freeze({
      period: "2026-01 to 2026-10",
      us: Object.freeze({
        basis: "HS 61-62 Customs/FOB USD (U.S. Census / UN Comtrade; Oct 2026 release 2026-12-08)",
        totalFobUsdBn: 64.3568,
        totalPriorFobUsdBn: 67.2513,
        totalYoYPct: -4.3,
        bgdFobUsdBn: 6.6709,
        bgdPriorFobUsdBn: 6.7946,
        bgdYoYPct: -1.82,
        bgdSharePct: 10.37,
        bgdPriorSharePct: 10.1,
        bgdOctFobUsdMn: 768.41,
        bgdOctYoYPct: 21.45,
        bgdRank: 3,
        otexaMfaTotalUsdBn: 63.61,
        otexaMfaBgdUsdBn: 6.92,
        otexaMfaBgdYoYPct: -2.29,
        otexaMfaBgdSharePct: 10.88,
        peers: Object.freeze({
          VNM: Object.freeze({ fobUsdBn: 14.0567, yoyPct: 0.77, sharePct: 21.84 }),
          CHN: Object.freeze({ fobUsdBn: 8.2685, yoyPct: -16.56, sharePct: 12.85 }),
          BGD: Object.freeze({ fobUsdBn: 6.6709, yoyPct: -1.82, sharePct: 10.37 }),
          KHM: Object.freeze({ fobUsdBn: 4.3369, yoyPct: 5.88, sharePct: 6.74 }),
          IDN: Object.freeze({ fobUsdBn: 4.1674, yoyPct: 4.28, sharePct: 6.48 }),
          IND: Object.freeze({ fobUsdBn: 3.4099, yoyPct: -22.97, sharePct: 5.3 })
        }),
        primaryUrl: "https://comtradeapi.un.org/public/v1/preview/C/M/HS?reporterCode=842&period=202610&partnerCode=0,50,704,156,699,360,116&cmdCode=61,62&flowCode=M&partner2Code=0&customsCode=C00&motCode=0"
      }),
      eu27: Object.freeze({
        basis: "HS 61-62 Extra-EU27 EUR (Eurostat Comext DS-045409; updated 2026-12-16)",
        eurostatUpdated: "2026-12-16",
        totalEurBn: 79.5408,
        totalPriorEurBn: 82.3192,
        totalYoYPct: -3.38,
        bgdEurBn: 15.131,
        bgdPriorEurBn: 16.6741,
        bgdHs61KnitEurBn: 9.0795,
        bgdHs62WovenEurBn: 6.0515,
        bgdYoYPct: -9.25,
        bgdSharePct: 19.02,
        bgdPriorSharePct: 20.26,
        bgdShareDeltaBps: -124,
        bgdRank: 2,
        peers: Object.freeze({
          CN: Object.freeze({ eurBn: 27.4205, yoyPct: -1.11, sharePct: 34.47 }),
          BD: Object.freeze({ eurBn: 15.131, yoyPct: -9.25, sharePct: 19.02 }),
          TR: Object.freeze({ eurBn: 6.5547, yoyPct: -7.46, sharePct: 8.24 }),
          VN: Object.freeze({ eurBn: 3.9191, yoyPct: 4.94, sharePct: 4.93 }),
          KH: Object.freeze({ eurBn: 3.8437, yoyPct: 0.78, sharePct: 4.83 }),
          IN: Object.freeze({ eurBn: 3.6279, yoyPct: -9.61, sharePct: 4.56 })
        }),
        primaryUrl: "https://ec.europa.eu/eurostat/api/comext/dissemination/statistics/1.0/data/DS-045409?format=JSON&freq=M&reporter=EU27_2020&flow=1&indicators=VALUE_IN_EUROS&product=61&product=62&partner=EXT_EU27_2020&partner=BD&partner=CN&partner=TR&partner=IN&partner=VN&partner=KH&sinceTimePeriod=2025-01"
      })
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
      wbCottonYoYPct: 19.88,
      wbReleaseDate: "2026-12-02",
      eiaBrent2026AvgUsdBbl: 96.44,
      drewryWciFeuUsd: 4609,
      hormuzDecTransitDropPct: -96.26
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
    if (!Number.isFinite(span)) return [0];
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => span / s <= count) || 10 * mag;
    if (!Number.isFinite(step) || step <= 0) return [cleanZero(+lo.toFixed(10))];
    const eps = step * 1e-9;
    const out = [];
    for (let v = Math.ceil((lo - eps) / step) * step; v <= hi + eps && out.length < 256; v += step) {
      out.push(cleanZero(+v.toFixed(10)));
    }
    return out.length ? out : [cleanZero(+lo.toFixed(10))];
  }

  /**
   * Computes statutory additive vs. compounded ad valorem tariff stacks with strict input validation.
   * Supports optional net-of-existing-surcharge caps (e.g., Dec 3, 2026 USTR Section 301 proposals).
   */
  function computeTariffStack(baseMfnPct, additionalRatesPct = [], opts = null) {
    if (!Number.isFinite(baseMfnPct) || baseMfnPct < 0) return null;
    const extras = Array.isArray(additionalRatesPct) ? additionalRatesPct : [additionalRatesPct];
    let extraSum = 0;
    let factor = 1 + baseMfnPct / 100;
    for (const r of extras) {
      if (!Number.isFinite(r) || r < 0) return null;
      extraSum += r;
      factor *= (1 + r / 100);
    }
    const additivePct = cleanZero(baseMfnPct + extraSum);
    const compoundedPct = cleanZero((factor - 1) * 100);
    if (!Number.isFinite(additivePct) || !Number.isFinite(compoundedPct)) return null;
    const result = {
      baseMfnPct: cleanZero(baseMfnPct),
      additionalSumPct: cleanZero(extraSum),
      additivePct,
      compoundedPct,
      compoundSpreadPct: cleanZero(compoundedPct - additivePct)
    };
    if (opts && opts.netCapPct !== undefined && opts.netCapPct !== null) {
      if (!Number.isFinite(opts.netCapPct) || opts.netCapPct < 0) return null;
      const netIncrementalPct = cleanZero(Math.max(0, opts.netCapPct - extraSum));
      const cappedAdditivePct = cleanZero(baseMfnPct + extraSum + netIncrementalPct);
      const cappedCompoundedPct = cleanZero((factor * (1 + netIncrementalPct / 100) - 1) * 100);
      if (!Number.isFinite(cappedAdditivePct) || !Number.isFinite(cappedCompoundedPct)) return null;
      result.netCapPct = cleanZero(opts.netCapPct);
      result.netIncrementalPct = netIncrementalPct;
      result.cappedAdditivePct = cappedAdditivePct;
      result.cappedCompoundedPct = cappedCompoundedPct;
    }
    return result;
  }

  /**
   * Evaluates EU Regulation (EU) 2026/1395 Art. 33 & Annex IV pt. 3 automatic textile/apparel safeguard.
   * Strips Standard GSP and GSP+ when imports exceed 37% of GSP-beneficiary EU imports AND 6% of extra-EU imports;
   * EBA is exempt through the 3-year post-graduation transition (~2032-11-24 for Bangladesh under A/RES/81/8).
   */
  function evaluateEuSafeguard2026(gspSharePct, extraEuSharePct, regime = "GSP+") {
    if (!Number.isFinite(gspSharePct) || !Number.isFinite(extraEuSharePct)) return null;
    if (gspSharePct < 0 || gspSharePct > 100 || extraEuSharePct < 0 || extraEuSharePct > 100) return null;
    const eu = POLICY_BENCHMARKS_2026.preferenceRegimes.eu;
    const normRegime = String(regime);
    if (normRegime === "EBA") {
      return {
        regime: "EBA",
        exempt: true,
        safeguardTriggered: false,
        effectiveApparelDutyPct: eu.ebaApparelDutyPct,
        roo: eu.ebaApparelRoo,
        thresholds: { gspSharePct: eu.safeguardGspShareThresholdPct, extraEuSharePct: eu.safeguardExtraEuDeMinimisPct }
      };
    }
    if (normRegime !== "GSP+" && normRegime !== "Standard GSP") return null;
    const triggered = gspSharePct > eu.safeguardGspShareThresholdPct && extraEuSharePct > eu.safeguardExtraEuDeMinimisPct;
    return {
      regime: normRegime,
      exempt: false,
      safeguardTriggered: triggered,
      effectiveApparelDutyPct: triggered ? eu.mfnAvgApparelTariffPct : (normRegime === "GSP+" ? 0 : null),
      roo: "Double-stage transformation",
      thresholds: { gspSharePct: eu.safeguardGspShareThresholdPct, extraEuSharePct: eu.safeguardExtraEuDeMinimisPct }
    };
  }

  /* Home import demand Qm = 140 - 2P (from Qd = 160 - 1.5P, Qs = 20 + 0.5P); foreign excess supply Qx = k + 2P. */
  function solvePractice(k, t) {
    const kNum = Number.isFinite(k) ? k : -60;
    const Q0 = Math.min(IMP.ED(0), pos(70 + kNum / 2));
    const P0 = IMP.invED(Q0);
    const tEff = pos(t);
    let Q1, Pf, Pd;
    if (Q0 <= 1e-9) {
      Q1 = 0;
      Pf = P0;
      Pd = P0;
    } else if (140 - kNum - 2 * tEff < 0) {
      // Foreign excess supply exceeds import demand even at Pf = 0; enforce zero world-price floor & exact wedge.
      Pf = 0;
      Pd = Math.min(tEff, IMP.pAutarky);
      Q1 = pos(IMP.ED(Pd));
    } else {
      Q1 = pos(70 + kNum / 2 - tEff);
      Pf = pos(-kNum / 2 + Q1 / 2);
      Pd = IMP.invED(Q1);
    }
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
    computeTariffStack, evaluateEuSafeguard2026,
    fmt, usd, signed, instrument, niceTicks,
    solvePractice, PR_VARIANTS, parseNum,
    computeSoyMetrics
  };
});
