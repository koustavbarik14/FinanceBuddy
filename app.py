"""Extract full text from bank statement PDF(s), parse transactions and save as CSV/JSON.

Usage examples (PowerShell):
    python app.py -i 2025-08-20_Statement.pdf -o transactions.csv
    python app.py -i "2024-07-16_Statement.pdf" "2025-08-20_Statement.pdf" -o out.csv

The parser attempts to find dates like '24 Jul 25' and common transaction codes
like ')))', 'VIS', 'BP', 'CR', 'OBP', 'DD', 'ATM', 'TFR' and builds a table with
columns: Date, Type, Details, Amount, Balance (Balance optional).
"""

import argparse
import re
import pdfplumber
import pandas as pd
from pathlib import Path
from typing import List, Dict, Optional


DATE_RE = re.compile(r"^(\d{1,2}\s+[A-Za-z]{3}\s+\d{2})\b(.*)")
AMOUNT_RE = re.compile(r"(-?\d{1,3}(?:,\d{3})*(?:\.\d{2}))$")
NUMBER_RE = re.compile(r"-?\d{1,3}(?:,\d{3})*(?:\.\d{2})")
# Match transaction code at the start of a line. Allow non-word prefixes and require
# that the code is followed by whitespace, end of line, or non-word (so codes like
# ')))' are detected correctly). Using (?=\s|$|\W) rather than \b which fails for
# purely punctuation codes.
TXN_CODE_RE = re.compile(r"^(?:\W*)(\)\)\)|VIS|BP|CR|OBP|DD|ATM|TFR)(?=\s|$|\W)", re.I)


def extract_text_from_pdfs(paths: List[Path]) -> str:
    parts: List[str] = []
    for p in paths:
        with pdfplumber.open(p) as pdf:
            for page in pdf.pages:
                txt = page.extract_text() or ""
                parts.append(txt)
    return "\n".join(parts)


def normalize_line(s: str) -> str:
    # normalize spaces and non-breaking spaces
    return re.sub(r"[\u00A0\s]+", " ", s).strip()


def parse_transactions_from_text(text: str) -> pd.DataFrame:
    lines = [normalize_line(l) for l in text.splitlines() if l.strip()]

    records: List[Dict[str, Optional[str]]] = []
    current_date: Optional[str] = None
    current_record: Optional[Dict[str, Optional[str]]] = None

    def finish_record():
        nonlocal current_record
        if not current_record:
            return
        # finalize and append
        # ensure Amount and Balance are numeric if present
        for fld in ("Amount", "Balance"):
            if current_record.get(fld) is not None:
                try:
                    val = str(current_record[fld]).replace(",", "")
                    current_record[fld] = float(val)
                except Exception:
                    current_record[fld] = None
        records.append(current_record)
        current_record = None

    def split_trailing_numbers(s: str):
        """If the string ends with one or two numeric tokens (amount [, balance]),
        strip them from the string and return (details, amount, balance).
        Numeric tokens must match NUMBER_RE exactly.
        """
        toks = s.strip().split()
        amount = None
        balance = None
        if not toks:
            return s.strip(), None, None
        # check last token
        if NUMBER_RE.fullmatch(toks[-1]):
            balance = None
            # if second last is also numeric, treat as amount and last as balance
            if len(toks) >= 2 and NUMBER_RE.fullmatch(toks[-2]):
                amount = toks[-2]
                balance = toks[-1]
                det = " ".join(toks[:-2])
            else:
                amount = toks[-1]
                det = " ".join(toks[:-1])
            return det.strip(), amount, balance
        return s.strip(), None, None

    for raw in lines:
        line = raw
        # Check for date at start
        m_date = DATE_RE.match(line)
        if m_date:
            # If there's an open record, finish it (date may prefix a new txn)
            # But transactions often start with date followed by the first txn line
            # e.g. '24 Jul 25 ))) Shawermerz'
            date_part = m_date.group(1)
            rest = m_date.group(2).strip()
            current_date = date_part
            if rest:
                line = rest
            else:
                # line only had date
                continue

        # If this line starts a new transaction (type code) -> finish last and start new
        if TXN_CODE_RE.match(line):
            # finish previous
            finish_record()
            # start new
            code_m = TXN_CODE_RE.match(line)
            tx_type = code_m.group(1).upper() if code_m else None
            # remove that code from start
            details = line[code_m.end():].strip() if code_m else line
            # extract trailing amount and optional balance from details
            det, amt, bal = split_trailing_numbers(details)
            current_record = {"Date": current_date, "Type": tx_type, "Details": det, "Amount": amt, "Balance": bal}
        else:
            # continuation line. Could start with transaction code too (nonstandard),
            # or could be a new transaction whose code isn't detected. We'll look for a line
            # that begins with a known code in a looser way or that ends with an amount.
            # If line looks like 'VIS UBER *TRIP HELP.UBER.COM 5.97 404.06' it may not be matched
            # above because it didn't start with code; detect amount at end and create a record.
            m_amt_end = AMOUNT_RE.search(line)
            if current_record is None and m_amt_end:
                # no open record but line ends with amount(s) -> infer a new record
                det, amt, bal = split_trailing_numbers(line)
                first_token = line.split()[0] if line.split() else None
                tx_type = first_token.upper() if first_token and first_token.isalpha() else None
                current_record = {"Date": current_date, "Type": tx_type, "Details": det, "Amount": amt, "Balance": bal}
                finish_record()
            elif current_record is not None:
                # append to details
                # if this continuation line ends with amount(s), extract them
                # combine existing details with this continuation line then try to extract
                combined = (current_record.get("Details") or "") + " " + line
                det, amt, bal = split_trailing_numbers(combined)
                if amt is not None:
                    current_record["Details"] = det
                    current_record["Amount"] = amt
                    if bal is not None:
                        current_record["Balance"] = bal
                    finish_record()
                else:
                    # no trailing numbers -> just append
                    current_record["Details"] = combined.strip()

    # finish last
    finish_record()

    df = pd.DataFrame(records)
    # reorder columns
    if not df.empty:
        # Normalize Date column to ISO (YYYY-MM-DD) for robust sorting and frontend filtering
        if 'Date' in df.columns:
            try:
                parsed = pd.to_datetime(df['Date'], dayfirst=True, errors='coerce')
                df['Date'] = parsed.dt.strftime('%Y-%m-%d')
                # replace NaN/NaT with None for JSON friendliness
                df['Date'] = df['Date'].where(df['Date'].notna(), None)
            except Exception:
                # if parsing fails, leave original values
                pass
        cols = [c for c in ["Date", "Type", "Details", "Amount", "Balance"] if c in df.columns]
        df = df[cols]
    return df


def main():
    parser = argparse.ArgumentParser(description="Parse bank statement PDF(s) into CSV/JSON")
    parser.add_argument("-i", "--input", nargs='+', required=True, help="Input PDF file(s)")
    parser.add_argument("-o", "--output", required=True, help="Output CSV or JSON file path (extension .csv or .json)")
    args = parser.parse_args()

    paths = [Path(p) for p in args.input]
    for p in paths:
        if not p.exists():
            raise SystemExit(f"Input file not found: {p}")

    text = extract_text_from_pdfs(paths)
    df = parse_transactions_from_text(text)

    out = Path(args.output)
    if out.suffix.lower() == ".csv":
        df.to_csv(out, index=False)
    elif out.suffix.lower() == ".json":
        df.to_json(out, orient="records", force_ascii=False)
    else:
        # default to CSV
        df.to_csv(out, index=False)

    print(f"Wrote {len(df)} transactions to {out}")


if __name__ == "__main__":
    main()