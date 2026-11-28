/*
 * আসল লেখায় চালিয়ে দেখা: কোন শব্দগুলো ধরা পড়ে আর কতবার।
 *   node scripts/scan-corpus.js news      (development set)
 *   node scripts/scan-corpus.js wiki      (test set)
 *
 * ফল: results/scan-<name>.tsv (শব্দ, কতবার, নিয়ম, প্রস্তাব, উদাহরণ বাক্য)
 *     results/scan-<name>.json (সারাংশ)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const C = require('./lib/common.js');

const name = process.argv[2] || 'news';
const sentences = C.readSentences(name);
const { freq, example, tokens } = C.vocabulary(sentences);

const t0 = process.hrtime.bigint();
const flagged = [];
for (const [word, f] of freq) {
  const r = C.Spell.checkWord(word);
  if (r) flagged.push({ word, f, r });
}
const ms = Number(process.hrtime.bigint() - t0) / 1e6;
flagged.sort((a, b) => b.f - a.f);

const byRule = {};
const bySeverity = { error: 0, warning: 0 };
let flaggedTokens = 0;
for (const { f, r } of flagged) {
  flaggedTokens += f;
  bySeverity[r.severity] += f;
  for (const rule of r.rules) {
    byRule[rule.id] = byRule[rule.id] || { types: 0, tokens: 0 };
    byRule[rule.id].types++;
    byRule[rule.id].tokens += f;
  }
}

C.ensureResults();
C.writeTsv(path.join(C.RESULTS, `scan-${name}.tsv`),
  ['word', 'freq', 'severity', 'rules', 'suggestion', 'example'],
  flagged.map(({ word, f, r }) => [word, f, r.severity, r.rules.map((x) => x.id).join('+'), r.suggestion, example.get(word).slice(0, 160)]));

const summary = {
  corpus: C.CORPORA[name].label,
  sentences: sentences.length,
  tokens,
  types: freq.size,
  flaggedTypes: flagged.length,
  flaggedTokens,
  flagsPer1000Tokens: +(1000 * flaggedTokens / tokens).toFixed(3),
  errorTokens: bySeverity.error,
  warningTokens: bySeverity.warning,
  byRule,
  checkTimeMsForAllTypes: +ms.toFixed(1)
};
fs.writeFileSync(path.join(C.RESULTS, `scan-${name}.json`), JSON.stringify(summary, null, 2), 'utf8');
console.log(JSON.stringify(summary, null, 2));
console.log(`\nTop flagged types written to results/scan-${name}.tsv`);
