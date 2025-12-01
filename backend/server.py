from flask import Flask, request, jsonify
import logging
try:
    from flask_cors import CORS
except Exception:
    # If flask_cors is not installed in the environment, provide a no-op fallback
    def CORS(app):
        return None
import tempfile
from pathlib import Path
import os
import traceback
import pandas as pd

# configure basic logging
logging.basicConfig(level=logging.INFO)

app = Flask(__name__)
CORS(app)

# Import parser functions from root app.py
import sys
sys.path.append(str(Path(__file__).resolve().parents[1]))
try:
    from app import extract_text_from_pdfs, parse_transactions_from_text
except Exception:
    # If direct import fails, log the exception and set parser to None
    logging.exception("Failed to import parser from app.py")
    extract_text_from_pdfs = None
    parse_transactions_from_text = None


@app.route('/api/upload', methods=['POST'])
def upload():
    files = request.files.getlist('files')
    if not files:
        return jsonify({'error': 'No files uploaded'}), 400

    tmp_dir = tempfile.mkdtemp(prefix='stmt-')
    paths = []
    try:
        for f in files:
            fn = f.filename
            outp = Path(tmp_dir) / fn
            f.save(str(outp))
            paths.append(outp)

        if extract_text_from_pdfs and parse_transactions_from_text:
            text = extract_text_from_pdfs(paths)
            df = parse_transactions_from_text(text)
            # defensive: ensure df is a DataFrame
            if df is None:
                df = pd.DataFrame()
            # Convert DataFrame to records, ensure Date is first
            records = []
            cols = df.columns.tolist() if not df.empty else []
            for _, row in df.iterrows():
                obj = {c: (row[c] if c in row and not pd.isnull(row[c]) else None) for c in cols}
                records.append(obj)
            # determine date range
            dates = [r.get('Date') for r in records if r.get('Date')]
            dates_sorted = sorted(dates) if dates else []
            date_min = dates_sorted[0] if dates_sorted else None
            date_max = dates_sorted[-1] if dates_sorted else None

            return jsonify({'transactions': records, 'date_min': date_min, 'date_max': date_max})
        else:
            return jsonify({'error': 'Parser not available on server'}), 500
    except Exception as e:
        # Log full traceback
        logging.exception("Error while handling upload request")
        # Include traceback in response when running in debug mode, otherwise return a simple message
        if app.debug:
            tb = traceback.format_exc()
            return jsonify({'error': str(e), 'traceback': tb}), 500
        return jsonify({'error': 'Internal server error'}), 500
    finally:
        # cleanup temp files
        try:
            for p in paths:
                os.remove(p)
            os.rmdir(tmp_dir)
        except Exception:
            pass


if __name__ == '__main__':
    app.run(port=5000)
