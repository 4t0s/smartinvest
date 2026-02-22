"""
recommend.py
────────────
Inference engine for the trained StockRecommender model.
Called by the Django API view to serve real-time recommendations.
"""

import os
import json
import math
import pandas as pd
import torch

from .model import StockRecommender, encode_user, encode_stock

BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
WEIGHTS_PATH = os.path.join(BASE_DIR, "weights", "recommender.pth")
SCALER_PATH  = os.path.join(BASE_DIR, "data",    "scaler_params.json")
DATA_CSV     = os.path.join(BASE_DIR, "data",    "stock_features.csv")


# ─── Singleton model cache ────────────────────────────────────────────────────
_model         = None
_scaler_params = None
_stock_df      = None


def _load_model():
    global _model, _scaler_params, _stock_df

    if _model is not None:
        return _model, _scaler_params, _stock_df

    if not os.path.exists(WEIGHTS_PATH):
        raise FileNotFoundError(
            f"Model weights not found at {WEIGHTS_PATH}. "
            "Run: python manage.py train_recommender"
        )

    checkpoint = torch.load(WEIGHTS_PATH, map_location="cpu")

    _model = StockRecommender()
    _model.load_state_dict(checkpoint["model_state"])
    _model.eval()

    with open(SCALER_PATH) as f:
        _scaler_params = json.load(f)

    _stock_df = pd.read_csv(DATA_CSV).fillna({
        "beta": 1.0, "trailingPE": 20.0, "forwardPE": 18.0,
        "dividendYield": 0.0, "marketCap": 1e10, "priceToBook": 3.0,
        "profitMargins": 0.1, "revenueGrowth": 0.05,
        "returnOnEquity": 0.15, "debtToEquity": 1.0, "momentum52w": 0.5,
    })

    print(f"[Recommender] Model loaded — {len(_stock_df)} stocks in universe")
    return _model, _scaler_params, _stock_df


def get_recommendations(
    investing_style: str,
    risk_level: str,
    investing_goal: str,
    quiz_answers: dict,
    top_k: int = 10,
    sector_filter: str = None,
) -> list[dict]:
    """
    Return top-K recommended stocks for the given user profile.

    Args:
        investing_style : 'growth' | 'income' | 'balanced'
        risk_level      : 'low' | 'medium' | 'high'
        investing_goal  : 'wealth' | 'passive_income' | 'retirement'
        quiz_answers    : {'starting_amount': 'a1', 'experience': 'b1', 'time_horizon': 'c2'}
        top_k           : how many stocks to return (default 10)
        sector_filter   : optional sector name to filter

    Returns:
        list of dicts with stock info + recommendation score
    """
    model, sp, df = _load_model()

    if sector_filter:
        df = df[df["sector"].str.lower() == sector_filter.lower()]
        if df.empty:
            df = _stock_df   # fallback to full universe

    # Encode user
    user_feat = encode_user(investing_style, risk_level, investing_goal, quiz_answers)

    # Encode all stocks
    stock_feats = torch.stack([
        encode_stock(row.to_dict(), sp) for _, row in df.iterrows()
    ])

    # Score all stocks
    with torch.no_grad():
        scores = model.score_stocks(user_feat, stock_feats).numpy()

    df = df.copy()
    df["recommendation_score"] = scores
    df["recommendation_pct"]   = (scores * 100).round(1)

    top_df = df.nlargest(top_k, "recommendation_score")

    results = []
    for _, row in top_df.iterrows():
        div_pct = float(row.get("dividendYield", 0)) * 100
        results.append({
            "symbol":               str(row["symbol"]),
            "name":                 str(row.get("name",   row["symbol"])),
            "sector":               str(row.get("sector", "Unknown")),
            "price":                round(float(row.get("currentPrice", 0)), 2),
            "beta":                 round(float(row.get("beta", 1.0)),        2),
            "pe_ratio":             round(float(row.get("trailingPE", 0)),    2),
            "dividend_yield":       round(div_pct, 2),
            "revenue_growth":       round(float(row.get("revenueGrowth", 0)) * 100, 1),
            "profit_margin":        round(float(row.get("profitMargins", 0)) * 100, 1),
            "momentum_52w":         round(float(row.get("momentum52w", 0.5)) * 100, 1),
            "recommendation_score": round(float(row["recommendation_score"]), 4),
            "recommendation_pct":   round(float(row["recommendation_pct"]),   1),
            "match_reason":         _explain(investing_style, risk_level, row),
        })

    return results


def _explain(style: str, risk: str, row) -> str:
    """Generate a short human-readable explanation for why this stock was recommended."""
    beta   = float(row.get("beta", 1.0))
    div    = float(row.get("dividendYield", 0)) * 100
    growth = float(row.get("revenueGrowth", 0)) * 100
    mom    = float(row.get("momentum52w", 0.5)) * 100

    if style == "growth":
        if growth > 10:
            return f"Strong revenue growth of {growth:.0f}%"
        if beta > 1.2:
            return f"High-beta growth stock (β={beta:.1f})"
        return f"Strong price momentum ({mom:.0f}% of 52w range)"

    elif style == "income":
        if div > 2:
            return f"Attractive dividend yield of {div:.1f}%"
        if beta < 0.8:
            return f"Defensive low-volatility stock (β={beta:.1f})"
        return "Consistent earnings with value characteristics"

    else:  # balanced
        if div > 1 and growth > 5:
            return f"Growth + income: {growth:.0f}% rev growth, {div:.1f}% yield"
        if beta < 1.1:
            return f"Balanced risk profile (β={beta:.1f})"
        return "Well-diversified risk/return profile"