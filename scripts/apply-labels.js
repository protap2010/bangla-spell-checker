/*
 * যাচাইয়ের website থেকে নামানো চূড়ান্ত লেবেল ফলাফলের ফাইলে বসানো।
 *   node scripts/apply-labels.js <labels.tsv> <wikiD|wikiVetoed|crawl17D|realErrors>
 *
 * এরপর node scripts/precision.js, node scripts/eval-real-errors.js আর node paper/build.js চালালে
 * গবেষণাপত্রে আপনার লেবেলের ফল বসে যাবে।
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');

const [labelsFile, setId] = process.argv.slice(2);
const TARGET = {
  wikiD: 'annotated-wiki-D.tsv', wikiVetoed: 'annotated-wiki-vetoed.tsv',
  crawl17D: 'annotated-crawl17-D.tsv', realErrors: 'annotated-real-errors.tsv'
};
if (!labelsFile || !TARGET[setId]) {
  console.error('Usage: node scripts/apply-labels.js <labels.tsv> <' + Object.keys(TARGET).join('|') + '>');
  process.exit(1);
}

const labels = C.readTsv(labelsFile);
const target = path.join(C.RESULTS, TARGET[setId]);
const lines = fs.readFileSync(target, 'utf8').split('\n').filter((l) => l.trim());
const head = lines[0].split('\t');
const wordCol = head.indexOf(setId === 'realErrors' ? 'wrong' : 'word');
const labelCol = head.indexOf('label');
const catCol = head.indexOf('category');

let applied = 0, missing = 0;
for (const r of labels) {
  const i = +r.n;
  if (!r.label) { missing++; continue; }
  const cells = lines[i].split('\t');
  if (cells[wordCol] !== r.word) throw new Error(`Row ${i}: word mismatch (${cells[wordCol]} vs ${r.word})`);
  if (r.label.startsWith('FA-')) { cells[labelCol] = 'FA'; cells[catCol] = r.label.slice(3); }
  else { cells[labelCol] = r.label; if (catCol >= 0) cells[catCol] = ''; }
  lines[i] = cells.join('\t');
  applied++;
}
fs.writeFileSync(target, lines.join('\n') + '\n', 'utf8');
console.log(`Applied ${applied} labels to results/${TARGET[setId]} (${missing} rows without a label were left unchanged)`);
