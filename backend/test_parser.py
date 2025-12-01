from pathlib import Path
import pprint

# Import the parser from the project root app.py
import sys
sys.path.append(str(Path(__file__).resolve().parents[1]))
import app


def run_basic_tests():
    samples = []
    # simple single-line transactions
    samples.append("""
24 Jul 25 ))) GROCERY STORE 12.50 100.00
25 Jul 25 VIS UBER 5.97 94.03
""")

    # multi-line transaction where details wrap and amount at end
    samples.append("""
01 Aug 25 VIS BIG SHOP
 extra description here 45.00 200.00
02 Aug 25 ATM WITHDRAWAL 20.00 180.00
""")

    for i, s in enumerate(samples):
        print(f"--- Sample {i+1} ---")
        df = app.parse_transactions_from_text(s)
        print(df)
        assert not df is None
        # ensure Date column present
        if not df.empty:
            assert 'Date' in df.columns
            assert 'Amount' in df.columns
    print('All parser tests passed')


if __name__ == '__main__':
    run_basic_tests()
