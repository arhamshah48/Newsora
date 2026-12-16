#!/usr/bin/env python3
"""E2E TEST FIXTURES ONLY.

Writes synthetic RSS feeds from three fictional publishers ("Fixture Wire A/B/C") so the full
pipeline (fetch -> store -> classify -> cluster -> rank -> API -> UI) can be exercised in an
environment that cannot reach real publishers. These items are clearly synthetic and must never
be loaded into a production database.

Usage: make_feeds.py <out_dir> [--extra]   (--extra adds a newer item to feed A to test live updates)
"""
import sys, os, datetime
from email.utils import format_datetime

out = sys.argv[1]
extra = "--extra" in sys.argv
now = datetime.datetime.now(datetime.timezone.utc)

def ago(mins):
    return format_datetime(now - datetime.timedelta(minutes=mins))

# (feed, title, description, minutes_ago)
ITEMS = [
    ("a", "[TEST] Magnitude 7.0 earthquake strikes off coast of Testland, tsunami warning issued",
          "[Synthetic fixture] A magnitude 7.0 earthquake struck off Testland's coast, officials said, prompting a tsunami warning for Japan's eastern coast.", 50),
    ("b", "[TEST] Japan issues tsunami warning after strong earthquake off Testland coast",
          "[Synthetic fixture] Japan issued a tsunami warning after a magnitude 7.0 earthquake off the Testland coast, according to officials.", 40),
    ("c", "[TEST] Tsunami warning in Japan after magnitude 7.0 earthquake near Testland",
          "[Synthetic fixture] Officials said the magnitude 7.0 earthquake triggered a tsunami warning in Japan; no damage was immediately reported.", 30),
    ("a", "[TEST] Canada central bank holds interest rates steady amid inflation concerns",
          "[Synthetic fixture] The Bank of Canada kept its interest rate unchanged, citing inflation and economy data, officials said.", 90),
    ("b", "[TEST] Bank of Canada keeps interest rates unchanged as inflation eases",
          "[Synthetic fixture] Canada's central bank left interest rates on hold as inflation slowed, the bank said.", 80),
    ("a", "[TEST] Ransomware attack disrupts hospital systems in Germany",
          "[Synthetic fixture] A ransomware attack disrupted IT systems at several hospitals in Germany, officials said. Hackers demanded payment.", 120),
    ("c", "[TEST] India parliament passes new education bill for universities",
          "[Synthetic fixture] India's Lok Sabha passed a bill changing how universities admit students, the education minister said.", 150),
    ("b", "[TEST] Researchers unveil open AI model for medical imaging",
          "[Synthetic fixture] Researchers released an artificial intelligence model that reads scans; the study was published on Tuesday.", 200),
    ("c", "[TEST] Premier League match ends in late drama as striker scores winner",
          "[Synthetic fixture] A late goal decided the Premier League match in Manchester, the coach said afterwards.", 210),
    ("a", "[TEST] France election campaign enters final week",
          "[Synthetic fixture] Candidates in France made final pitches to voters as the presidential election campaign entered its last week.", 230),
    ("b", "[TEST] Wildfire forces evacuations in Australia's New South Wales",
          "[Synthetic fixture] Firefighters battled a wildfire in New South Wales as residents were told to evacuate, officials said.", 100),
]
if extra:
    ITEMS.append(("a", "[TEST] Live update check: new development reported moments ago",
                  "[Synthetic fixture] This item is added during the end-to-end test to verify that new stories appear without a page reload in Brazil.", 1))

NAMES = {"a": "Fixture Wire A", "b": "Fixture Wire B", "c": "Fixture Wire C"}
os.makedirs(out, exist_ok=True)
for feed, name in NAMES.items():
    items = []
    for i, (f, t, d, m) in enumerate(ITEMS):
        if f != feed: continue
        items.append(f"""<item><title>{t}</title><link>http://127.0.0.1:8099/{feed}/{i}</link><guid>{feed}-{i}</guid>
<description>{d}</description><pubDate>{ago(m)}</pubDate></item>""")
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<!-- E2E TEST FIXTURE - synthetic content, not real news -->
<rss version="2.0"><channel><title>{name}</title><link>http://127.0.0.1:8099/</link><description>Synthetic test feed</description>
{''.join(items)}
</channel></rss>"""
    open(os.path.join(out, f"feed-{feed}.xml"), "w").write(xml)
print("wrote feeds", "(with extra item)" if extra else "")
