import json
from pathlib import Path
import sys
sys.path.append(str(Path(__file__).resolve().parents[1]))
import app

ROOT = Path(__file__).resolve().parents[1]
paths = []
for fname in ["2024-07-16_Statement.pdf", "2025-08-20_Statement.pdf"]:
    p = ROOT / fname
    if p.exists():
        paths.append(p)
    else:
        print(f"Warning: {p} not found; skipping")

if not paths:
    print("No PDFs found in repo root to parse.")
    raise SystemExit(1)

text = app.extract_text_from_pdfs(paths)
df = app.parse_transactions_from_text(text)

# Build JSON
records = []
for _, row in df.iterrows():
    rec = {c: (row[c] if c in row and row[c] is not None else None) for c in df.columns}
    records.append(rec)

dates = [r.get('Date') for r in records if r.get('Date')]
dates_sorted = sorted(dates) if dates else []
print('date_min =', dates_sorted[0] if dates_sorted else None)
print('date_max =', dates_sorted[-1] if dates_sorted else None)
print(json.dumps(records[:10], indent=2, default=str))
