# Why Breanna Stewart scored 1.61%

**Scope** · [Phase 2 at ce291fb](https://github.com/atklaus/streamlit-portfolio/tree/ce291fb7ca7d8c8540780b618c3648e96219ae4b) · December 19, 2026

**1.61% does not measure Stewart’s chances of an elite WNBA career.** The example supplies two of the 20 statistics the model uses. More fundamentally, the positive class describes a **college** career. The result screen at this checkpoint names the wrong league. This investigation used the frozen pipeline for inference only.

## What produced 1.61%

The [recorded sample](https://github.com/atklaus/streamlit-portfolio/blob/ce291fb7ca7d8c8540780b618c3648e96219ae4b/api/tests/wnba_streamlit.json) supplies eight numbers. Only points per game and two-point percentage survive feature selection. The pipeline fills the other 18 selected fields with training medians, then standardizes the inputs. The fitted classes are ordered `[0, 1]`. The API takes column 1 correctly.

| Term | Input | Fitted mean / scale | Standardized | Coefficient | Log-odds contribution |
| --- | ---: | ---: | ---: | ---: | ---: |
| Intercept | | | | | −3.258067 |
| Points per game | 19.8 | 12.8511 / 3.9842 | 1.7441 | −0.47047 | −0.820564 |
| Two-point percentage | 0.56 | 0.49179 / 0.06014 | 1.1342 | −0.24065 | −0.272950 |
| Other 18 inputs | Medians | | | | +0.240075 |

Applying the logistic function to the sum (approximately −4.111507) gives **0.0161189854969**, matching the recorded response. All medians give 4.79%. Both observed values lower it. These weights describe conditional associations with overlapping totals and rates. For example, the example combines 19.8 points per game with 128 games and 1,508 total points. The two shooting fields agree across all 532 labeled rows, but imputation pairs 56% with 48.9%. The scaling and class order check out. The resulting player profile is inconsistent. A separate live-source issue lowercases `AP_count` in the [source adapter](https://github.com/atklaus/streamlit-portfolio/blob/ce291fb7ca7d8c8540780b618c3648e96219ae4b/projects/wnba_success/source.py#L194-L196). It cannot explain this offline example.

## What the label means

The [historical join](https://github.com/atklaus/ncaaw-to-wnba-success/blob/bce93017d231f3e5f9a2657ebc4f9b3de4d806c4/modeling.py#L39-L55) preserves NCAA `adv_ws`. The [professional projection](https://github.com/atklaus/ncaaw-to-wnba-success/blob/bce93017d231f3e5f9a2657ebc4f9b3de4d806c4/build_df.py#L182-L192) retains a separate rate, `ws_48_pro` after the join. The [target resolver](https://github.com/atklaus/ncaaw-to-wnba-success/blob/df47b96b2f96ea3d3e9ce2d9fe83aee622796a35/src/ncaaw_stats/modeling/train.py#L75-L111) accepts `adv_ws`. The [shipped schema](../../projects/wnba_success/model/feature_schema.json) uses its 75th percentile, **22.425**. Of 562 rows, 532 have a label and 133 are positive. Use the saved cutoff for replay. The trainer’s default quantile differs.

I aligned [the archived worksheets](https://github.com/atklaus/ncaaw-to-wnba-success/tree/bce93017d231f3e5f9a2657ebc4f9b3de4d806c4) `eda.xlsx` and `model_df.xlsx` by row and checked points, total points, college WS and pro WS/48. Stewart’s NCAA row also matches `use_data/all_ncaa_updated.xlsx`. She had 47.9 college WS and a separate 0.293 professional WS/48. Her historical 17.6 points and 58% alone score 1.92%. Adding her 11 awards and 846 defensive rebounds raises that to 84.91%. Her full record scores 99.99985%. **She is in the reconstructed training split.** This sensitivity check cannot validate a forecast.

## Does this generalize?

I removed rows missing `adv_ws`, labeled the rest at the saved cutoff and recreated the [stratified split](https://github.com/atklaus/ncaaw-to-wnba-success/blob/df47b96b2f96ea3d3e9ce2d9fe83aee622796a35/src/ncaaw_stats/modeling/train.py#L453-L475) with 20% held out and seed 42. All 99 input names in order and all 99 medians, means and population scales on the 425 training rows match the fitted pipeline exactly. This strongly supports the reconstruction. The original run manifest is unavailable.

| Same 107 held-out college records, frozen pipeline | Positives found at 0.5 | False positives | ROC AUC | Brier score ↓ |
| --- | ---: | ---: | ---: | ---: |
| Historical inputs as recorded | 18 of 27 | 3 of 80 | 0.945 | 0.073 |
| Only points and two-point percentage retained | 0 of 27 | 0 of 80 | 0.190 | 0.240 |

The sparse score ranks players poorly and gives worse probability errors than predicting the training prevalence for everyone (Brier 0.189). Both runs describe retrospective NCAA performance among players with WNBA records. Neither establishes professional accuracy or calibration.

**Follow-up.** The subsequent [React change](https://github.com/atklaus/streamlit-portfolio/commit/23ec747) retires the WNBA forecast. Keep unsupported scores out of the interface and API. Audit names, seasons, units and AP field casing against versioned college records. Before considering another model, define a professional outcome and time horizon, link stable player IDs, freeze predictors before debut and reserve later cohorts for evaluation against simple baselines. Report missingness, ranking and calibration separately.
