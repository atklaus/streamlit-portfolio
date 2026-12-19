# College features and historical replay

**No WNBA probability is available for any of these careers.** The [target investigation](wnba-lineage.md) ties the old classifier to college Win Shares. The numbers here only reproduce its behavior. The archived records and classifier belong to portfolio commit `ce291fb`. The script checks their SHA-256 hashes before loading the model.

## What the original app actually used

| Legacy 2023 catalog label | Team label | 2P fraction | Points per game | Observed | Median fills | Legacy output |
|---|---|---:|---:|---:|---:|---:|
| Breanna Stewart | UConn | .56 | 19.8 | 2/20 | 18 | 1.6119% |
| Paige Bueckers | UConn | .53 | 17.2 | 2/20 | 18 | 2.4496% |
| Aaliyah Boston | South Carolina | .58 | 14.8 | 2/20 | 18 | 2.6568% |
| Aliyah Collier | South Carolina | .49 | 11.6 | 2/20 | 18 | 5.4009% |

These labels preserve the spelling and team errors for reproduction. Each record supplies eight fields. Six (`adv_stl%`, `pg_fg%`, `pg_sos`, `adv_trb%`, `adv_ast%`, `pg_tov`) and all school and conference indicators have zero influence because selection removes them. The historical service reindexes 99 inputs, imputes numeric medians, standardizes, selects 20 by mutual information and applies L2 logistic regression (C = 100). The scaler saw 425 rows. Each term contributes `beta × (filled value − mean) / scale` to log odds. Mean and scale reflect the training data **after** imputation.

The intercept is −3.258067. The same 18 median fills contribute +0.240075 in every row. For Stewart the supplied terms contribute about −0.2730 and −0.8206, giving −4.1115 before the sigmoid. Both slopes are negative conditional on the other fields. Every increase in either supplied input therefore lowers this sparse score. This does not imply that scoring more points harms a player's prospects.

## Recovered college careers

The [versioned catalog](../projects/wnba_success/fixtures/college_careers_v1.json) uses the paired `Sheet1` rows in [eda.xlsx](https://github.com/atklaus/ncaaw-to-wnba-success/blob/bce9301/eda.xlsx) and [model_df.xlsx](https://github.com/atklaus/ncaaw-to-wnba-success/blob/bce9301/model_df.xlsx). The recovery script verifies the shared columns except transformed height across all 562 rows, reproduces both awards fields and requires a unique player, school and Career row. School or league sources linked below independently check identity, end year and scoring total. The historical workbooks supply the advanced metrics. End year means the final college season's spring year.

| College career and reference | Team | End year | Points | Excel row | Observed | Old classifier replay |
|---|---|---:|---:|---:|---:|---:|
| [Breanna Stewart](https://uconnhuskies.com/news/2016/6/28/Breanna_Stewart_Wins_2016_Honda_Cup) | UConn | 2016 | 2,676 | 425 | 20/20 | 99.99985% |
| [Aliyah Boston](https://www.wnba.com/webview/player/1641648/aliyah-boston) | South Carolina | 2023 | 1,942 | 482 | 20/20 | 99.99963% |
| [Napheesa Collier](https://uconnhuskies.com/sports/2022/5/16/uconn-womens-basketball-career-stats) | UConn | 2019 | 2,401 | 551 | 20/20 | 99.99940% |
| [Charli Collier](https://texaslonghorns.com/sports/2017/4/14/texas-1000-point-scorers) | Texas | 2021 | 1,167 | 215 | 20/20 | 0.45524% |
| [Paige Bueckers](https://uconnhuskies.com/sports/2022/5/16/uconn-womens-basketball-career-stats) | UConn | 2025 | 2,439 | — | 14/20 | Withheld |
| [Aliyah Collier](https://www.sports-reference.com/cbb/players/aliyah-collier-1.html) | Clemson | 2019 | 966 | — | 14/20 | Withheld |

All four complete rows belong to the historical modeling population. Their extreme outputs illustrate sensitivity to replacing the entire record, including the two supplied values. They provide no independent performance or calibration evidence. Napheesa and Charli are separate examples and neither substitutes for Aliyah Collier.

The [supplement](../projects/wnba_success/fixtures/college_careers_supplement_v1.json) has no archive match. Both rows lack college PER, true shooting, points produced, offensive box plus/minus and both award counts. Shooting fractions use makes divided by attempts, with twos derived by subtracting threes. For Bueckers, 931 / 1,752 gives .531 despite the displayed .431 in UConn's career table. Games and total minutes also fill the corresponding advanced table slots. Duplicate slots are counted for compatibility and add no independent evidence.

## Selected inputs in fitted order

The first two fields come from the college Per Game career row, the next six from Advanced and the next ten from Totals. All rates are career rates. The final two are derived from the college page award list. The historical [scraper](https://github.com/atklaus/ncaaw-to-wnba-success/blob/bce9301/get_ncaa.py) and [transformations](https://github.com/atklaus/ncaaw-to-wnba-success/blob/bce9301/modeling.py) explain the field names. The workbook establishes the actual input values.

| Input | Meaning | Median | Mean | Scale | Standardized beta |
|---|---|---:|---:|---:|---:|
| `pg_2p%` | Two-point fraction | .489 | .491793 | .060135 | −.240649 |
| `pg_pts` | Points per game | 12.7 | 12.851059 | 3.984169 | −.470470 |
| `adv_g` | Games | 128 | 120.223529 | 24.645714 | +1.051278 |
| `adv_mp` | Minutes | 3381 | 3235.404706 | 1008.478981 | +.339126 |
| `adv_per_college` | NCAA player efficiency rating | 24.4 | 24.736235 | 4.808449 | +1.202051 |
| `adv_ts%` | True shooting fraction | .539 | .537428 | .049899 | +1.988107 |
| `adv_pprod` | Points produced | 1440 | 1435.225882 | 553.183238 | +1.360696 |
| `adv_obpm` | Offensive box plus/minus | 4.7 | 4.727294 | 2.250419 | −.050210 |
| `tot_mp` | Minutes | 3381 | 3235.404706 | 1008.478981 | +.339126 |
| `tot_fg` | Field goals made | 558 | 572.790588 | 206.824793 | −.235182 |
| `tot_fga` | Field goal attempts | 1237 | 1233.828235 | 429.589885 | −.347617 |
| `tot_2p` | Two-point makes | 454 | 475.094118 | 203.431655 | +.239880 |
| `tot_2pa` | Two-point attempts | 930 | 956.009412 | 363.523042 | +.948541 |
| `tot_2p%` | Two-point fraction | .489 | .491793 | .060135 | −.240649 |
| `tot_ft` | Free throws made | 276 | 295.969412 | 141.847214 | +2.465290 |
| `tot_fta` | Free throw attempts | 372 | 405.011765 | 186.673310 | −2.694554 |
| `tot_drb` | Defensive rebounds | 428 | 451.684706 | 203.929433 | +.447774 |
| `tot_pts` | Points | 1508 | 1539.247059 | 562.997927 | +.275260 |
| `AP_count` | AP occurrences | 0 | .607059 | 1.149300 | −.127481 |
| `award_count` | Award list entries | 3 | 3.409412 | 2.333774 | +1.383252 |

## Parity and limits

* The 532 labeled rows have 20 (310), 19 (3) or 18 (219) observed inputs. All 219 missing pairs are PER and OBPM. Two single omissions are OBPM, one is TS%. All 204 recorded 2003–2010 debut rows lack the pair. Debut years are descriptive and vulnerable to identity errors. Feature availability changes by era. No historical row supports the sparse demonstration or supplement patterns. For replay of corrected records require all 20 until missingness patterns have been validated. Even complete input cannot repair a wrong target.
* The minutes and two-point fraction pairs are exact duplicates in these rows. The original fixture imputes the second two-point fraction even though the first is present. Pearson correlations include .974 for made field goals and points, .970 for free throws and attempts, .955 for two-point makes and attempts, .937 for points produced and total points. Opposing signs and individual contributions are sensitive to redundancy. Rebuild with a single copy per measure and check coefficient stability across cohorts.
* The old live adapter reads career totals even for a past roster year. Later seasons and honors can leak into purported historical forecasts. Reconstruct inputs only from records available at the prediction date. The selected shooting rates are fractions, while contextual advanced rebound, assist and steal rates are percentage points. The service aliases college PER and calculates effective field-goal fraction when possible. The latter is unselected.
* Historical `AP_count` counts items containing literal AP, multiplying a numeric prefix before x. `award_count` counts comma-separated entries once. The old [live adapter](../projects/wnba_success/source.py) uses broader matches and year/weight rules, misses common leading multipliers such as 3x, maps a missing list to zero and lowercases AP_count to ap_count. Reindexing then imputes AP_count as zero. Merely restoring case leaves different semantics. Preserve unknown awards as missing in any future pipeline.
* The training repository at `df47b96` uses `per_game_`, `advanced_`, `totals_` and normalizes % to `_pct`. Its scraper omits these award transforms. Directly reindexing that output against the frozen schema silently loses fields. The historical normalized identifiers and raw career inputs need an explicit mapping before any retraining. The original model's NCAA outcome overlaps the college inputs in time and construction.

## Reproduction

From the portfolio root, with its API Python dependencies installed, run the following commands. The audit prints full-precision parameters and per-player coverage including missing field names. It independently computes each legacy logit and checks the pipeline within 1e−12.

```sh
python -m scripts.wnba_feature_audit
python -m pytest -q tests/test_wnba_feature_audit.py
```

To verify the historical files, use a Python environment with pandas and openpyxl 3.1.5. The command reads both workbooks from a full local training checkout without changing it. Append `--write` only to regenerate the four archived careers.

```sh
python -m scripts.recover_wnba_careers ../ncaaw-to-wnba-success
```
