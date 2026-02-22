"""
fetch_stocks.py
───────────────
Downloads fundamental data for ~150 S&P 500 stocks using yfinance
and saves a clean CSV ready for model training.

Run:  python ml/fetch_stocks.py
Output: ml/data/stock_features.csv
"""

import os
import time
import pandas as pd
import numpy as np

# ── S&P 500 universe (diverse across sectors) ────────────────────────────────
TICKERS = [
    # Technology
    "AAPL","MSFT","NVDA","GOOGL","META","AMZN","TSLA","AVGO","ORCL","ADBE",
    "CRM","AMD","INTC","QCOM","TXN","NOW","INTU","AMAT","MU","LRCX",
    # Finance
    "JPM","BAC","WFC","GS","MS","BLK","SCHW","C","AXP","USB",
    "PNC","TFC","COF","MET","PRU","AFL","ALL","CB","MMC","AON",
    # Healthcare
    "JNJ","UNH","LLY","ABBV","MRK","TMO","ABT","DHR","BMY","AMGN",
    "GILD","ISRG","SYK","BSX","MDT","ZTS","REGN","VRTX","HCA","ELV",
    # Consumer Staples
    "PG","KO","PEP","WMT","COST","PM","MO","CL","GIS","K",
    "HSY","MKC","SJM","CAG","CPB","HRL","TSN","KHC","MDLZ","STZ",
    # Energy
    "XOM","CVX","SLB","EOG","PXD","PSX","VLO","MPC","HES","OXY",
    # Industrials
    "CAT","DE","GE","HON","UPS","BA","LMT","RTX","NOC","GD",
    "MMM","EMR","ETN","PH","ROK","IR","XYL","CARR","OTIS","TT",
    # Consumer Discretionary
    "HD","MCD","NKE","SBUX","TGT","LOW","TJX","BKNG","MAR","HLT",
    # Utilities & REITs
    "NEE","DUK","SO","D","AEP","EXC","SRE","PCG","ED","ETR",
    "AMT","PLD","CCI","EQIX","SPG","O","PSA","EQR","AVB","DLR",
    # Communication
    "VZ","T","CMCSA","DIS","NFLX","TMUS",
]

FEATURES = [
    "symbol","name","sector","beta","trailingPE","forwardPE",
    "dividendYield","marketCap","priceToBook","profitMargins",
    "revenueGrowth","returnOnEquity","debtToEquity",
    "trailingEps","forwardEps","fiftyTwoWeekHigh","fiftyTwoWeekLow",
    "currentPrice","volume","averageVolume",
]

def fetch_stock_data(tickers: list[str], out_path: str = "ml/data/stock_features.csv"):
    """Fetch fundamentals for all tickers and save to CSV."""
    try:
        import yfinance as yf
    except ImportError:
        raise ImportError("Run: pip install yfinance")

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    rows = []

    print(f"Fetching {len(tickers)} stocks...")
    for i, sym in enumerate(tickers):
        try:
            ticker = yf.Ticker(sym)
            info   = ticker.info

            # 52-week momentum
            hi  = info.get("fiftyTwoWeekHigh", None)
            lo  = info.get("fiftyTwoWeekLow",  None)
            cur = info.get("currentPrice",      info.get("regularMarketPrice", None))
            momentum = (cur - lo) / (hi - lo + 1e-9) if all([hi, lo, cur]) else 0.5

            rows.append({
                "symbol":         sym,
                "name":           info.get("longName",        sym),
                "sector":         info.get("sector",          "Unknown"),
                "beta":           info.get("beta",            1.0),
                "trailingPE":     info.get("trailingPE",      20.0),
                "forwardPE":      info.get("forwardPE",       18.0),
                "dividendYield":  info.get("dividendYield",   0.0) or 0.0,
                "marketCap":      info.get("marketCap",       1e10),
                "priceToBook":    info.get("priceToBook",     3.0),
                "profitMargins":  info.get("profitMargins",   0.1),
                "revenueGrowth":  info.get("revenueGrowth",   0.05),
                "returnOnEquity": info.get("returnOnEquity",  0.15),
                "debtToEquity":   info.get("debtToEquity",    1.0) or 1.0,
                "currentPrice":   cur or 100.0,
                "momentum52w":    momentum,
                "volume":         info.get("volume",          1e6),
            })
            print(f"  [{i+1}/{len(tickers)}] {sym} ✓")
            time.sleep(0.25)   # be kind to Yahoo
        except Exception as e:
            print(f"  [{i+1}/{len(tickers)}] {sym} ✗  ({e})")

    df = pd.DataFrame(rows)
    df = df.dropna(subset=["beta","trailingPE","currentPrice"])

    # Cap outliers
    for col in ["beta","trailingPE","forwardPE","priceToBook","debtToEquity"]:
        if col in df.columns:
            q99 = df[col].quantile(0.99)
            q01 = df[col].quantile(0.01)
            df[col] = df[col].clip(q01, q99)

    df.to_csv(out_path, index=False)
    print(f"\n✅ Saved {len(df)} stocks → {out_path}")
    return df


if __name__ == "__main__":
    fetch_stock_data(TICKERS)