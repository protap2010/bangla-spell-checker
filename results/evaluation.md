# Evaluation results

Generated 2026-11-28T16:07:17.577Z

## Systems

- **A**: Rules only (S1–S3, N1–N2), no filters
- **B**: A + linguistic filters (joined-na, morpheme boundary, verb endings)
- **C**: B + curated lexical lists (exceptions, misspelling dictionary)
- **D**: C + precompiled Hunspell veto list (hybrid)
- **E**: C + full runtime Hunspell veto (hybrid upper bound)
- **F**: D + character n-gram loanword/name filter (deployed)
- **H**: Hunspell bn_BD (nspell), out-of-vocabulary = flagged

Veto list size: 1740

## Flag rate on running text (flags per 1,000 tokens)

| System | Dev (news) | Test (wiki) | Fresh test (crawl 2017) | Fresh flagged types |
|---|---|---|---|---|
| A | 32.59 | 29.44 | 21.38 | 4057 |
| B | 18.34 | 13.69 | 11.70 | 2901 |
| C | 3.06 | 6.25 | 3.30 | 2065 |
| D | 2.00 | 4.03 | 1.73 | 1387 |
| E | 2.08 | 4.21 | 1.83 | 1429 |
| F | 1.44 | 1.54 | 0.69 | 506 |
| H | 87.25 | 129.84 | 87.05 | 45025 |

Dev tokens: 1246125, test tokens: 1216314

## Injected ষ/ণ errors (test vocabulary, freq ≥ 3)

Pairs: 3130 (ষ→স: 1748, ণ→ন: 1382). Rule-governed: ষ 12.47%, ণ 74.53%. Real-word share: 9.94%.

### All pairs (n = 3130)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 40.42 | 40.80 | 39.33 | 39.33 | 97.31 |
| B | 39.65 | 40.53 | 39.14 | 39.04 | 98.47 |
| C | 41.41 | 45.12 | 40.89 | 40.80 | 98.53 |
| D | 40.35 | 44.44 | 40.06 | 39.74 | 98.50 |
| E | 40.54 | 44.59 | 40.26 | 39.94 | 98.50 |
| F | 40.00 | 44.33 | 39.71 | 39.52 | 98.80 |
| H | 95.08 | 94.82 | 72.14 | – | – |

### Rule-governed (n = 1248)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 100.00 | 100.00 | 98.64 | 98.64 | 98.64 |
| B | 99.04 | 99.53 | 98.16 | 97.92 | 98.87 |
| C | 96.96 | 97.84 | 96.07 | 95.83 | 98.84 |
| D | 94.31 | 96.19 | 93.67 | 93.19 | 98.81 |
| E | 94.79 | 96.54 | 94.15 | 93.67 | 98.82 |
| F | 93.67 | 95.99 | 93.03 | 92.63 | 98.89 |
| H | 96.88 | 98.10 | 74.92 | – | – |

### Rule-governed, non-real-word (n = 1124)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 100.00 | 100.00 | 98.49 | 98.49 | 98.49 |
| B | 99.29 | 99.58 | 98.31 | 98.04 | 98.75 |
| C | 98.04 | 98.21 | 97.06 | 96.80 | 98.73 |
| D | 97.42 | 98.00 | 96.71 | 96.17 | 98.72 |
| E | 98.04 | 98.21 | 97.33 | 96.80 | 98.73 |
| F | 96.80 | 97.72 | 96.09 | 95.64 | 98.81 |
| H | 100.00 | 100.00 | 76.42 | – | – |

### Not rule-governed (n = 1882)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 0.90 | 0.26 | 0.00 | 0.00 | 0.00 |
| B | 0.27 | 0.13 | 0.00 | 0.00 | 0.00 |
| C | 4.57 | 9.01 | 4.30 | 4.30 | 94.19 |
| D | 4.57 | 9.01 | 4.52 | 4.30 | 94.19 |
| E | 4.57 | 9.01 | 4.52 | 4.30 | 94.19 |
| F | 4.41 | 8.95 | 4.36 | 4.30 | 97.59 |
| H | 93.89 | 92.58 | 70.30 | – | – |

### Real-word errors (n = 311)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 40.51 | 61.38 | 39.87 | 39.87 | 98.41 |
| B | 38.91 | 61.01 | 38.59 | 38.59 | 99.17 |
| C | 38.59 | 62.70 | 38.26 | 38.26 | 99.17 |
| D | 30.23 | 59.86 | 29.90 | 29.90 | 98.94 |
| E | 29.90 | 60.26 | 29.58 | 29.58 | 98.92 |
| F | 29.90 | 59.84 | 29.58 | 29.58 | 98.92 |
| H | 50.48 | 76.15 | 42.44 | – | – |

### ষ→স only (n = 1748)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 13.33 | 8.29 | 12.13 | 12.13 | 90.99 |
| B | 12.76 | 8.19 | 12.19 | 12.19 | 95.52 |
| C | 14.70 | 14.49 | 14.13 | 14.13 | 96.11 |
| D | 14.70 | 14.49 | 14.42 | 14.13 | 96.11 |
| E | 14.70 | 14.49 | 14.42 | 14.13 | 96.11 |
| F | 14.53 | 14.43 | 14.24 | 14.13 | 97.24 |
| H | 97.14 | 94.47 | 72.37 | – | – |

### ণ→ন only (n = 1382)

| System | Recall | Recall (token-weighted) | Discriminative recall | Correct top-1 | Correct / detected |
|---|---|---|---|---|---|
| A | 74.67 | 86.02 | 73.73 | 73.73 | 98.74 |
| B | 73.66 | 85.53 | 73.23 | 73.01 | 99.12 |
| C | 75.18 | 87.73 | 74.75 | 74.53 | 99.13 |
| D | 72.79 | 86.12 | 72.50 | 72.14 | 99.11 |
| E | 73.23 | 86.46 | 72.94 | 72.58 | 99.11 |
| F | 72.21 | 85.92 | 71.92 | 71.64 | 99.20 |
| H | 92.47 | 95.32 | 71.85 | – | – |

### FRESH: Rule-governed, non-real-word (n = 893)

| System | Recall | Discriminative recall | Correct top-1 |
|---|---|---|---|
| A | 100.00 | 99.55 | 99.55 |
| B | 98.66 | 98.43 | 98.32 |
| C | 97.98 | 97.76 | 97.54 |
| D | 97.20 | 97.09 | 96.75 |
| E | 97.98 | 97.87 | 97.54 |
| F | 96.86 | 96.75 | 96.42 |
| H | 100.00 | 89.81 | – |

### FRESH: All pairs (n = 2629)

| System | Recall | Discriminative recall | Correct top-1 |
|---|---|---|---|
| A | 37.35 | 36.63 | 36.63 |
| B | 36.25 | 35.98 | 35.95 |
| C | 38.91 | 38.68 | 38.61 |
| D | 37.77 | 37.69 | 37.47 |
| E | 37.96 | 37.89 | 37.66 |
| F | 37.54 | 37.50 | 37.35 |
| H | 95.47 | 81.36 | – |

### FRESH: Real-word errors (n = 180)

| System | Recall | Discriminative recall | Correct top-1 |
|---|---|---|---|
| A | 41.11 | 41.11 | 41.11 |
| B | 37.22 | 37.22 | 37.22 |
| C | 37.22 | 37.22 | 37.22 |
| D | 24.44 | 24.44 | 24.44 |
| E | 23.33 | 23.33 | 23.33 |
| F | 24.44 | 24.44 | 24.44 |
| H | 33.89 | 31.67 | – |

## Correction vs Hunspell suggestions (sample of 1256 pairs detected by both)

Hunspell top-1: 69.19%, top-3: 71.34%; hybrid (D) top-1: 98.49%. Hunspell suggest time: 74.7 ms/word.

## Automaton equivalence

Types checked: 296025, mismatches: 0

## Speed

551322 tokens/s (1216314 tokens in 2.21 s, Node.js, single thread)
