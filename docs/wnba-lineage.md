# What the shipped classifier learned

**Confirmed defect.** The logistic regression packaged at portfolio commit `5d20b9a` and unchanged at `ce291fb` classifies a high **NCAA career Win Shares** total in a preselected sample of players with WNBA statistics. The input career already includes the games that produced that total. This is a retrospective classification of college performance. It cannot support a forecast of professional impact, even with complete inputs.

## Reproduce the evidence

From the portfolio root use the separate research environment described in the sibling [training checkout](https://github.com/atklaus/ncaaw-to-wnba-success). It needs full Git history and the pinned study dependencies including scikit-learn 1.7.2 and openpyxl 3.1.5.

```sh
# For a new research environment, run the first two lines once.
python3.11 -m venv ../ncaaw-to-wnba-success/.venv
../ncaaw-to-wnba-success/.venv/bin/python -m pip install -r ../ncaaw-to-wnba-success/requirements-sustained.txt
../ncaaw-to-wnba-success/.venv/bin/python scripts/wnba_lineage.py ../ncaaw-to-wnba-success
../ncaaw-to-wnba-success/.venv/bin/python scripts/wnba_lineage.py ../ncaaw-to-wnba-success --research
```

The check reads Git objects without changing branches or making network requests. It verifies the shipped joblib SHA-256 before loading, reconciles the named and numeric tables, reproduces the historical split and fits a fresh logistic regression. Mismatches fail the run. The frozen model stays in [the model directory](../projects/wnba_success/model/). Its SHA-256 is `f51213f1c0845ebd1061ec2913baef587f117fe274ea2a3378fdf639623aa604`.

The three workbooks entered Git together at [5f00d2a](https://github.com/atklaus/ncaaw-to-wnba-success/tree/5f00d2a5522019d11830036ae5e0a5e0e2194b6f), were unchanged at the replay revision `bce9301` and disappeared from the working tree at `002c01b`. Dates below come from embedded workbook metadata. They do not establish scrape dates.

| Training file | Created in 2023 | Rows | What survives |
| --- | --- | ---: | --- |
| `use_data/all_ncaa_updated.xlsx` | July 26 | 761 | A separate NCAA career snapshot with school, name and college WS. 197 missing total points. |
| `eda.xlsx` | August 8 | 562 | College career lines, names, awards, pro-linked college, debut year, pro PER and WS/48. |
| `model_df.xlsx` | August 8 | 562 | 104 numeric columns, including college WS and pro WS/48. No player IDs or cohort dates. |

The last two files agree row for row on all 74 shared columns remaining after excluding height, which was converted separately. The award strings also reproduce both selected award counts. The earlier college workbook provides independent corroboration for a subset. It cannot fully regenerate the August snapshot.

## Trace through the training code

At `5f00d2a`, `get_ncaa.py` starts from WNBA players and searches for a college profile by name and school. It combines Sports Reference Per Game, Advanced and Totals by season and prefixes them `pg_`, `adv_` and `tot_`. The WNBA script `get_wnba.py` combines Basketball Reference Per Game and Advanced by year. `build_df.py` takes the **Career** rows on both sides. `modeling.py` left joins the college filename stem to the WNBA player name and excludes missing pro WS/48.

| Field in the historical tables | Origin and meaning |
| --- | --- |
| `adv_ows`, `adv_dws`, `adv_ws`, `adv_ws/40` | NCAA Advanced career offensive, defensive and total Win Shares, then the per-40 rate. The WNBA projection drops its own WS before the merge, so college WS keeps its unsuffixed name. In all 532 labeled rows the two components sum to the total within 0.1 WS of rounding. |
| `adv_per_college`, `per_pro` | College and WNBA career PER. Both tables have `adv_per`, producing `_x` and `_y` in the historical join. The latter is excluded from the numeric workbook. |
| `ws_48_pro` | WNBA Advanced career-to-date **rate** from `adv_ws/48`. Neither a season total nor an additive quantity. Professional minutes, games and cumulative WS are absent. |
| `debut_year` | Minimum WNBA year by display name, computed before restricting to Career. Removed from the numeric workbook. |
| `career_win_shares`, `success` | Derived by the 2026 trainer. The resolver accepts unsuffixed `adv_ws` when stronger candidates are absent. The shipped schema records this source, no season aggregation, no professional exposure columns and a 22.425 threshold. |

In [the 2026 trainer](https://github.com/atklaus/ncaaw-to-wnba-success/tree/df47b96b2f96ea3d3e9ce2d9fe83aee622796a35) the CLI falls back to `legacy/model_df.xlsx`. The newer CSV pipeline cannot explain the exported schema directly. Its NCAA scraper emits `per_game_`, `advanced_`, `totals_` while the builder expects abbreviated prefixes. Normalization rewrites percentages to `_pct` and slashes to underscores. The WNBA projection still drops WS. On shared PER, `modeling/dataset.py` generates `adv_per_college` and `adv_per_pro`, so its unsuffixed rename misses the pro field and the exact-name training blocklist can miss it too. The shipped 99 inputs exclude that field.

### Numerical identification

* The 532 observed college WS values have mean 18.03515037594, sample SD 8.40787370734 and quartiles 12.575, 17.5 and 22.425. The top quartile yields 133 positives and 399 negatives. All summary fields match [the shipped schema](../projects/wnba_success/model/feature_schema.json). In contrast the 562 pro rates range from −3.537 to 0.344.
* Dropping the four college WS fields and the pro rate reproduces the ordered 99 predictors. A stratified 80/20 random split with seed 42 gives 425 training rows and 107 test rows. All 99 fitted medians, means and scales matched exactly locally.
* Using the published 20-feature mask, L2 logistic regression with C = 100 and the college labels reproduced every coefficient to within 6.3 × 10⁻¹⁴ and every test logit to within 1.9 × 10⁻¹³ locally. The script allows for numerical library differences. This forensic refit holds the mask fixed. It does not repeat model search or validate predictive performance. The cutoff itself used the entire labeled population.

The default script also masks all but the two formerly observed inputs on the same 107 historical test rows. The [sparse replay](redesign/WNBA_INVESTIGATION.md) reverses much of the college ranking. ROC-AUC drops from .945 to .190, and Brier rises from .073 to .240 versus .189 for training prevalence. This experiment describes the NCAA classifier only.

The precise training command remains unknown. `c767055` defaults to positive professional WS/48. `df47b96` introduces the career WS heuristic and matches the schema structure, but computes the median by default despite a top-quartile comment. Its default selection cap is 40 versus 20 in the export. An explicit override or a different working copy could explain these differences. No original run manifest, raw per-player snapshots or export log proves the exact invocation.

## Identity and selection risks

Of 562 distinct August names, 533 also appear in July, leaving 29 August-only and 228 July-only names. Among shared names, 20 have different college WS or availability. For example, Ashley Robinson maps to Tennessee in August and Mississippi Valley State in July. Across both snapshots 53 shared names have `Overall` as the July school, which cannot establish a transfer history. Some labels are aliases such as Rutgers and Rutgers University. Others conflict even with the same statistics, such as Tina Thompson at USC versus UIC.

Comparing all 74 college fields including the Advanced career marker identifies 516 identical lines, of which 513 share a name. Three match across **different** names. Tamara Stocks matches Tamara James, Tari Phillips matches Ta’Shia Phillips and Val Berezhynska matches Shatori Walker-Kimbrough. Treat those rows as unresolved. No duplicate display names survive within either workbook, but names used as filenames can overwrite earlier profiles. Joins on season or year alone can multiply school, team and overall rows. A safe rebuild needs stable source IDs, reviewed aliases, transfer histories, one-to-one joins, preserved unmatched rows and an audited snapshot date.

The Career filter survives regardless of the nominal year cutoffs. Debuts span 1997–2023, including 22 in the workbook year. All 24 players with a recorded 2002 debut lack the college WS label. A career rate at collection can reflect very different professional exposure and unfinished careers. Missing matches cannot serve as non-entrants. Earlier NCAA CSVs at `102d5e9` lack linked professional outcomes. The 4,479-row `case_study.xlsx` at `2bfced9` has empty player, school and season fields and no pro labels.

## Keep the original research separate

The [paper](../projects/wnba_success/assets/Predicting_WNBA_Success.pdf) on pages 2–3 and 10–12 and the training repository’s `reports/slides/Capstone_Update.pptx` slides 8–13 describe the earlier professional WS/48 question. The paper lists 564 initial records and a 2002–2022 window. The archived workbooks differ. Figure 8 lists the same eight fields later bundled in the offline catalog. Reported random forest metrics belong to that historical experiment alone. The paper describes full-data feature ranking, and historical code fits preprocessing before splitting.

To inspect that experiment, run `git show bce9301:gpt_modeling.py` in the training checkout and `git show 0f533a9:pages/2_wnba_success.py` here. The research label is strictly `ws_48_pro > 0`, with 386 positives among 562 and one exact zero counted negative. For a reconstruction use the archived numeric workbook, the paper’s eight inputs and its 200-tree forest specification, keeping the original unstratified seed-42 split separate from any new evaluation. Historical scripts contain exploratory changes, including column removal inconsistent with the exported workbook and differing feature-selection steps. Exact reproduction of published metrics is unverified.

### Historical research replay

The optional `--research` run is a separate reconstruction, never an export. It deliberately repeats the archived full-table median imputation, .95 pairwise correlation screen and unstratified seed-42 split for comparison. The historical ranking code maps reduced column positions back to the original column array. Removing correlated columns breaks that correspondence. The script therefore reports both the actual training-column selection and the eight names printed in the paper. Both forests use 200 trees, maximum depth 10, minimum leaf size 4, minimum split 2 and bootstrap sampling.

On scikit-learn 1.7.2 the 113-row test partition gave .717 accuracy for the reconstructed ranking and .743 using the printed inputs. Both differ from the paper’s .726. The original code passes hard classes to ROC-AUC, yielding .615 and .642 in the replays. With probability rankings the corresponding values are .724 and .722. The older forest at portfolio revision `0f533a9`, path `wnba_model/wnba_success.pkl`, contains a scikit-learn 1.3.0 version marker. Repeating these two fits with 1.3.0 gave the same class confusion matrices and probability AUCs of .726 and .723. We did not load the old pickle or select a variant based on closeness to the paper. The replay is evidence of specification uncertainty. Neither random split is an independent temporal evaluation.
