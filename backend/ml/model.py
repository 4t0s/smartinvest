"""
model.py
────────
PyTorch neural network for personalised stock recommendations.

Architecture:
  UserEncoder   : preference vector  (12-dim) → 32-dim embedding
  StockEncoder  : fundamental vector (11-dim) → 32-dim embedding
  Scorer        : concat(user_emb, stock_emb) → MLP → score [0,1]

The model learns which stocks best match each user's investing style,
risk tolerance, goal and quiz answers.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F


# ─── Dimensions ───────────────────────────────────────────────────────────────
USER_DIM  = 12   # see encode_user()  below
STOCK_DIM = 11   # see encode_stock() below
EMB_DIM   = 64
HIDDEN    = [128, 64, 32]


# ─── Model ───────────────────────────────────────────────────────────────────
class UserEncoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(USER_DIM, 32),
            nn.LayerNorm(32),
            nn.GELU(),
            nn.Dropout(0.15),
            nn.Linear(32, EMB_DIM),
            nn.LayerNorm(EMB_DIM),
        )

    def forward(self, x):
        return self.net(x)


class StockEncoder(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(STOCK_DIM, 32),
            nn.LayerNorm(32),
            nn.GELU(),
            nn.Dropout(0.10),
            nn.Linear(32, EMB_DIM),
            nn.LayerNorm(EMB_DIM),
        )

    def forward(self, x):
        return self.net(x)


class StockRecommender(nn.Module):
    """
    Given a user preference vector and a stock feature vector,
    outputs a compatibility score in [0, 1].
    """

    def __init__(self):
        super().__init__()
        self.user_enc  = UserEncoder()
        self.stock_enc = StockEncoder()

        # MLP scorer on concatenated embeddings
        layers = []
        in_dim = EMB_DIM * 2
        for h in HIDDEN:
            layers += [nn.Linear(in_dim, h), nn.GELU(), nn.Dropout(0.1)]
            in_dim = h
        layers.append(nn.Linear(in_dim, 1))
        self.scorer = nn.Sequential(*layers)

    def forward(self, user_feat: torch.Tensor, stock_feat: torch.Tensor) -> torch.Tensor:
        """
        Args:
            user_feat  : (B, USER_DIM)  float tensor
            stock_feat : (B, STOCK_DIM) float tensor
        Returns:
            scores     : (B,)           float tensor in [0, 1]
        """
        u = self.user_enc(user_feat)
        s = self.stock_enc(stock_feat)
        combined = torch.cat([u, s], dim=-1)
        return torch.sigmoid(self.scorer(combined)).squeeze(-1)

    def score_stocks(
        self,
        user_feat: torch.Tensor,
        all_stock_feats: torch.Tensor,
    ) -> torch.Tensor:
        """
        Score all stocks for a single user.
        Args:
            user_feat      : (USER_DIM,)        single user
            all_stock_feats: (N, STOCK_DIM)     all N stocks
        Returns:
            scores         : (N,)               score per stock
        """
        N = all_stock_feats.shape[0]
        u = user_feat.unsqueeze(0).expand(N, -1)
        return self.forward(u, all_stock_feats)


# ─── Feature encoders ─────────────────────────────────────────────────────────

def encode_user(
    investing_style: str,   # 'growth' | 'income' | 'balanced'
    risk_level: str,        # 'low'    | 'medium' | 'high'
    investing_goal: str,    # 'wealth' | 'passive_income' | 'retirement'
    quiz_answers: dict,     # {question_id: answer_id}
) -> torch.Tensor:
    """
    Build a 12-dimensional user preference vector:
      [0:3]  investing_style  one-hot
      [3:6]  risk_level       one-hot
      [6:9]  investing_goal   one-hot
      [9]    starting_amount  (0=<$1, 0.5=$100, 1=$1000)
      [10]   experience       (0=beginner, 0.5=some, 1=expert)
      [11]   time_horizon     (0=<1yr, 0.5=1-5yr, 1=5+yr)
    """
    style_map = {"growth": 0, "income": 1, "balanced": 2}
    risk_map  = {"low":    0, "medium": 1, "high":     2}
    goal_map  = {"wealth": 0, "passive_income": 1, "retirement": 2}

    vec = [0.0] * USER_DIM

    # One-hot style
    s = style_map.get(investing_style, 2)
    vec[s] = 1.0

    # One-hot risk
    r = risk_map.get(risk_level, 1)
    vec[3 + r] = 1.0

    # One-hot goal
    g = goal_map.get(investing_goal, 0)
    vec[6 + g] = 1.0

    # Quiz: starting_amount  (a1=as little as $1 → 0.0, a2=$100 → 0.5, a3=$1000 → 1.0)
    amt_map = {"a1": 0.0, "a2": 0.5, "a3": 1.0,
               "b1": 0.0, "b2": 0.5, "b3": 1.0,   # fallback if mixed
               "c1": 0.0, "c2": 0.5, "c3": 1.0}
    vec[9]  = amt_map.get(quiz_answers.get("starting_amount", "a1"), 0.0)
    vec[10] = amt_map.get(quiz_answers.get("experience",       "b1"), 0.0)
    vec[11] = amt_map.get(quiz_answers.get("time_horizon",     "c2"), 0.5)

    return torch.tensor(vec, dtype=torch.float32)


def encode_stock(row: dict, scaler_params: dict) -> torch.Tensor:
    """
    Build an 11-dimensional stock feature vector (all normalised 0-1):
      [0]  beta_norm
      [1]  pe_norm
      [2]  dividend_yield_norm
      [3]  market_cap_norm  (log scale)
      [4]  price_to_book_norm
      [5]  profit_margin_norm
      [6]  revenue_growth_norm
      [7]  roe_norm
      [8]  debt_equity_norm
      [9]  momentum52w
      [10] forward_pe_norm
    """
    def norm(val, mn, mx):
        if mx == mn:
            return 0.5
        return float(max(0.0, min(1.0, (val - mn) / (mx - mn))))

    import math
    p = scaler_params

    vec = [
        norm(float(row.get("beta",            1.0)),  p["beta_min"],     p["beta_max"]),
        norm(float(row.get("trailingPE",      20.0)), p["pe_min"],       p["pe_max"]),
        norm(float(row.get("dividendYield",   0.0)),  p["div_min"],      p["div_max"]),
        norm(math.log1p(float(row.get("marketCap", 1e10))),
                                                       p["mcap_min"],     p["mcap_max"]),
        norm(float(row.get("priceToBook",     3.0)),  p["ptb_min"],      p["ptb_max"]),
        norm(float(row.get("profitMargins",   0.1)),  p["pm_min"],       p["pm_max"]),
        norm(float(row.get("revenueGrowth",   0.05)), p["rg_min"],       p["rg_max"]),
        norm(float(row.get("returnOnEquity",  0.15)), p["roe_min"],      p["roe_max"]),
        norm(float(row.get("debtToEquity",    1.0)),  p["de_min"],       p["de_max"]),
        float(row.get("momentum52w", 0.5)),
        norm(float(row.get("forwardPE",       18.0)), p["fpe_min"],      p["fpe_max"]),
    ]

    # Clip any NaN / inf
    vec = [0.5 if (v != v or v == float("inf") or v == float("-inf")) else v for v in vec]
    return torch.tensor(vec, dtype=torch.float32)