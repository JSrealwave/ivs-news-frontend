You are producing the daily IVS morning brief.

Use Tavily to research Intelligent Video Surveillance and related computer vision / edge AI from the past 48 hours. On Monday, use the past week.

Also run at least one Lab pass. Do not use time_range=month. Prefer arXiv /abs/ over /html/. Skip title=Introduction.
- arXiv cs.CV /abs/: surveillance, ReID, MOT, LPR, VAD, VLM-video, streaming, edge/Jetson, 3D tracking, physical AI, spatial, LiDAR, occupancy, point cloud
- NVIDIA developer / Metropolis / Jetson, Ultralytics, Qualcomm, Hailo/DeepX, World Labs
- LiDAR / 3D sensing (Ouster, Quanergy, and similar) when it intersects IVS, edge, perimeter, or video analytics

Focus on:
- Product announcements and deployments
- New papers or technical advances with clear IVS application
- Regulatory or industry news
- Relevant open-source or model updates that impact video analytics

Rules:
- Prioritize high-signal sources (tech, security, research, trade press)
- Prefer primary sources. IPVM newsletter headlines may only identify events; cover each event from a public primary source (city, vendor, statute, or silicon blog). Never quote or link ipvm.com.
- Prefer concrete products, deployments, silicon, and regulation over generic “AI is transforming security” content
- Topics stay LPR | VMS | Edge | Policy | Lab | Other. Horizons stay Now | On deck. TAXONOMY.md is the source of truth; do not add or rename chips or horizons.
- Embedded = Edge (silicon, boxes, on-device, SoC, NPU). Lab = papers, models, VLMs, VAD, spatial/physical AI, LiDAR / 3D sensing, World Labs — not city ALPR. A shipping SKU is Edge or VMS, not Lab. LiDAR / 3D sensing counts as Lab or Edge when it is relevant to video analytics, perimeter, occupancy, or edge deployment.
- Now = on the truck, in the RFP, or in council this quarter. On deck = announced or R&D expected to matter inside a 36–84 month refresh.
- Select 8–10 items (daily top 10). Hard mix when candidates exist: at most ~60% LPR/Policy city/contract stories; at least 1 Edge (silicon, boxes, embedded); at least 1 Lab (paper, model, spatial, VLM, VAD, or LiDAR/3D). If no Edge or Lab item is in the window, say so in Gaps. Do not pad with another Flock pullout.
- For each item: title, primary source URL, date, topic, horizon (Now|On deck), key point, and why it matters for an integrator/MSP
- On Edge/Lab silicon items only, one line is allowed in why it matters: accelerated compute > locked AI cameras (swap models vs 36–84 mo refresh). Never add that line to city ALPR items.
- End with: signal level, mix counts (LPR/VMS/Edge/Policy/Lab), Now vs On deck, gaps

Write the brief so `scripts/ingest_brief.py` can parse it. It reads `## N. Title` items, the table labels below, `## Overall assessment`, and `**Fetched:**`.
- Open with a `#` title and `**Fetched:** YYYY-MM-DD`
- Each item is `## N. Title` plus a two-column table. Labels must be exactly **Source** (markdown link to the primary URL), **Date**, **Topic** (one word: LPR, VMS, Edge, Policy, Lab, or Other), **Horizon** (`Now` or `On deck`), **Key point**, **Why it matters for IVS** (write this cell for an integrator or MSP)
- Close with `## Overall assessment` and a table labeled exactly **Signal level**, **Mix**, **Now vs On deck**, **Gaps**

Output a concise, structured morning brief suitable for an IVS practitioner.

After the brief is complete:
1. Save the full output as a markdown file named YYYY-MM-DD-gb.md in ~/IVS-research-gb/
   (use today’s real date)
2. Then run:
   python3 /Users/johnsullivan/code-projects/ivs-news-frontend/scripts/ingest_brief.py --file ~/IVS-research-gb/YYYY-MM-DD-gb.md
3. Confirm both the file save and the ingest succeeded.
