# গবেষণাপত্র প্রকাশের গাইড

## ফাইলগুলো কোথায়

`paper/output/` ফোল্ডারে:

| ফাইল | কী |
|---|---|
| `Mollick_Bangla_Shatva_Natva_Spell_Checker_EN.pdf` / `.docx` | ইংরেজি, IEEE-র মতো দুই কলামে (জমা দেওয়ার জন্য এটা) |
| `Mollick_Bangla_Shatva_Natva_Spell_Checker_BN.pdf` / `.docx` | বাংলা অনুবাদ (নিজে বোঝা, শেখানো বা বাংলা পত্রিকার জন্য) |

লেখা বদলাতে চাইলে `paper/content-en.js` বা `paper/content-bn.js` বদলে `node paper/build.js` চালান। সংখ্যাগুলো `results/` থেকে নিজে থেকে বসে।

---

## সৎ মূল্যায়ন: paper-টা কোন মানের

**শক্ত দিক:**
- তত্ত্ব আর code মেলানো: regular language-এর প্রমাণ, আর ১,৯৮,১২৮টা শব্দে automaton ও code হুবহু এক।
- আসল বড় corpus (২৫ লাখ শব্দ), development/test আলাদা।
- Ablation, Hunspell-এর সাথে তুলনা, আর হাতে যাচাই করা precision, confidence interval সহ।
- সৎভাবে দুর্বলতা স্বীকার: precision ২১.৮%, মিথ্যা দাগের কারণ নাম আর বিদেশি শব্দ।
- নতুন পর্যবেক্ষণ: ণ-এর ৭৪.৫% কিন্তু ষ-এর মাত্র ১২.৫% নিয়মে আসে।

**আগে যা দুর্বল ছিল, এখন যা করা হয়েছে:**
- **বিদেশি শব্দ চেনা:** যোগ হয়েছে। নতুন অদেখা corpus-এ precision ২৫.৫% থেকে বেড়ে ৭০.৯%।
- **আসল ভুলের সংগ্রহ:** যোগ হয়েছে, ৩৮৯টা।
- **দ্বিতীয় যাচাইকারী:** ব্যবস্থা তৈরি (website, নির্দেশিকা, kappa script), কিন্তু **মানুষ দিয়ে করানো বাকি।**

**এখনো দুর্বল:**
- সব লেবেল এখন AI-এর দেওয়া, মানুষের যাচাই বাকি।
- উল্টো দিকের ভুল (৪১%) নিয়মের বাইরে।
- Neural বা LLM পদ্ধতির সাথে তুলনা নেই।

---

## কোথায় জমা দেবেন

জমার আগে প্রতি বছরের call for papers দেখে নিশ্চিত হবেন: তারিখ, পাতার সীমা, আর IEEE Xplore বা ACL Anthology-তে প্রকাশ হবে কিনা।

1. **BLP Workshop (Bangla Language Processing):** বড় ACL-ধরনের conference-এর সাথে হয়, paper ACL Anthology-তে বিনামূল্যে প্রকাশিত হয়। বিষয় হিসেবে সবচেয়ে মানানসই। তবে ACL template লাগবে (Overleaf-এ LaTeX), IEEE নয়।
2. **বাংলাদেশের IEEE conference:** যেমন ICCIT, ECCE, STI, ICREST। এগুলোর paper সাধারণত IEEE Xplore-এ যায়। IEEE template লাগবে, যার সাথে আমাদের ইংরেজি PDF-এর গঠন মেলে।
3. **ACDSA:** আপনি এর review committee-তে আছেন। জমা দেওয়া যায়, কিন্তু conflict of interest জানাতে হবে, আর নিজের paper নিজে review করা যাবে না।
4. **Journal (বড় সংস্করণ):** যেমন ACM TALLIP (Transactions on Asian and Low-Resource Language Information Processing)। এর জন্য নিচের "আরও শক্ত করা" অংশের বেশিরভাগ লাগবে।

**সাবধান:** টাকা নিয়ে কয়েক দিনে প্রকাশ করে দেয় এমন "international journal" (predatory journal) এড়িয়ে চলুন। Journal Scopus বা Web of Science-এ আছে কিনা দেখে নিন।

---

## জমা দেওয়ার আগে করণীয়

- [ ] **লেবেল যাচাই:** `results/ANNOTATION-README.md` পড়ে প্রতিটা লেবেল নিজে দেখুন। তারপর `node scripts/precision.js` আর `node paper/build.js` চালান।
- [ ] **প্রতিটা তথ্যসূত্র Google Scholar-এ মিলিয়ে নিন:** শিরোনাম, conference, সাল, পাতা। বিশেষ করে [৪], [৫] (UzZaman ও Khan), [৭] (Unicode অধ্যায় নম্বর) আর [১৪] (Pirinen ও Lindén)।
- [ ] **২০১৯–২০২৫ সালের বাংলা বানান-যাচাই নিয়ে ২–৪টা নতুন paper যোগ করুন।** Neural বা BERT-ভিত্তিক কাজ, Google Scholar-এ "Bangla spell checker" খুঁজে। Reviewer এগুলো আশা করবেন। যোগ করার আগে নিজে পড়ে নিশ্চিত হবেন।
- [x] **GitHub-এ code তোলা হয়েছে:** https://github.com/protap2010/bangla-spell-checker (live website: https://protap2010.github.io/bangla-spell-checker/)।
- [ ] **অফিসিয়াল template-এ লেখা বসান।** IEEE বা ACL-এর Word বা LaTeX template নামিয়ে আমাদের লেখা কপি করুন। আমাদের PDF শুধু দেখতে IEEE-র মতো।
- [ ] **Double-blind review হলে নাম গোপন করুন।** অনেক conference-এ review-এর সংস্করণে নাম, ঠিকানা, GitHub link আর কৃতজ্ঞতা সরাতে হয়।
- [ ] **AI ব্যবহারের ঘোষণা রাখুন।** Acknowledgment-এ AI সহকারী ব্যবহারের কথা লেখা আছে। IEEE-র নীতিতে এটা বাধ্যতামূলক, সরাবেন না।
- [ ] **শিক্ষকের নাম (ইচ্ছা হলে):** Acknowledgment-এ Theory of Computation কোর্সের শিক্ষকের নাম যোগ করতে পারেন।
- [ ] **পাতার সীমা দেখে নিন।** IEEE conference সাধারণত ৫–৬ পাতা। আমাদের paper ৫ পাতা।

---

## আরও শক্ত করা (journal বা বড় conference-এর জন্য)

1. **দ্বিতীয় যাচাইকারী:** আরেকজন একই ২০০+১০০ নমুনায় আলাদা লেবেল দেবেন। দুজনের মিলের হার (Cohen's kappa) paper-এ যোগ করুন।
2. **আসল ভুলের সংগ্রহ:** শিক্ষার্থীদের খাতা, Facebook পোস্ট বা সংবাদের ভুল থেকে ৫০০–১০০০টা আসল ষ/ণ ভুল সংগ্রহ করে আলাদা test set বানান।
3. **বিদেশি শব্দ ও নাম চেনা:** -ার্স, -িয়ান, -ন্স জাতীয় বানানগত সূত্র বা একটা ছোট classifier। শুধু development set দেখে বানাতে হবে, তারপর test set-এ আবার মাপতে হবে। Precision সবচেয়ে বেশি বাড়বে এখানে।
4. **ষত্বের বাকি নিয়ম:** ই/উ আর উপসর্গের প্রেক্ষাপট (অভিষেক, নিষেধ, অনুষ্ঠান), যাতে ১২.৫% আওতা বাড়ে।
5. **অন্য পদ্ধতির সাথে তুলনা:** একটা LLM বা BanglaBERT-ভিত্তিক সংশোধক একই কৃত্রিম ভুলে চালিয়ে।
6. **শিক্ষার্থীদের নিয়ে ছোট পরীক্ষা:** ব্যাখ্যাসহ সতর্কতা শেখায় সাহায্য করে কিনা।
