# WNBA research and product decision

**Withhold professional forecasts for every player.** The [historical refit](wnba-lineage.md) identifies NCAA Win Shares as the shipped classifier's outcome. The [feature audit](wnba-features.md) explains the four archived scores. Restoring two complete career lines moved the legacy outputs close to 100%. Those players were present in the modeling table. Neither version is evidence of future WNBA impact.

## What changes for a visitor

| Original example | Archived output | Current profile | Observed | Current WNBA forecast |
| --- | ---: | --- | ---: | --- |
| Breanna Stewart | 1.61% | UConn through 2016 | 20/20 | Unavailable |
| Paige Bueckers | 2.45% | UConn through 2025 | 14/20 | Unavailable |
| Aaliyah Boston | 2.66% | Aliyah Boston, South Carolina through 2023 | 20/20 | Unavailable |
| Aliyah Collier | 5.40% | Clemson through 2019 | 14/20 | Unavailable |

The previous 2023 team grouping was illustrative. The corrected profiles refer to college careers. The Aliyah Boston correction replaces the misspelled sample with a documented South Carolina record. Clemson independently lists [Aliyah Collier](https://clemsontigers.com/sports/w-basketball/roster/player/aliyah-collier). Additional careers for Charli Collier and Napheesa Collier have complete records and distinct identities. The supplemental records use [UConn career totals](https://uconnhuskies.com/sports/2022/5/16/uconn-womens-basketball-career-stats) and [Collier's career totals](https://www.sports-reference.com/cbb/players/aliyah-collier-1.html). We recomputed shooting rates from makes and attempts and used UConn's 3,939 minutes for Bueckers and the career table's 2,395 minutes for Collier. Independent providers or game-level sums can differ by a minute.

The API preserves the existing request route. A sample request must match the final college year. A live season identifies a roster, never an as-of cutoff. The server returns `retired_ncaa_target`, `legacy-ce291fb`, coverage, nullable raw values, medians, signed historical contributions and changes in historical log odds. Both `label` and `probability` must be null by schema. React rejects a stale response with a score. It retains search, comparisons, explanations and 45 combinations of additional award entries and defensive rebounds. Each change is a coefficient divided by the fitted scale times an input increment, holding all other fields fixed. It measures sensitivity only.

The live adapter rejects duplicate names pointing to different people and ambiguous career tables. It preserves AP capitalization and counts entries and AP multipliers using the historic rules. Missing award lists leave both fields unknown. The archival parity harness separately preserves the old transformation. Network access and current source markup are outside the offline verification.

## Separate study of professional participation

The training checkout sits alongside this repository. Read `ncaaw-to-wnba-success/docs/pipeline.md` for eligibility and exclusions, `docs/sustained-protocol.md` for the frozen choices and `docs/sustained-results.md` for the full evaluation. The analysis uses [WNBA regular-season player logs](https://github.com/sportsdataverse/sportsdataverse-data/releases/tag/wnba_stats_player_game_logs) and [team rosters](https://github.com/sportsdataverse/sportsdataverse-data/releases/tag/wnba_stats_rosters) from wehoop. It deliberately asks a new question limited to matched debutants. Did a player appear in at least ten games in at least two of her first three seasons?

- Of 562 archival records, 452 linked to professional IDs. Of these, 433 matched the earlier NCAA workbook. Nineteen relied on the archived profile and debut roster school, including all 16 test players who debuted in 2023. Ambiguous names, school conflicts and unresolved transfers were excluded. Missing matches never became negative examples.
- Fit on 242 debutants in 2002–12. Choose by log loss among five candidates on 62 in 2015–17. The 80 players in the two gaps let labels mature before the next split. Keep the 68 in 2020–23 separate through validation. Of the latter, 39 met the target.
- The boosted model's independent ROC-AUC was .539 with a player-bootstrap interval of .398 to .681. Average precision was .648. At a .50 cutoff, precision was .578 and recall .667. Its Brier score of .272 and log loss of .750 were worse than .245 and .684 from a constant prevalence baseline. Validation-fitted recalibration worsened those scores. In the highest bin, six of eleven met the threshold despite an average forecast of 84.3%.
- The first training cohorts appear to have truncated college records. All 20 matched 2002 debutants lack minutes and turnovers. Every validation and test player had all ten study inputs. There is no evidence supporting a reduced coverage threshold in this population. Require complete dated inputs before considering a future release, and independently establish calibration and benefit over prevalence.

Neither the archived study nor the new cohort includes a representative sample of college non-entrants. Estimating league entry needs full exit cohorts and resolved non-appearances. Rotation needs validated minutes and opportunity denominators. Elite impact needs verified WNBA totals with a defined observation horizon and censoring policy. A future study needs reconciled college seasons, dated player-ID links including transfers, and fresh later cohorts. Do not retune on this holdout.

## Verification

Run `.venv/bin/python scripts/verify.py` for the portfolio, then use [the Mac browser entry point](redesign/BROWSER.md) outside the managed runtime. The [lineage script](wnba-lineage.md) replays the historical split. The [independent training repository](https://github.com/atklaus/ncaaw-to-wnba-success) must include full Git history. See the training checkout's README for pinned environment and replay commands. Neither the retired joblib nor its schema was replaced.
