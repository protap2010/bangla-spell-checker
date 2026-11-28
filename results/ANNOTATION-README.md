# হাতে যাচাইয়ের লেবেল: জমা দেওয়ার আগে অবশ্যই পড়ুন

এই ফাইলগুলোর লেবেল **AI সহকারীর (Claude) সাহায্যে দেওয়া**:
- `annotated-wiki-D.tsv`
- `annotated-wiki-vetoed.tsv`
- `annotated-crawl17-D.tsv`
- `annotated-real-errors.tsv`

গবেষণাপত্রে লেখা আছে লেবেল লেখক দিয়েছেন। তাই জমা দেওয়ার আগে নিচের কাজটা করতেই হবে।

## যা করবেন

1. **`annotation/index.html` খুলুন।** এটা "blind" যাচাইয়ের website, এখানে AI-এর লেবেল দেখায় না। নির্দেশিকা: [annotation/GUIDELINES.md](../annotation/GUIDELINES.md)।
2. **আপনি (A) চারটা নমুনাতেই লেবেল দিন।** প্রতিটার `.tsv` ফাইল নামিয়ে `results/labels/`-এ রাখুন।
3. **দ্বিতীয় একজন মানুষ (B) অন্তত একটা নমুনায় আলাদাভাবে লেবেল দিন।** ভালো হয় `crawl17D` আর `realErrors`-এ।
4. **দুজনের মিল মাপুন:**
   ```
   node scripts/agreement.js results/labels/labels-A-crawl17D.tsv results/labels/labels-B-crawl17D.tsv
   ```
5. **অমিল মীমাংসা করুন।** `results/disagreements-*.tsv` দেখে দুজনে মিলে ঠিক করুন, তারপর চূড়ান্ত লেবেল বসান:
   ```
   node scripts/apply-labels.js results/labels/labels-A-wikiD.tsv wikiD
   node scripts/apply-labels.js results/labels/labels-A-wikiVetoed.tsv wikiVetoed
   node scripts/apply-labels.js results/labels/labels-final-crawl17D.tsv crawl17D
   node scripts/apply-labels.js results/labels/labels-final-realErrors.tsv realErrors
   ```
6. **সব আবার হিসাব করুন:**
   ```
   node scripts/precision.js
   node scripts/eval-real-errors.js
   node paper/build.js
   ```
   `results/agreement.json` থাকলে গবেষণাপত্রে নিজে থেকেই লেখা হবে "দুজন যাচাইকারী… κ = …", আর সীমাবদ্ধতার অংশও বদলে যাবে।

**`agreement.js` শুধু দুজন মানুষের লেবেলের উপর চালাবেন।** AI-এর লেবেলের সাথে মিলিয়ে "দুজন যাচাইকারী" বলা সৎ হবে না।

## লেবেলের মানে

| লেবেল | মানে |
|---|---|
| TP | সত্যিকারের ষত্ব/ণত্ব ভুল, প্রস্তাব সঠিক |
| TPP | সত্যিকারের ভুল, কিন্তু প্রস্তাব আংশিক |
| OT | ভুল বানান, তবে অন্য ধরনের |
| AMB | অনিশ্চিত |
| FA | মিথ্যা দাগ। category: NE নাম, LW বিদেশি শব্দ, CP সমাস, TB তদ্ভব |
| REAL / VALID | (আসল ভুলের নমুনায়) সত্যিই ভুল / দুটোই সঠিক |
