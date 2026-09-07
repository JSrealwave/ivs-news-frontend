PASS 4 — Lab chip + Now/On deck + daily top 10 mix + lab ingest + IPVM newsletter-as-coverage-map
Do not change homepage teaser, Directory pages, About, Beehiiv, or thumbnails.
Pass 1 hide/date/Fora Soft cap stay. Hide thetechytrends.com if still visible.

## Topics (chips)
All | LPR | VMS | Edge | Policy | Lab | Other
KEEP Policy. ADD Lab. Do not add Computer Vision, Robotics, or Spatial as chips.
Embedded / on-device / SoC / Jetson / Hailo / Dragonwing / NPU boxes → Edge.
World Labs, Marble/Atlas, Gaussian splatting, TAPVid-MV, VLM/VAD papers, YOLO family drops, streaming video agents → Lab unless a SKU is shipping (then Edge or VMS).

Tie-break: job the reader is deciding that day. YOLO-for-LPR paper → Lab. Axis LPR kit shipping → LPR. SB 1013 → Policy. Orin Nano 2 → Edge + On deck.

## Horizon
All | Now | On deck
Now = on the truck / in the RFP / in council this quarter.
On deck = announced or R&D, expected to matter inside a 36–84 month refresh (lab + customer “what’s coming”).
No 36-month page. No 4-horizon UI.

## /news
Two chip rows: topics, then Now/On deck. Search unchanged. 60-day window.
Continue on permalinks: Explore chips from THAT day, max 3, from {lpr, vms, edge, policy, lab}. Directory chips still only existing filters.

## Weekday brief (daily top 10)
ingest_brief / brief writer: target 8–10 items. Hard mix when candidates exist:
- At most ~60% LPR/Policy city stories
- ≥1 Edge
- ≥1 Lab
Do not ship another 6/6 Flock brief if Lab/Edge candidates were ingested that day.
Optional one-line in Why-it-matters on Edge/Lab silicon: accelerated compute > locked “AI cameras” (model swap vs 36–84 mo refresh). Don’t preach it on LPR city items.

## Lab intake (ivs_news)
Add a lab source path (don’t reuse Tavily month search):
- arXiv cs.CV /abs/ only; rewrite /html/ → /abs/; real title + published_at; reject Introduction/Abstract headings
- Query filter: surveillance, ReID, MOT, LPR, VAD, VLM video, streaming video, edge/Jetson, occupancy/3D tracking, physical AI, spatial intelligence
- Also: Ultralytics, NVIDIA developer/Metropolis/Jetson, Qualcomm, Hailo, DeepX, World Labs primary posts
- Same skip rules: no date → no show; no stale upsert; never apple-touch-icon thumbs
Lab items must appear in ivs_articles as visible dated rows tagged Lab.

Acceptance examples (tag + show under Lab; don’t require all in one day):
- YOLO26 NMS-free / YOLO-E
- InternVideo3 or streaming-harness / long-video agents
- CSI-VAD or event-level VAD evaluation
- TAPVid-MV or World Labs / Marble spatial
- Qwen3-VL / on-prem VLM scene description

## IPVM newsletter (coverage map, not a clone)
Do NOT scrape ipvm.com. Do NOT quote IPVM. Do NOT link ipvm.com on the public site.
Add ingest_ipvm_newsletter.py that accepts forwarded .eml or saved newsletter HTML.
Extract item headlines only → for each IVS-relevant headline, search/resolve a PUBLIC primary source (city, vendor, statute, silicon blog). Upsert that primary URL as a normal article (topic by job). If no public source, skip (don’t publish a paywall teaser).
Ship the script even if Gmail isn’t connected. Do not auto-publish a brief from IPVM.

## Acceptance
- Policy chip still works (SB 1013, FOIA, statute).
- Lab chip is non-empty after ingest (at least a handful of dated papers/models, not Other leftovers).
- On deck includes Orin Nano 2; Now includes current Flock/council.
- Next brief template/docs say 8–10 with Edge+Lab mix; homepage layout unchanged.
- No IPVM URLs in the public feed.
- Home/Directory git diff empty.

When done: chip counts (LPR/VMS/Edge/Policy/Lab/Other), Now vs On deck counts, 5 Lab titles, and whether ingest_ipvm_newsletter.py exists.
