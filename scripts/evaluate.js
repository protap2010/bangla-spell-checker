/*
 * পুরো মূল্যায়ন (paper-এর সব সংখ্যা এখান থেকে আসে)।
 *   node scripts/evaluate.js
 *
 * ১. প্রতিটা পদ্ধতি আসল লেখায় কতবার দাগ দেয় (dev আর test দুই corpus-এ)
 * ২. কৃত্রিম ভুল (ষ→স, ণ→ন) কতটা ধরে আর ঠিক করে (test corpus-এর শব্দভান্ডার থেকে)
 * ৩. Finite automaton আর engine একই ফল দেয় কিনা (দুই corpus-এর সব শব্দে)
 * ৪. গতি
 * ৫. হাতে যাচাইয়ের (annotation) জন্য নমুনা ফাইল
 *
 * ফল: results/evaluation.json, results/evaluation.md, results/annotate-*.tsv
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');
const A = require('../js/automaton.js');

const Spell = C.Spell;
const SSA = 'ষ', SA = 'স', NNA = 'ণ', NA = 'ন';
const MIN_FREQ = 3;          // কৃত্রিম ভুলের জন্য অন্তত এতবার আসা শব্দ (corpus-এর টাইপো এড়াতে)
const SUGGEST_SAMPLE = 1500; // Hunspell-এর suggestion ধীর, তাই নমুনায় মাপা
const SEED = 20261128;

console.log('Loading Hunspell bn_BD (nspell)…');
const hunspell = C.loadHunspell();
if (!hunspell) { console.error('Run npm install and node scripts/download-data.js first'); process.exit(1); }

// ---------- পদ্ধতিগুলো ----------
const OFF = { exceptions: false, dictionary: false, joinedNaFilter: false, compoundFilter: false, verbFilter: false, veto: false, foreignFilter: false };
const ruleSystem = (opts) => (w) => Spell.checkWord(w, undefined, opts);
const SYSTEMS = {
  A: { name: 'Rules only (S1–S3, N1–N2), no filters', fn: ruleSystem(OFF) },
  B: { name: 'A + linguistic filters (joined-na, morpheme boundary, verb endings)', fn: ruleSystem({ exceptions: false, dictionary: false, veto: false, foreignFilter: false }) },
  C: { name: 'B + curated lexical lists (exceptions, misspelling dictionary)', fn: ruleSystem({ veto: false, foreignFilter: false }) },
  D: { name: 'C + precompiled Hunspell veto list (hybrid)', fn: ruleSystem({ foreignFilter: false }) },
  E: { name: 'C + full runtime Hunspell veto (hybrid upper bound)',
    fn: (w) => {
      const r = Spell.checkWord(w, undefined, { veto: false, foreignFilter: false });
      if (r && !r.rules.some((x) => x.id === 'D') && hunspell.correct(w)) return null;
      return r;
    } },
  F: { name: 'D + character n-gram loanword/name filter (deployed)', fn: ruleSystem({}) }
};
const hunspellFlags = (w) => !hunspell.correct(w);

// ---------- ১. আসল লেখায় দাগের হার ----------
function flagRates(name) {
  const { freq, example, tokens } = C.vocabulary(C.readSentences(name));
  const out = { corpus: C.CORPORA[name].label, tokens, types: freq.size, systems: {} };
  const flaggedBy = {};
  for (const [id, sys] of Object.entries(SYSTEMS)) {
    let ft = 0, ftypes = 0, errTok = 0;
    const flagged = new Map();
    for (const [w, f] of freq) {
      const r = sys.fn(w);
      if (!r) continue;
      ft += f; ftypes++;
      if (r.severity === 'error') errTok += f;
      flagged.set(w, r);
    }
    flaggedBy[id] = flagged;
    out.systems[id] = { flaggedTypes: ftypes, flaggedTokens: ft, per1000: +(1000 * ft / tokens).toFixed(3),
      errorPer1000: +(1000 * errTok / tokens).toFixed(3) };
  }
  let hTok = 0, hTypes = 0;
  for (const [w, f] of freq) if (hunspellFlags(w)) { hTok += f; hTypes++; }
  out.systems.H = { flaggedTypes: hTypes, flaggedTokens: hTok, per1000: +(1000 * hTok / tokens).toFixed(3) };
  return { out, freq, example, flaggedBy };
}

console.log('Flag rates on dev (news)…');
const dev = flagRates('news');
console.log('Flag rates on test (wiki)…');
const test = flagRates('wiki');
console.log('Flag rates on fresh test (newscrawl 2017)…');
const fresh = flagRates('crawl17');

// ---------- ২. কৃত্রিম ভুল ----------
function buildPairs(corpus) {
const pairs = [];
for (const [w, f] of corpus.freq) {
  if (f < MIN_FREQ) continue;
  const chars = Array.from(w);
  chars.forEach((c, i) => {
    if (c !== SSA && c !== NNA) return;
    const bad = chars.slice();
    bad[i] = c === SSA ? SA : NA;
    const corrupted = bad.join('');
    // নিয়মের আওতায় কিনা: কাঠামোগত automaton (কোনো ব্যতিক্রম ছাড়া) ওই অবস্থানে দাগ দেয় কিনা
    const sh = A.runShatva(bad);
    const withSha = bad.slice(); sh.forEach((x) => { withSha[x.index] = SSA; });
    const nt = A.runNatva(withSha);
    const governed = c === SSA ? sh.some((x) => x.index === i) : nt.some((x) => x.index === i);
    const realWord = (corpus.freq.get(corrupted) || 0) >= MIN_FREQ || hunspell.correct(corrupted);
    pairs.push({ orig: w, corrupted, freq: f, type: c === SSA ? 'sha' : 'nna', governed, realWord });
  });
}
return pairs;
}
console.log('Building injected-error benchmarks…');
const pairs = buildPairs(test);
const freshPairs = buildPairs(fresh);

function evalPairs(subset) {
  const res = {};
  const total = subset.length;
  const totalTok = subset.reduce((s, p) => s + p.freq, 0);
  for (const [id, sys] of Object.entries(SYSTEMS)) {
    let det = 0, detTok = 0, disc = 0, corr = 0, corrTok = 0;
    for (const p of subset) {
      const r = sys.fn(p.corrupted);
      if (!r) continue;
      det++; detTok += p.freq;
      if (!sys.fn(p.orig)) disc++;
      if (r.suggestion === p.orig) { corr++; corrTok += p.freq; }
    }
    res[id] = { recall: C.pct(det, total), recallTok: C.pct(detTok, totalTok), discriminative: C.pct(disc, total),
      correction: C.pct(corr, total), correctionTok: C.pct(corrTok, totalTok), correctedOfDetected: C.pct(corr, det) };
  }
  let hd = 0, hdTok = 0, hdisc = 0;
  for (const p of subset) {
    if (!hunspellFlags(p.corrupted)) continue;
    hd++; hdTok += p.freq;
    if (!hunspellFlags(p.orig)) hdisc++;
  }
  res.H = { recall: C.pct(hd, total), recallTok: C.pct(hdTok, totalTok), discriminative: C.pct(hdisc, total) };
  return { n: total, tokens: totalTok, res };
}

function benchmarkOf(pairs) {
return {
  minFreq: MIN_FREQ,
  all: evalPairs(pairs),
  sha: evalPairs(pairs.filter((p) => p.type === 'sha')),
  nna: evalPairs(pairs.filter((p) => p.type === 'nna')),
  governed: evalPairs(pairs.filter((p) => p.governed)),
  notGoverned: evalPairs(pairs.filter((p) => !p.governed)),
  governedNonReal: evalPairs(pairs.filter((p) => p.governed && !p.realWord)),
  realWord: evalPairs(pairs.filter((p) => p.realWord)),
  coverage: {
    pairs: pairs.length,
    shaPairs: pairs.filter((p) => p.type === 'sha').length,
    nnaPairs: pairs.filter((p) => p.type === 'nna').length,
    shaGoverned: C.pct(pairs.filter((p) => p.type === 'sha' && p.governed).length, pairs.filter((p) => p.type === 'sha').length),
    nnaGoverned: C.pct(pairs.filter((p) => p.type === 'nna' && p.governed).length, pairs.filter((p) => p.type === 'nna').length),
    realWordShare: C.pct(pairs.filter((p) => p.realWord).length, pairs.length)
  }
};
}
const benchmark = benchmarkOf(pairs);
const benchmarkFresh = benchmarkOf(freshPairs);

// Hunspell-এর suggestion বনাম আমাদের: নমুনায়, যেখানে দুটোই ভুল ধরেছে
console.log('Comparing corrections with Hunspell suggestions on a sample…');
const both = pairs.filter((p) => hunspellFlags(p.corrupted) && SYSTEMS.D.fn(p.corrupted));
const sugSample = C.sample(both, SUGGEST_SAMPLE, SEED);
let h1 = 0, h3 = 0, d1 = 0;
const t0 = Date.now();
for (const p of sugSample) {
  const s = hunspell.suggest(p.corrupted);
  if (s[0] === p.orig) h1++;
  if (s.slice(0, 3).includes(p.orig)) h3++;
  if (SYSTEMS.D.fn(p.corrupted).suggestion === p.orig) d1++;
}
benchmark.correctionComparison = {
  sampleSize: sugSample.length, detectedByBoth: both.length,
  hunspellTop1: C.pct(h1, sugSample.length), hunspellTop3: C.pct(h3, sugSample.length),
  hybridTop1: C.pct(d1, sugSample.length),
  hunspellSuggestMsPerWord: +((Date.now() - t0) / Math.max(1, sugSample.length)).toFixed(1)
};

// ---------- ৩. Automaton বনাম engine ----------
console.log('Checking automaton/engine equivalence on all corpus types…');
const RAW = { ...Spell.DEFAULT_OPTIONS, joinedNaFilter: false, compoundFilter: false, verbFilter: false };
let checked = 0, mismatches = 0;
const mismatchExamples = [];
for (const vocab of [dev.freq, test.freq, fresh.freq]) {
  for (const w of vocab.keys()) {
    const chars = Array.from(w);
    const e1 = Spell.internals.shatvaIssues(chars);
    const a1 = A.runShatva(chars);
    e1.forEach((x) => { chars[x.index] = SSA; });
    const e2 = Spell.internals.natvaIssues(chars, RAW);
    const a2 = A.runNatva(chars);
    checked++;
    if (JSON.stringify(e1) !== JSON.stringify(a1) || JSON.stringify(e2) !== JSON.stringify(a2)) {
      mismatches++;
      if (mismatchExamples.length < 10) mismatchExamples.push(w);
    }
  }
}

// ---------- ৪. গতি ----------
const sentences = C.readSentences('wiki');
let tok = 0;
const ts = process.hrtime.bigint();
for (const s of sentences) tok += Spell.checkText(s).words;
const secs = Number(process.hrtime.bigint() - ts) / 1e9;

// ---------- ৫. হাতে যাচাইয়ের নমুনা ----------
C.ensureResults();
function annotationFile(file, words, freqMap, exampleMap, flaggedMap) {
  C.writeTsv(path.join(C.RESULTS, file),
    ['word', 'freq', 'rules', 'suggestion', 'label', 'category', 'example'],
    words.map((w) => {
      const r = flaggedMap.get(w);
      return [w, freqMap.get(w), r.rules.map((x) => x.id).join('+'), r.suggestion, '', '', exampleMap.get(w).slice(0, 140)];
    }));
}
const dFlagged = [...test.flaggedBy.D.keys()].sort((a, b) => test.freq.get(b) - test.freq.get(a));
const top = dFlagged.slice(0, 100);
const rest = C.sample(dFlagged.slice(100), 100, SEED);
annotationFile('annotate-wiki-D.tsv', top.concat(rest), test.freq, test.example, test.flaggedBy.D);
const vetoed = [...test.flaggedBy.C.keys()].filter((w) => !test.flaggedBy.D.has(w))
  .sort((a, b) => test.freq.get(b) - test.freq.get(a));
annotationFile('annotate-wiki-vetoed.tsv', vetoed.slice(0, 50).concat(C.sample(vetoed.slice(50), 50, SEED)),
  test.freq, test.example, test.flaggedBy.C);

const freshD = [...fresh.flaggedBy.D.keys()].sort((a, b) => fresh.freq.get(b) - fresh.freq.get(a));
const freshTop = freshD.slice(0, 100);
const freshRest = C.sample(freshD.slice(100), 100, SEED + 3);
annotationFile('annotate-crawl17-D.tsv', freshTop.concat(freshRest), fresh.freq, fresh.example, fresh.flaggedBy.D);
// F যেগুলো রাখে, তার তালিকা (precision হিসাবে লাগে)
fs.writeFileSync(path.join(C.RESULTS, 'crawl17-F-flagged.json'), JSON.stringify(Object.fromEntries([...fresh.flaggedBy.F].map(([w]) => [w, fresh.freq.get(w)]))), 'utf8');
fs.writeFileSync(path.join(C.RESULTS, 'wiki-F-flagged.json'), JSON.stringify(Object.fromEntries([...test.flaggedBy.F].map(([w]) => [w, test.freq.get(w)]))), 'utf8');

const result = {
  date: new Date().toISOString(),
  systems: Object.fromEntries(Object.entries(SYSTEMS).map(([k, v]) => [k, v.name]).concat([['H', 'Hunspell bn_BD (nspell), out-of-vocabulary = flagged']])),
  vetoListSize: require('../js/veto-data.js').length,
  flagRates: { dev: dev.out, test: test.out, fresh: fresh.out },
  benchmark,
  benchmarkFresh,
  foreignModel: require('../js/foreign-model.js').info,
  automaton: { typesChecked: checked, mismatches, mismatchExamples },
  speed: { tokens: tok, seconds: +secs.toFixed(2), tokensPerSecond: Math.round(tok / secs) },
  annotation: { dFlaggedTypes: dFlagged.length, sampleTop: top.length, sampleRandom: rest.length, vetoedTypes: vetoed.length,
    freshDFlaggedTypes: freshD.length }
};
fs.writeFileSync(path.join(C.RESULTS, 'evaluation.json'), JSON.stringify(result, null, 2), 'utf8');

// ---------- Markdown সারাংশ ----------
const f2 = (x) => C.fmt(x, 2);
const ids = ['A', 'B', 'C', 'D', 'E', 'F', 'H'];
let md = `# Evaluation results\n\nGenerated ${result.date}\n\n## Systems\n\n`;
for (const id of ids) md += `- **${id}**: ${result.systems[id]}\n`;
md += `\nVeto list size: ${result.vetoListSize}\n\n## Flag rate on running text (flags per 1,000 tokens)\n\n| System | Dev (news) | Test (wiki) | Fresh test (crawl 2017) | Fresh flagged types |\n|---|---|---|---|---|\n`;
for (const id of ids) {
  md += `| ${id} | ${f2(dev.out.systems[id].per1000)} | ${f2(test.out.systems[id].per1000)} | ${f2(fresh.out.systems[id].per1000)} | ${fresh.out.systems[id].flaggedTypes} |\n`;
}
md += `\nDev tokens: ${dev.out.tokens}, test tokens: ${test.out.tokens}\n\n## Injected ষ/ণ errors (test vocabulary, freq ≥ ${MIN_FREQ})\n\n`;
const cov = benchmark.coverage;
md += `Pairs: ${cov.pairs} (ষ→স: ${cov.shaPairs}, ণ→ন: ${cov.nnaPairs}). Rule-governed: ষ ${f2(cov.shaGoverned)}%, ণ ${f2(cov.nnaGoverned)}%. Real-word share: ${f2(cov.realWordShare)}%.\n\n`;
for (const [label, key] of [['All pairs', 'all'], ['Rule-governed', 'governed'], ['Rule-governed, non-real-word', 'governedNonReal'], ['Not rule-governed', 'notGoverned'], ['Real-word errors', 'realWord'], ['ষ→স only', 'sha'], ['ণ→ন only', 'nna']]) {
  const b = benchmark[key];
  md += `### ${label} (n = ${b.n})\n\n| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |\n|---|---|---|---|---|---|\n`;
  for (const id of ids) {
    const r = b.res[id];
    md += `| ${id} | ${f2(r.recall)} | ${f2(r.recallTok)} | ${f2(r.discriminative)} | ${r.correction === undefined ? '–' : f2(r.correction)} | ${r.correctedOfDetected === undefined ? '–' : f2(r.correctedOfDetected)} |\n`;
  }
  md += '\n';
}
for (const [label, key] of [['FRESH: Rule-governed, non-real-word', 'governedNonReal'], ['FRESH: All pairs', 'all'], ['FRESH: Real-word errors', 'realWord']]) {
  const b = benchmarkFresh[key];
  md += `### ${label} (n = ${b.n})\n\n| System | Recall | Discriminative recall | Correct top-1 |\n|---|---|---|---|\n`;
  for (const id of ids) {
    const r = b.res[id];
    md += `| ${id} | ${f2(r.recall)} | ${f2(r.discriminative)} | ${r.correction === undefined ? '–' : f2(r.correction)} |\n`;
  }
  md += '\n';
}
const cc = benchmark.correctionComparison;
md += `## Correction vs Hunspell suggestions (sample of ${cc.sampleSize} pairs detected by both)\n\nHunspell top-1: ${f2(cc.hunspellTop1)}%, top-3: ${f2(cc.hunspellTop3)}%; hybrid (D) top-1: ${f2(cc.hybridTop1)}%. Hunspell suggest time: ${cc.hunspellSuggestMsPerWord} ms/word.\n\n`;
md += `## Automaton equivalence\n\nTypes checked: ${checked}, mismatches: ${mismatches}\n\n## Speed\n\n${result.speed.tokensPerSecond} tokens/s (${tok} tokens in ${result.speed.seconds} s, Node.js, single thread)\n`;
fs.writeFileSync(path.join(C.RESULTS, 'evaluation.md'), md, 'utf8');
console.log(md);
