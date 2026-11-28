/*
 * Paper (English). সব সংখ্যা results/ থেকে আসে।
 * results/agreement.json থাকলে (দ্বিতীয় যাচাইকারীর পরে) inter-annotator agreement নিজে থেকে যোগ হয়।
 */
'use strict';

const fs = require('fs');
const path = require('path');

module.exports = function (R) {
  const { ev, pr } = R;
  const RE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'results', 'real-errors.json'), 'utf8'));
  const agreementFile = path.join(__dirname, '..', 'results', 'agreement.json');
  const AG = fs.existsSync(agreementFile) ? JSON.parse(fs.readFileSync(agreementFile, 'utf8')) : null;
  const DATA = require('../js/data.js');
  const FM = ev.foreignModel;
  const f1 = (x) => Number(x).toFixed(1);
  const f2 = (x) => Number(x).toFixed(2);
  const n = (x) => Number(x).toLocaleString('en-US');
  const fr = ev.flagRates;
  const b = ev.benchmark, bf = ev.benchmarkFresh;
  const cc = b.correctionComparison;
  const loc = ['spellchecker.js', 'automaton.js', 'data.js', 'app.js']
    .map((fname) => fs.readFileSync(path.join(__dirname, '..', 'js', fname), 'utf8').split('\n').length)
    .reduce((a, c) => a + c, 0);
  const totalTokens = fr.dev.tokens + fr.test.tokens + fr.fresh.tokens;
  const gnrW = b.governedNonReal.res, gnrF = bf.governedNonReal.res;
  const pw = pr.wiki, pf = pr.fresh;
  const reAll = RE.all, reUnder = RE.underOnly, reGov = RE.underGoverned, reOver = RE.overOnly;
  const neLwFreshD = pf.D.overall.faComposition.NE + pf.D.overall.faComposition.LW;

  const sysName = {
    A: 'A: rules only', B: 'B: A + linguistic filters', C: 'C: B + curated lexicons',
    D: 'D: C + veto list', E: 'E: C + full Hunspell veto', F: 'F: D + loanword filter',
    H: 'H: Hunspell bn_BD', G: 'G: F, then Hunspell'
  };

  const annotationSentence = AG
    ? `Two annotators labelled the samples independently; Cohen's κ was ${f2(AG.kappa)} on the four-way label and ${f2(AG.kappaBinary)} on the binary error/non-error decision, and disagreements were adjudicated.`
    : 'All samples were labelled by the author.';
  const limitationAnnotation = AG
    ? 'Inter-annotator agreement was measured on the annotation samples only.'
    : 'All annotation was done by a single annotator, so inter-annotator agreement is not reported.';

  return {
    title: 'Finite-State Detection and Correction of Ṣatva–Ṇatva Spelling Errors in Bangla: A Rule–Lexicon Hybrid with Corpus-Based Evaluation',
    authors: [{ name: 'Protap Mollick', aff: 'Independent Researcher, Narsingdi, Bangladesh', email: 'protap2010@gmail.com' }],
    abstract:
      'Bangla orthography distinguishes the retroflex sibilant ষ and nasal ণ from their dental counterparts স and ন through the ṣatva and ṇatva rules inherited from Sanskrit, and confusing them is among the most frequent spelling errors in edited text. ' +
      'We formalise both rules as regular languages, compile them into deterministic finite automata and build an explainable checker that flags violations, names the rule involved and proposes a single-character correction. ' +
      'False alarms are suppressed by linguistic filters, curated lexicons, a veto list derived automatically from the Hunspell bn_BD dictionary, and a character n-gram classifier that recognises loanwords and names. ' +
      `We evaluate on ${f1(totalTokens / 1e6)} million tokens with a development set, a held-out test set and a fresh test set that was not opened until the system was frozen, and on ${n(RE.labels.REAL)} naturally occurring errors mined from a fourth corpus. ` +
      `The automata agree with the implementation on all ${n(ev.automaton.typesChecked)} word types. On the fresh test set the loanword filter lowers the flag rate from ${f2(fr.fresh.systems.D.per1000)} to ${f2(fr.fresh.systems.F.per1000)} per 1,000 tokens and raises precision from ${f1(pf.D.overall.precisionTokens)}% to ${f1(pf.F.overall.precisionTokens)}% (${f1(pf.F.overall.nativePrecisionTokens)}% on native vocabulary), while detecting ${f1(gnrF.F.recall)}% of injected rule-governed errors. ` +
      `On real errors, the rule-governed cases are corrected with ${f1(reGov.F.correction)}% accuracy against ${f1(reGov.H.correction)}% for Hunspell, and a cascade that applies the rules before Hunspell raises top-1 correction on all real errors from ${f1(reAll.H.correction)}% to ${f1(reAll.G.correction)}%. ` +
      `We also find that ${f1(100 * RE.over / RE.labels.REAL)}% of real errors write ষ/ণ where স/ন is correct, a direction the classical rules do not address.`,
    keywords: 'Bangla, spelling correction, ṣatva, ṇatva, finite automata, regular languages, loanword detection, low-resource NLP',

    sections: [
      {
        h: 'I. Introduction',
        blocks: [
          'Bangla has more than 250 million speakers, and its standard orthography, maintained by the Bangla Academy [1], keeps four letters whose pronunciation has largely merged in speech: the dental and retroflex sibilants স and ষ, and the dental and retroflex nasals ন and ণ. Their distribution follows two rules inherited from Sanskrit grammar, ṣatva-vidhāna and ṇatva-vidhāna [2]. Because the letters sound alike, writers frequently confuse them. In the 100,000 news sentences we use for development, the misspelling কারনে (for কারণে, "because of") alone occurs 96 times.',
          'General-purpose spell checkers for Bangla are dictionary-based, such as Hunspell with the bn_BD dictionary [3], or use phonetic encodings [4], [5] and, more recently, neural language models [6]. A dictionary flags a word only when it is unknown, cannot say which rule is broken, and ranks suggestions by edit distance. For the non-word বর্সা, for example, Hunspell proposes বর্শা ("spear") before the intended বর্ষা ("rain"). Neural models need training data and computation, and their decisions are hard to explain to learners.',
          'This work began as an exercise in a Theory of Computation course, where the ṣatva rule was written as a context-free grammar. We show that both rules describe regular languages and turn that observation into a working checker. Our contributions are:',
          { type: 'list', ordered: true, items: [
            'A formalisation of the ṣatva and ṇatva rules as regular languages, explicit deterministic automata, and a proof that the rule component of the checker remains regular; the automata are verified against the implementation on every word type of three corpora.',
            'An explainable, offline, open-source checker for the browser and the command line that combines the rules with linguistic filters, an automatically derived dictionary veto, and a lightweight character n-gram loanword and name classifier trained only on development data.',
            `An evaluation on ${f1(totalTokens / 1e6)} million tokens with development, held-out and fresh test sets: flag rates, an ablation over seven system variants, injected-error recall, and stratified manual precision.`,
            `A benchmark of ${n(RE.labels.REAL)} naturally occurring ষ/স and ণ/ন errors mined from news text, on which we compare the checker with Hunspell and with a rules-then-dictionary cascade, and an analysis of error directions that the classical rules do not cover.`
          ] }
        ]
      },
      {
        h: 'II. Background',
        blocks: [
          { type: 'h3', text: 'A. The ṇatva rule' },
          'Pāṇini states that n becomes ṇ after r or ṣ within the same word (Aṣṭādhyāyī 8.4.1, *raṣābhyāṃ no ṇaḥ samānapade*), even when vowels, h, y, v, r, a velar or a labial consonant intervene (8.4.2) [2]. Bangla school grammars restate the rule with the triggers ঋ, ঋ-kār (ৃ), র and ষ, and the permitted interveners: vowels, the ক and প series, য, য়, হ and ং. Examples are ঋণ, বর্ণ, কারণ and, with interveners, প্রমাণ, শ্রবণ and রামায়ণ. The rule does not apply to ন joined with a dental stop (গ্রন্থ, রন্ধন), across compound boundaries (দুর্নীতি, রবীন্দ্রনাথ), or to tadbhava, deshi and foreign words (ধরন, করেন, ইন্টারনেট).',
          { type: 'h3', text: 'B. The ṣatva rule' },
          'In Sanskrit, s becomes ṣ after i, u, ṛ, r or a velar in particular morphological positions (8.3.57–8.3.59) [2]. Bangla teaching reduces this to "ষ after ঋ-kār and র" (কৃষক, বর্ষা, ভ্রষ্ট), together with a list of words that always contain ষ (nitya-ṣa words such as আষাঢ়, ভাষা and মানুষ). We implement three surface contexts: S1, ঋ or ৃ before স; S2, a reph (র্) before স; and S3, a র-phalā before স joined with ট or ঠ.',
          { type: 'h3', text: 'C. Encoding' },
          'Bangla occupies the Unicode block U+0980–U+09FF [7]. A reph is stored as র followed by the virāma ্ and therefore precedes the following consonant in memory, which places the trigger immediately before the target letter. Some letters, such as য়, have precomposed and decomposed forms, so all text is first normalised to NFC.'
        ]
      },
      {
        h: 'III. Related Work',
        blocks: [
          'Spelling correction has been studied since Damerau [8] and Levenshtein [9]. Kukich [10] surveys the classic approaches, and the noisy-channel model of Kernighan et al. [11] made correction probabilistic. Rewrite rules of the kind used in phonology can be compiled into finite-state transducers [12], [13], and weighted finite-state spell checkers have been built for morphologically rich, less-resourced languages [14]. Hunspell [3] combines a lexicon with affix rules and is the default checker in LibreOffice and Firefox.',
          'For Bangla, UzZaman and Khan proposed phonetic encodings to improve suggestion ranking [4], [5]. Pretrained models such as BanglaBERT [6] support downstream tasks but do not explain their corrections. To our knowledge, no prior work formalises the ṣatva and ṇatva rules as automata or measures their coverage and precision on large corpora and on naturally occurring errors. Our system is complementary to dictionary and neural checkers: it targets one frequent, well-defined class of errors with transparent rules.'
        ]
      },
      {
        h: 'IV. Formalisation',
        blocks: [
          'Let Σ be the set of Bangla code points after NFC normalisation. Write K = {ঋ, ৃ}, T = {ঋ, ৃ, র, ষ} for the ṇatva triggers, and A for the permitted interveners (vowels and vowel signs, ক–ঙ, প–ম, য, য়, হ, ং and ্). The words that violate the three ṣatva contexts form the language',
          { type: 'eq', text: 'L_{S} = Σ∗ (K | র্) স Σ∗  ∪  Σ∗ ্র স ্ (ট | ঠ) Σ∗' },
          'and the words in which a dental ন should be retroflex form',
          { type: 'eq', text: 'L_{N} = Σ∗ T A∗ ন Σ∗' },
          'Both are given by regular expressions and are therefore regular [15]. Fig. 1 shows the minimal automaton for S1 and S2. Our implementation (`automaton.js`) uses an 8-state DFA for ṣatva, with two extra states that delay the S3 decision until ্ট or ্ঠ is seen, and a 4-state DFA for ṇatva whose states record whether the last trigger was immediate (N1) or separated by interveners (N2).',
          { type: 'figure', src: 'dfa.svg', caption: 'Fig. 1. Minimal DFA recognising ṣatva violations of types S1 and S2. Dashed edges return to q₀ on any other symbol; q_{E} is accepting, so a word is flagged when the automaton reaches it.' },
          '**Proposition 1.** Let E (exceptions), F (free morphemes), V (veto list), X (verb endings) and S (suffixes) be finite sets of strings. The set of words flagged by the rule component of the checker is a regular language.',
          '*Proof sketch.* L_{S} and L_{N} are regular. The exception test accepts words in (E·S) ∪ E′Σ⁺ ∪ Σ⁺E′S, where E′ ⊆ E; each term is a finite union of concatenations of regular sets. The morpheme-boundary filter removes Σ∗T A∗ u ন v Σ∗ for the finitely many decompositions m = u ন v with m ∈ F; the joined-nasal filter removes Σ∗ ন ্ D Σ∗ for a finite set D; the verb filter removes Σ∗ T A∗ w for the finitely many w ∈ X. The flagged set is a Boolean combination of these languages, and regular languages are closed under union, intersection and complement [15]. ∎',
          'The loanword classifier of Section V is a linear model over character n-grams of bounded length. Its decision depends on n-gram counts and is not finite-state in general, but it is applied only as a final filter. Because each correction rewrites a single position (স→ষ or ন→ণ), the corrector is a finite-state transducer in the sense of Kaplan and Kay [12]. The grammar written in the course was context-free, but Proposition 1 shows that a right-linear grammar, the lowest level of the Chomsky hierarchy [16], suffices.'
        ]
      },
      {
        h: 'V. System Design',
        blocks: [
          { type: 'figure', src: 'pipeline.svg', caption: 'Fig. 2. Processing pipeline. Lexical checks run first; the automata propose corrections; linguistic filters, the veto list and the loanword classifier suppress likely false alarms.' },
          'Fig. 2 shows the pipeline. Text is normalised to NFC and split into maximal runs of Bangla letters; digits and currency or fraction signs are excluded, since writers often type the fraction sign ৷ in place of the danda. Each word then passes through six stages.',
          { type: 'list', items: [
            `**Exception lexicon** (${DATA.exceptions.length} entries): loanwords, frequent names, tadbhava words (ধরন, রানি), imperative verbs and compounds. Suffixes are stripped (${DATA.suffixes.length} inflections such as -ের, -কে, -গুলো), and an exception may also appear as the first or last element of a compound (করোনাকালে, এধরনের).`,
            `**Misspelling dictionary (D)** (${Object.keys(DATA.misspellings).length} pairs): frequent errors that the rules cannot predict, such as পুরষ্কার→পুরস্কার and ঘন্টা→ঘণ্টা.`,
            '**Ṣatva automaton** (S1–S3) and **ṇatva automaton** (N1 for an immediate trigger, N2 for intervening letters). S1–S3, N1 and D are reported as errors. N2 is reported as a warning, because it holds only for tatsama words.',
            `**Linguistic filters:** ন joined with a dental or retroflex stop is skipped; a ṇatva match is ignored when one of ${DATA.freeMorphemes.length} free morphemes (বহন, হীন, নীতি, নাথ, …) begins after the trigger and contains the ন; and ${DATA.verbEndings.length} verb endings (-েন, -িনি, -ানো, …) and the imperative -ুন are skipped after a plain র, but not after a র-phalā, so that শ্রেনি→শ্রেণি is still caught.`,
            `**Veto list (V):** words that the rules flag but Hunspell accepts, compiled offline from the ${n(80169)} stems of the bn_BD dictionary and the development vocabulary (${n(ev.vetoListSize)} words), so no dictionary is needed at run time.`,
            `**Loanword and name filter:** a logistic-regression classifier over character 1–4-grams scores the probability that a flagged word is a transliterated loanword or name. It is trained with weak labels from development data only: ${n(FM.positives)} positives (veto list and exceptions) and ${n(FM.negatives)} negatives obtained by corrupting rule-governed ষ/ণ in native dictionary and development words. The threshold is chosen on a held-out fifth so that at most 3% of native errors are suppressed; there, it removes ${f1(FM.heldOut.foreignSuppressedPct)}% of loanword-like false alarms. The model has ${n(FM.features)} features (105 KB).`
          ] },
          `The checker is about ${n(loc)} lines of JavaScript plus generated data, runs in a browser without a server or from the command line, and processes ${n(ev.speed.tokensPerSecond)} tokens per second on a single thread. Every flag shows the rule title and a short explanation in Bangla. All lexicons and the classifier were built from the development corpus and the dictionary only.`
        ]
      },
      {
        h: 'VI. Experimental Setup',
        blocks: [
          `**Data.** We use four corpora of 100,000 sentences each from the Leipzig Corpora Collection [17]: Bengali news 2020 as the development set (${n(fr.dev.tokens)} tokens), Bengali Wikipedia 2021 as the held-out test set (${n(fr.test.tokens)} tokens), Bengali newscrawl 2017 as a *fresh* test set (${n(fr.fresh.tokens)} tokens) that was not opened until every component, including the loanword classifier, was frozen, and Bengali newscrawl 2011 as the source of natural errors. The Wikipedia test set was annotated before the loanword classifier was built; the classifier was not tuned on it.`,
          '**Systems.** We compare seven cumulative variants (A–F in Table I) with Hunspell bn_BD (H), run through the nspell JavaScript implementation [18]; its affix file was cleaned of trailing `$` characters that nspell cannot parse. For H, a word is flagged if it is out of vocabulary. System G is a cascade: if F flags a word, its correction is used, otherwise Hunspell\'s first suggestion.',
          `**Injected errors.** For every test word type that occurs at least ${b.minFreq} times and contains ষ or ণ, we replace each such letter by স or ন. A pair is *rule-governed* if the bare automaton flags the corrupted position, and a *real-word* error if the corrupted form is attested at least ${b.minFreq} times or accepted by Hunspell. *Discriminative recall* requires that the corrupted form is flagged and the original is not; *correction* requires the top suggestion to equal the original.`,
          `**Natural errors.** From the 2011 corpus we take every word w and every single substitution স↔ষ or ন↔ণ that yields a dictionary word c occurring at least five times and at least five times as often as w. This procedure does not use our rules. Of ${n(RE.candidates)} candidate pairs, ${n(RE.labels.REAL)} were labelled genuine errors, ${n(RE.labels.VALID)} valid alternatives (মণ/মন, করুণ/করুন) and ${n(RE.labels.AMB)} ambiguous.`,
          `**Precision.** On each test set we annotate the flags of system D, taking the 100 most frequent flagged types and a random sample of 100 of the rest, and combine the strata by token weight. Because F only removes flags, the same samples estimate F's precision. Labels are: true ṣatva/ṇatva error, other misspelling, ambiguous, or false alarm (named entity, loanword, compound or tadbhava). ${annotationSentence} Confidence intervals are Wilson 95% intervals.`
        ]
      },
      {
        h: 'VII. Results',
        blocks: [
          { type: 'table', caption: 'Table I. Flags per 1,000 tokens on running text', head: ['System', 'Dev (news)', 'Test (wiki)', 'Fresh (crawl)'],
            rows: ['A', 'B', 'C', 'D', 'E', 'F', 'H'].map((id) => [sysName[id], f2(fr.dev.systems[id].per1000), f2(fr.test.systems[id].per1000), f2(fr.fresh.systems[id].per1000)]) },
          `**Flag rate.** Table I shows the ablation. On the fresh test set the bare rules flag ${f1(fr.fresh.systems.A.per1000)} words per 1,000 tokens. The linguistic filters, lexicons and veto list reduce this to ${f2(fr.fresh.systems.D.per1000)}, and the loanword filter to ${f2(fr.fresh.systems.F.per1000)}, a ${f1(100 * (1 - fr.fresh.systems.F.per1000 / fr.fresh.systems.A.per1000))}% reduction overall. The same pattern holds on Wikipedia (${f2(fr.test.systems.A.per1000)} → ${f2(fr.test.systems.F.per1000)}). Hunspell flags ${f1(fr.fresh.systems.H.per1000)} words per 1,000 tokens, most of them names and technical terms rather than ষ/ণ errors.`,
          { type: 'table', caption: 'Table II. Injected rule-governed non-word errors (%)', head: ['System', 'Wiki recall', 'Wiki top-1', 'Fresh recall', 'Fresh disc. recall', 'Fresh top-1'],
            rows: ['A', 'C', 'D', 'F', 'H'].map((id) => [sysName[id], f1(gnrW[id].recall), gnrW[id].correction === undefined ? '–' : f1(gnrW[id].correction), f1(gnrF[id].recall), f1(gnrF[id].discriminative), gnrF[id].correction === undefined ? '–' : f1(gnrF[id].correction)]) },
          `**Injected errors.** The rule contexts govern ${f1(bf.coverage.nnaGoverned)}% of ণ occurrences but only ${f1(bf.coverage.shaGoverned)}% of ষ occurrences on the fresh set (Wikipedia: ${f1(b.coverage.nnaGoverned)}% and ${f1(b.coverage.shaGoverned)}%). On rule-governed non-word errors (Table II), the full system F detects ${f1(gnrF.F.recall)}% and corrects ${f1(gnrF.F.correction)}% at rank one, so the loanword filter costs less than one point of recall (D: ${f1(gnrF.D.recall)}%). Hunspell detects every such error, but because it also rejects ${f1(100 - gnrF.H.discriminative)}% of the correct originals its discriminative recall is ${f1(gnrF.H.discriminative)}%. On Wikipedia, where both systems detect an error, the rules' correction is right in ${f1(cc.hybridTop1)}% of ${n(cc.sampleSize)} sampled cases and Hunspell's first suggestion in ${f1(cc.hunspellTop1)}%.`,
          { type: 'table', caption: 'Table III. Precision on running text (%)', head: ['Corpus / system', 'Top-100 types [95% CI]', 'Tail types [95% CI]', 'Overall (tokens)', 'Native vocab.'],
            rows: [
              ['Wiki / D', `${f1(pw.D.top.precisionTypes)} [${f1(pw.D.top.precisionTypesCI[0])}–${f1(pw.D.top.precisionTypesCI[1])}]`, `${f1(pw.D.tail.precisionTypes)} [${f1(pw.D.tail.precisionTypesCI[0])}–${f1(pw.D.tail.precisionTypesCI[1])}]`, f1(pw.D.overall.precisionTokens), f1(pw.D.overall.nativePrecisionTokens)],
              ['Wiki / F', `${f1(pw.F.top.precisionTypes)} [${f1(pw.F.top.precisionTypesCI[0])}–${f1(pw.F.top.precisionTypesCI[1])}]`, `${f1(pw.F.tail.precisionTypes)} [${f1(pw.F.tail.precisionTypesCI[0])}–${f1(pw.F.tail.precisionTypesCI[1])}]`, f1(pw.F.overall.precisionTokens), f1(pw.F.overall.nativePrecisionTokens)],
              ['Fresh / D', `${f1(pf.D.top.precisionTypes)} [${f1(pf.D.top.precisionTypesCI[0])}–${f1(pf.D.top.precisionTypesCI[1])}]`, `${f1(pf.D.tail.precisionTypes)} [${f1(pf.D.tail.precisionTypesCI[0])}–${f1(pf.D.tail.precisionTypesCI[1])}]`, f1(pf.D.overall.precisionTokens), f1(pf.D.overall.nativePrecisionTokens)],
              ['Fresh / F', `${f1(pf.F.top.precisionTypes)} [${f1(pf.F.top.precisionTypesCI[0])}–${f1(pf.F.top.precisionTypesCI[1])}]`, `${f1(pf.F.tail.precisionTypes)} [${f1(pf.F.tail.precisionTypesCI[0])}–${f1(pf.F.tail.precisionTypesCI[1])}]`, f1(pf.F.overall.precisionTokens), f1(pf.F.overall.nativePrecisionTokens)]
            ] },
          `**Precision.** Without the loanword filter (D), named entities and loanwords cause ${f1(neLwFreshD)}% of the false alarms on the fresh test set, and overall precision is ${f1(pf.D.overall.precisionTokens)}%. The filter raises it to ${f1(pf.F.overall.precisionTokens)}% on the fresh set and from ${f1(pw.D.overall.precisionTokens)}% to ${f1(pw.F.overall.precisionTokens)}% on Wikipedia. On native vocabulary, precision on the fresh set reaches ${f1(pf.F.overall.nativePrecisionTokens)}%. The remaining false alarms are mostly names that look native and compounds (প্রিয়নবী, রক্ষীবাহিনী). The veto list itself is accurate: about ${f1(pr.veto.estimatedTrueErrorsAmongVetoedPct)}% of the flags it suppressed on Wikipedia were genuine errors.`,
          { type: 'table', caption: `Table IV. ${RE.labels.REAL} naturally occurring errors: detection and top-1 correction (%)`, head: ['Subset', 'F recall', 'F top-1', 'H recall', 'H top-1', 'G top-1'],
            rows: [
              [`All (n = ${reAll.n})`, f1(reAll.F.recall), f1(reAll.F.correction), f1(reAll.H.recall), f1(reAll.H.correction), f1(reAll.G.correction)],
              [`স/ন for ষ/ণ (n = ${reUnder.n})`, f1(reUnder.F.recall), f1(reUnder.F.correction), f1(reUnder.H.recall), f1(reUnder.H.correction), f1(reUnder.G.correction)],
              [`… rule-governed (n = ${reGov.n})`, f1(reGov.F.recall), f1(reGov.F.correction), f1(reGov.H.recall), f1(reGov.H.correction), f1(reGov.G.correction)],
              [`ষ/ণ for স/ন (n = ${reOver.n})`, f1(reOver.F.recall), f1(reOver.F.correction), f1(reOver.H.recall), f1(reOver.H.correction), f1(reOver.G.correction)]
            ] },
          `**Natural errors.** Table IV shows the ${n(RE.labels.REAL)} genuine errors (${n(RE.realTokens)} tokens). ${n(RE.under)} write a dental letter where a retroflex one is correct (কারনে, সাধারন, ঘোষনা), and ${f1(RE.underGovernedPct)}% of these fall inside the rule contexts. There the checker finds ${f1(reGov.F.recall)}% and its correction is always the intended word, whereas Hunspell's first suggestion is right in ${f1(reGov.H.correction)}%. The other ${n(RE.over)} errors (${f1(100 * RE.over / RE.labels.REAL)}%) go the opposite way: ধরণের for ধরনের, কর্ণেল for কর্নেল, বৃহষ্পতিবার for বৃহস্পতিবার. The classical rules say nothing about them, so the checker finds only the ${f1(reOver.F.recall)}% covered by its misspelling list, while Hunspell finds ${f1(reOver.H.recall)}%. The cascade G combines the strengths of both and raises top-1 correction on all real errors to ${f1(reAll.G.correction)}% (Hunspell alone: ${f1(reAll.H.correction)}%).`,
          `**Formal equivalence and speed.** The DFAs and the reference implementation produce identical outputs on all ${n(ev.automaton.typesChecked)} word types of the three evaluation corpora (${ev.automaton.mismatches} mismatches). The full system processed the ${n(ev.speed.tokens)}-token Wikipedia corpus in ${f1(ev.speed.seconds)} s.`
        ]
      },
      {
        h: 'VIII. Discussion',
        blocks: [
          '**Rules for explanation, dictionaries for coverage.** On errors inside the rule contexts, the checker is precise and its single deterministic correction is almost always the intended word, with a stated reason. Dictionaries cover errors the rules cannot see but rank suggestions less reliably. The cascade shows that the two are complementary: applying the rules first and the dictionary second gives the best correction accuracy on real errors.',
          '**Loanwords.** Transliterated foreign words follow source-language spelling rather than Sanskrit phonology, and were the main source of false alarms. A small character n-gram classifier trained only on weak labels from development data removed most of them on a corpus it had never seen, at a cost of less than one point of recall. A named-entity recogniser could remove the remaining name-like cases.',
          '**The opposite error direction.** Two in five real errors write ষ or ণ where স or ন is correct. Many involve loanwords (কর্ণেল, ম্যাজিষ্ট্রেট, ষ্টেশন), for which the Bangla Academy prescribes স and ন [1]. Our loanword classifier could therefore support a complementary rule: flag ষ or ণ in a word classified as foreign. A second rule could flag ণ that no ṇatva context licenses, using a lexicon of words with inherent ṇ (বাণী, গুণ, কল্যাণ). We leave both for future work, to be developed on these data and tested on a new error sample.',
          '**Coverage of ষ.** Only about one in eight ষ letters is predictable from the ঋ/র contexts taught in schools. Most occur in nitya-ṣa words or arise from the i/u and prefix contexts of the full Sanskrit rule (অভিষেক, নিষেধ, অনুষ্ঠান), which need morphological analysis.',
          `**Limitations.** ${limitationAnnotation} Natural errors come from one news source and were found by a frequency-based procedure that favours errors whose correct form is common. Hunspell was evaluated through nspell, whose suggestion algorithm may differ slightly from the C++ Hunspell.`
        ]
      },
      {
        h: 'IX. Conclusion',
        blocks: [
          'We showed that the Bangla ṣatva and ṇatva rules define regular languages, implemented them as small automata, and built an explainable, offline checker around them. Linguistic filters, an automatically derived dictionary veto and a character n-gram loanword classifier make it precise on unseen text, and on naturally occurring errors inside the rule contexts its corrections are more accurate than a general dictionary. Real errors also run in the opposite direction, which suggests new rules for loanwords and for unlicensed ṇ. Future work will add these rules, compound segmentation and a context model for real-word errors, and will evaluate the tool with learners.',
          '**Availability.** The source code, lexicons, annotations, mined error set and evaluation scripts are available at https://github.com/protap2010/bangla-spell-checker.'
        ]
      },
      {
        h: 'Acknowledgment',
        blocks: [
          'The author thanks the instructor of the Theory of Computation course at American International University-Bangladesh, where the grammar that motivated this work was first written. The author used an AI assistant (Claude, Anthropic) to help implement the software, run the experiments and draft the manuscript. The author reviewed all code, results and text and takes full responsibility for the content.'
        ]
      }
    ],

    references: [
      'Bangla Academy, *Pramita Bangla Bananer Niyam* (Standard Bangla Spelling Rules), rev. ed. Dhaka: Bangla Academy, 2012.',
      'S. C. Vasu, Trans., *The Ashtadhyayi of Panini*. Allahabad: Panini Office, 1891–1898.',
      'L. Németh, "Hunspell spell checker." [Online]. Available: https://hunspell.github.io',
      'N. UzZaman and M. Khan, "A Bangla phonetic encoding for better spelling suggestions," in *Proc. 7th Int. Conf. Computer and Information Technology (ICCIT)*, Dhaka, Bangladesh, 2004.',
      'N. UzZaman and M. Khan, "A double metaphone encoding for Bangla and its application in spelling checker," in *Proc. IEEE Int. Conf. Natural Language Processing and Knowledge Engineering (NLP-KE)*, Wuhan, China, 2005.',
      'A. Bhattacharjee *et al.*, "BanglaBERT: Language model pretraining and benchmarks for low-resource language understanding evaluation in Bangla," in *Findings of the Association for Computational Linguistics: NAACL 2022*, 2022.',
      'The Unicode Consortium, *The Unicode Standard*, ch. 12, "South and Central Asia-I" (Bengali). Mountain View, CA, USA.',
      'F. J. Damerau, "A technique for computer detection and correction of spelling errors," *Commun. ACM*, vol. 7, no. 3, pp. 171–176, 1964.',
      'V. I. Levenshtein, "Binary codes capable of correcting deletions, insertions, and reversals," *Soviet Physics Doklady*, vol. 10, no. 8, pp. 707–710, 1966.',
      'K. Kukich, "Techniques for automatically correcting words in text," *ACM Comput. Surv.*, vol. 24, no. 4, pp. 377–439, 1992.',
      'M. D. Kernighan, K. W. Church, and W. A. Gale, "A spelling correction program based on a noisy channel model," in *Proc. COLING*, 1990.',
      'R. M. Kaplan and M. Kay, "Regular models of phonological rule systems," *Computational Linguistics*, vol. 20, no. 3, pp. 331–378, 1994.',
      'K. R. Beesley and L. Karttunen, *Finite State Morphology*. Stanford, CA, USA: CSLI Publications, 2003.',
      'T. A. Pirinen and K. Lindén, "Finite-state spell-checking with weighted language and error models," in *Proc. LREC Workshop on Creation and Use of Basic Lexical Resources for Less-Resourced Languages*, 2010.',
      'J. E. Hopcroft, R. Motwani, and J. D. Ullman, *Introduction to Automata Theory, Languages, and Computation*, 3rd ed. Boston, MA, USA: Pearson, 2006.',
      'N. Chomsky, "Three models for the description of language," *IRE Trans. Inf. Theory*, vol. 2, no. 3, pp. 113–124, 1956.',
      'D. Goldhahn, T. Eckart, and U. Quasthoff, "Building large monolingual dictionaries at the Leipzig Corpora Collection: From 100 to 200 languages," in *Proc. LREC*, 2012.',
      'T. Wormer, "nspell: Hunspell compatible spell-checker in plain JavaScript." [Online]. Available: https://github.com/wooorm/nspell'
    ]
  };
};
