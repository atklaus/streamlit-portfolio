"""Sports Reference adapter. Resolve player links only through the selected roster."""

from functools import lru_cache
from io import StringIO
import re
import time

from bs4 import BeautifulSoup, Comment
import pandas as pd
import requests

AWARD_PATTERNS = {
    "All_Freshman_count": ("all-freshman", "all freshman"),
    "POY_count": ("player of the year", " poy "),
    "NCAA_Champion_count": ("ncaa champion", "national champion"),
    "NCAA_All_Tourney_count": ("ncaa all-tournament", "all-tournament"),
    "NCAA_All_Region_count": ("ncaa all-region", "all-region"),
    "Naismith_count": ("naismith",),
    "AP_count": ("associated press", " ap ", "ap all", "all-american"),
    "ROY_count": ("rookie of the year", " roy "),
    "DPOY_count": ("defensive player of the year", " dpoy "),
    "All_Defense_count": ("all-defensive", "all defense"),
    "MOP_count": ("most outstanding player", " mop "),
    "MIP_count": ("most improved player", " mip "),
}


def _extract_award_items(page_html):
    awards_list = page_html.find("ul", id="bling")
    if awards_list is None:
        return []
    return [li.get_text(" ", strip=True) for li in awards_list.find_all("li")]


def _award_item_weight(text):
    if not text:
        return 0
    years = re.findall(r"\b(?:19|20)\d{2}\b", text)
    if years:
        return len(years)
    for pattern in (r"(?:x|×)\s*(\d+)", r"(\d+)\s*time"):
        match = re.search(pattern, text, flags=re.IGNORECASE)
        if match:
            try:
                return max(int(match.group(1)), 1)
            except (TypeError, ValueError):
                pass
    return 1


def _award_feature_counts(award_items):
    feature_counts = {feature: 0 for feature in AWARD_PATTERNS}
    total_awards = 0
    for raw_item in award_items:
        text = f" {str(raw_item).lower()} "
        weight = _award_item_weight(text)
        if weight <= 0:
            continue
        total_awards += weight
        for feature_name, patterns in AWARD_PATTERNS.items():
            if any(pattern in text for pattern in patterns):
                feature_counts[feature_name] += weight
    feature_counts["award_count"] = total_awards
    return feature_counts


def _find_table_in_comments(soup, table_ids, header_text):
    header_text = (header_text or "").lower()
    table_ids = table_ids or []
    for comment in soup.find_all(string=lambda text: isinstance(text, Comment)):
        comment_text = str(comment).lower()
        if (
            header_text
            and header_text not in comment_text
            and not any(tid in comment_text for tid in table_ids)
        ):
            continue
        comment_soup = BeautifulSoup(comment, "lxml")
        for table_id in table_ids:
            table = comment_soup.find("table", id=table_id)
            if table is not None:
                return table
        table = comment_soup.find("table")
        if table is not None:
            return table
    return None


def _find_stats_table(soup, header_text, table_ids=None):
    header_text = (header_text or "").strip()
    header_text_lower = header_text.lower()

    h2_tag = soup.find(
        lambda tag: (
            tag.name in ("h2", "h3")
            and tag.get_text(strip=True).lower() == header_text_lower
        )
    )
    if h2_tag is None:
        h2_tag = soup.find(
            lambda tag: (
                tag.name in ("h2", "h3")
                and header_text_lower in tag.get_text(strip=True).lower()
            )
        )

    table = h2_tag.find_next("table") if h2_tag is not None else None

    if table is None and table_ids:
        for table_id in table_ids:
            table = soup.find("table", id=table_id)
            if table is not None:
                break

    if table is None:
        table = _find_table_in_comments(soup, table_ids, header_text_lower)

    return table


def _table_to_df(table):
    if table is None:
        return None
    try:
        return pd.read_html(StringIO(str(table)))[0]
    except ValueError:
        return None


@lru_cache(maxsize=32)
def _fetch(path: str, period: int) -> bytes:
    with requests.get(
        "https://www.sports-reference.com" + path,
        timeout=(3, 8),
        stream=True,
        allow_redirects=False,
    ) as response:
        if response.status_code != 200:
            raise ValueError("Source unavailable")
        data = bytearray()
        started = time.monotonic()
        for chunk in response.iter_content(65536):
            data.extend(chunk)
            if len(data) > 4_000_000 or time.monotonic() - started > 12:
                raise ValueError("Source size or time limit exceeded")
        return bytes(data)


def fetch(path):
    return _fetch(path, int(time.time() // 3600))


def teams(season):
    soup = BeautifulSoup(
        fetch(f"/cbb/seasons/women/{season}-school-stats.html"), "lxml"
    )
    pattern = re.compile(rf"^/cbb/schools/[a-z0-9-]+/women/{season}\.html$")
    return {a.get_text(strip=True): a["href"] for a in soup.find_all("a", href=pattern)}


def roster(path):
    soup = BeautifulSoup(fetch(path), "lxml")
    table = _find_stats_table(soup, "Roster", ["roster"])
    if table is None:
        raise ValueError("Roster missing")
    pattern = re.compile(r"^/cbb/players/[a-z0-9-]+\.html$")
    return {
        a.get_text(strip=True): a["href"] for a in table.find_all("a", href=pattern)
    }


def career(path):
    soup = BeautifulSoup(fetch(path), "lxml")
    frames = []
    for prefix, name, key in (
        ("pg_", "Per Game", "per_game"),
        ("adv_", "Advanced", "advanced"),
        ("tot_", "Totals", "totals"),
    ):
        frame = _table_to_df(_find_stats_table(soup, name, ["players_" + key, key]))
        if frame is None or "Season" not in frame:
            raise ValueError("Missing statistics")
        frames.append(frame[frame.Season == "Career"].head(1).add_prefix(prefix))
    frame = frames[0]
    if frame.empty:
        raise ValueError("Missing career row")
    for stats, key in zip(frames[1:], ["adv_Season", "tot_Season"]):
        frame = frame.merge(stats, how="left", left_on="pg_Season", right_on=key)
    details = soup.select("div.nothumb p")
    height = (
        re.search(r"\((.*?)\)", details[1].get_text()) if len(details) > 1 else None
    )
    frame["height"] = height.group(1).replace("cm", "").strip() if height else None
    frame = frame.assign(**_award_feature_counts(_extract_award_items(soup)))
    # Match prep_df on the live Streamlit path. The trained schema uses
    # AP_count, so the lowercased ap_count is imputed during reindexing.
    # Changing that behavior requires a separately evaluated model change.
    frame.columns = frame.columns.str.lower()
    return frame
