"""
api/views_ml.py
───────────────
ML recommendation endpoint. Import this into api/urls.py.
Kept separate from views.py to avoid polluting it.
"""

import os
import sys
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

# Ensure ml package is on path
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


class StockRecommendationsView(APIView):
    """
    GET /api/recommendations/
    GET /api/recommendations/?sector=Technology&top=10

    Returns personalised stock recommendations for the authenticated user
    based on their saved preferences and quiz answers.

    Query params:
      top    (int)  number of results, default 10
      sector (str)  filter by sector name (optional)
      style  (str)  override investing style (optional)
    """

    def get(self, request):
        top_k         = int(request.query_params.get("top",    10))
        sector_filter = request.query_params.get("sector", None)

        # ── Get user profile ──────────────────────────────────────────────────
        try:
            pref = request.user.preference
            investing_style = pref.investing_style
            risk_level      = pref.risk_level
            investing_goal  = pref.investing_goal
        except Exception:
            # Fallback if no preferences saved yet
            investing_style = request.query_params.get("style", "balanced")
            risk_level      = request.query_params.get("risk",  "medium")
            investing_goal  = request.query_params.get("goal",  "wealth")

        # ── Get quiz answers ──────────────────────────────────────────────────
        quiz_answers = {}
        for qa in request.user.quiz_answers.all():
            quiz_answers[qa.question_id] = qa.selected_answer

        # ── Run ML inference ──────────────────────────────────────────────────
        try:
            from ml.recommend import get_recommendations
            recs = get_recommendations(
                investing_style=investing_style,
                risk_level=risk_level,
                investing_goal=investing_goal,
                quiz_answers=quiz_answers,
                top_k=top_k,
                sector_filter=sector_filter,
            )
            return Response({
                "profile": {
                    "investing_style": investing_style,
                    "risk_level":      risk_level,
                    "investing_goal":  investing_goal,
                },
                "count":           len(recs),
                "recommendations": recs,
            })

        except FileNotFoundError as e:
            return Response(
                {"error": str(e), "hint": "Run: python manage.py train_recommender"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except Exception as e:
            return Response(
                {"error": f"ML inference failed: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class RecommendationFeedbackView(APIView):
    """
    POST /api/recommendations/feedback/

    Body: { "symbol": "AAPL", "action": "liked" | "dismissed" | "bought" }
    Saves user feedback for future model retraining.
    """

    def post(self, request):
        symbol = request.data.get("symbol")
        action = request.data.get("action")

        if not symbol or action not in ("liked", "dismissed", "bought"):
            return Response(
                {"error": "symbol and action (liked/dismissed/bought) are required"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Save to watchlist with action tag
        from api.models import WatchlistItem
        from api.serializers import WatchlistItemSerializer

        action_map = {"liked": "watch", "bought": "buy_confirmed", "dismissed": "watch"}
        if action != "dismissed":
            WatchlistItem.objects.update_or_create(
                user=request.user, symbol=symbol,
                defaults={"action": action_map[action], "name": symbol, "price": 0},
            )

        return Response({"symbol": symbol, "action": action, "saved": True})