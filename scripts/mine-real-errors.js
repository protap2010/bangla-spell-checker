/*
 * আসল লেখা থেকে মানুষের করা ষ/স আর ণ/ন ভুল খুঁজে বের করা (naturally occurring errors)।
 *   node scripts/mine-real-errors.js
 *
 * পদ্ধতি আমাদের নিয়মের উপর নির্ভর করে না, তাই মূল্যায়নে পক্ষপাত নেই:
 *   newscrawl ২০১১ corpus-এর প্রতিটা শব্দ w-এর একটা অক্ষর বদলে (স↔ষ বা ন↔ণ) c বানানো হয়।
 *   c যদি অভিধানে থাকে, corpus-এ অন্তত ৫ বার আসে, আর w-এর চেয়ে অন্তত ৫ গুণ বেশি আসে,
 *   তাহলে (w → c) একটা সম্ভাব্য আসল ভুল। তারপর মানুষ যাচাই করে কোনগুলো সত্যিই ভুল।
 *
 * ফল: results/real-error-candidates.tsv
 */
'use strict';

const path = require('path');
const C = require('./lib/common.js');

const MIN_CORRECT_FREQ = 5;
const RATIO = 5;
const SWAP = { 'স': 'ষ', 'ষ': 'স', 'ন': 'ণ', 'ণ': 'ন' };

const hunspell = C.loadHunspell();
const { freq, example } = C.vocabulary(C.readSentences('crawl11'));

const rows = [];
for (const [w, fw] of freq) {
  const chars = Array.from(w);
  const seen = new Set();
  chars.forEach((ch, i) => {
    if (!SWAP[ch]) return;
    const cc = chars.slice(); cc[i] = SWAP[ch];
    const c = cc.join('');
    if (seen.has(c)) return;
    seen.add(c);
    const fc = freq.get(c) || 0;
    if (fc < MIN_CORRECT_FREQ || fc < RATIO * fw) return;
    if (!hunspell.correct(c)) return;
    // দিক: "under" = লেখক দন্ত্য লিখেছেন যেখানে মূর্ধন্য হওয়ার কথা (কারনে→কারণে); "over" = উল্টো (পুরষ্কার→পুরস্কার)
    const direction = (ch === 'স' || ch === 'ন') ? 'under' : 'over';
    rows.push([w, c, fw, fc, direction, ch + '→' + SWAP[ch], hunspell.correct(w) ? 'yes' : 'no', '', example.get(w).slice(0, 140)]);
  });
}
rows.sort((a, b) => b[2] - a[2] || b[3] - a[3]);
C.ensureResults();
C.writeTsv(path.join(C.RESULTS, 'real-error-candidates.tsv'),
  ['wrong', 'correct', 'freq_wrong', 'freq_correct', 'direction', 'swap', 'hunspell_accepts_wrong', 'label', 'example'], rows);
console.log(`Candidates: ${rows.length} (under-retroflex ${rows.filter((r) => r[4] === 'under').length}, over-retroflex ${rows.filter((r) => r[4] === 'over').length})`);
console.log(`Tokens of candidate wrong forms: ${rows.reduce((s, r) => s + r[2], 0)}`);
