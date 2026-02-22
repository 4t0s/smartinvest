import math
import random
from django.contrib.auth import get_user_model
from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.decorators import api_view, permission_classes
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    InvestmentPreference, QuizAnswer,
    Card, Payment, Transaction, WatchlistItem, Stock, AnalystRating,
)
from .serializers import (
    RegisterSerializer, LoginSerializer, UserSerializer,
    InvestmentPreferenceSerializer, QuizAnswerSerializer, QuizSubmitSerializer,
    CardSerializer, PaymentSerializer, TransactionSerializer,
    WatchlistItemSerializer, StockSerializer, AnalystRatingSerializer,
)

User = get_user_model()


# ── Helpers ───────────────────────────────────────────────────────────────────

def jwt_response(user):
    refresh = RefreshToken.for_user(user)
    return Response({
        'access':  str(refresh.access_token),
        'refresh': str(refresh),
        'user':    UserSerializer(user).data,
    })


# ══════════════════════════════════════════════════════════════════════════════
# AUTH
# ══════════════════════════════════════════════════════════════════════════════

class RegisterView(APIView):
    """POST /api/auth/register/  — create account and return JWT tokens."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        return jwt_response(user)


class LoginView(APIView):
    """POST /api/auth/login/  — authenticate and return JWT tokens."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return jwt_response(s.validated_data['user'])


class LogoutView(APIView):
    """POST /api/auth/logout/  — blacklist refresh token."""

    def post(self, request):
        try:
            refresh = request.data.get('refresh')
            if refresh:
                token = RefreshToken(refresh)
                token.blacklist()
        except Exception:
            pass
        return Response({'detail': 'Logged out.'})


class MeView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/auth/me/  — current user profile."""
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


# ══════════════════════════════════════════════════════════════════════════════
# PROFILE
# ══════════════════════════════════════════════════════════════════════════════

class ProfileView(generics.RetrieveUpdateAPIView):
    """GET/PATCH /api/profile/"""
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


# ══════════════════════════════════════════════════════════════════════════════
# INVESTMENT PREFERENCES
# ══════════════════════════════════════════════════════════════════════════════

class PreferencesView(APIView):
    """
    GET  /api/preferences/  — retrieve saved preference
    POST /api/preferences/  — create/update preference (upsert)
    """

    def get(self, request):
        try:
            pref = request.user.preference
            return Response(InvestmentPreferenceSerializer(pref).data)
        except InvestmentPreference.DoesNotExist:
            return Response({'detail': 'No preferences saved yet.'}, status=404)

    def post(self, request):
        s = InvestmentPreferenceSerializer(
            data=request.data, context={'request': request}
        )
        s.is_valid(raise_exception=True)
        obj = s.save()
        return Response(InvestmentPreferenceSerializer(obj).data, status=status.HTTP_201_CREATED)


# ══════════════════════════════════════════════════════════════════════════════
# QUIZ
# ══════════════════════════════════════════════════════════════════════════════

class QuizAnswersView(APIView):
    """
    GET  /api/quiz/answers/           — list all answers for current user
    POST /api/quiz/answers/           — save / update a single answer
    """

    def get(self, request):
        qs = QuizAnswer.objects.filter(user=request.user)
        return Response(QuizAnswerSerializer(qs, many=True).data)

    def post(self, request):
        s = QuizAnswerSerializer(data=request.data, context={'request': request})
        s.is_valid(raise_exception=True)
        obj = s.save()
        return Response(QuizAnswerSerializer(obj).data, status=status.HTTP_201_CREATED)


class QuizSubmitView(APIView):
    """POST /api/quiz/submit/  — bulk-save all quiz answers at once."""

    def post(self, request):
        s = QuizSubmitSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        answers = s.save(user=request.user)
        return Response({
            'saved': len(answers),
            'answers': QuizAnswerSerializer(answers, many=True).data,
        })


# ══════════════════════════════════════════════════════════════════════════════
# CARDS
# ══════════════════════════════════════════════════════════════════════════════

class CardsView(generics.ListCreateAPIView):
    """GET/POST /api/cards/"""
    serializer_class = CardSerializer

    def get_queryset(self):
        return Card.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class CardDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH/DELETE /api/cards/<id>/"""
    serializer_class = CardSerializer

    def get_queryset(self):
        return Card.objects.filter(user=self.request.user)


# ══════════════════════════════════════════════════════════════════════════════
# PAYMENTS
# ══════════════════════════════════════════════════════════════════════════════

class PaymentsView(generics.ListCreateAPIView):
    """GET/POST /api/payments/"""
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class PaymentDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH/DELETE /api/payments/<id>/"""
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(user=self.request.user)


# ══════════════════════════════════════════════════════════════════════════════
# TRANSACTIONS
# ══════════════════════════════════════════════════════════════════════════════

class TransactionsView(generics.ListCreateAPIView):
    """GET/POST /api/transactions/"""
    serializer_class = TransactionSerializer

    def get_queryset(self):
        return Transaction.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


# ══════════════════════════════════════════════════════════════════════════════
# WATCHLIST
# ══════════════════════════════════════════════════════════════════════════════

class WatchlistView(generics.ListCreateAPIView):
    """
    GET  /api/watchlist/   — all watchlist items for user
    POST /api/watchlist/   — add or update a stock (upsert by symbol)
    """
    serializer_class = WatchlistItemSerializer

    def get_queryset(self):
        return WatchlistItem.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save()


class WatchlistItemView(generics.RetrieveDestroyAPIView):
    """GET/DELETE /api/watchlist/<symbol>/"""
    serializer_class = WatchlistItemSerializer
    lookup_field = 'symbol'

    def get_queryset(self):
        return WatchlistItem.objects.filter(user=self.request.user)


# ══════════════════════════════════════════════════════════════════════════════
# STOCKS
# ══════════════════════════════════════════════════════════════════════════════

# Default seed data for demo stocks
STOCK_DEFAULTS = {
    'AAPL': {
        'name': 'Apple Inc.', 'price': 176.02, 'change': -0.18,
        'change_pct': -0.10, 'pe_ratio': 29.40, 'gain_5y': '+243.03%',
        'description': (
            'Apple Inc. designs, manufactures, and markets smartphones, personal computers, '
            'tablets, wearables, and accessories worldwide. Founded 1976, HQ: Cupertino, CA.'
        ),
    },
    'MSFT': {
        'name': 'Microsoft Corp.', 'price': 415.32, 'change': +2.14,
        'change_pct': 0.52, 'pe_ratio': 36.80, 'gain_5y': '+312.4%',
        'description': 'Microsoft Corporation develops and supports software, services, devices, and solutions worldwide.',
    },
    'TSLA': {
        'name': 'Tesla Inc.', 'price': 248.50, 'change': -5.20,
        'change_pct': -2.05, 'pe_ratio': 72.10, 'gain_5y': '+891.0%',
        'description': 'Tesla designs, develops, manufactures, sells and leases electric vehicles and energy generation and storage systems.',
    },
}

ANALYST_DEFAULTS = {
    'AAPL': [
        {'label': 'BUY',  'percentage': 65, 'analyst_count': 29, 'price_target': 198.60},
        {'label': 'BUY',  'percentage': 31, 'analyst_count': 14, 'price_target': 185.00},
        {'label': 'SELL', 'percentage': 5,  'analyst_count': 1,  'price_target': 155.00},
    ],
}


def _get_or_seed_stock(symbol):
    """Retrieve stock from DB or seed from defaults, return (Stock, created)."""
    symbol = symbol.upper()
    try:
        return Stock.objects.get(symbol=symbol), False
    except Stock.DoesNotExist:
        defaults = STOCK_DEFAULTS.get(symbol, {
            'name': symbol, 'price': 100.0, 'change': 0.0,
            'change_pct': 0.0, 'gain_5y': 'N/A', 'description': '',
        })
        stock = Stock.objects.create(symbol=symbol, **defaults)
        # Seed analyst ratings
        for r in ANALYST_DEFAULTS.get(symbol, []):
            AnalystRating.objects.create(stock=stock, **r)
        return stock, True


class StockDetailView(APIView):
    """GET /api/stocks/<symbol>/"""

    def get(self, request, symbol):
        stock, _ = _get_or_seed_stock(symbol)
        return Response(StockSerializer(stock).data)


class StockChartView(APIView):
    """
    GET /api/stocks/<symbol>/chart/?period=1D
    Returns normalised price points (0–1) for chart rendering.
    In production, replace this with a real market data API call.
    """

    def get(self, request, symbol):
        period = request.query_params.get('period', '1D')
        stock, _ = _get_or_seed_stock(symbol)

        # Generate deterministic-looking data seeded from symbol + period
        seed_str = f'{symbol}{period}'
        seed_val = sum(ord(c) for c in seed_str)
        random.seed(seed_val)

        n_points = {'1D': 24, '1W': 30, '1M': 30, '3M': 45, '1Y': 52, '5Y': 60}.get(period, 24)
        base = float(stock.price)
        points = []
        val = base * 0.7
        for _ in range(n_points):
            val += random.uniform(-base * 0.02, base * 0.025)
            val = max(val, base * 0.4)
            points.append(round(val, 2))
        points.append(base)   # end at current price

        # Normalise to 0–1
        mn, mx = min(points), max(points)
        rng = mx - mn or 1
        normalised = [round((p - mn) / rng, 4) for p in points]

        return Response({
            'symbol': symbol.upper(),
            'period': period,
            'points': normalised,
            'raw':    points,
            'min':    mn,
            'max':    mx,
        })


class StockAnalystRatingsView(APIView):
    """GET /api/stocks/<symbol>/ratings/"""

    def get(self, request, symbol):
        stock, _ = _get_or_seed_stock(symbol)
        ratings  = stock.ratings.all()

        price_target = None
        if ratings.exists():
            avg = sum(r.price_target for r in ratings if r.price_target) / max(ratings.count(), 1)
            price_target = round(float(avg), 2)

        return Response({
            'symbol':       symbol.upper(),
            'price_target': price_target,
            'ratings': AnalystRatingSerializer(ratings, many=True).data,
        })