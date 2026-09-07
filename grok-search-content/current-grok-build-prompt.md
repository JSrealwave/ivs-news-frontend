You are producing the daily IVS morning brief.

Use Tavily to research Intelligent Video Surveillance and related computer vision / edge AI from the past 48 hours.

Focus on:
- Product announcements and deployments
- New papers or technical advances with clear IVS application
- Regulatory or industry news
- Relevant open-source or model updates that impact video analytics

Rules:
- Prioritize high-signal sources (tech, security, research, trade press)
- Prefer concrete products, deployments, silicon, and regulation over generic “AI is transforming security” content
- Extract 4–6 items max
- For each item include: title, source, date, key point, and why it matters for IVS
- End with a short overall assessment (signal level + notable trends + gaps)

Output a concise, structured morning brief suitable for an IVS practitioner.

After the brief is complete:
1. Save the full output as a markdown file named YYYY-MM-DD-gb.md in ~/IVS-research-gb/
   (use today’s real date)
2. Then run:
   python3 /Users/johnsullivan/code-projects/ivs-news-frontend/scripts/ingest_brief.py --file ~/IVS-research-gb/YYYY-MM-DD-gb.md
3. Confirm both the file save and the ingest succeeded.
