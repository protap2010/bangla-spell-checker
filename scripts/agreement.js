/*
 * দুই যাচাইকারীর লেবেলের মিল (Cohen's kappa)।
 *   node scripts/agreement.js labels-A-crawl17D.tsv labels-B-crawl17D.tsv
 *
 * প্রতিবার চালালে results/agreement.json-এ সেই নমুনার ফল জমা হয়, আর সব নমুনা মিলিয়ে
 * সামগ্রিক kappa হিসাব হয় (গবেষণাপত্র এখান থেকে নেয়)। অমিলের তালিকা যায় results/disagreements-<নমুনা>.tsv-এ।
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');

const [fileA, fileB] = process.argv.slice(2);
if (!fileA || !fileB) {
  console.error('Usage: node scripts/agreement.js <labels-A.tsv> <labels-B.tsv>');
  process.exit(1);
}
const setId = path.basename(fileA).replace(/^labels-[^-]+-/, '').replace(/\.tsv$/, '');
const A = C.readTsv(fileA), B = C.readTsv(fileB);
const byN = new Map(B.map((r) => [r.n, r]));

// চার/তিন ধরনের লেবেল আর "ভুল কিনা" (binary)
const coarse = (l) => (l === 'TP' || l === 'TPP' ? 'ERR' : l.startsWith('FA') ? 'FA' : l);
const binary = (l) => (['TP', 'TPP', 'OT', 'REAL'].includes(l) ? 'error' : (l.startsWith('FA') || l === 'VALID') ? 'correct' : null);

function kappa(pairs) {
  const cats = [...new Set(pairs.flat())];
  const n = pairs.length;
  if (!n) return { n: 0, kappa: NaN, observed: NaN };
  const agree = pairs.filter(([a, b]) => a === b).length / n;
  let expected = 0;
  for (const c of cats) {
    const pa = pairs.filter(([a]) => a === c).length / n;
    const pb = pairs.filter(([, b]) => b === c).length / n;
    expected += pa * pb;
  }
  return { n, observed: agree, expected, kappa: expected === 1 ? 1 : (agree - expected) / (1 - expected) };
}

const both = A.filter((r) => r.label && byN.get(r.n) && byN.get(r.n).label);
const multi = both.map((r) => [coarse(r.label), coarse(byN.get(r.n).label)]);
const bin = both.map((r) => [binary(r.label), binary(byN.get(r.n).label)]).filter(([a, b]) => a && b);
const km = kappa(multi), kb = kappa(bin);

const dis = both.filter((r) => r.label !== byN.get(r.n).label)
  .map((r) => [r.n, r.word, r.label, byN.get(r.n).label]);
C.ensureResults();
C.writeTsv(path.join(C.RESULTS, `disagreements-${setId}.tsv`), ['n', 'word', 'label_A', 'label_B'], dis);

const file = path.join(C.RESULTS, 'agreement.json');
const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { sets: {} };
all.sets[setId] = { n: km.n, kappa: km.kappa, observed: km.observed, nBinary: kb.n, kappaBinary: kb.kappa, observedBinary: kb.observed, disagreements: dis.length };
// সব নমুনা মিলিয়ে: n দিয়ে ভারিত গড়
const sets = Object.values(all.sets);
const wavg = (k, nk) => sets.reduce((s, x) => s + x[k] * x[nk], 0) / Math.max(1, sets.reduce((s, x) => s + x[nk], 0));
all.kappa = wavg('kappa', 'n');
all.kappaBinary = wavg('kappaBinary', 'nBinary');
fs.writeFileSync(file, JSON.stringify(all, null, 2), 'utf8');

console.log(`Sample: ${setId}`);
console.log(`Items labelled by both: ${km.n}`);
console.log(`Multi-class: observed agreement ${(100 * km.observed).toFixed(1)}%, Cohen's kappa ${km.kappa.toFixed(3)}`);
console.log(`Binary (error / correct): observed ${(100 * kb.observed).toFixed(1)}%, kappa ${kb.kappa.toFixed(3)} (n = ${kb.n})`);
console.log(`Disagreements: ${dis.length} -> results/disagreements-${setId}.tsv`);
console.log(`Pooled over all samples so far: kappa ${all.kappa.toFixed(3)}, binary kappa ${all.kappaBinary.toFixed(3)}`);
