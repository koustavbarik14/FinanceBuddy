# Backend — StatementAnalyzer

This folder contains the Flask backend that accepts PDF uploads and returns parsed transactions.

Prerequisites
- Python 3.10+ (you already have a Conda environment configured in this workspace)
- pip

Install dependencies

PowerShell (from repo root):

```powershell
python -m pip install -r backend/requirements.txt
```

How to run the server

Run from the repository root so `app.py` can be imported:

PowerShell (development server):

```powershell
cd C:\Users\koust\development\StatementAnalyzer
# Optional: enable debug tracebacks in responses
$env:FLASK_DEBUG = "1"
python backend/server.py
```

Notes
- The server runs a Flask development server on port 5000 by default. For production use, deploy with a WSGI server (gunicorn/uWSGI) behind a reverse proxy.
- When `FLASK_DEBUG` is set to a truthy value, the upload endpoint will include the full traceback in error responses to help debugging. Otherwise it returns a generic error message.

Test uploading PDFs (example)

PowerShell (from repo root, in a separate shell):

```powershell
python backend/upload_test.py
```

This script attempts to POST `2024-07-16_Statement.pdf` and `2025-08-20_Statement.pdf` (if present) to `http://localhost:5000/api/upload` and prints the JSON response.

Direct parser usage (without server)

You can also run the parser locally to inspect output:

```powershell
python backend/parse_and_print_json.py
```

This reads the two PDFs from the repo root, runs the parser in `app.py`, and prints a JSON sample plus `date_min`/`date_max`.

If you want me to start the server and run the upload test here, tell me and I'll attempt to start it in a background terminal and re-run the HTTP test. If you prefer to run locally, the above steps are the minimal set required.
