#!/usr/bin/env python3
"""Write horizon / is_hidden columns. Do not stuff horizon:* into entities.

Env: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local or ../ivs_news/.env
Optional: DATABASE_URL / SUPABASE_DB_URL / SUPABASE_ACCESS_TOKEN for ALTER TABLE.
Hiding dual-writes source='hidden' and is_hidden=true.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

REPO = Path(__file__).resolve().parents[1]
MIGRATION = (
    REPO
    / "supabase"
    / "migrations"
    / "20260907120000_add_ivs_articles_horizon.sql"
)

sys.path.insert(0, str(REPO / "scripts"))
from ingest_brief import bootstrap_env, rest_json  # noqa: E402


def column_exists(supabase_url: str, service_key: str) -> bool:
    try:
        rest_json(
            supabase_url=supabase_url,
            service_role_key=service_key,
            path_qs="ivs_articles?select=horizon&limit=1",
            prefer="return=representation",
        )
        return True
    except RuntimeError as exc:
        text = str(exc)
        if "42703" in text or "horizon" in text.lower():
            return False
        raise


def try_alter_via_management_api(sql: str) -> bool:
    token = os.environ.get("SUPABASE_ACCESS_TOKEN")
    url = os.environ.get("SUPABASE_URL") or os.environ.get(
        "NEXT_PUBLIC_SUPABASE_URL"
    )
    if not token or not url:
        return False
    try:
        ref = urlparse(url).hostname.split(".")[0]
    except Exception:
        return False
    payload = json.dumps({"query": sql}).encode()
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{ref}/database/query",
        data=payload,
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            resp.read()
        print(f"Applied horizon SQL via Management API (project {ref}).")
        return True
    except urllib.error.HTTPError as exc:
        print(
            f"Management API SQL failed ({exc.code}): "
            f"{exc.read().decode('utf-8', 'replace')[:240]}",
            file=sys.stderr,
        )
        return False


def try_alter_via_psql(sql: str) -> bool:
    database_url = os.environ.get("DATABASE_URL") or os.environ.get(
        "SUPABASE_DB_URL"
    )
    if not database_url:
        return False
    import subprocess

    result = subprocess.run(
        ["psql", database_url, "-v", "ON_ERROR_STOP=1", "-c", sql],
        capture_output=True,
        text=True,
    )
    if result.returncode == 0:
        print("Applied horizon SQL via psql.")
        return True
    print(result.stderr[:400], file=sys.stderr)
    return False


def fetch_articles(supabase_url: str, service_key: str) -> list[dict]:
    rows = (
        rest_json(
            supabase_url=supabase_url,
            service_role_key=service_key,
            path_qs=(
                "ivs_articles?select=id,title,url,source,entities,published_at,"
                "horizon,is_hidden&limit=2000"
            ),
        )
        or []
    )
    return rows if isinstance(rows, list) else []


def hostname(url: str | None) -> str:
    if not url:
        return ""
    try:
        host = (urlparse(url).hostname or "").lower()
    except Exception:
        return ""
    if host.startswith("www."):
        host = host[4:]
    return host


def merge_tags(existing: object, *tags: str) -> list[str]:
    kept: list[str] = []
    seen: set[str] = set()
    if isinstance(existing, list):
        for raw in existing:
            if not isinstance(raw, str):
                continue
            token = raw.strip()
            lowered = token.lower()
            if not token or lowered in seen:
                continue
            if lowered.startswith("horizon:"):
                continue
            if lowered.startswith("topic:") and any(
                tag.lower().startswith("topic:") for tag in tags
            ):
                continue
            seen.add(lowered)
            kept.append(token)
    for tag in tags:
        if tag.lower() not in seen:
            kept.append(tag)
            seen.add(tag.lower())
    return kept


def patch_row(
    supabase_url: str,
    service_key: str,
    article_id: str,
    payload: dict,
) -> None:
    rest_json(
        supabase_url=supabase_url,
        service_role_key=service_key,
        path_qs=f"ivs_articles?id=eq.{article_id}",
        method="PATCH",
        body=payload,
        prefer="return=minimal",
    )


def main() -> int:
    bootstrap_env(REPO)
    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get(
        "NEXT_PUBLIC_SUPABASE_URL"
    )
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        print("ERROR: missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY")
        return 1

    sql = MIGRATION.read_text(encoding="utf-8")
    altered = try_alter_via_psql(sql) or try_alter_via_management_api(sql)
    has_column = column_exists(supabase_url, service_key)
    print(f"horizon column: {'yes' if has_column else 'no'}")
    if not altered and not has_column:
        print(
            "WARN: could not ALTER ivs_articles (no DATABASE_URL / "
            "SUPABASE_ACCESS_TOKEN). Horizon writes go to the column only.",
            file=sys.stderr,
        )

    rows = fetch_articles(supabase_url, service_key)
    hidden_hosts = 0
    orin = 0
    papers = 0
    arxiv_abs = 0
    patched = 0

    pipeline_root = REPO.parent / "ivs_news"
    if str(pipeline_root) not in sys.path:
        sys.path.insert(0, str(pipeline_root))
    import news_quality as nq  # type: ignore

    lab_tokens = (
        "yolo26",
        "internvideo",
        "csi-vad",
        "tapvid",
        "agentic video",
        "world labs",
    )

    for row in rows:
        url = row.get("url") or ""
        title = row.get("title") or ""
        source = (row.get("source") or "").lower()
        article_id = str(row.get("id"))
        payload: dict = {}
        tags: list[str] = []
        title_l = title.lower()
        host = hostname(url)

        if host == "thetechytrends.com" and source != "hidden":
            payload["source"] = "hidden"
            payload["is_hidden"] = True
            hidden_hosts += 1

        canonical = nq.canonicalize_article_url(url) if url else ""
        if (
            canonical
            and canonical != url
            and host == "arxiv.org"
            and source != "hidden"
        ):
            payload["url"] = canonical
            arxiv_abs += 1

        on_deck = "orin nano 2" in title_l
        lab_paper = host == "arxiv.org" or any(token in title_l for token in lab_tokens)
        if on_deck:
            payload["horizon"] = "on_deck"
            orin += 1
        if lab_paper and source != "hidden":
            tags.append("topic:lab")
            papers += 1

        if tags:
            payload["entities"] = merge_tags(row.get("entities"), *tags)

        if payload:
            try:
                patch_row(supabase_url, service_key, article_id, payload)
                patched += 1
            except Exception as exc:
                print(f"WARN patch {article_id}: {exc}", file=sys.stderr)

    print("BACKFILL")
    print(f"  rows:              {len(rows)}")
    print(f"  patched:           {patched}")
    print(f"  hidden host:       {hidden_hosts}")
    print(f"  orin nano 2 deck:  {orin}")
    print(f"  lab paper tags:    {papers}")
    print(f"  arxiv html→abs:    {arxiv_abs}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
