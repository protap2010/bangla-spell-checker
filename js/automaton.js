/*
 * ষত্ব ও ণত্ব বিধানের finite automaton (DFA)
 *
 * spellchecker.js নিয়মগুলো সাধারণ code দিয়ে লেখে। এই ফাইলে একই নিয়ম লেখা হয়েছে
 * স্পষ্ট অবস্থা (state) আর রূপান্তর (transition) দিয়ে, ঠিক Theory of Computation-এর
 * DFA-র মতো। মূল্যায়নে দুটোকে পুরো corpus-এ চালিয়ে দেখা হয় তারা একই ফল দেয় কিনা।
 * এতে প্রমাণ হয় নিয়মগুলো একটা regular language, আর code সেই তত্ত্বের সাথে মেলে।
 *
 * এখানে কোনো ব্যতিক্রম বা অভিধান নেই, শুধু নিয়মের কাঠামো (raw detection)।
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BanglaAutomaton = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RI = 'ঋ', RI_KAR = 'ৃ', RA = 'র', HASANTA = '্';
  const SA = 'স', SSA = 'ষ', NA = 'ন';
  const TT = new Set(['ট', 'ঠ']); // ট ঠ

  // ---------- ষত্ব DFA ----------
  // অক্ষরের শ্রেণি: K = ঋ/ৃ, R = র, H = ্, S = স, T = ট/ঠ, O = অন্য সব
  function shatvaClass(c) {
    if (c === RI || c === RI_KAR) return 'K';
    if (c === RA) return 'R';
    if (c === HASANTA) return 'H';
    if (c === SA) return 'S';
    if (TT.has(c)) return 'T';
    return 'O';
  }

  // অবস্থা:
  //  q0  সাধারণ                 qK  এইমাত্র ঋ বা ৃ
  //  qR  এইমাত্র র (স্বরসহ)       qRH এইমাত্র র্ (রেফ)
  //  qH  এইমাত্র ্               qRP এইমাত্র ্র (র-ফলা)
  //  qP1 র-ফলার পরে স (অপেক্ষমাণ)  qP2 তার পরে ্ (অপেক্ষমাণ)
  // রূপান্তরের ফল: [পরের অবস্থা, নির্গমন]; নির্গমন = 'S1' | 'S2' | 'S3' | null
  const SHATVA_TABLE = {
    q0:  { K: 'qK', R: 'qR', H: 'qH',  S: 'q0',      T: 'q0',      O: 'q0' },
    qK:  { K: 'qK', R: 'qR', H: 'qH',  S: 'q0:S1',   T: 'q0',      O: 'q0' },
    qR:  { K: 'qK', R: 'qR', H: 'qRH', S: 'q0',      T: 'q0',      O: 'q0' },
    qRH: { K: 'qK', R: 'qR', H: 'qH',  S: 'q0:S2',   T: 'q0',      O: 'q0' },
    qH:  { K: 'qK', R: 'qRP', H: 'qH', S: 'q0',      T: 'q0',      O: 'q0' },
    qRP: { K: 'qK', R: 'qR', H: 'qRH', S: 'qP1:pend', T: 'q0',     O: 'q0' },
    qP1: { K: 'qK', R: 'qR', H: 'qP2', S: 'q0',      T: 'q0',      O: 'q0' },
    qP2: { K: 'qK', R: 'qRP', H: 'qH', S: 'q0',      T: 'q0:S3',   O: 'q0' }
  };

  function runShatva(chars) {
    const found = [];
    let state = 'q0';
    let pending = -1;
    for (let i = 0; i < chars.length; i++) {
      const [next, out] = SHATVA_TABLE[state][shatvaClass(chars[i])].split(':');
      if (out === 'pend') pending = i;
      else if (out === 'S3') found.push({ index: pending, rule: 'S3' });
      else if (out) found.push({ index: i, rule: out });
      if (next !== 'qP1' && next !== 'qP2') pending = -1;
      state = next;
    }
    return found.sort((a, b) => a.index - b.index);
  }

  // ---------- ণত্ব DFA ----------
  const VOWEL_SIGNS = 'ািীুূৃৄেৈোৌৗ';
  const INDEPENDENT_VOWELS = 'অআইঈউঊঋঌএঐওঔ';
  const ALLOWED = new Set((VOWEL_SIGNS + INDEPENDENT_VOWELS +
    'কখগঘঙ' + 'পফবভম' + 'যয়়হং' + HASANTA).split(''));
  const TRIGGERS = new Set([RI, RI_KAR, RA, SSA]);

  // অক্ষরের শ্রেণি: G = ট্রিগার (ঋ ৃ র ষ), N = ন, H = ্, A = অনুমোদিত (স্বর, ক-বর্গ, প-বর্গ, য, য়, হ, ং), B = বাধা
  function natvaClass(c) {
    if (TRIGGERS.has(c)) return 'G';
    if (c === NA) return 'N';
    if (c === HASANTA) return 'H';
    if (ALLOWED.has(c)) return 'A';
    return 'B';
  }

  // অবস্থা: n0 কোনো ট্রিগার নেই | nD এইমাত্র ট্রিগার | nDH ট্রিগার + ্ | nI ট্রিগারের পরে অনুমোদিত বর্ণ
  const NATVA_TABLE = {
    n0:  { G: 'nD', N: 'n0',    H: 'n0',  A: 'n0', B: 'n0' },
    nD:  { G: 'nD', N: 'n0:N1', H: 'nDH', A: 'nI', B: 'n0' },
    nDH: { G: 'nD', N: 'n0:N1', H: 'nI',  A: 'nI', B: 'n0' },
    nI:  { G: 'nD', N: 'n0:N2', H: 'nI',  A: 'nI', B: 'n0' }
  };

  function runNatva(chars) {
    const found = [];
    let state = 'n0';
    for (let i = 0; i < chars.length; i++) {
      const [next, out] = NATVA_TABLE[state][natvaClass(chars[i])].split(':');
      if (out) found.push({ index: i, rule: out });
      state = next;
    }
    return found;
  }

  return { runShatva, runNatva, SHATVA_TABLE, NATVA_TABLE };
});
