#!/usr/bin/env node
/*
 * Command line থেকে বাংলা বানান যাচাই।
 *
 *   node bin/check.js লেখা.txt                 ভুলের তালিকা দেখায়
 *   node bin/check.js লেখা.txt --fix > নতুন.txt  নিশ্চিত ভুল ঠিক করে নতুন লেখা দেয়
 *   node bin/check.js লেখা.txt --json          JSON আকারে ফল
 *   type লেখা.txt | node bin/check.js           (ফাইলের বদলে stdin)
 *
 * --warnings দিলে --fix সম্ভাব্য ভুলগুলোও ঠিক করে।
 */
'use strict';

const fs = require('fs');
const Spell = require('../js/spellchecker.js');

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const file = args.find((a) => !a.startsWith('--'));

if (flags.has('--help')) {
  console.log('Usage: node bin/check.js [file.txt] [--fix] [--warnings] [--json]');
  process.exit(0);
}

const text = fs.readFileSync(file || 0, 'utf8');

if (flags.has('--fix')) {
  process.stdout.write(Spell.fixText(text, { includeWarnings: flags.has('--warnings') }));
  process.exit(0);
}

const { issues, words, text: normalized } = Spell.checkText(text);

if (flags.has('--json')) {
  console.log(JSON.stringify({ words, issues: issues.map(({ rules, ...rest }) => ({ ...rest, rules: rules.map((r) => r.id) })) }, null, 2));
  process.exit(issues.some((i) => i.severity === 'error') ? 1 : 0);
}

// লাইন নম্বর বের করা
const lineStarts = [0];
for (let i = 0; i < normalized.length; i++) if (normalized[i] === '\n') lineStarts.push(i + 1);
const lineOf = (pos) => {
  let lo = 0, hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
};

for (const i of issues) {
  const mark = i.severity === 'error' ? 'ভুল    ' : 'সম্ভাব্য';
  console.log(`${String(lineOf(i.start)).padStart(4)}  ${mark}  ${i.word} → ${i.suggestion}   [${i.rules.map((r) => r.id).join('+')}] ${i.rules[0].title}`);
}
const errors = issues.filter((i) => i.severity === 'error').length;
console.log(`\n${words} শব্দ, ${errors}টা নিশ্চিত ভুল, ${issues.length - errors}টা সম্ভাব্য ভুল`);
process.exit(errors ? 1 : 0);
