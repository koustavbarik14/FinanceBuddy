"""Filter transaction CSV output from app.py.

This script reads a CSV (default: transactions.csv), removes summary rows whose
Type is one of OPENINGBALANCE, PAYMENTS, CLOSINGBALANCE, BALANCEBROUGHTFORWARD,
drops the Balance column, and writes a filtered CSV (default: transactions_filtered.csv).

Usage (PowerShell):
    python filter_transactions.py -i transactions.csv -o transactions_filtered.csv
"""

import argparse
from pathlib import Path
import pandas as pd

SUMMARY_TYPES = {"OPENINGBALANCE", "PAYMENTS", "CLOSINGBALANCE", "BALANCEBROUGHTFORWARD", "BALANCECARRIEDFORWARD"}


def filter_csv(input_path: Path, output_path: Path):
    df = pd.read_csv(input_path)
    # Ensure Type column present
    if "Type" not in df.columns:
        raise SystemExit(f"Input CSV does not contain 'Type' column: {input_path}")

    # Normalize Type strings to uppercase without surrounding whitespace
    df["Type"] = df["Type"].astype(str).str.strip().str.upper()

    # Filter out summary rows
    filtered = df[~df["Type"].isin(SUMMARY_TYPES)].copy()

    # Drop Balance column if present
    if "Balance" in filtered.columns:
        filtered = filtered.drop(columns=["Balance"])

    # Save
    filtered.to_csv(output_path, index=False)
    print(f"Wrote {len(filtered)} rows to {output_path}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("-i", "--input", required=False, default="transactions.csv", help="Input CSV path")
    p.add_argument("-o", "--output", required=False, default="transactions_filtered.csv", help="Output CSV path")
    args = p.parse_args()

    inp = Path(args.input)
    out = Path(args.output)
    if not inp.exists():
        raise SystemExit(f"Input file not found: {inp}")

    filter_csv(inp, out)


if __name__ == "__main__":
    main()
