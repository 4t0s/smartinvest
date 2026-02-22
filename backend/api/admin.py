from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import (
    User, InvestmentPreference, QuizAnswer,
    Card, Payment, Transaction, WatchlistItem, Stock, AnalystRating,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display  = ('email', 'name', 'date_joined', 'is_staff')
    ordering      = ('-date_joined',)
    search_fields = ('email', 'name')
    fieldsets = (
        (None,          {'fields': ('email', 'password')}),
        ('Personal',    {'fields': ('name', 'avatar')}),
        ('Permissions', {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Dates',       {'fields': ('date_joined', 'last_login')}),
    )
    add_fieldsets = (
        (None, {'fields': ('email', 'name', 'password1', 'password2')}),
    )


@admin.register(InvestmentPreference)
class PreferenceAdmin(admin.ModelAdmin):
    list_display = ('user', 'investing_style', 'risk_level', 'investing_goal', 'updated_at')


@admin.register(QuizAnswer)
class QuizAnswerAdmin(admin.ModelAdmin):
    list_display = ('user', 'question_id', 'selected_answer', 'answered_at')
    list_filter  = ('question_id',)


@admin.register(Card)
class CardAdmin(admin.ModelAdmin):
    list_display = ('user', 'label', 'card_type', 'last4', 'balance', 'is_primary')


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ('user', 'label', 'amount', 'status', 'highlighted', 'created_at')
    list_filter  = ('status', 'highlighted')


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ('user', 'label', 'amount', 'txn_type', 'created_at')
    list_filter  = ('txn_type',)


@admin.register(WatchlistItem)
class WatchlistAdmin(admin.ModelAdmin):
    list_display = ('user', 'symbol', 'name', 'price', 'action', 'added_at')
    list_filter  = ('action',)


@admin.register(Stock)
class StockAdmin(admin.ModelAdmin):
    list_display = ('symbol', 'name', 'price', 'change', 'change_pct', 'updated_at')


@admin.register(AnalystRating)
class AnalystRatingAdmin(admin.ModelAdmin):
    list_display = ('stock', 'label', 'percentage', 'analyst_count', 'price_target')
    list_filter  = ('label',)