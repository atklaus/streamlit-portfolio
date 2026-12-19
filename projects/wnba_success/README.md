# WNBA career research

**Individual WNBA forecasts are unavailable.** The 20-input classifier learned to identify high college Win Shares using data from those same college games. The historical WNBA field in its training workbook was a per-48-minute rate. Restoring the missing inputs cannot fix the league mismatch.

## Current app

[Run the combined preview](../../docs/redesign/IMPLEMENTATION.md#local-run) and open `/work/wnba-elite-impact`. Compare six profiles with their correct college and final season, inspect observed inputs and median substitutions, and change two hypothetical inputs. Contributions and changes use the retired NCAA classifier's log odds. The public API never calls its prediction methods. The legacy Streamlit route also withholds predictions.

- [Lineage investigation and historical refit](../../docs/wnba-lineage.md)
- [Every selected coefficient and each player's coverage](../../docs/wnba-features.md)
- [Replacement study and release decision](../../docs/wnba-review.md)
- [Browser checks](../../docs/redesign/BROWSER.md)

## Archive

The original `model/` files, `fixtures/offline_catalog.json` and the four frozen outputs at `api/tests/wnba_streamlit.json` are preserved for replay. The current careers live in separate `college_careers*_v1.json` catalogs. For a versioned audit from the portfolio root use `api/.venv/bin/python -m scripts.wnba_feature_audit`. The original Streamlit interface is in Git at `ce291fb`. The AppTest harness under `scripts/` only recreates historical inputs and outputs for maintenance.
