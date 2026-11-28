/*
 * বাংলা বানান যাচাই — নিয়মের engine (ষত্ব ও ণত্ব বিধান)
 *
 * ধাপগুলো:
 *   ১. লেখাকে Unicode NFC-তে আনা, যাতে একই অক্ষর সবসময় একইভাবে থাকে
 *   ২. শব্দে ভাগ করা (tokenize)
 *   ৩. ব্যতিক্রম কিনা দেখা (বিদেশি, তদ্ভব, সমাস, ব্যক্তিগত অভিধান)
 *   ৪. প্রচলিত ভুল বানানের তালিকায় আছে কিনা দেখা
 *   ৫. ষত্ব বিধান (S1, S2, S3) → ভুল স-কে ষ করা
 *   ৬. ণত্ব বিধান (N1, N2) → ভুল ন-কে ণ করা
 *
 * ব্রাউজারে window.BanglaSpell হিসেবে, আর Node-এ require() দিয়ে ব্যবহার করা যায়।
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let veto = [];
    let foreign = null;
    try { veto = require('./veto-data.js'); } catch (e) { /* veto তালিকা না থাকলেও চলবে */ }
    try { foreign = require('./foreign-model.js'); } catch (e) { /* মডেল না থাকলেও চলবে */ }
    module.exports = factory(require('./data.js'), veto, foreign);
  } else {
    root.BanglaSpell = factory(root.BanglaSpellData, root.BanglaSpellVeto || [], root.BanglaForeignModel || null);
  }
})(typeof self !== 'undefined' ? self : this, function (DATA, VETO, FOREIGN) {
  'use strict';

  const nfc = (s) => s.normalize('NFC');

  // ---- অক্ষর ----
  const HASANTA = '্'; // ্
  const RI = 'ঋ';      // ঋ
  const RI_KAR = 'ৃ';  // ৃ
  const RA = 'র';      // র
  const SSA = 'ষ';     // ষ (মূর্ধন্য)
  const SA = 'স';      // স (দন্ত্য)
  const NNA = 'ণ';     // ণ (মূর্ধন্য)
  const NA = 'ন';      // ন (দন্ত্য)
  const TTA = 'ট';     // ট
  const TTHA = 'ঠ';    // ঠ

  const VOWEL_SIGNS = 'ািীুূৃৄেৈোৌৗ'; // া ি ী ু ূ ৃ ৄ ে ৈ ো ৌ ৗ
  const INDEPENDENT_VOWELS = 'অআইঈউঊঋঌএঐওঔ'; // অ-ঔ
  const KA_VARGA = 'কখগঘঙ'; // ক খ গ ঘ ঙ
  const PA_VARGA = 'পফবভম'; // প ফ ব ভ ম
  const NATVA_OTHERS = 'যয়়হং' + HASANTA; // য য় ় হ ং ্

  // ণত্ব: ট্রিগার আর ন-এর মাঝে শুধু এগুলো থাকলে ন → ণ হয়
  const NATVA_ALLOWED = new Set((VOWEL_SIGNS + INDEPENDENT_VOWELS + KA_VARGA + PA_VARGA + NATVA_OTHERS).split(''));
  const NATVA_TRIGGERS = new Set([RI, RI_KAR, RA, SSA]);
  // ত-বর্গ বা ট-বর্গের সাথে যুক্ত ন বদলায় না (গ্রন্থ, রন্ধন, প্রিন্ট)
  const KEEPS_NA_WHEN_JOINED = new Set('তথদধনটঠডঢ'.split('')); // ত থ দ ধ ন ট ঠ ড ঢ

  // বাংলা বর্ণ ও চিহ্নের ক্রম। বাংলা অঙ্ক (০-৯) আর মুদ্রা/ভগ্নাংশ চিহ্ন (৳, ৷ ইত্যাদি) বাদ,
  // কারণ অনেকে দাঁড়ি (।)-র বদলে ভুল করে "৷" লেখেন
  const WORD_RE = /[ঀ-ৣৰৱৼ৾‌‍]+/g;

  // ---- নিয়মের বর্ণনা ----
  const RULES = {
    S1: {
      id: 'S1', severity: 'error',
      title: 'ষত্ব বিধান: ঋ বা ঋ-কারের পরে ষ',
      explanation: 'ঋ বা ঋ-কারের (ৃ) ঠিক পরে দন্ত্য-স নয়, মূর্ধন্য-ষ হয়। যেমন: কৃষক, দৃষ্টি, ঋষি, বৃষ্টি।'
    },
    S2: {
      id: 'S2', severity: 'error',
      title: 'ষত্ব বিধান: রেফের (র্) পরে ষ',
      explanation: 'রেফের ঠিক পরে দন্ত্য-স নয়, মূর্ধন্য-ষ হয়। যেমন: বর্ষা, হর্ষ, শীর্ষ, মহাকর্ষ।'
    },
    S3: {
      id: 'S3', severity: 'error',
      title: 'ষত্ব বিধান: র-ফলার পরে ষ্ট / ষ্ঠ',
      explanation: 'র-ফলার পরে ট বা ঠ যুক্ত হলে মূর্ধন্য-ষ হয়। যেমন: ভ্রষ্ট, স্রষ্টা, দ্রষ্টব্য।'
    },
    N1: {
      id: 'N1', severity: 'error',
      title: 'ণত্ব বিধান: ঋ, র, ষ-এর ঠিক পরে ণ',
      explanation: 'ঋ, ঋ-কার, র বা ষ-এর ঠিক পরে দন্ত্য-ন নয়, মূর্ধন্য-ণ হয়। যেমন: ঋণ, তৃণ, বর্ণ, কারণ, ভাষণ, কৃষ্ণ।'
    },
    N2: {
      id: 'N2', severity: 'warning',
      title: 'ণত্ব বিধান: মাঝে স্বর, ক-বর্গ, প-বর্গ, য, য়, হ বা ং থাকলে',
      explanation: 'ঋ, র বা ষ আর ন-এর মাঝে শুধু স্বরবর্ণ, ক-বর্গ, প-বর্গ, য, য়, হ বা ং থাকলেও ণ হয়। ' +
        'যেমন: প্রমাণ, শ্রবণ, গ্রহণ, রামায়ণ। নিয়মটা শুধু তৎসম (সংস্কৃত থেকে আসা) শব্দে খাটে, ' +
        'তাই এটাকে “সম্ভাব্য ভুল” হিসেবে দেখানো হয়।'
    },
    D: {
      id: 'D', severity: 'error',
      title: 'প্রচলিত ভুল বানান',
      explanation: 'এই শব্দের প্রমিত বানান আলাদা (বাংলা একাডেমির প্রমিত বানান অনুযায়ী)।'
    }
  };

  // সব অংশ চালু; মূল্যায়নের সময় একটা একটা বন্ধ করে দেখা হয় প্রতিটার অবদান কত (ablation)
  const DEFAULT_OPTIONS = Object.freeze({
    exceptions: true,      // ব্যতিক্রমের তালিকা আর ব্যক্তিগত অভিধান
    dictionary: true,      // প্রচলিত ভুল বানানের তালিকা
    indirectNatva: true,   // N2: মাঝে বর্ণ থাকলেও ণ
    joinedNaFilter: true,  // ত-বর্গ/ট-বর্গের সাথে যুক্ত ন বাদ
    compoundFilter: true,  // সমাসের সীমানা (দুর্নীতি, পরিবহন, গৃহহীন)
    verbFilter: true,      // ক্রিয়াপদের শেষাংশ (করবেন, পারিনি, রাখুন)
    veto: true,            // অভিধানে সঠিক বলে থাকা শব্দে দাগ না দেওয়া (hybrid)
    foreignFilter: true    // দেখতে বিদেশি শব্দ/নামের মতো হলে দাগ না দেওয়া (character n-gram মডেল)
  });

  // ---- ডেটা প্রস্তুত (সব NFC-তে) ----
  const exceptions = new Set(DATA.exceptions.map(nfc));
  const misspellings = new Map(Object.entries(DATA.misspellings).map(([k, v]) => [nfc(k), nfc(v)]));
  const suffixes = DATA.suffixes.map(nfc).sort((a, b) => b.length - a.length);
  const freeMorphemes = DATA.freeMorphemes.map(nfc);
  const verbEndings = DATA.verbEndings.map(nfc).sort((a, b) => b.length - a.length);
  const veto = new Set((VETO || []).map(nfc));
  // সমাসের শেষ অংশ হিসেবে মেলানোর মতো ব্যতিক্রম (খুব ছোট বা ঝুঁকিপূর্ণগুলো বাদ)
  const compoundHeads = [...exceptions].filter((e) => Array.from(e).length >= 3 && !DATA.noCompoundMatch.map(nfc).includes(e));

  // শব্দ আর বিভক্তি বাদ দেওয়া মূল রূপগুলো
  function stems(word) {
    const out = [word];
    for (const s of suffixes) {
      if (word.length > s.length + 1 && word.endsWith(s)) out.push(word.slice(0, -s.length));
    }
    return out;
  }

  const compoundHeadSet = new Set(compoundHeads);

  // শব্দটা কোনো ব্যতিক্রম দিয়ে শুরু হয় (দৈর্ঘ্য ≥ ৪) বা শেষ হয় (দৈর্ঘ্য ≥ ৩) কিনা — set-lookup, তাই দ্রুত
  function hasCompoundHead(w, minLen, fromStart) {
    for (let len = minLen; len < w.length; len++) {
      if (compoundHeadSet.has(fromStart ? w.slice(0, len) : w.slice(w.length - len))) return true;
    }
    return false;
  }

  function isException(word, personal) {
    if (hasCompoundHead(word, 4, true)) return true;                   // করোনা+কালে, মার্কিন+িদের
    return stems(word).some((w) =>
      exceptions.has(w) ||
      (personal && personal.has(w)) ||
      hasCompoundHead(w, 3, false));                                   // এ+ধরন+ের, মহা+রানি
  }

  function isVetoed(word) {
    return stems(word).some((w) => veto.has(w));
  }

  // বিদেশি শব্দ / নাম হওয়ার সম্ভাবনা (০–১), character 1–n-gram logistic regression
  function foreignScore(word) {
    if (!FOREIGN) return 0;
    const chars = Array.from('^' + word + '$');
    const seen = new Set();
    let z = FOREIGN.bias;
    for (let n = 1; n <= FOREIGN.nmax; n++) {
      for (let i = 0; i + n <= chars.length; i++) {
        const g = chars.slice(i, i + n).join('');
        if (seen.has(g)) continue;
        seen.add(g);
        z += FOREIGN.weights[g] || 0;
      }
    }
    return 1 / (1 + Math.exp(-z));
  }

  function knownMisspelling(word) {
    if (misspellings.has(word)) return misspellings.get(word);
    for (const s of suffixes) {
      if (word.length > s.length && word.endsWith(s)) {
        const stem = word.slice(0, -s.length);
        if (misspellings.has(stem)) return misspellings.get(stem) + s;
      }
    }
    return null;
  }

  // ---- ষত্ব বিধান: কোন স-গুলো ষ হওয়া উচিত ----
  function shatvaIssues(chars) {
    const found = [];
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] !== SA) continue;
      const p1 = chars[i - 1];
      const p2 = chars[i - 2];
      if (p1 === RI_KAR || p1 === RI) {
        found.push({ index: i, rule: 'S1' });                       // কৃসক → কৃষক
      } else if (p1 === HASANTA && p2 === RA) {
        found.push({ index: i, rule: 'S2' });                       // বর্সা → বর্ষা
      } else if (p1 === RA && p2 === HASANTA && chars[i + 1] === HASANTA &&
                 (chars[i + 2] === TTA || chars[i + 2] === TTHA)) {
        found.push({ index: i, rule: 'S3' });                       // ভ্রস্ট → ভ্রষ্ট
      }
    }
    return found;
  }

  // ট্রিগার (k) আর ন (j)-এর মাঝে সমাসের সীমানা আছে কিনা: এমন একটা স্বাধীন শব্দ (বহন, হীন, নীতি…)
  // যেটা ট্রিগারের পরে শুরু হয় আর ন-কে ধারণ করে। সমাসে ণত্ব বিধান সীমানা পার হয় না।
  function crossesMorphemeBoundary(word, k, j) {
    for (const m of freeMorphemes) {
      const from = Math.max(k + 1, j - m.length + 1, 2);
      for (let p = from; p <= j; p++) {
        if (word.startsWith(m, p)) return true;
      }
    }
    return false;
  }

  // ক্রিয়াপদের শেষাংশের ন কখনো ণ হয় না। শুধু সাধারণ র (র-ফলা নয়) থেকে আসা ক্ষেত্রে খাটে,
  // যাতে শ্রেনি → শ্রেণি-র মতো আসল ভুল বাদ না পড়ে।
  function isVerbEnding(chars, word, k, j) {
    if (chars[k] !== RA || chars[k - 1] === HASANTA) return false;
    const ending = verbEndings.find((e) => word.endsWith(e));
    if (ending && j >= chars.length - ending.length) return true;
    // আদেশবাচক "-ুন" (রাখুন, দিন): আগের বর্ণ র হলে নয় (তরুন → তরুণ ধরতে হবে)
    const n = chars.length;
    return j === n - 1 && chars[n - 2] === 'ু' && chars[n - 3] !== RA;
  }

  // ---- ণত্ব বিধান: কোন ন-গুলো ণ হওয়া উচিত ----
  function natvaIssues(chars, opts) {
    const o = opts || DEFAULT_OPTIONS;
    const word = chars.join('');
    const found = [];
    for (let j = 0; j < chars.length; j++) {
      if (chars[j] !== NA) continue;
      if (o.joinedNaFilter && chars[j + 1] === HASANTA && KEEPS_NA_WHEN_JOINED.has(chars[j + 2])) continue;

      // পেছনে হেঁটে ট্রিগার (ঋ, ৃ, র, ষ) খোঁজা; অনুমোদিত নয় এমন অক্ষর পেলে থামা
      let k = j - 1;
      while (k >= 0 && !NATVA_TRIGGERS.has(chars[k]) && NATVA_ALLOWED.has(chars[k])) k--;
      if (k < 0 || !NATVA_TRIGGERS.has(chars[k])) continue;

      const direct = k === j - 1 || (k === j - 2 && chars[j - 1] === HASANTA);
      if (!direct && !o.indirectNatva) continue;
      if (o.compoundFilter && crossesMorphemeBoundary(word, k, j)) continue;  // দুর্নীতি, পরিবহন
      if (o.verbFilter && !direct && isVerbEnding(chars, word, k, j)) continue; // করবেন, পারিনি
      found.push({ index: j, rule: direct ? 'N1' : 'N2' });
    }
    return found;
  }

  function ruleInfo(id) {
    return { ...RULES[id] };
  }

  /**
   * একটা শব্দ যাচাই।
   * opts দিয়ে কোনো অংশ বন্ধ করা যায় (মূল্যায়নের ablation-এর জন্য); সাধারণ ব্যবহারে লাগে না।
   * @returns {null | {word, suggestion, severity, rules}}  ভুল না থাকলে null
   */
  function checkWord(raw, personal, opts) {
    const o = opts ? { ...DEFAULT_OPTIONS, ...opts } : DEFAULT_OPTIONS;
    const word = nfc(raw);
    if (o.exceptions && isException(word, personal)) return null;

    const dictionaryFix = o.dictionary ? knownMisspelling(word) : null;
    if (dictionaryFix) {
      return { word, suggestion: dictionaryFix, severity: 'error', rules: [ruleInfo('D')] };
    }

    const chars = Array.from(word);
    const shatva = shatvaIssues(chars);
    shatva.forEach((f) => { chars[f.index] = SSA; });
    const natva = natvaIssues(chars, o);
    natva.forEach((f) => { chars[f.index] = NNA; });

    const all = shatva.concat(natva);
    if (all.length === 0) return null;
    if (o.veto && isVetoed(word)) return null;   // অভিধান বলছে শব্দটা সঠিক
    if (o.foreignFilter && FOREIGN && foreignScore(word) >= FOREIGN.threshold) return null; // দেখতে বিদেশি/নাম

    const ids = [...new Set(all.map((f) => f.rule))];
    const severity = ids.some((id) => RULES[id].severity === 'error') ? 'error' : 'warning';
    return { word, suggestion: chars.join(''), severity, rules: ids.map(ruleInfo) };
  }

  /**
   * পুরো লেখা যাচাই।
   * @returns {{text, words, issues: Array<{word, suggestion, severity, rules, start, end}>}}
   */
  function checkText(text, personal, opts) {
    const normalized = nfc(text || '');
    const issues = [];
    let words = 0;
    for (const m of normalized.matchAll(WORD_RE)) {
      words++;
      const result = checkWord(m[0], personal, opts);
      if (result) issues.push({ ...result, start: m.index, end: m.index + m[0].length });
    }
    return { text: normalized, words, issues };
  }

  /** নিশ্চিত ভুলগুলো (চাইলে সম্ভাব্যগুলোও) ঠিক করে নতুন লেখা ফেরত দেয়। */
  function fixText(text, options) {
    const opts = options || {};
    const { text: normalized, issues } = checkText(text, opts.personal);
    let out = '';
    let last = 0;
    for (const issue of issues) {
      if (issue.severity === 'warning' && !opts.includeWarnings) continue;
      out += normalized.slice(last, issue.start) + issue.suggestion;
      last = issue.end;
    }
    return out + normalized.slice(last);
  }

  function tokenize(text) {
    return Array.from(nfc(text || '').matchAll(WORD_RE), (m) => m[0]);
  }

  return {
    checkText, checkWord, fixText, tokenize, RULES, DEFAULT_OPTIONS, sample: DATA.sample,
    // মূল্যায়ন আর automaton-এর সাথে তুলনার জন্য ভেতরের function
    internals: { shatvaIssues, natvaIssues, nfc, foreignScore }
  };
});
