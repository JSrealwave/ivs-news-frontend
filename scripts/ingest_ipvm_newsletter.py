#!/usr/bin/env python3
"""Coverage-map parser for forwarded IPVM newsletters.

Accepts --eml PATH or --html PATH (Sparkpost HTML, From IPVM <info@ipvm.com>,
headlines in <strong>).

For each headline: skip | cover-from-primary.
cover-from-primary searches a PUBLIC URL (city, vendor, statute, silicon) and
upserts that URL as a normal ivs_articles row.

Never quote IPVM body. Never link ipvm.com. Never scrape ipvm.com.
Never auto-run a weekday brief from this script.

Inactive / $299 subscribe CTAs still extract headlines, but they are teasers:
many have no public primary and are skipped.
"""

from __future__ import annotations

import argparse
import email
import html as html_lib
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from email import policy
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
REPO = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

from ingest_brief import (  # noqa: E402
    bootstrap_env,
    is_ipvm_url,
    upsert_brief_source_articles,
)

FOOTER_HEADLINES = {
    "our mailing address is:",
    "subscribe",
    "unsubscribe",
    "view in browser",
    "view this email in your browser",
}

PROMO_RE = re.compile(
    r"(subscribe|enroll today|rankings 20\d{2}|video surveillance 101|"
    r"mailing address|\$299|join ipvm)",
    re.IGNORECASE,
)

NAMELESS_RE = re.compile(
    r"^(a |an |the )?(european|german|major|large|publicly traded|pe-backed|"
    r"unnamed|leading|regional)\b",
    re.IGNORECASE,
)

NAMELESS_ROLE_RE = re.compile(
    r"\b(manufacturer|integrator|vendor)\b",
    re.IGNORECASE,
)

NAMED_HINT_RE = re.compile(
    r"\b(flock|brivo|convergint|adi|axon|motorola|axis|verkada|genetec|"
    r"milestone|hikvision|dahua|hanwha|bosch|nvidia|qualcomm|hailo|jetson|"
    r"orin|antare|ava|sb \d+|ab \d+|council|sheriff|alpr|lpr)\b",
    re.IGNORECASE,
)

PROPER_START_RE = re.compile(r"^[A-Z][A-Za-z0-9&.\-]+(?:\s+[A-Z][A-Za-z0-9&.\-]+){0,3}\b")

SKIP_ROLES = {
    "european access control manufacturer",
    "german video security manufacturer",
    "major north american integrator",
    "large security integrator",
    "publicly traded security manufacturer",
    "pe-backed security and fire services company",
    "security manufacturer",
}


class StrongHeadlineParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._in_strong = 0
        self._buf: list[str] = []
        self.headlines: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "strong":
            self._in_strong += 1

    def handle_endtag(self, tag: str) -> None:
        if tag != "strong" or self._in_strong == 0:
            return
        self._in_strong -= 1
        if self._in_strong == 0 and self._buf:
            text = re.sub(r"\s+", " ", "".join(self._buf)).strip()
            text = html_lib.unescape(text)
            if text:
                self.headlines.append(text)
            self._buf = []

    def handle_data(self, data: str) -> None:
        if self._in_strong:
            self._buf.append(data)


def load_html(path: Path) -> tuple[str, dict[str, str]]:
    raw = path.read_bytes()
    suffix = path.suffix.lower()
    headers: dict[str, str] = {}
    if suffix == ".eml" or raw[:5].lower() == b"from:" or b"\nFrom:" in raw[:800]:
        message = email.message_from_bytes(raw, policy=policy.default)
        for key in ("From", "Subject", "Date"):
            value = message.get(key)
            if value:
                headers[key] = str(value)
        html = extract_html_from_message(message)
        if not html:
            raise ValueError(f"No text/html part in {path}")
        return html, headers
    return raw.decode("utf-8", errors="replace"), headers


def extract_html_from_message(message: email.message.Message) -> str:
    if message.is_multipart():
        for part in message.walk():
            if part.get_content_type() == "text/html":
                payload = part.get_content()
                return payload if isinstance(payload, str) else payload.decode(
                    "utf-8", "replace"
                )
        return ""
    if message.get_content_type() == "text/html":
        payload = message.get_content()
        return payload if isinstance(payload, str) else payload.decode("utf-8", "replace")
    return ""


def extract_headlines(html: str) -> list[str]:
    parser = StrongHeadlineParser()
    parser.feed(html)
    seen: set[str] = set()
    out: list[str] = []
    for headline in parser.headlines:
        cleaned = re.sub(r"\s+", " ", headline).strip()
        if len(cleaned) < 12:
            continue
        key = cleaned.lower()
        if key in FOOTER_HEADLINES or key in seen:
            continue
        if PROMO_RE.search(cleaned) and "hikvision" not in key:
            continue
        seen.add(key)
        out.append(cleaned)
    return out


def is_teaser_newsletter(html: str) -> bool:
    lowered = html.lower()
    if "inactive" in lowered:
        return True
    if "$299" in html or "299/year" in lowered or "join ipvm" in lowered:
        return True
    if "utm_source=all+inactive" in lowered or "utm_campaign=" in lowered and "inactive" in lowered:
        return True
    return False


def classify_headline(headline: str) -> str:
    """Return skip | cover-from-primary."""
    lowered = headline.lower().strip()
    if lowered in FOOTER_HEADLINES:
        return "skip"
    if PROMO_RE.search(headline):
        return "skip"
    if any(lowered.startswith(role) for role in SKIP_ROLES):
        return "skip"
    if NAMELESS_RE.search(headline) and NAMELESS_ROLE_RE.search(headline):
        return "skip"
    if NAMED_HINT_RE.search(headline):
        return "cover-from-primary"
    if PROPER_START_RE.match(headline) and not NAMELESS_RE.search(headline):
        return "cover-from-primary"
    return "skip"


def tavily_search(query: str, api_key: str) -> list[dict[str, Any]]:
    payload = json.dumps(
        {
            "api_key": api_key,
            "query": query,
            "search_depth": "basic",
            "max_results": 5,
            "exclude_domains": ["ipvm.com", "www.ipvm.com"],
        }
    ).encode()
    req = urllib.request.Request(
        "https://api.tavily.com/search",
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    results = body.get("results") if isinstance(body, dict) else None
    return results if isinstance(results, list) else []


def duckduckgo_search(query: str) -> list[dict[str, Any]]:
    url = "https://html.duckduckgo.com/html/?" + urllib.parse.urlencode(
        {"q": query + " -site:ipvm.com"}
    )
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 IVSNewsCoverageMap/1.0"},
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        html = resp.read().decode("utf-8", "replace")
    results: list[dict[str, Any]] = []
    for match in re.finditer(
        r'uddg=([^&"]+).*?class="result__a"[^>]*>(.*?)</a>',
        html,
        re.IGNORECASE | re.DOTALL,
    ):
        href = urllib.parse.unquote(match.group(1))
        title = re.sub(r"<[^>]+>", "", match.group(2))
        title = html_lib.unescape(re.sub(r"\s+", " ", title)).strip()
        results.append({"url": href, "title": title})
        if len(results) >= 5:
            break
    return results


def public_primary(headline: str) -> dict[str, str] | None:
    api_key = os.environ.get("TAVILY_API_KEY")
    results: list[dict[str, Any]] = []
    try:
        if api_key:
            results = tavily_search(headline, api_key)
        else:
            results = duckduckgo_search(headline)
    except Exception as exc:
        print(f"  WARN search failed for {headline[:60]!r}: {exc}", file=sys.stderr)
        return None

    for row in results:
        url = str(row.get("url") or "").strip()
        title = str(row.get("title") or headline).strip()
        if not url or is_ipvm_url(url):
            continue
        if "ipvm.com" in url.lower():
            continue
        return {"url": url, "title": title or headline}
    return None


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Extract IPVM newsletter headlines as a coverage map"
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--eml", dest="eml", help="Path to forwarded .eml")
    source.add_argument("--html", dest="html", help="Path to saved newsletter HTML")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Extract and classify only; do not upsert ivs_articles",
    )
    parser.add_argument(
        "--date",
        help="YYYY-MM-DD for upserted published_at (default: today UTC)",
    )
    args = parser.parse_args()

    bootstrap_env(REPO)
    path = Path(args.eml or args.html).expanduser().resolve()
    if not path.is_file():
        print(f"ERROR: File not found: {path}", file=sys.stderr)
        return 1

    try:
        html, headers = load_html(path)
    except Exception as exc:
        print(f"ERROR: Could not read newsletter: {exc}", file=sys.stderr)
        return 1

    from_header = headers.get("From", "")
    if from_header and "ipvm.com" not in from_header.lower() and args.eml:
        print(f"WARN: From is {from_header!r} (expected IPVM <info@ipvm.com>)")

    teaser = is_teaser_newsletter(html)
    headlines = extract_headlines(html)
    print(f"file:     {path}")
    print(f"from:     {from_header or '(html)'}")
    print(f"subject:  {headers.get('Subject', '')}")
    print(f"teaser:   {teaser} (Inactive UTM or $299 CTA)")
    print(f"headlines:{len(headlines)}")

    decisions: list[dict[str, Any]] = []
    for headline in headlines:
        action = classify_headline(headline)
        if teaser and action == "cover-from-primary":
            # Still a candidate, but require a public primary.
            pass
        row = {"headline": headline, "action": action, "url": None, "title": None}
        if action == "cover-from-primary":
            primary = public_primary(headline)
            if not primary:
                row["action"] = "skip"
                row["reason"] = "no public primary"
            else:
                row["url"] = primary["url"]
                row["title"] = primary["title"]
        decisions.append(row)
        extra = ""
        if row.get("url"):
            extra = f" → {row['url']}"
        elif row.get("reason"):
            extra = f" ({row['reason']})"
        print(f"  {row['action']:20s}  {headline}{extra}")

    cover_items = [
        {
            "title": row["title"] or row["headline"],
            "url": row["url"],
            "date": args.date,
        }
        for row in decisions
        if row["action"] == "cover-from-primary" and row.get("url")
    ]
    skipped = sum(1 for row in decisions if row["action"] == "skip")
    print(f"cover-from-primary: {len(cover_items)}")
    print(f"skip:               {skipped}")

    if args.dry_run:
        print("dry-run: no upsert")
        return 0

    if not cover_items:
        print("nothing to upsert")
        return 0

    supabase_url = os.environ.get("SUPABASE_URL") or os.environ.get(
        "NEXT_PUBLIC_SUPABASE_URL"
    )
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        print("ERROR: missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY", file=sys.stderr)
        return 1

    from datetime import datetime, timezone

    brief_date = args.date or datetime.now(timezone.utc).date().isoformat()
    for item in cover_items:
        item["date"] = item.get("date") or brief_date
        if is_ipvm_url(str(item.get("url") or "")):
            print(f"  BLOCKED ipvm.com {item['url']}", file=sys.stderr)
            item["url"] = None
    cover_items = [item for item in cover_items if item.get("url")]

    stats = upsert_brief_source_articles(
        supabase_url=supabase_url,
        service_role_key=service_key,
        brief_date=brief_date,
        items=cover_items,
    )
    print(
        "upserted: "
        f"{stats['items']} urls, "
        f"{stats['inserted']} inserted, "
        f"{stats['updated']} updated, "
        f"{stats['skipped']} kept, "
        f"{stats['errors']} errors"
    )
    print("note: brief not written (coverage map only)")
    return 0 if stats["errors"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
