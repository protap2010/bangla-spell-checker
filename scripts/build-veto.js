/*
 * Hybrid পদ্ধতির veto তালিকা বানানো।
 *   node scripts/build-veto.js
 *
 * নিয়ম যেসব শব্দে দাগ দেয় কিন্তু Hunspell bn_BD অভিধান সঠিক বলে মানে, সেগুলো তালিকায় যায়।
 * তালিকাটা js/veto-data.js-এ লেখা হয়, যাতে website-এ অভিধান ছাড়াই (offline) কাজ করে।
 *
 * উৎস: অভিধানের মূল শব্দগুলো + development set (সংবাদ corpus)-এর শব্দ।
 * test set (Wikipedia) এখানে ব্যবহার করা হয় না।
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');

const hunspell = C.loadHunspell();
if (!hunspell) {
  console.error('Hunspell not available. Run: npm install  and  node scripts/download-data.js');
  process.exit(1);
}

const candidates = new Set();
const dic = fs.readFileSync(path.join(C.EXTERNAL, 'hunspell-bn_BD', 'bn_BD.dic'), 'utf8').split('\n').slice(1);
for (const line of dic) {
  const word = line.split('/')[0].trim();
  if (word) candidates.add(word.normalize('NFC'));
}
const dicStems = candidates.size;
const { freq } = C.vocabulary(C.readSentences('news'));
for (const w of freq.keys()) candidates.add(w);

const RULES_ONLY = { veto: false };
const veto = [];
for (const w of candidates) {
  const r = C.Spell.checkWord(w, undefined, RULES_ONLY);
  if (!r || r.rules.some((x) => x.id === 'D')) continue;
  if (hunspell.correct(w)) veto.push(w);
}
veto.sort();

const out = `/*
 * স্বয়ংক্রিয়ভাবে তৈরি (node scripts/build-veto.js) — হাতে বদলাবেন না।
 * নিয়ম দাগ দেয় কিন্তু Hunspell bn_BD অভিধান সঠিক বলে মানে, এমন ${veto.length}টা শব্দ।
 * উৎস: অভিধানের ${dicStems}টা মূল শব্দ + development set-এর ${freq.size}টা শব্দ।
 */
(function (root) {
  var list = ${JSON.stringify(veto)};
  if (typeof module === 'object' && module.exports) module.exports = list;
  else root.BanglaSpellVeto = list;
})(typeof self !== 'undefined' ? self : this);
`;
fs.writeFileSync(path.join(C.ROOT, 'js', 'veto-data.js'), out, 'utf8');
console.log(`Candidates: ${candidates.size} (dictionary stems ${dicStems} + dev vocabulary ${freq.size})`);
console.log(`Veto list: ${veto.length} words -> js/veto-data.js`);
