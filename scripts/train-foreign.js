/*
 * বিদেশি শব্দ / নাম চেনার মডেল শেখানো।
 *   node scripts/train-foreign.js
 *
 * সমস্যা: নিয়ম অনেক বিদেশি শব্দ আর নামে মিথ্যা দাগ দেয় (পাবলিশার্স, ত্রিনিদাদ)।
 * সমাধান: অক্ষরের ধরন (character n-gram, ১–৪) দেখে logistic regression বলে দাগ পড়া শব্দটা
 * "বিদেশি/নাম-এর মতো দেখতে" কিনা। দেখতে বিদেশি হলে দাগ বাদ।
 *
 * শেখার ডেটা (শুধু development set আর অভিধান; কোনো test corpus নয়):
 *   ধনাত্মক (বিদেশি/নাম): veto তালিকা + ব্যতিক্রমের তালিকা = নিয়ম দাগ দেয় কিন্তু শব্দটা সঠিক
 *   ঋণাত্মক (দেশি শব্দের ভুল): অভিধান আর development শব্দভান্ডারের যেসব শব্দে নিয়মের আওতায় ষ/ণ আছে,
 *     সেগুলোকে স/ন দিয়ে নষ্ট করে বানানো ভুল রূপ
 * সীমা (threshold): আলাদা রাখা ২০% ডেটায় এমনভাবে বাছা, যাতে দেশি ভুলের ≤ ৩% চাপা পড়ে।
 *
 * ফল: js/foreign-model.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');
const A = require('../js/automaton.js');
const DATA = require('../js/data.js');
const VETO = require('../js/veto-data.js');

const NMAX = 4;
const MIN_COUNT = 3;
const EPOCHS = 12;
const L2 = 1e-4;
const LR = 0.2;
const MAX_NATIVE_SUPPRESSED = 0.03;
const SEED = 7;
const nfc = (s) => s.normalize('NFC');

function ngrams(word) {
  const s = '^' + word + '$';
  const chars = Array.from(s);
  const out = [];
  for (let n = 1; n <= NMAX; n++) {
    for (let i = 0; i + n <= chars.length; i++) out.push(chars.slice(i, i + n).join(''));
  }
  return out;
}

// ---------- ধনাত্মক উদাহরণ ----------
const positives = new Set(VETO.map(nfc));
for (const e of DATA.exceptions) positives.add(nfc(e));

// ---------- ঋণাত্মক উদাহরণ: দেশি শব্দের কৃত্রিম ভুল ----------
const candidates = new Set();
const dic = fs.readFileSync(path.join(C.EXTERNAL, 'hunspell-bn_BD', 'bn_BD.dic'), 'utf8').split('\n').slice(1);
for (const line of dic) { const w = line.split('/')[0].trim(); if (w) candidates.add(nfc(w)); }
const { freq } = C.vocabulary(C.readSentences('news'));
for (const [w, f] of freq) if (f >= 3) candidates.add(w);

const negatives = new Set();
for (const w of candidates) {
  if (positives.has(w)) continue;
  const chars = Array.from(w);
  chars.forEach((c, i) => {
    if (c !== 'ষ' && c !== 'ণ') return;
    const bad = chars.slice();
    bad[i] = c === 'ষ' ? 'স' : 'ন';
    const sh = A.runShatva(bad);
    const fixed = bad.slice(); sh.forEach((x) => { fixed[x.index] = 'ষ'; });
    const nt = A.runNatva(fixed);
    const governed = c === 'ষ' ? sh.some((x) => x.index === i) : nt.some((x) => x.index === i);
    if (governed) negatives.add(bad.join(''));
  });
}

// ---------- ডেটা ভাগ ----------
const pos = C.sample([...positives], positives.size, SEED);
const neg = C.sample([...negatives], negatives.size, SEED + 1);
const split = (arr) => [arr.slice(0, Math.floor(arr.length * 0.8)), arr.slice(Math.floor(arr.length * 0.8))];
const [posTrain, posHeld] = split(pos);
const [negTrain, negHeld] = split(neg);

function train(posList, negList) {
  const counts = new Map();
  for (const w of posList.concat(negList)) for (const g of new Set(ngrams(w))) counts.set(g, (counts.get(g) || 0) + 1);
  const index = new Map();
  for (const [g, c] of counts) if (c >= MIN_COUNT) index.set(g, index.size);
  const wts = new Float64Array(index.size);
  let bias = 0;
  // শ্রেণির ভারসাম্য: দুই শ্রেণি সমান গুরুত্ব পায়
  const wPos = (posList.length + negList.length) / (2 * posList.length);
  const wNeg = (posList.length + negList.length) / (2 * negList.length);
  const data = posList.map((w) => [w, 1]).concat(negList.map((w) => [w, 0]));
  const feats = new Map(data.map(([w]) => [w, [...new Set(ngrams(w))].map((g) => index.get(g)).filter((x) => x !== undefined)]));
  const g2 = new Float64Array(index.size).fill(1e-8);
  let gb2 = 1e-8;
  for (let ep = 0; ep < EPOCHS; ep++) {
    for (const [w, y] of C.sample(data, data.length, SEED + 10 + ep)) {
      const f = feats.get(w);
      let z = bias;
      for (const k of f) z += wts[k];
      const p = 1 / (1 + Math.exp(-z));
      const g = (p - y) * (y ? wPos : wNeg);
      for (const k of f) {
        const grad = g + L2 * wts[k];
        g2[k] += grad * grad;
        wts[k] -= LR * grad / Math.sqrt(g2[k]);       // AdaGrad
      }
      gb2 += g * g;
      bias -= LR * g / Math.sqrt(gb2);
    }
  }
  const model = { bias, weights: {} };
  for (const [gram, k] of index) if (Math.abs(wts[k]) > 0.02) model.weights[gram] = +wts[k].toFixed(4);
  return model;
}

function score(model, w) {
  let z = model.bias;
  for (const g of new Set(ngrams(w))) z += model.weights[g] || 0;
  return 1 / (1 + Math.exp(-z));
}

// ১. আলাদা রাখা ডেটায় সীমা বাছাই
const m1 = train(posTrain, negTrain);
const negScores = negHeld.map((w) => score(m1, w)).sort((a, b) => b - a);
const threshold = +Math.max(0.5, negScores[Math.floor(negScores.length * MAX_NATIVE_SUPPRESSED)]).toFixed(4);
const posSuppressed = posHeld.filter((w) => score(m1, w) >= threshold).length / posHeld.length;
const negSuppressed = negHeld.filter((w) => score(m1, w) >= threshold).length / negHeld.length;

// ২. সব ডেটায় চূড়ান্ত মডেল
const model = train(pos, neg);
model.threshold = threshold;
model.nmax = NMAX;
model.info = {
  trainedOn: 'Hunspell bn_BD stems + development corpus (Leipzig news 2020) only',
  positives: pos.length, negatives: neg.length, features: Object.keys(model.weights).length,
  heldOut: { foreignSuppressedPct: +(100 * posSuppressed).toFixed(2), nativeErrorsSuppressedPct: +(100 * negSuppressed).toFixed(2) }
};

const out = `/*
 * স্বয়ংক্রিয়ভাবে তৈরি (node scripts/train-foreign.js) — হাতে বদলাবেন না।
 * বিদেশি শব্দ / নাম চেনার logistic regression মডেল (character 1–${NMAX}-gram)।
 * ${model.info.trainedOn}
 */
(function (root) {
  var model = ${JSON.stringify(model)};
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.BanglaForeignModel = model;
})(typeof self !== 'undefined' ? self : this);
`;
fs.writeFileSync(path.join(C.ROOT, 'js', 'foreign-model.js'), out, 'utf8');
console.log(JSON.stringify({ threshold, ...model.info }, null, 2));
console.log('Model size:', (out.length / 1024).toFixed(0), 'KB -> js/foreign-model.js');
