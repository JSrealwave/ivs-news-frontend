#!/usr/bin/env python3
"""Ingest a Grok Build IVS research brief markdown file into public.ivs_briefs.

Env (shell, .env.local, .env, or ../ivs_news/.env — same pattern as seed-providers.mjs):
  SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY

Usage:
  python scripts/ingest_brief.py --file ~/IVS-research-gb/2026-08-07-gb.md
  python scripts/ingest_brief.py --file ~/IVS-research-gb/2026-08-07-gb.md --publish false
  python scripts/ingest_brief.py --file ~/IVS-research-gb/2026-08-07-gb.md --dry-run

Re-ingest is an upsert on brief_date when it writes. A row that is already
published is left in place unless --replace-brief is set; that path only
appends incoming items older than 60 days whose URL is not already stored.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

SOURCE_DEFAULT = "grok_build_tavily"
BRIEF_ARTICLE_SOURCE = "brief"
DATE_IN_TEXT_RE = re.compile(r"(\d{4}-\d{2}-\d{2})")

# Older briefs use "## 1. Title". The Dec 2026 Grok bot uses "### 1. Title".
HEADING_ITEM_RE = re.compile(
    r"^#{2,3}\s+(\d+)\.\s+(.+?)\s*$",
    re.MULTILINE,
)
FETCHED_RE = re.compile(
    r"\*\*Fetched:\*\*\s*(\d{4}-\d{2}-\d{2})",
    re.IGNORECASE,
)
FILENAME_DATE_RE = re.compile(r"(\d{4}-\d{2}-\d{2})")
MD_LINK_RE = re.compile(r"\[([^\]]+)\]\((https?://[^)]+)\)")
SIGNAL_CELL_RE = re.compile(
    r"\|\s*\*\*Signal level\*\*\s*\|\s*(.+?)\s*\|",
    re.IGNORECASE,
)
# "## Internal — not for publication", any dash variant, or any other
# "## Internal..." heading. Case-insensitive. This is the public boundary.
INTERNAL_BOUNDARY_RE = re.compile(
    r"^[ \t]*##[ \t]+Internal\b[^\n]*",
    re.IGNORECASE | re.MULTILINE,
)


def load_env_file(path: Path) -> None:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError:
        return
    for line in text.splitlines():
        trimmed = line.strip()
        if not trimmed or trimmed.startswith("#") or "=" not in trimmed:
            continue
        key, _, value = trimmed.partition("=")
        key = key.strip()
        value = value.strip()
        if (value.startswith('"') and value.endswith('"')) or (
            value.startswith("'") and value.endswith("'")
        ):
            value = value[1:-1]
        if key and os.environ.get(key) is None:
            os.environ[key] = value


def bootstrap_env(repo_root: Path) -> None:
    load_env_file(repo_root.parent / "ivs_news" / ".env")
    load_env_file(repo_root / ".env.local")
    load_env_file(repo_root / ".env")


def strip_md(text: str) -> str:
    text = MD_LINK_RE.sub(r"\1", text)
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    return re.sub(r"\s+", " ", text).strip()


def publication_markdown(markdown: str) -> str:
    """Drop the internal-notes block so it cannot be stored or parsed.

    The anon key can read `ivs_briefs.markdown`, and the site renders `items`
    and `assessment_md` rather than that column. Cutting here keeps the
    internal section out of every stored field, including markdown.
    """
    match = INTERNAL_BOUNDARY_RE.search(markdown)
    if not match:
        return markdown
    return markdown[: match.start()].rstrip() + "\n"


def is_ipvm_url(url: str | None) -> bool:
    if not url:
        return False
    try:
        host = urlparse(url).hostname or ""
    except Exception:
        return False
    host = host.lower()
    if host.startswith("www."):
        host = host[4:]
    return host == "ipvm.com" or host.endswith(".ipvm.com")


def without_ipvm_links(text: str) -> str:
    def replace(match: re.Match[str]) -> str:
        if is_ipvm_url(match.group(2)):
            return ""
        return match.group(0)

    return MD_LINK_RE.sub(replace, text)


def parse_sources(source_raw: str) -> list[dict[str, str]]:
    """Every markdown link in the Source cell, with ipvm.com links removed."""
    sources: list[dict[str, str]] = []
    seen: set[str] = set()
    for label, url in MD_LINK_RE.findall(source_raw):
        if is_ipvm_url(url) or url in seen:
            continue
        seen.add(url)
        sources.append({"label": strip_md(label) or url, "url": url})
    return sources


def table_field(block: str, label: str) -> str | None:
    pattern = re.compile(
        rf"\|\s*\*\*{re.escape(label)}\*\*\s*\|\s*(.*?)\s*\|",
        re.IGNORECASE | re.DOTALL,
    )
    match = pattern.search(block)
    if not match:
        return None
    return re.sub(r"\s+", " ", match.group(1)).strip()


def parse_signal_level(markdown: str) -> str | None:
    markdown = publication_markdown(markdown)
    match = SIGNAL_CELL_RE.search(markdown)
    if not match:
        return None
    raw = strip_md(match.group(1))
    lowered = raw.lower()
    if "critical" in lowered:
        return "critical"
    if "high" in lowered:
        return "high" if "medium" not in lowered else "medium-high"
    if "medium" in lowered:
        return "medium"
    if "low" in lowered:
        return "low"
    return raw[:80]


def _prose_block(section: str, label: str) -> str | None:
    """Pull a **Trends** / **Gaps** bullet block that sits under the assessment table."""
    match = re.search(
        rf"^\*\*{re.escape(label)}\*\*\s*\n(.*?)(?=^\*\*[A-Za-z]|\n---|\n#{2,3}\s|\Z)",
        section,
        re.MULTILINE | re.DOTALL,
    )
    if not match:
        return None
    lines: list[str] = []
    for line in match.group(1).splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("- "):
            stripped = stripped[2:].strip()
        lines.append(stripped.replace("|", "/"))
    text = " ".join(lines).strip()
    return text or None


def _table_label_has(section: str, needle: str) -> bool:
    needle = needle.lower()
    for line in section.splitlines():
        stripped = line.strip()
        if not stripped.startswith("|"):
            continue
        label = stripped.strip("|").split("|", 1)[0].lower()
        if needle in label:
            return True
    return False


def ensure_assessment_table_rows(section: str) -> str:
    """Copy prose Trends/Gaps into table rows the live brief page already renders.

    Older briefs already put those in the table. The newer bot writes them as
    **Trends** / **Gaps** lists under the table, which the site ignores.
    """
    has_trend_row = _table_label_has(section, "trend")
    has_gap_row = _table_label_has(section, "gap")
    extra: list[str] = []
    if not has_trend_row:
        trends = _prose_block(section, "Trends")
        if trends:
            extra.append(f"| **Notable trends** | {trends} |")
    if not has_gap_row:
        gaps = _prose_block(section, "Gaps")
        if gaps:
            extra.append(f"| **Gaps this window** | {gaps} |")
    if not extra:
        return section
    insert_at = re.search(r"^\*\*(?:Trends|Gaps)\*\*", section, re.MULTILINE)
    block = "\n".join(extra) + "\n"
    if insert_at:
        return (
            section[: insert_at.start()].rstrip()
            + "\n"
            + block
            + "\n"
            + section[insert_at.start() :]
        )
    return section.rstrip() + "\n" + block


def parse_assessment(markdown: str) -> str | None:
    markdown = publication_markdown(markdown)
    match = re.search(
        r"^##\s+Overall assessment\s*$",
        markdown,
        re.IGNORECASE | re.MULTILINE,
    )
    if not match:
        return None
    section = markdown[match.end() :].strip()
    # ## next section, or a ### N. item. Numbered ### headings are items,
    # not assessment prose, including on older briefs.
    section = re.split(
        r"\n(?:##\s+|###\s+\d+\.\s+)",
        section,
        maxsplit=1,
    )[0].strip()
    section = re.split(r"\n\*\*Method note:\*\*", section, maxsplit=1)[0].strip()
    section = ensure_assessment_table_rows(section)
    return section or None


def parse_items(markdown: str) -> list[dict[str, Any]]:
    markdown = publication_markdown(markdown)
    matches = list(HEADING_ITEM_RE.finditer(markdown))
    items: list[dict[str, Any]] = []
    for idx, match in enumerate(matches):
        start = match.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(markdown)
        block = markdown[start:end]
        block = re.split(
            r"\n###\s+Honorable mentions|\n##\s+Overall assessment",
            block,
            maxsplit=1,
            flags=re.IGNORECASE,
        )[0]

        title = match.group(2).strip()
        source_raw = table_field(block, "Source") or ""
        sources = parse_sources(source_raw)
        key_point = table_field(block, "Key point") or ""
        why = (
            table_field(block, "Why it matters for IVS")
            or table_field(block, "Why it matters for an integrator/MSP")
            or table_field(block, "Why it matters")
            or ""
        )
        silicon = table_field(block, "Silicon note")
        item_date = table_field(block, "Date")
        topic = normalize_topic(table_field(block, "Topic"))
        horizon = normalize_horizon(table_field(block, "Horizon"))

        item: dict[str, Any] = {
            "title": title,
            "summary": strip_md(key_point) if key_point else "",
            "key_point": strip_md(key_point) if key_point else "",
            "why_it_matters": strip_md(why) if why else "",
        }
        if sources:
            item["sources"] = sources
            item["url"] = sources[0]["url"]
            item["source"] = "; ".join(
                source["label"] for source in sources if source["label"]
            )
        else:
            visible_source = strip_md(without_ipvm_links(source_raw))
            visible_source = re.sub(
                r"^(?:[;·]\s*)+|(?:[;·]\s*)+$",
                "",
                visible_source,
            ).strip()
            if visible_source:
                item["source"] = visible_source
        if silicon:
            note = strip_md(silicon)
            if note:
                item["silicon_note"] = note
        if item_date:
            item["date"] = strip_md(item_date)
        if topic:
            item["topic"] = topic
        if horizon:
            item["horizon"] = horizon
        entities = entity_tags(topic)
        if entities:
            item["entities"] = entities
        items.append({k: v for k, v in item.items() if v not in (None, "")})
    return items


def extract_entity_names(items: list[dict[str, Any]], limit: int = 24) -> list[str]:
    names: list[str] = []
    seen: set[str] = set()
    for item in items:
        title = str(item.get("title") or "")
        token = re.split(r"\s+[—\-:]\s+", title, maxsplit=1)[0].strip()
        token = re.sub(r"\s+", " ", token)
        if not token or token.lower() in seen:
            continue
        seen.add(token.lower())
        names.append(token)
        if len(names) >= limit:
            break
    return names


def parse_brief(path: Path, markdown: str) -> dict[str, Any]:
    public = publication_markdown(markdown)
    fetched = FETCHED_RE.search(public)
    file_date = FILENAME_DATE_RE.search(path.name)
    brief_date = (
        fetched.group(1)
        if fetched
        else (file_date.group(1) if file_date else None)
    )
    if not brief_date:
        raise ValueError(
            "Could not determine brief_date from **Fetched:** line or filename."
        )

    title_match = re.search(r"^#\s+(.+?)\s*$", public, re.MULTILINE)
    title = (
        strip_md(title_match.group(1))
        if title_match
        else f"IVS Research Brief — {brief_date}"
    )

    items = parse_items(public)
    assessment = parse_assessment(public)
    signal_level = parse_signal_level(public)

    return {
        "brief_date": brief_date,
        "title": title,
        "source": SOURCE_DEFAULT,
        "markdown": public,
        "signal_level": signal_level,
        "assessment_md": assessment,
        "items": items,
        "entity_names": extract_entity_names(items),
    }


def _news_quality():
    """Import Pass 1 canonical helpers from ivs_news without requiring a package install."""
    pipeline_root = Path(__file__).resolve().parent.parent.parent / "ivs_news"
    if str(pipeline_root) not in sys.path:
        sys.path.insert(0, str(pipeline_root))
    import news_quality  # type: ignore

    return news_quality


def normalize_topic(value: str | None) -> str | None:
    if not value:
        return None
    token = strip_md(value).split()[0].lower().replace("-", "_")
    mapping = {
        "lpr": "lpr",
        "vms": "vms",
        "edge": "edge",
        "policy": "policy",
        "lab": "lab",
        "other": "other",
    }
    return mapping.get(token)


def normalize_horizon(value: str | None) -> str | None:
    if not value:
        return None
    token = strip_md(value).lower().replace("-", " ").replace("_", " ").strip()
    token = re.sub(r"\s+", " ", token)
    if token in {"now"}:
        return "now"
    if token in {"on deck", "ondeck"}:
        return "on_deck"
    return None


def entity_tags(topic: str | None) -> list[str]:
    if not topic:
        return []
    return [f"topic:{topic}"]


def merge_entity_tags(existing: Any, topic: str | None) -> list[str]:
    """Keep topic:* tags. Never write horizon:* — that lives on the column."""
    kept: list[str] = []
    seen: set[str] = set()
    if isinstance(existing, list):
        for raw in existing:
            if not isinstance(raw, str):
                continue
            token = raw.strip()
            if not token:
                continue
            lowered = token.lower()
            if lowered.startswith("horizon:"):
                continue
            if lowered.startswith("topic:"):
                continue
            if lowered in seen:
                continue
            seen.add(lowered)
            kept.append(token)
    for tag in entity_tags(topic):
        if tag.lower() not in seen:
            kept.append(tag)
            seen.add(tag.lower())
    return kept


def item_published_at_iso(item: dict[str, Any], brief_date: str) -> str:
    raw = str(item.get("date") or "")
    match = DATE_IN_TEXT_RE.search(raw)
    day = match.group(1) if match else brief_date
    return f"{day}T12:00:00+00:00"


def rest_json(
    *,
    supabase_url: str,
    service_role_key: str,
    path_qs: str,
    method: str = "GET",
    body: Any = None,
    prefer: str = "return=representation",
) -> Any:
    data = None if body is None else json.dumps(body).encode("utf-8")
    headers = {
        "apikey": service_role_key,
        "Authorization": f"Bearer {service_role_key}",
        "Prefer": prefer,
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(
        supabase_url.rstrip("/") + "/rest/v1/" + path_qs,
        data=data,
        method=method,
        headers=headers,
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Supabase HTTP {exc.code}: {detail}") from exc


def load_articles_by_canonical(
    *,
    supabase_url: str,
    service_role_key: str,
) -> dict[str, dict[str, Any]]:
    nq = _news_quality()
    rows = (
        rest_json(
            supabase_url=supabase_url,
            service_role_key=service_role_key,
            path_qs=(
                "ivs_articles?select=id,url,title,published_at,source,image,"
                "entities,horizon,is_hidden&limit=2000"
            ),
            prefer="count=exact",
        )
        or []
    )
    index: dict[str, dict[str, Any]] = {}
    for row in rows:
        key = nq.canonical_url_key(row.get("url"))
        if key and key not in index:
            index[key] = row
    return index


def _drop_unknown_columns(detail: str, payload: dict[str, Any]) -> dict[str, Any]:
    cleaned = dict(payload)
    for column in ("featured_in_brief_date", "is_hidden", "horizon", "topic"):
        if column in detail and column in cleaned:
            cleaned.pop(column, None)
    return cleaned


def write_article_row(
    *,
    supabase_url: str,
    service_role_key: str,
    existing_id: str | None,
    payload: dict[str, Any],
) -> None:
    attempt = dict(payload)
    if not attempt:
        return
    for _ in range(3):
        try:
            if existing_id:
                rest_json(
                    supabase_url=supabase_url,
                    service_role_key=service_role_key,
                    path_qs=f"ivs_articles?id=eq.{existing_id}",
                    method="PATCH",
                    body=attempt,
                    prefer="return=minimal",
                )
            else:
                rest_json(
                    supabase_url=supabase_url,
                    service_role_key=service_role_key,
                    path_qs="ivs_articles",
                    method="POST",
                    body=attempt,
                    prefer="return=minimal",
                )
            return
        except RuntimeError as exc:
            text = str(exc)
            cleaned = _drop_unknown_columns(text, attempt)
            if cleaned == attempt:
                raise
            if not cleaned:
                return
            attempt = cleaned


def upsert_brief_source_articles(
    *,
    supabase_url: str,
    service_role_key: str,
    brief_date: str,
    items: list[dict[str, Any]],
) -> dict[str, int]:
    """Thin ivs_articles library rows for brief source URLs. Never fails the brief write."""
    nq = _news_quality()
    stats = {
        "items": 0,
        "inserted": 0,
        "updated": 0,
        "unhidden": 0,
        "skipped": 0,
        "errors": 0,
    }
    existing = load_articles_by_canonical(
        supabase_url=supabase_url,
        service_role_key=service_role_key,
    )

    for item in items:
        raw_url = item.get("url")
        if not isinstance(raw_url, str) or not raw_url.strip():
            continue
        stats["items"] += 1
        canonical = nq.canonicalize_article_url(raw_url) or raw_url.strip()
        if is_ipvm_url(canonical):
            stats["skipped"] += 1
            print(
                f"  SKIP ipvm.com url: {canonical[:80]}",
                file=sys.stderr,
            )
            continue
        key = nq.canonical_url_key(canonical)
        headline = str(item.get("title") or "").strip()
        published_at = item_published_at_iso(item, brief_date)
        topic = normalize_topic(str(item.get("topic") or "") or None)
        explicit_horizon = normalize_horizon(str(item.get("horizon") or "") or None)
        horizon = explicit_horizon or "now"
        row = existing.get(key)
        hidden = nq.is_hidden_row(row) if row else False
        has_title = bool(str((row or {}).get("title") or "").strip()) if row else False
        has_date = bool((row or {}).get("published_at")) if row else False
        visible_complete = bool(row) and not hidden and has_title and has_date
        entities = merge_entity_tags(
            (row or {}).get("entities") if row else item.get("entities"),
            topic,
        )

        payload: dict[str, Any] = {
            "featured_in_brief_date": brief_date,
        }
        if explicit_horizon:
            payload["horizon"] = explicit_horizon
        if entities:
            payload["entities"] = entities
        if hidden:
            payload["source"] = BRIEF_ARTICLE_SOURCE
            payload["is_hidden"] = False
        if not row:
            payload.update(
                {
                    "url": canonical,
                    "title": headline or canonical,
                    "summary": None,
                    "published_at": published_at,
                    "source": BRIEF_ARTICLE_SOURCE,
                    "category": "Marketplace_News",
                    "score_relevance": 0,
                    "score_technical": 0,
                    "score_compelling": 0,
                    "entities": entities,
                    "takeaways": [],
                    "image": None,
                    "horizon": horizon,
                    "is_hidden": False,
                }
            )
        elif not visible_complete:
            if not has_title or nq.is_heading_title(str(row.get("title") or "")):
                if headline:
                    payload["title"] = headline
            if not has_date:
                payload["published_at"] = published_at
            if hidden:
                payload["source"] = BRIEF_ARTICLE_SOURCE
                payload["is_hidden"] = False
            if not row.get("url"):
                payload["url"] = canonical

        try:
            write_article_row(
                supabase_url=supabase_url,
                service_role_key=service_role_key,
                existing_id=str(row["id"]) if row else None,
                payload=payload,
            )
            if not row:
                stats["inserted"] += 1
                existing[key] = {
                    "id": "(new)",
                    "url": canonical,
                    "title": headline,
                    "published_at": published_at,
                    "source": BRIEF_ARTICLE_SOURCE,
                }
            elif visible_complete:
                stats["skipped"] += 1
            else:
                stats["updated"] += 1
                if hidden:
                    stats["unhidden"] += 1
        except Exception as exc:
            stats["errors"] += 1
            print(
                f"  WARN: brief source upsert failed for {canonical[:80]}: {exc}",
                file=sys.stderr,
            )

    return stats


def parse_publish_flag(value: str) -> bool:
    lowered = value.strip().lower()
    if lowered in {"1", "true", "yes", "y", "on"}:
        return True
    if lowered in {"0", "false", "no", "n", "off"}:
        return False
    raise argparse.ArgumentTypeError("--publish expects true/false")


def item_canonical_key(item: dict[str, Any], nq: Any) -> str:
    raw_url = item.get("url")
    if not isinstance(raw_url, str) or not raw_url.strip():
        return ""
    canonical = nq.canonicalize_article_url(raw_url) or raw_url.strip()
    return nq.canonical_url_key(canonical)


def fetch_brief_by_date(
    *,
    supabase_url: str,
    service_role_key: str,
    brief_date: str,
) -> dict[str, Any] | None:
    rows = (
        rest_json(
            supabase_url=supabase_url,
            service_role_key=service_role_key,
            path_qs=(
                "ivs_briefs?select=id,brief_date,title,published,items,signal_level"
                f"&brief_date=eq.{brief_date}&limit=1"
            ),
        )
        or []
    )
    if not isinstance(rows, list) or not rows:
        return None
    row = rows[0]
    return row if isinstance(row, dict) else None


def merge_brief_items(
    existing_items: Any,
    incoming: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], int]:
    nq = _news_quality()
    merged: list[dict[str, Any]] = []
    seen: set[str] = set()
    if isinstance(existing_items, list):
        for item in existing_items:
            if not isinstance(item, dict):
                continue
            merged.append(item)
            key = item_canonical_key(item, nq)
            if key:
                seen.add(key)
    added = 0
    for item in incoming:
        key = item_canonical_key(item, nq)
        if key and key in seen:
            continue
        if key:
            seen.add(key)
        merged.append(item)
        added += 1
    return merged, added


def patch_brief_items(
    *,
    supabase_url: str,
    service_role_key: str,
    brief_id: str,
    items: list[dict[str, Any]],
) -> dict[str, Any]:
    rows = rest_json(
        supabase_url=supabase_url,
        service_role_key=service_role_key,
        path_qs=f"ivs_briefs?id=eq.{brief_id}",
        method="PATCH",
        body={"items": items},
        prefer="return=representation",
    )
    if isinstance(rows, list) and rows:
        return rows[0]
    if isinstance(rows, dict):
        return rows
    raise RuntimeError("Brief item merge returned no row.")


def upsert_brief(
    *,
    supabase_url: str,
    service_role_key: str,
    row: dict[str, Any],
) -> dict[str, Any]:
    endpoint = supabase_url.rstrip("/") + "/rest/v1/ivs_briefs?on_conflict=brief_date"
    payload = json.dumps([row]).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "apikey": service_role_key,
            "Authorization": f"Bearer {service_role_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=representation",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = resp.read().decode("utf-8")
            data = json.loads(body) if body else []
            if not data:
                raise RuntimeError("Upsert succeeded but returned no row.")
            return data[0]
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Supabase HTTP {exc.code}: {detail}") from exc


def print_dry_run(parsed: dict[str, Any]) -> None:
    items = parsed.get("items") if isinstance(parsed.get("items"), list) else []
    print("dry-run: no database reads or writes")
    print(f"  brief_date:   {parsed.get('brief_date')}")
    print(f"  title:        {parsed.get('title')}")
    print(f"  signal_level: {parsed.get('signal_level')}")
    print(f"  items:        {len(items)}")
    for index, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            continue
        sources = item.get("sources") if isinstance(item.get("sources"), list) else []
        print(
            f"  {index}. topic={item.get('topic') or '-'} "
            f"horizon={item.get('horizon') or '-'} "
            f"sources={len(sources)} "
            f"silicon={'yes' if item.get('silicon_note') else 'no'} "
            f"date={item.get('date') or '-'}"
        )
        for source in sources:
            if not isinstance(source, dict):
                continue
            print(f"     - {source.get('label')}: {source.get('url')}")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Ingest Grok Build brief into ivs_briefs"
    )
    parser.add_argument("--file", required=True, help="Path to markdown brief")
    parser.add_argument(
        "--publish",
        type=parse_publish_flag,
        default=True,
        help="published flag (default: true)",
    )
    parser.add_argument(
        "--articles-only",
        action="store_true",
        help="Upsert ivs_articles only; do not write ivs_briefs",
    )
    parser.add_argument(
        "--replace-brief",
        action="store_true",
        help=(
            "Overwrite an existing published brief for that date. "
            "Without this flag a published row is kept, and only incoming "
            "items older than 60 days with a new URL are appended. "
            "The write itself is an upsert on brief_date."
        ),
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse and print the brief. Do not read or write Supabase.",
    )
    args = parser.parse_args()

    path = Path(args.file).expanduser().resolve()
    if not path.is_file():
        print(f"ERROR: File not found: {path}", file=sys.stderr)
        return 1

    if args.dry_run:
        try:
            parsed = parse_brief(path, path.read_text(encoding="utf-8"))
        except Exception as exc:
            print(f"ERROR: Failed to parse {path.name}: {exc}", file=sys.stderr)
            return 1
        print_dry_run(parsed)
        return 0

    repo_root = Path(__file__).resolve().parent.parent
    bootstrap_env(repo_root)

    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get(
        "NEXT_PUBLIC_SUPABASE_URL"
    )
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        print(
            "ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.\n"
            "Set them in the environment, .env.local, .env, or ../ivs_news/.env.",
            file=sys.stderr,
        )
        return 1

    try:
        markdown = path.read_text(encoding="utf-8")
        parsed = parse_brief(path, markdown)
        brief_date = str(parsed["brief_date"])
        existing = fetch_brief_by_date(
            supabase_url=supabase_url,
            service_role_key=service_key,
            brief_date=brief_date,
        )
        result: dict[str, Any] = dict(existing or {})
        merged_items = parsed["items"]
        mode = "insert"

        if args.articles_only:
            mode = "articles-only"
            print("SUCCESS: Articles-only ingest (brief row unchanged)")
        elif existing and existing.get("published") and not args.replace_brief:
            from datetime import datetime, timedelta, timezone

            cutoff = datetime.now(timezone.utc) - timedelta(days=60)

            def _outside_window(item: dict[str, Any]) -> bool:
                iso = item_published_at_iso(item, brief_date)
                try:
                    stamp = datetime.fromisoformat(iso.replace("Z", "+00:00"))
                except ValueError:
                    return False
                return stamp < cutoff

            stale = [item for item in parsed["items"] if _outside_window(item)]
            merged_items, added = merge_brief_items(
                existing.get("items"),
                stale,
            )
            if added:
                result = patch_brief_items(
                    supabase_url=supabase_url,
                    service_role_key=service_key,
                    brief_id=str(existing["id"]),
                    items=merged_items,
                )
                mode = "merged"
            else:
                mode = "kept"
            print(
                "SUCCESS: Existing published brief kept; "
                f"{'merged' if added else 'no new'} items"
            )
        else:
            row = {
                **parsed,
                "published": bool(args.publish),
            }
            result = upsert_brief(
                supabase_url=supabase_url,
                service_role_key=service_key,
                row=row,
            )
            merged_items = parsed["items"]
            mode = "upserted"
            print("SUCCESS: Upserted ivs_briefs row")
    except Exception as exc:
        print(f"ERROR: Failed to ingest {path.name}: {exc}", file=sys.stderr)
        return 1

    print(f"  file:         {path}")
    print(f"  brief_date:   {result.get('brief_date') or parsed['brief_date']}")
    print(f"  title:        {result.get('title') or parsed['title']}")
    print(f"  signal_level: {result.get('signal_level') or parsed.get('signal_level')}")
    print(f"  items:        {len(merged_items)} ({mode})")
    print(f"  published:    {result.get('published', args.publish)}")
    print(f"  id:           {result.get('id', '(unknown)')}")

    try:
        source_stats = upsert_brief_source_articles(
            supabase_url=supabase_url,
            service_role_key=service_key,
            brief_date=str(result.get("brief_date") or parsed["brief_date"]),
            items=parsed["items"],
        )
        print(
            "  sources:      "
            f"{source_stats['items']} urls, "
            f"{source_stats['inserted']} inserted, "
            f"{source_stats['updated']} updated, "
            f"{source_stats['unhidden']} unhidden, "
            f"{source_stats['skipped']} kept, "
            f"{source_stats['errors']} errors"
        )
    except Exception as exc:
        print(f"  WARN: brief source library upsert failed: {exc}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
