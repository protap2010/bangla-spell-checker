/*
 * মূল্যায়নের script-গুলোর সাধারণ সহায়ক function।
 */
'use strict';

const fs = require('fs');
const path = require('path');
const Spell = require('../../js/spellchecker.js');

const ROOT = path.resolve(__dirname, '..', '..');
const EXTERNAL = path.join(ROOT, 'data', 'external');
const RESULTS = path.join(ROOT, 'results');

const CORPORA = {
  news: { label: 'Leipzig Bengali News 2020 (100K sentences) — development set',
    file: path.join(EXTERNAL, 'leipzig-news', 'ben_news_2020_100K', 'ben_news_2020_100K-sentences.txt') },
  wiki: { label: 'Leipzig Bengali Wikipedia 2021 (100K sentences) — held-out test set',
    file: path.join(EXTERNAL, 'leipzig-wiki', 'ben_wikipedia_2021_100K', 'ben_wikipedia_2021_100K-sentences.txt') },
  crawl17: { label: 'Leipzig Bengali Newscrawl 2017 (100K sentences) — fresh test set, unseen during development',
    file: path.join(EXTERNAL, 'leipzig-crawl17', 'ben_newscrawl_2017_100K', 'ben_newscrawl_2017_100K-sentences.txt') },
  crawl11: { label: 'Leipzig Bengali Newscrawl 2011 (100K sentences) — source of naturally occurring errors',
    file: path.join(EXTERNAL, 'leipzig-crawl11', 'ben_newscrawl_2011_100K-sentences.txt') }
};

function corpusInfo(name) {
  const c = CORPORA[name];
  if (!c) throw new Error(`Unknown corpus "${name}". Use: ${Object.keys(CORPORA).join(', ')}`);
  // কিছু archive সরাসরি ফোল্ডারে খোলে, কিছু উপ-ফোল্ডারে; দুই জায়গাতেই খোঁজা
  if (!fs.existsSync(c.file)) {
    const alt = path.join(path.dirname(path.dirname(c.file)), path.basename(c.file));
    const alt2 = path.join(path.dirname(c.file), path.basename(c.file, '-sentences.txt'), path.basename(c.file));
    if (fs.existsSync(alt)) c.file = alt; else if (fs.existsSync(alt2)) c.file = alt2;
  }
  if (!fs.existsSync(c.file)) {
    throw new Error(`Corpus file not found: ${c.file}\nRun: node scripts/download-data.js`);
  }
  return c;
}

/** Leipzig ফরম্যাট: প্রতি লাইনে "id<TAB>বাক্য" */
function readSentences(name) {
  const text = fs.readFileSync(corpusInfo(name).file, 'utf8');
  return text.split('\n').map((line) => {
    const tab = line.indexOf('\t');
    return tab >= 0 ? line.slice(tab + 1).trim() : line.trim();
  }).filter(Boolean);
}

/** শব্দ → কতবার এসেছে, আর প্রথম যে বাক্যে পাওয়া গেছে */
function vocabulary(sentences) {
  const freq = new Map();
  const example = new Map();
  let tokens = 0;
  for (const s of sentences) {
    for (const w of Spell.tokenize(s)) {
      tokens++;
      freq.set(w, (freq.get(w) || 0) + 1);
      if (!example.has(w)) example.set(w, s);
    }
  }
  return { freq, example, tokens };
}

/** নির্দিষ্ট seed-এর random সংখ্যা, যাতে ফলাফল আবার চালালেও একই আসে */
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sample(array, n, seed) {
  const r = rng(seed);
  const copy = array.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function ensureResults() {
  if (!fs.existsSync(RESULTS)) fs.mkdirSync(RESULTS, { recursive: true });
  return RESULTS;
}

function writeTsv(file, header, rows) {
  const clean = (v) => String(v).replace(/[\t\r\n]+/g, ' ');
  const body = [header.join('\t')].concat(rows.map((r) => r.map(clean).join('\t'))).join('\n');
  fs.writeFileSync(file, body + '\n', 'utf8');
}

function readTsv(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
  const header = lines[0].split('\t');
  return lines.slice(1).map((l) => {
    const cells = l.split('\t');
    const row = {};
    header.forEach((h, i) => { row[h] = cells[i] === undefined ? '' : cells[i]; });
    return row;
  });
}

/** Hunspell bn_BD অভিধান nspell দিয়ে লোড (না থাকলে null) */
function loadHunspell() {
  let nspell;
  try {
    nspell = require('nspell');
  } catch (e) {
    return null;
  }
  const dir = path.join(EXTERNAL, 'hunspell-bn_BD');
  const aff = path.join(dir, 'bn_BD.clean.aff');
  const dic = path.join(dir, 'bn_BD.dic');
  if (!fs.existsSync(aff) || !fs.existsSync(dic)) return null;
  return nspell(fs.readFileSync(aff), fs.readFileSync(dic));
}

const pct = (a, b) => (b ? (100 * a / b) : 0);
const fmt = (x, d = 2) => Number(x).toFixed(d);

module.exports = {
  Spell, ROOT, EXTERNAL, RESULTS, CORPORA, readSentences, vocabulary, rng, sample,
  ensureResults, writeTsv, readTsv, loadHunspell, pct, fmt
};
