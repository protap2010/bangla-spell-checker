/*
 * হাতে যাচাই করা (annotated) নমুনা থেকে precision হিসাব।
 *   node scripts/precision.js
 *
 * নমুনা নেওয়া হয়েছে পদ্ধতি D-র দাগ থেকে: সবচেয়ে বেশি আসা ১০০টা শব্দরূপ (শীর্ষ স্তর, পুরোটা দেখা)
 * + বাকিদের থেকে random ১০০টা (বাকি স্তর)। পদ্ধতি F (D + বিদেশি শব্দের filter) D-র উপসেট,
 * তাই একই নমুনা থেকে F-এর precision-ও অনুমান করা যায়: প্রতি স্তরে শুধু F যেগুলো রাখে সেগুলো ধরে।
 *
 * ইনপুট: results/annotated-wiki-D.tsv, results/annotated-crawl17-D.tsv, results/annotated-wiki-vetoed.tsv,
 *        results/{wiki,crawl17}-F-flagged.json, results/evaluation.json
 * লেবেল: TP / TPP (আসল ষ/ণ ভুল), OT (অন্য ভুল বানান), AMB (অনিশ্চিত),
 *        FA (মিথ্যা দাগ; category NE নাম, LW বিদেশি, CP সমাস, TB তদ্ভব)
 * ফল: results/precision.json, results/precision.md
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');

const ev = JSON.parse(fs.readFileSync(path.join(C.RESULTS, 'evaluation.json'), 'utf8'));
const readAnn = (f) => C.readTsv(path.join(C.RESULTS, f)).map((r) => ({ ...r, freq: +r.freq }));

function wilson(k, n) {
  if (!n) return [0, 0];
  const z = 1.96, p = k / n, den = 1 + z * z / n;
  const centre = (p + z * z / (2 * n)) / den;
  const half = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / den;
  return [100 * Math.max(0, centre - half), 100 * Math.min(1, centre + half)];
}

const isTP = (r) => r.label === 'TP' || r.label === 'TPP';
const isFA = (r) => r.label === 'FA';
const isOT = (r) => r.label === 'OT';
const decided = (r) => r.label !== 'AMB';
const CATS = ['NE', 'LW', 'CP', 'TB'];

function stratum(rows) {
  const sum = (f) => rows.filter(f).reduce((s, r) => s + r.freq, 0);
  const cnt = (f) => rows.filter(f).length;
  const s = {
    types: rows.length, tokens: sum(() => true), decidedTypes: cnt(decided), decidedTokens: sum(decided),
    tpTypes: cnt(isTP), tpTokens: sum(isTP), otTypes: cnt(isOT), otTokens: sum(isOT), faTypes: cnt(isFA), faTokens: sum(isFA),
    fa: Object.fromEntries(CATS.map((c) => [c, { types: cnt((r) => isFA(r) && r.category === c), tokens: sum((r) => isFA(r) && r.category === c) }]))
  };
  s.precisionTypes = C.pct(s.tpTypes, s.decidedTypes);
  s.precisionTypesCI = wilson(s.tpTypes, s.decidedTypes);
  s.precisionTokens = C.pct(s.tpTokens, s.decidedTokens);
  s.detectionPrecisionTokens = C.pct(s.tpTokens + s.otTokens, s.decidedTokens);
  const nat = s.tpTokens + s.otTokens + s.fa.CP.tokens + s.fa.TB.tokens;
  s.nativePrecisionTokens = C.pct(s.tpTokens, nat);
  return s;
}

/**
 * স্তরভিত্তিক অনুমান।
 * rows: D-র নমুনা (প্রথম ১০০ = শীর্ষ স্তর), keep: কোন শব্দ এই পদ্ধতি রাখে (Set বা null = সব),
 * flagged: এই পদ্ধতির সব দাগ {শব্দ: কতবার}
 */
function estimate(rows, keep, flagged) {
  const topAll = rows.slice(0, 100);
  const tailAll = rows.slice(100);
  const k = (r) => !keep || keep.has(r.word);
  const top = stratum(topAll.filter(k));
  const tail = stratum(tailAll.filter(k));
  const topWords = new Set(topAll.map((r) => r.word));
  let totalTokens = 0, tailTokens = 0, totalTypes = 0;
  for (const [w, f] of Object.entries(flagged)) {
    totalTokens += f; totalTypes++;
    if (!topWords.has(w)) tailTokens += f;
  }
  const topTokens = totalTokens - tailTokens;
  const w = (a, b) => (topTokens * a + tailTokens * b) / Math.max(1, totalTokens);
  const faShareTail = tail.tokens ? tail.faTokens / tail.tokens : 0;
  const faTotal = top.faTokens + faShareTail * tailTokens;
  const composition = Object.fromEntries(CATS.map((c) =>
    [c, C.pct(top.fa[c].tokens + (tail.tokens ? tail.fa[c].tokens / tail.tokens : 0) * tailTokens, faTotal)]));
  return {
    population: { types: totalTypes, tokens: totalTokens, topTokens, tailTokens },
    top, tail,
    overall: {
      precisionTokens: w(top.precisionTokens, tail.precisionTokens),
      detectionPrecisionTokens: w(top.detectionPrecisionTokens, tail.detectionPrecisionTokens),
      nativePrecisionTokens: w(top.nativePrecisionTokens, tail.nativePrecisionTokens),
      faComposition: composition
    }
  };
}

function flaggedMap(file) {
  return JSON.parse(fs.readFileSync(path.join(C.RESULTS, file), 'utf8'));
}

// D-র সব দাগ: নমুনা ফাইল থেকে শুধু শীর্ষ/বাকি আলাদা করা যায় না, তাই evaluation.json-এর মোট সংখ্যা দিয়ে
function dFlagged(rows, totalTokens, totalTypes) {
  // শীর্ষ ১০০ সঠিকভাবে জানা; বাকি অংশ একটা মোট সংখ্যা হিসেবে যথেষ্ট
  const map = {};
  for (const r of rows.slice(0, 100)) map[r.word] = r.freq;
  const topTok = rows.slice(0, 100).reduce((s, r) => s + r.freq, 0);
  map.__tail__ = totalTokens - topTok;
  return { map, totalTypes };
}

const wikiRows = readAnn('annotated-wiki-D.tsv');
const freshRows = readAnn('annotated-crawl17-D.tsv');
const wikiF = flaggedMap('wiki-F-flagged.json');
const freshF = flaggedMap('crawl17-F-flagged.json');

const wikiD = dFlagged(wikiRows, ev.flagRates.test.systems.D.flaggedTokens);
const freshD = dFlagged(freshRows, ev.flagRates.fresh.systems.D.flaggedTokens);

const result = {
  note: 'Labels in results/annotated-*.tsv were produced with AI assistance and must be verified by the author (and ideally a second annotator) before publication.',
  wiki: { D: estimate(wikiRows, null, wikiD.map), F: estimate(wikiRows, new Set(Object.keys(wikiF)), wikiF) },
  fresh: { D: estimate(freshRows, null, freshD.map), F: estimate(freshRows, new Set(Object.keys(freshF)), freshF) }
};
// population.types-এ __tail__ একটা কৃত্রিম চাবি; আসল সংখ্যা evaluation.json থেকে
result.wiki.D.population.types = ev.flagRates.test.systems.D.flaggedTypes;
result.fresh.D.population.types = ev.flagRates.fresh.systems.D.flaggedTypes;

// veto কতটা নির্ভুল
const V = readAnn('annotated-wiki-vetoed.tsv');
const vTop = stratum(V.slice(0, 50)), vTail = stratum(V.slice(50));
const vetoedTypes = ev.annotation.vetoedTypes;
const vetoErr = (vTop.tpTypes + (vTail.tpTypes / Math.max(1, vTail.types)) * (vetoedTypes - vTop.types)) / vetoedTypes * 100;
result.veto = { vetoedTypes, estimatedTrueErrorsAmongVetoedPct: vetoErr, vetoPrecisionPct: 100 - vetoErr };

// পুরনো কাঠামো (Wikipedia, D) — আগের paper-এর সাথে মিল রাখতে
result.top = result.wiki.D.top; result.tail = result.wiki.D.tail; result.overall = result.wiki.D.overall;
result.population = { tailTypes: ev.flagRates.test.systems.D.flaggedTypes - 100 };

fs.writeFileSync(path.join(C.RESULTS, 'precision.json'), JSON.stringify(result, null, 2), 'utf8');

const f = (x) => C.fmt(x, 1);
let md = `# Precision (stratified manual annotation)\n\n${result.note}\n\n`;
md += '| Corpus | System | Flagged tokens | Top-100 precision (types) [95% CI] | Tail precision (types) [95% CI] | Overall precision (tokens) | Native vocabulary (tokens) | FA: NE / LW / CP / TB (%) |\n|---|---|---|---|---|---|---|---|\n';
for (const [corpus, label] of [['wiki', 'Wikipedia (test)'], ['fresh', 'Newscrawl 2017 (fresh test)']]) {
  for (const sys of ['D', 'F']) {
    const e = result[corpus][sys];
    const c = e.overall.faComposition;
    md += `| ${label} | ${sys} | ${e.population.tokens} | ${f(e.top.precisionTypes)} [${f(e.top.precisionTypesCI[0])}–${f(e.top.precisionTypesCI[1])}] | ${f(e.tail.precisionTypes)} [${f(e.tail.precisionTypesCI[0])}–${f(e.tail.precisionTypesCI[1])}] | ${f(e.overall.precisionTokens)} | ${f(e.overall.nativePrecisionTokens)} | ${f(c.NE)} / ${f(c.LW)} / ${f(c.CP)} / ${f(c.TB)} |\n`;
  }
}
md += `\nVeto audit (Wikipedia): an estimated ${f(vetoErr)}% of the ${vetoedTypes} vetoed types were genuine errors (veto precision ${f(100 - vetoErr)}%).\n`;
fs.writeFileSync(path.join(C.RESULTS, 'precision.md'), md, 'utf8');
console.log(md);
