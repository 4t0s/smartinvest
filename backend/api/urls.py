from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views
from ml.views_ml import StockRecommendationsView, RecommendationFeedbackView

urlpatterns = [

    # ── Auth ──────────────────────────────────────────────────────────────────
    path('auth/register/',      views.RegisterView.as_view(),   name='register'),
    path('auth/login/',         views.LoginView.as_view(),      name='login'),
    path('auth/logout/',        views.LogoutView.as_view(),     name='logout'),
    path('auth/me/',            views.MeView.as_view(),         name='me'),
    path('auth/token/refresh/', TokenRefreshView.as_view(),     name='token_refresh'),

    # ── Profile ───────────────────────────────────────────────────────────────
    path('profile/', views.ProfileView.as_view(), name='profile'),

    # ── Preferences ───────────────────────────────────────────────────────────
    path('preferences/', views.PreferencesView.as_view(), name='preferences'),

    # ── Quiz ──────────────────────────────────────────────────────────────────
    path('quiz/answers/', views.QuizAnswersView.as_view(), name='quiz-answers'),
    path('quiz/submit/',  views.QuizSubmitView.as_view(),  name='quiz-submit'),

    # ── Cards ─────────────────────────────────────────────────────────────────
    path('cards/',          views.CardsView.as_view(),       name='cards'),
    path('cards/<int:pk>/', views.CardDetailView.as_view(),  name='card-detail'),

    # ── Payments ──────────────────────────────────────────────────────────────
    path('payments/',          views.PaymentsView.as_view(),      name='payments'),
    path('payments/<int:pk>/', views.PaymentDetailView.as_view(), name='payment-detail'),

    # ── Transactions ──────────────────────────────────────────────────────────
    path('transactions/', views.TransactionsView.as_view(), name='transactions'),

    # ── Watchlist ─────────────────────────────────────────────────────────────
    path('watchlist/',              views.WatchlistView.as_view(),     name='watchlist'),
    path('watchlist/<str:symbol>/', views.WatchlistItemView.as_view(), name='watchlist-item'),

    # ── Stocks ────────────────────────────────────────────────────────────────
    path('stocks/<str:symbol>/',         views.StockDetailView.as_view(),         name='stock-detail'),
    path('stocks/<str:symbol>/chart/',   views.StockChartView.as_view(),          name='stock-chart'),
    path('stocks/<str:symbol>/ratings/', views.StockAnalystRatingsView.as_view(), name='stock-ratings'),

    # ── ML Recommendations ────────────────────────────────────────────────────
    path('recommendations/',            StockRecommendationsView.as_view(),  name='recommendations'),
    path('recommendations/feedback/',   RecommendationFeedbackView.as_view(), name='rec-feedback'),
]