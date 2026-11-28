/*
 * আসল (মানুষের করা) ভুলের উপর মূল্যায়ন।
 *   node scripts/eval-real-errors.js
 *
 * ইনপুট: results/annotated-real-errors.tsv (label: REAL = সত্যিই ভুল, VALID = দুটোই সঠিক, AMB = অনিশ্চিত)
 * শুধু REAL জোড়াগুলো মাপা হয়।
 *   under = লেখক দন্ত্য লিখেছেন যেখানে মূর্ধন্য হওয়ার কথা (কারনে → কারণে)
 *   over  = উল্টো (ধরণের → ধরনের, পুরষ্কার → পুরস্কার)
 * ফল: results/real-errors.json, results/real-errors.md
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');
const A = require('../js/automaton.js');

const Spell = C.Spell;
const hunspell = C.loadHunspell();
const rows = C.readTsv(path.join(C.RESULTS, 'annotated-real-errors.tsv')).map((r) => ({ ...r, freq: +r.freq_wrong }));
const real = rows.filter((r) => r.label === 'REAL');

const OFF = { exceptions: false, dictionary: false, joinedNaFilter: false, compoundFilter: false, verbFilter: false, veto: false, foreignFilter: false };
const SYSTEMS = {
  A: { exceptions: false, dictionary: false, joinedNaFilter: false, compoundFilter: false, verbFilter: false, veto: false, foreignFilter: false },
  C: { veto: false, foreignFilter: false },
  D: { foreignFilter: false },
  F: {}
};

// রূপান্তরের অবস্থান নিয়মের আওতায় কিনা (শুধু under-এর ক্ষেত্রে অর্থবহ)
function governed(r) {
  const w = Array.from(r.wrong), c = Array.from(r.correct);
  const i = w.findIndex((ch, k) => ch !== c[k]);
  if (r.direction !== 'under') return false;
  const sh = A.runShatva(w);
  const fixed = w.slice(); sh.forEach((x) => { fixed[x.index] = 'ষ'; });
  const nt = A.runNatva(fixed);
  return w[i] === 'স' ? sh.some((x) => x.index === i) : nt.some((x) => x.index === i);
}
for (const r of real) r.governed = governed(r);

function evaluate(subset) {
  const n = subset.length, tok = subset.reduce((s, r) => s + r.freq, 0);
  const res = { n, tokens: tok };
  for (const [id, opts] of Object.entries(SYSTEMS)) {
    let det = 0, detTok = 0, cor = 0, corTok = 0;
    for (const r of subset) {
      const x = Spell.checkWord(r.wrong, undefined, opts);
      if (!x) continue;
      det++; detTok += r.freq;
      if (x.suggestion === r.correct) { cor++; corTok += r.freq; }
    }
    res[id] = { recall: C.pct(det, n), recallTok: C.pct(detTok, tok), correction: C.pct(cor, n), correctionTok: C.pct(corTok, tok) };
  }
  let hd = 0, hdTok = 0, h1 = 0, h3 = 0, h1Tok = 0;
  for (const r of subset) {
    if (hunspell.correct(r.wrong)) continue;
    hd++; hdTok += r.freq;
    const s = hunspell.suggest(r.wrong);
    if (s[0] === r.correct) { h1++; h1Tok += r.freq; }
    if (s.slice(0, 3).includes(r.correct)) h3++;
  }
  res.H = { recall: C.pct(hd, n), recallTok: C.pct(hdTok, tok), correction: C.pct(h1, n), correctionTok: C.pct(h1Tok, tok), correctionTop3: C.pct(h3, n) };
  // G: পর্যায়ক্রমিক — আগে নিয়ম (F), নিয়ম না ধরলে Hunspell-এর প্রথম প্রস্তাব
  let gd = 0, gdTok = 0, gc = 0, gcTok = 0;
  for (const r of subset) {
    const x = Spell.checkWord(r.wrong);
    let sug = null;
    if (x) sug = x.suggestion;
    else if (!hunspell.correct(r.wrong)) sug = hunspell.suggest(r.wrong)[0] || '';
    if (sug === null) continue;
    gd++; gdTok += r.freq;
    if (sug === r.correct) { gc++; gcTok += r.freq; }
  }
  res.G = { recall: C.pct(gd, n), recallTok: C.pct(gdTok, tok), correction: C.pct(gc, n), correctionTok: C.pct(gcTok, tok) };
  return res;
}

const result = {
  source: C.CORPORA.crawl11.label,
  candidates: rows.length,
  labels: { REAL: real.length, VALID: rows.filter((r) => r.label === 'VALID').length, AMB: rows.filter((r) => r.label === 'AMB').length },
  realTokens: real.reduce((s, r) => s + r.freq, 0),
  under: real.filter((r) => r.direction === 'under').length,
  over: real.filter((r) => r.direction === 'over').length,
  underGovernedPct: C.pct(real.filter((r) => r.governed).length, real.filter((r) => r.direction === 'under').length),
  all: evaluate(real),
  underOnly: evaluate(real.filter((r) => r.direction === 'under')),
  overOnly: evaluate(real.filter((r) => r.direction === 'over')),
  underGoverned: evaluate(real.filter((r) => r.governed))
};
fs.writeFileSync(path.join(C.RESULTS, 'real-errors.json'), JSON.stringify(result, null, 2), 'utf8');

const f = (x) => C.fmt(x, 1);
let md = `# Naturally occurring errors (mined from ${result.source})\n\nCandidates ${result.candidates}: REAL ${result.labels.REAL}, VALID ${result.labels.VALID}, AMB ${result.labels.AMB}. REAL tokens: ${result.realTokens}. Under-retroflex ${result.under} (rule-governed ${f(result.underGovernedPct)}%), over-retroflex ${result.over}.\n\nLabels are AI-assisted and must be verified by the author.\n\n`;
for (const [label, key] of [['All real errors', 'all'], ['Under-retroflex (স/ন written for ষ/ণ)', 'underOnly'], ['Under-retroflex, rule-governed', 'underGoverned'], ['Over-retroflex (ষ/ণ written for স/ন)', 'overOnly']]) {
  const b = result[key];
  md += `## ${label} (n = ${b.n}, tokens = ${b.tokens})\n\n| System | Recall (types) | Recall (tokens) | Correct top-1 (types) | Correct top-1 (tokens) |\n|---|---|---|---|---|\n`;
  for (const id of ['A', 'C', 'D', 'F', 'H', 'G']) {
    const r = b[id];
    md += `| ${id} | ${f(r.recall)} | ${f(r.recallTok)} | ${f(r.correction)} | ${f(r.correctionTok)}${id === 'H' ? ` (top-3: ${f(r.correctionTop3)})` : ''} |\n`;
  }
  md += '\n';
}
fs.writeFileSync(path.join(C.RESULTS, 'real-errors.md'), md, 'utf8');
console.log(md);
