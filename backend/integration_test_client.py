import json
from pathlib import Path
import io

# Import server (will import app.py parser) and use Flask test_client
import sys
sys.path.append(str(Path(__file__).resolve().parents[1]))
import server

ROOT = Path(__file__).resolve().parents[1]
files = [ROOT / '2024-07-16_Statement.pdf', ROOT / '2025-08-20_Statement.pdf']
files_to_send = []
for p in files:
    if p.exists():
        # EnvironBuilder expects the tuple in the form (fileobj, filename, content_type)
        f = open(p, 'rb')
        files_to_send.append(('files', (f, p.name, 'application/pdf')))
    else:
        print(f"Warning: {p} not found; skipping")

with server.app.test_client() as c:
    # send as a list of tuples so Werkzeug will build a multipart/form-data payload
    resp = c.post('/api/upload', data=files_to_send, content_type='multipart/form-data')
    print('Status code:', resp.status_code)
    try:
        print(json.dumps(resp.get_json(), indent=2))
    except Exception:
        print('Non-JSON response:', resp.data[:1000])
