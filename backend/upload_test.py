import requests
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
files_to_send = []
for fname in ["2024-07-16_Statement.pdf", "2025-08-20_Statement.pdf"]:
    p = ROOT / fname
    if p.exists():
        files_to_send.append(('files', (p.name, open(p, 'rb'), 'application/pdf')))
    else:
        print(f"Warning: {p} not found; skipping")

if not files_to_send:
    print("No PDF files to upload. Place PDFs in the repo root.")
    raise SystemExit(1)

url = 'http://localhost:5000/api/upload'
print(f"Posting {len(files_to_send)} files to {url}")
try:
    resp = requests.post(url, files=files_to_send, timeout=60)
    print('Status code:', resp.status_code)
    try:
        print(json.dumps(resp.json(), indent=2))
    except Exception:
        print('Non-JSON response:', resp.text[:1000])
except Exception as e:
    print('Request failed:', e)
