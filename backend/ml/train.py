"""
train.py
────────
Trains the StockRecommender model on real yfinance stock fundamentals.

Label generation strategy (domain-knowledge soft labels):
  For every (user_profile, stock) pair we compute a ground-truth score
  using weighted financial rules — no hand-labelling needed.

  Growth user   → rewards: high beta, high revenue growth, price momentum
  Income user   → rewards: high dividend yield, low beta, stable earnings
  Balanced user → average of above, tempered by risk
  Risk level    → multiplier on beta tolerance
  Time horizon  → affects how much momentum vs. dividend we weight

Run:
  cd backend/
  python ml/train.py

Outputs:
  ml/data/scaler_params.json    (normalisation stats)
  ml/data/stock_features.csv    (if not already fetched)
  ml/weights/recommender.pth    (trained model weights)
"""

import os
import sys
import json
import math
import random
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from torch.optim.lr_scheduler import CosineAnnealingLR

# Allow importing from parent package
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ml.model import StockRecommender, encode_user, encode_stock, USER_DIM, STOCK_DIM

# ─── Config ───────────────────────────────────────────────────────────────────
DATA_CSV    = os.path.join(os.path.dirname(__file__), "data", "stock_features.csv")
WEIGHTS_DIR = os.path.join(os.path.dirname(__file__), "weights")
SCALER_PATH = os.path.join(os.path.dirname(__file__), "data", "scaler_params.json")

EPOCHS      = 80
BATCH_SIZE  = 256
LR          = 3e-4
WEIGHT_DECAY = 1e-4
SEED        = 42

random.seed(SEED);  np.random.seed(SEED);  torch.manual_seed(SEED)

# ─── User profiles to train on ────────────────────────────────────────────────
USER_PROFILES = [
    # (style, risk, goal, quiz_answers)
    ("growth",   "high",   "wealth",         {"starting_amount":"a1","experience":"b2","time_horizon":"c3"}),
    ("growth",   "high",   "wealth",         {"starting_amount":"a1","experience":"b3","time_horizon":"c3"}),
    ("growth",   "medium", "wealth",         {"starting_amount":"a2","experience":"b1","time_horizon":"c2"}),
    ("income",   "low",    "passive_income", {"starting_amount":"a2","experience":"b1","time_horizon":"c2"}),
    ("income",   "low",    "passive_income", {"starting_amount":"a3","experience":"b2","time_horizon":"c1"}),
    ("income",   "medium", "retirement",     {"starting_amount":"a2","experience":"b2","time_horizon":"c2"}),
    ("balanced", "medium", "retirement",     {"starting_amount":"a1","experience":"b1","time_horizon":"c2"}),
    ("balanced", "medium", "wealth",         {"starting_amount":"a2","experience":"b2","time_horizon":"c3"}),
    ("balanced", "low",    "retirement",     {"starting_amount":"a3","experience":"b1","time_horizon":"c2"}),
    ("growth",   "high",   "wealth",         {"starting_amount":"a1","experience":"b1","time_horizon":"c3"}),
    ("income",   "low",    "passive_income", {"starting_amount":"a1","experience":"b1","time_horizon":"c1"}),
    ("balanced", "high",   "wealth",         {"starting_amount":"a1","experience":"b3","time_horizon":"c3"}),
]


# ─── Label generation ─────────────────────────────────────────────────────────

def compute_label(style: str, risk: str, goal: str, quiz: dict, stock_row: dict, sp: dict) -> float:
    """
    Compute a soft label in [0, 1] for a (user, stock) pair.
    Higher = better match.
    """
    def norm(val, mn, mx):
        return max(0.0, min(1.0, (float(val) - mn) / max(mx - mn, 1e-9)))

    import math as _math

    beta       = norm(float(stock_row.get("beta", 1.0)),           sp["beta_min"],  sp["beta_max"])
    pe         = norm(float(stock_row.get("trailingPE", 20.0)),    sp["pe_min"],    sp["pe_max"])
    div_yield  = norm(float(stock_row.get("dividendYield", 0.0)),  sp["div_min"],   sp["div_max"])
    profit_m   = norm(float(stock_row.get("profitMargins", 0.1)),  sp["pm_min"],    sp["pm_max"])
    rev_growth = norm(float(stock_row.get("revenueGrowth", 0.05)), sp["rg_min"],    sp["rg_max"])
    roe        = norm(float(stock_row.get("returnOnEquity",0.15)), sp["roe_min"],   sp["roe_max"])
    debt_eq    = 1.0 - norm(float(stock_row.get("debtToEquity",1.0)), sp["de_min"], sp["de_max"])
    momentum   = float(stock_row.get("momentum52w", 0.5))
    pe_quality = 1.0 - pe   # lower PE = better value

    # ── Base score per style ─────────────────────────────────────────────────
    if style == "growth":
        base = (
            0.30 * beta       +   # want volatility
            0.25 * rev_growth +   # want high growth
            0.20 * momentum   +   # strong price trend
            0.15 * roe        +   # efficient company
            0.10 * (1-div_yield)  # growth cos reinvest, not pay dividends
        )

    elif style == "income":
        base = (
            0.35 * div_yield  +   # primary: dividends
            0.25 * (1-beta)   +   # want stability
            0.20 * pe_quality +   # value focus
            0.10 * profit_m   +   # profitable
            0.10 * debt_eq        # not too leveraged
        )

    else:  # balanced
        growth_s = (0.30*beta + 0.25*rev_growth + 0.20*momentum + 0.15*roe + 0.10*(1-div_yield))
        income_s = (0.35*div_yield + 0.25*(1-beta) + 0.20*pe_quality + 0.10*profit_m + 0.10*debt_eq)
        base = 0.55 * growth_s + 0.45 * income_s

    # ── Risk adjustment ──────────────────────────────────────────────────────
    risk_adj = {"low": -0.15 * beta, "medium": 0.0, "high": +0.10 * beta}
    base += risk_adj.get(risk, 0.0)

    # ── Time horizon adjustment ───────────────────────────────────────────────
    horizon_answer = quiz.get("time_horizon", "c2")
    if horizon_answer == "c1":     # < 1 year
        base += 0.10 * (1 - momentum)  # avoid volatile
    elif horizon_answer == "c3":   # 5+ years
        base += 0.10 * rev_growth      # long-term growth matters

    # ── Goal nudge ───────────────────────────────────────────────────────────
    if goal == "passive_income":
        base += 0.08 * div_yield
    elif goal == "wealth":
        base += 0.08 * rev_growth
    elif goal == "retirement":
        base += 0.05 * (1 - beta) + 0.05 * div_yield

    # Add small random noise to avoid degenerate training
    base += random.gauss(0, 0.02)

    return max(0.0, min(1.0, base))


# ─── Dataset ──────────────────────────────────────────────────────────────────

class RecommendationDataset(Dataset):
    def __init__(self, df: pd.DataFrame, scaler_params: dict):
        self.pairs = []

        for profile in USER_PROFILES:
            style, risk, goal, quiz = profile
            user_vec = encode_user(style, risk, goal, quiz)

            for _, row in df.iterrows():
                stock_vec = encode_stock(row.to_dict(), scaler_params)
                label     = compute_label(style, risk, goal, quiz, row.to_dict(), scaler_params)

                self.pairs.append((user_vec, stock_vec, torch.tensor(label, dtype=torch.float32)))

        random.shuffle(self.pairs)
        print(f"  Dataset: {len(self.pairs)} (user, stock) pairs from "
              f"{len(df)} stocks × {len(USER_PROFILES)} profiles")

    def __len__(self):
        return len(self.pairs)

    def __getitem__(self, idx):
        return self.pairs[idx]


# ─── Compute scaler params from dataset ───────────────────────────────────────

def compute_scaler_params(df: pd.DataFrame) -> dict:
    import math as _m

    def safe_min(col): return float(df[col].min()) if col in df.columns else 0.0
    def safe_max(col): return float(df[col].max()) if col in df.columns else 1.0

    log_mcap = df["marketCap"].apply(lambda x: _m.log1p(float(x)) if pd.notna(x) else 0)

    return {
        "beta_min":  safe_min("beta"),       "beta_max":  safe_max("beta"),
        "pe_min":    safe_min("trailingPE"), "pe_max":    safe_max("trailingPE"),
        "fpe_min":   safe_min("forwardPE"),  "fpe_max":   safe_max("forwardPE"),
        "div_min":   safe_min("dividendYield"), "div_max": safe_max("dividendYield"),
        "mcap_min":  float(log_mcap.min()),  "mcap_max":  float(log_mcap.max()),
        "ptb_min":   safe_min("priceToBook"), "ptb_max":  safe_max("priceToBook"),
        "pm_min":    safe_min("profitMargins"), "pm_max":  safe_max("profitMargins"),
        "rg_min":    safe_min("revenueGrowth"), "rg_max":  safe_max("revenueGrowth"),
        "roe_min":   safe_min("returnOnEquity"), "roe_max": safe_max("returnOnEquity"),
        "de_min":    safe_min("debtToEquity"), "de_max":  safe_max("debtToEquity"),
    }


# ─── Training loop ────────────────────────────────────────────────────────────

def train():
    print("=" * 60)
    print("  SmartInvest — Stock Recommender Training")
    print("=" * 60)

    # 1. Load data
    if not os.path.exists(DATA_CSV):
        print(f"\nStock data not found at {DATA_CSV}")
        print("Running fetch_stocks.py first...\n")
        from ml.fetch_stocks import fetch_stock_data, TICKERS
        df = fetch_stock_data(TICKERS, DATA_CSV)
    else:
        df = pd.read_csv(DATA_CSV)
        print(f"\nLoaded {len(df)} stocks from {DATA_CSV}")

    # Fill NA with sensible defaults
    defaults = {
        "beta": 1.0, "trailingPE": 20.0, "forwardPE": 18.0,
        "dividendYield": 0.0, "marketCap": 1e10, "priceToBook": 3.0,
        "profitMargins": 0.1, "revenueGrowth": 0.05,
        "returnOnEquity": 0.15, "debtToEquity": 1.0, "momentum52w": 0.5,
    }
    df = df.fillna(defaults)

    # 2. Compute & save scaler params
    scaler_params = compute_scaler_params(df)
    os.makedirs(os.path.dirname(SCALER_PATH), exist_ok=True)
    with open(SCALER_PATH, "w") as f:
        json.dump(scaler_params, f, indent=2)
    print(f"Scaler params saved → {SCALER_PATH}")

    # 3. Build dataset & loaders
    print("\nBuilding dataset...")
    dataset = RecommendationDataset(df, scaler_params)

    n_val  = max(1, int(len(dataset) * 0.1))
    n_train = len(dataset) - n_val
    train_ds, val_ds = torch.utils.data.random_split(dataset, [n_train, n_val])

    train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True,  num_workers=0)
    val_loader   = DataLoader(val_ds,   batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

    # 4. Model, loss, optimiser
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"\nTraining on: {device}")

    model     = StockRecommender().to(device)
    criterion = nn.MSELoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=LR, weight_decay=WEIGHT_DECAY)
    scheduler = CosineAnnealingLR(optimizer, T_max=EPOCHS, eta_min=1e-6)

    best_val_loss = float("inf")
    os.makedirs(WEIGHTS_DIR, exist_ok=True)

    print(f"\nTraining for {EPOCHS} epochs...\n")
    for epoch in range(1, EPOCHS + 1):
        # ── Train ─────────────────────────────────────────────────────────────
        model.train()
        train_loss = 0.0
        for user_f, stock_f, labels in train_loader:
            user_f  = user_f.to(device)
            stock_f = stock_f.to(device)
            labels  = labels.to(device)

            optimizer.zero_grad()
            preds = model(user_f, stock_f)
            loss  = criterion(preds, labels)
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            train_loss += loss.item() * len(labels)

        train_loss /= n_train
        scheduler.step()

        # ── Validate ──────────────────────────────────────────────────────────
        model.eval()
        val_loss = 0.0
        with torch.no_grad():
            for user_f, stock_f, labels in val_loader:
                user_f  = user_f.to(device)
                stock_f = stock_f.to(device)
                labels  = labels.to(device)
                preds   = model(user_f, stock_f)
                val_loss += criterion(preds, labels).item() * len(labels)
        val_loss /= n_val

        if epoch % 10 == 0 or epoch == 1:
            print(f"  Epoch {epoch:3d}/{EPOCHS}  "
                  f"train_loss={train_loss:.5f}  val_loss={val_loss:.5f}  "
                  f"lr={scheduler.get_last_lr()[0]:.2e}")

        # Save best
        if val_loss < best_val_loss:
            best_val_loss = val_loss
            torch.save({
                "epoch":         epoch,
                "model_state":   model.state_dict(),
                "val_loss":      val_loss,
                "scaler_params": scaler_params,
                "stocks_count":  len(df),
            }, os.path.join(WEIGHTS_DIR, "recommender.pth"))

    print(f"\n✅ Training complete!  Best val_loss={best_val_loss:.5f}")
    print(f"   Weights → {WEIGHTS_DIR}/recommender.pth")
    print(f"   Scaler  → {SCALER_PATH}")


if __name__ == "__main__":
    train()