/*
 * যাচাইয়ের website-এর জন্য নমুনা তৈরি (আগের লেবেল ছাড়া, যাতে যাচাই "blind" হয়)।
 *   node scripts/make-annotation-samples.js
 * ফল: annotation/samples.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');

const sets = [];
function flaggedSet(id, title, file) {
  const rows = C.readTsv(path.join(C.RESULTS, file));
  sets.push({ id, title, kind: 'flag', items: rows.map((r, i) => ({
    n: i + 1, word: r.word, freq: +r.freq, rules: r.rules, suggestion: r.suggestion, example: r.example })) });
}
flaggedSet('wikiD', 'Wikipedia (test): দাগ পড়া ২০০টা শব্দ', 'annotate-wiki-D.tsv');
flaggedSet('wikiVetoed', 'Wikipedia: veto-তে বাদ পড়া ১০০টা শব্দ', 'annotate-wiki-vetoed.tsv');
flaggedSet('crawl17D', 'Newscrawl ২০১৭ (নতুন test): দাগ পড়া ২০০টা শব্দ', 'annotate-crawl17-D.tsv');
const re = C.readTsv(path.join(C.RESULTS, 'real-error-candidates.tsv'));
sets.push({ id: 'realErrors', title: 'Newscrawl ২০১১: সম্ভাব্য আসল ভুলের ৪১১টা জোড়া', kind: 'pair', items: re.map((r, i) => ({
  n: i + 1, word: r.wrong, correct: r.correct, freq: +r.freq_wrong, freqCorrect: +r.freq_correct, example: r.example })) });

const out = `/* স্বয়ংক্রিয়ভাবে তৈরি (node scripts/make-annotation-samples.js) — আগের লেবেল এখানে নেই */
window.ANNOTATION_SETS = ${JSON.stringify(sets)};
`;
fs.mkdirSync(path.join(C.ROOT, 'annotation'), { recursive: true });
fs.writeFileSync(path.join(C.ROOT, 'annotation', 'samples.js'), out, 'utf8');
console.log(sets.map((s) => `${s.id}: ${s.items.length}`).join(', '));
