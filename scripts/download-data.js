/*
 * মূল্যায়নের বাইরের ডেটা নামানো (একবারই লাগে)।
 *   node scripts/download-data.js
 *
 * - Leipzig Corpora Collection: বাংলা সংবাদ ২০২০, Wikipedia ২০২১, newscrawl ২০১৭ ও ২০১১, প্রতিটায় ১ লাখ বাক্য (CC BY)
 * - Hunspell bn_BD অভিধান (LibreOffice dictionaries repository), তুলনার জন্য
 *
 * Windows 10/11-এ curl আর tar আগে থেকেই থাকে।
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EXTERNAL } = require('./lib/common.js');

const UA = 'BanglaSpellResearch/1.0';
const LEIPZIG = 'https://downloads.wortschatz-leipzig.de/corpora/';
const HUNSPELL = 'https://raw.githubusercontent.com/LibreOffice/dictionaries/master/bn_BD/';

function download(url, file) {
  console.log('Downloading', url);
  execFileSync('curl', ['-sSfL', '-A', UA, '-o', file, url], { stdio: 'inherit' });
}

function corpus(folder, name) {
  const dir = path.join(EXTERNAL, folder);
  if (fs.existsSync(path.join(dir, name, `${name}-sentences.txt`)) || fs.existsSync(path.join(dir, `${name}-sentences.txt`))) {
    console.log('Already present:', name);
    return;
  }
  fs.mkdirSync(dir, { recursive: true });
  const archive = path.join(dir, `${name}.tar.gz`);
  download(`${LEIPZIG}${name}.tar.gz`, archive);
  // ফোল্ডারের ভেতর থেকে আপেক্ষিক নামে চালানো, কারণ Git-এর tar "C:" অংশকে network ঠিকানা ভাবে
  execFileSync('tar', ['-xzf', path.basename(archive)], { stdio: 'inherit', cwd: dir });
  fs.unlinkSync(archive);
}

function hunspell() {
  const dir = path.join(EXTERNAL, 'hunspell-bn_BD');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['bn_BD.aff', 'bn_BD.dic']) {
    if (!fs.existsSync(path.join(dir, f))) download(HUNSPELL + f, path.join(dir, f));
  }
  // কিছু লাইনের শেষে বাড়তি '$' আছে, যা Hunspell-এর JavaScript রূপ (nspell) পড়তে পারে না; সেটা সরানো কপি
  const aff = fs.readFileSync(path.join(dir, 'bn_BD.aff'), 'utf8');
  fs.writeFileSync(path.join(dir, 'bn_BD.clean.aff'), aff.replace(/\$[ \t]*$/gm, ''), 'utf8');
  console.log('Hunspell bn_BD ready');
}

corpus('leipzig-news', 'ben_news_2020_100K');
corpus('leipzig-wiki', 'ben_wikipedia_2021_100K');
// নতুন, আগে না দেখা test set (বিদেশি শব্দ চেনার ব্যবস্থা যাচাইয়ের জন্য) আর আসল ভুল সংগ্রহের corpus
corpus('leipzig-crawl17', 'ben_newscrawl_2017_100K');
corpus('leipzig-crawl11', 'ben_newscrawl_2011_100K');
hunspell();
console.log('Done. Data in', EXTERNAL);
