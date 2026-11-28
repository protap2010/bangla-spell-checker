# Precision (stratified manual annotation)

Labels in results/annotated-*.tsv were produced with AI assistance and must be verified by the author (and ideally a second annotator) before publication.

| Corpus | System | Flagged tokens | Top-100 precision (types) [95% CI] | Tail precision (types) [95% CI] | Overall precision (tokens) | Native vocabulary (tokens) | FA: NE / LW / CP / TB (%) |
|---|---|---|---|---|---|---|---|
| Wikipedia (test) | D | 4896 | 52.0 [42.3–61.7] | 13.5 [8.1–21.8] | 21.8 | 68.7 | 56.9 / 35.5 / 7.6 / 0.0 |
| Wikipedia (test) | F | 1872 | 89.5 [78.9–95.1] | 46.4 [29.5–64.2] | 64.0 | 76.3 | 56.9 / 3.1 / 40.0 / 0.0 |
| Newscrawl 2017 (fresh test) | D | 2188 | 37.1 [28.2–47.0] | 16.7 [10.5–25.4] | 25.5 | 58.4 | 46.6 / 33.3 / 13.3 / 6.9 |
| Newscrawl 2017 (fresh test) | F | 878 | 73.5 [59.7–83.8] | 62.5 [42.7–78.8] | 70.9 | 93.7 | 72.8 / 12.3 / 14.8 / 0.0 |

Veto audit (Wikipedia): an estimated 1.9% of the 742 vetoed types were genuine errors (veto precision 98.1%).
