/*
 * Automated test — চালাতে:  node --test   (অথবা  npm test)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkWord: check, checkText, fixText } = require('../js/spellchecker.js');
const automaton = require('../js/automaton.js');
const Spell = require('../js/spellchecker.js');

// নিয়মের test-এ অভিধান-veto বন্ধ থাকে, যাতে শুধু নিয়মগুলো যাচাই হয়
const RULES_ONLY = { veto: false };
const checkWord = (w, personal) => check(w, personal, RULES_ONLY);

const n = (s) => s.normalize('NFC');

// আপনার university-র তালিকা: ঋ-কার ও র-এর পরে ষ
const SHATVA_WORDS = [
  'কৃষক', 'বৃষ', 'দৃষ্টি', 'কৃষ্টি', 'সৃষ্টি', 'বর্ষণ', 'বর্ষা', 'ঋষি', 'কর্ষণ', 'কর্ষ', 'তৃষা', 'বরষা',
  'উৎকর্ষ', 'উৎকৃষ্ট', 'ঘৃষ্ট', 'হৃষ্ট', 'দৃষ্ট', 'পৃষ্ঠা', 'মহর্ষি', 'নিকৃষ্ট', 'প্রকৃষ্ট', 'অদৃষ্ট',
  'আকৃষ্ট', 'পৃষ্ঠ', 'ভ্রষ্ট', 'স্রষ্টা', 'বিকর্ষণ', 'আকর্ষণ', 'হর্ষ', 'বিমর্ষ', 'রাজর্ষি', 'নববর্ষ',
  'পর্ষদ', 'বর্ষ', 'বার্ষিক', 'মহাকর্ষ', 'অভিকর্ষ', 'অধিবর্ষ', 'কৃষ্ণ', 'তৃষ্ণা', 'ধর্ষণ', 'কৃষ্য',
  'শীর্ষ', 'দ্রষ্টব্য'
];

// নিত্য-ষ শব্দ (আভাষ বাদে; ওটা প্রমিত বানানে আভাস)
const NITYA_SHA_WORDS = [
  'আষাঢ়', 'শেষ', 'ঈষৎ', 'মেষ', 'ভাষা', 'কলুষ', 'ভাষ্য', 'মানুষ', 'ষোড়শ', 'কোষ', 'পৌষ', 'রোষ', 'ষট',
  'পুরুষ', 'ষণ্ড', 'প্রত্যূষ', 'ভাষণ', 'অভিলাষ', 'পোষণ', 'ঊষর', 'তোষণ', 'ঊষা', 'শোষণ', 'বিশেষ',
  'ভূষণ', 'সরিষা', 'দূষণ', 'ঔষধ', 'বিষাণ', 'ষড়যন্ত্র', 'পাষাণ', 'বাষ্প', 'মহিষ'
];

test('ষত্ব: সঠিক শব্দে কোনো ভুল ধরা হয় না', () => {
  for (const w of SHATVA_WORDS) assert.equal(checkWord(w), null, w);
});

test('ষত্ব: ষ-এর জায়গায় স লিখলে ধরে, আর সঠিক বানান প্রস্তাব করে', () => {
  // বরষা বাদ: র-এর পরে স্বর থাকলে নিয়মটা নিশ্চিত না (সরস, পরস্পর সঠিক)
  for (const correct of SHATVA_WORDS.filter((w) => w !== 'বরষা')) {
    const wrong = correct.replace(/ষ/g, 'স');
    const r = checkWord(wrong);
    assert.ok(r, `ধরা উচিত ছিল: ${wrong}`);
    assert.equal(r.severity, 'error', wrong);
    assert.equal(r.suggestion, n(correct), wrong);
  }
});

test('ষত্ব: কোন নিয়মে ধরা পড়ল তা ঠিক আছে', () => {
  assert.equal(checkWord('কৃসক').rules[0].id, 'S1');
  assert.equal(checkWord('ঋসি').rules[0].id, 'S1');
  assert.equal(checkWord('বর্সা').rules[0].id, 'S2');
  assert.equal(checkWord('ভ্রস্ট').rules[0].id, 'S3');
});

test('নিত্য-ষ শব্দে কোনো ভুল ধরা হয় না', () => {
  for (const w of NITYA_SHA_WORDS) assert.equal(checkWord(w), null, w);
});

test('শ আর স সঠিক থাকলে ধরা হয় না (দর্শন, সরস, প্রসাদ)', () => {
  const words = ['দর্শন', 'স্পর্শ', 'বর্শা', 'আদর্শ', 'দৃশ্য', 'কৃশ', 'সরস', 'নীরস', 'পরস্পর',
    'প্রসাদ', 'প্রস্তাব', 'প্রসঙ্গ', 'প্রস্তুত', 'ত্রস্ত'];
  for (const w of words) assert.equal(checkWord(w), null, w);
});

test('ণত্ব: নিশ্চিত ভুল (ঠিক পরে ন)', () => {
  const cases = { 'ঋন': 'ঋণ', 'তৃন': 'তৃণ', 'বর্ন': 'বর্ণ', 'কারন': 'কারণ', 'ভাষন': 'ভাষণ',
    'প্রনাম': 'প্রণাম', 'পূর্ন': 'পূর্ণ', 'নির্নয়': 'নির্ণয়', 'উষ্ন': 'উষ্ণ', 'কৃষ্ন': 'কৃষ্ণ',
    'ব্যাকরন': 'ব্যাকরণ', 'উদাহরন': 'উদাহরণ', 'বর্ষন': 'বর্ষণ' };
  for (const [wrong, right] of Object.entries(cases)) {
    const r = checkWord(wrong);
    assert.ok(r, wrong);
    assert.equal(r.severity, 'error', wrong);
    assert.equal(r.rules[0].id, 'N1', wrong);
    assert.equal(r.suggestion, n(right), wrong);
  }
});

test('ণত্ব: সম্ভাব্য ভুল (মাঝে স্বর, ক-বর্গ, প-বর্গ, য, য়, হ)', () => {
  const cases = { 'প্রমান': 'প্রমাণ', 'শ্রবন': 'শ্রবণ', 'গ্রহন': 'গ্রহণ', 'রামায়ন': 'রামায়ণ',
    'পরিনাম': 'পরিণাম', 'প্রবীন': 'প্রবীণ', 'অর্পন': 'অর্পণ', 'তরুন': 'তরুণ', 'প্রমানিত': 'প্রমাণিত' };
  for (const [wrong, right] of Object.entries(cases)) {
    const r = checkWord(wrong);
    assert.ok(r, wrong);
    assert.equal(r.severity, 'warning', wrong);
    assert.equal(r.rules[0].id, 'N2', wrong);
    assert.equal(r.suggestion, n(right), wrong);
  }
});

test('ণত্ব: মাঝে অন্য বর্ণ থাকলে বা ত-বর্গের সাথে যুক্ত ন হলে ধরা হয় না', () => {
  const words = ['রচনা', 'রতন', 'অর্জন', 'প্রধান', 'প্রয়োজন', 'প্রসন্ন', 'রন্ধন', 'গ্রন্থ',
    'প্রান্ত', 'বৃন্ত', 'রান্না', 'বর্ণনা', 'পরিবর্তন', 'নির্বাচন', 'প্রধানমন্ত্রী'];
  for (const w of words) assert.equal(checkWord(w), null, w);
});

test('সমাস, ক্রিয়াপদ আর বিদেশি শব্দে ভুল ধরা হয় না', () => {
  const words = ['দুর্নীতি', 'দুর্নাম', 'অন্তর্নিহিত', 'রবীন্দ্রনাথ', 'রবীন্দ্রনাথের', 'ইন্দ্রনীল',
    'সর্বনাম', 'পুনর্নির্মাণ', 'ত্রিনয়ন', 'করেন', 'করুন', 'ধরেন', 'পারেন', 'করবেন', 'পারবেন',
    'করেনি', 'পুরানো', 'সারানো', 'বেরোনো', 'নার্স', 'জার্সি', 'কোর্স', 'কোর্সের', 'পার্সেল',
    'ইউনিভার্সিটি', 'ট্রেন', 'ইন্টারনেট', 'কর্নার', 'জার্নাল', 'লার্নিং', 'ধরন', 'ধরনের'];
  for (const w of words) assert.equal(checkWord(w), null, w);
});

test('প্রচলিত ভুল বানানের তালিকা, বিভক্তিসহ', () => {
  const cases = { 'আভাষ': 'আভাস', 'পুরষ্কার': 'পুরস্কার', 'নমষ্কার': 'নমস্কার', 'পরিস্কার': 'পরিষ্কার',
    'ঘন্টা': 'ঘণ্টা', 'ঘন্টার': 'ঘণ্টার', 'ষ্টেশনে': 'স্টেশনে', 'বিষন্ন': 'বিষণ্ণ' };
  for (const [wrong, right] of Object.entries(cases)) {
    const r = checkWord(wrong);
    assert.ok(r, wrong);
    assert.equal(r.rules[0].id, 'D', wrong);
    assert.equal(r.suggestion, n(right), wrong);
  }
});

test('ব্যক্তিগত অভিধানে রাখা শব্দ আর ধরা হয় না', () => {
  assert.ok(checkWord('অরুন'));
  assert.equal(checkWord('অরুন', new Set([n('অরুন')])), null);
});

test('সমাসের সীমানা, "-িনি" আর "-ুন" ক্রিয়াপদ, আর ভুল "৷" চিহ্ন', () => {
  for (const w of ['পরিবহন', 'গণপরিবহন', 'গৃহহীন', 'কর্মহীন', 'সর্বনিম্ন', 'কার্যনির্বাহী', 'পারিনি',
    'করিনি', 'রাখুন', 'করোনাকালে', 'মার্কিনিদের', 'এধরনের', 'সবধরনের', 'ব্রেকিংনিউজ']) {
    assert.equal(checkWord(w), null, w);
  }
  // আসল ভুলগুলো তবুও ধরা পড়ে
  assert.equal(checkWord('তরুন').suggestion, n('তরুণ'));
  assert.equal(checkWord('শ্রেনি').suggestion, n('শ্রেণি'));
  assert.equal(checkWord('করুনা').suggestion, n('করুণা'));
  assert.equal(checkWord('ত্রান').suggestion, n('ত্রাণ'));
  // "৷" (U+09F7) শব্দের অংশ নয়
  assert.deepEqual(Spell.tokenize('করেন৷ পারেননি৷'), [n('করেন'), n('পারেননি')]);
});

test('finite automaton আর নিয়মের engine একই ফল দেয়', () => {
  const words = ['কৃসক', 'বর্সা', 'ভ্রস্ট', 'স্রস্টা', 'প্রসাদ', 'ত্রস্ত', 'কারন', 'প্রমান', 'রচনা', 'কৃস্ন',
    'উষ্ন', 'বর্ষন', 'অর্পন', 'রামায়ন', 'দর্শন', 'পরস্পর', 'ব্যাকরন', 'নির্নয়'].map(n);
  const ALL_OFF = { joinedNaFilter: false, compoundFilter: false, verbFilter: false };
  for (const w of words) {
    const chars = Array.from(w);
    const engineS = Spell.internals.shatvaIssues(chars);
    assert.deepEqual(automaton.runShatva(chars), engineS, 'shatva ' + w);
    engineS.forEach((f) => { chars[f.index] = 'ষ'; });
    assert.deepEqual(automaton.runNatva(chars), Spell.internals.natvaIssues(chars, { ...Spell.DEFAULT_OPTIONS, ...ALL_OFF }), 'natva ' + w);
  }
});

test('অভিধান-veto: নাম আর বিদেশি শব্দে দাগ পড়ে না, আসল ভুলে পড়ে', () => {
  assert.equal(check('রহমান'), null);
  assert.equal(check('চেয়ারম্যান'), null);
  assert.ok(check('কারনে'));
  assert.ok(check('বর্সা'));
});

test('পুরো লেখা: অবস্থান (start/end) ঠিক আছে আর সঠিক শব্দগুলো ধরা পড়ে', () => {
  const sample = require('../js/data.js').sample;
  const { text, issues, words } = checkText(sample);
  assert.ok(words > 40);
  for (const i of issues) assert.equal(text.slice(i.start, i.end), i.word);
  const flagged = issues.map((i) => i.word);
  const expected = ['কৃসক', 'বর্সা', 'দৃস্টি', 'প্রমান', 'ঋন', 'ভাষন', 'পুরষ্কার', 'আভাষ', 'ঘন্টা'].map(n);
  assert.deepEqual(flagged, expected);
  assert.equal(issues.filter((i) => i.severity === 'warning').length, 1);
});

test('fixText: নিশ্চিত ভুল ঠিক করে, সম্ভাব্যটা রেখে দেয় (চাইলে সেটাও ঠিক করে)', () => {
  assert.equal(fixText('কৃসক বর্সা প্রমান'), n('কৃষক বর্ষা প্রমান'));
  assert.equal(fixText('কৃসক বর্সা প্রমান', { includeWarnings: true }), n('কৃষক বর্ষা প্রমাণ'));
});

test('আপনার university-র লেখা থেকে তিনটা ভুল ধরা পড়ে', () => {
  const doc = '* নিচের শব্দ গুলো এই নিয়ম আনুসরন করে । নিচেয় কিছু উধাহরন দেখানো হলঃ কৃষক ( প্রমানিত)';
  const flagged = checkText(doc).issues.map((i) => [i.word, i.suggestion]);
  assert.deepEqual(flagged, [
    [n('আনুসরন'), n('আনুসরণ')],
    [n('উধাহরন'), n('উধাহরণ')],
    [n('প্রমানিত'), n('প্রমাণিত')]
  ]);
});

test('বিদেশি শব্দের filter: বিদেশি ধাঁচের শব্দ বাদ, দেশি ভুল থেকে যায়', () => {
  for (const w of ['ডিস্ট্রিবিউটার্স', 'ইন্টারভিউয়ার্স', 'ক্যারিবিয়ানস']) {
    assert.ok(check(w, undefined, { foreignFilter: false, veto: false }), 'নিয়মে ধরা পড়ার কথা: ' + w);
    assert.equal(check(w), null, 'filter-এ বাদ পড়ার কথা: ' + w);
  }
  for (const w of ['কারনে', 'সাধারন', 'ঘোষনা', 'বর্সা', 'কৃসক', 'ব্যাকরন']) assert.ok(check(w), w);
});
