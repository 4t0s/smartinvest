from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import (
    User, InvestmentPreference, QuizAnswer,
    Card, Payment, Transaction, WatchlistItem, Stock, AnalystRating,
)


# ─── Auth ─────────────────────────────────────────────────────────────────────

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model  = User
        fields = ('email', 'password', 'name')

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class LoginSerializer(serializers.Serializer):
    email    = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(username=data['email'], password=data['password'])
        if not user:
            raise serializers.ValidationError('Invalid email or password.')
        if not user.is_active:
            raise serializers.ValidationError('Account is disabled.')
        data['user'] = user
        return data


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ('id', 'email', 'name', 'avatar', 'date_joined')
        read_only_fields = ('id', 'email', 'date_joined')


# ─── Preferences ──────────────────────────────────────────────────────────────

class InvestmentPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model  = InvestmentPreference
        fields = ('investing_style', 'risk_level', 'investing_goal', 'created_at', 'updated_at')
        read_only_fields = ('created_at', 'updated_at')

    def create(self, validated_data):
        user = self.context['request'].user
        obj, _ = InvestmentPreference.objects.update_or_create(
            user=user, defaults=validated_data
        )
        return obj


# ─── Quiz ─────────────────────────────────────────────────────────────────────

class QuizAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model  = QuizAnswer
        fields = ('id', 'question_id', 'selected_answer', 'answered_at')
        read_only_fields = ('id', 'answered_at')

    def create(self, validated_data):
        user = self.context['request'].user
        obj, _ = QuizAnswer.objects.update_or_create(
            user=user,
            question_id=validated_data['question_id'],
            defaults={'selected_answer': validated_data['selected_answer']},
        )
        return obj


class QuizSubmitSerializer(serializers.Serializer):
    """Accept {answers: {questionId: answerId}} and bulk-upsert."""
    answers = serializers.DictField(child=serializers.CharField())

    def save(self, user):
        created = []
        for qid, ans in self.validated_data['answers'].items():
            obj, _ = QuizAnswer.objects.update_or_create(
                user=user, question_id=qid,
                defaults={'selected_answer': ans},
            )
            created.append(obj)
        return created


# ─── Cards ────────────────────────────────────────────────────────────────────

class CardSerializer(serializers.ModelSerializer):
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)

    class Meta:
        model  = Card
        fields = ('id', 'label', 'card_type', 'last4', 'expiry', 'balance', 'is_primary', 'created_at')
        read_only_fields = ('id', 'created_at')


# ─── Payments ─────────────────────────────────────────────────────────────────

class PaymentSerializer(serializers.ModelSerializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)

    class Meta:
        model  = Payment
        fields = ('id', 'label', 'amount', 'status', 'highlighted', 'created_at')
        read_only_fields = ('id', 'created_at')


# ─── Transactions ─────────────────────────────────────────────────────────────

class TransactionSerializer(serializers.ModelSerializer):
    amount         = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)
    display_amount = serializers.SerializerMethodField()

    class Meta:
        model  = Transaction
        fields = (
            'id', 'label', 'subtitle', 'icon',
            'amount', 'display_amount', 'txn_type', 'created_at',
        )
        read_only_fields = ('id', 'created_at', 'display_amount')

    def get_display_amount(self, obj):
        return obj.display_amount


# ─── Watchlist ────────────────────────────────────────────────────────────────

class WatchlistItemSerializer(serializers.ModelSerializer):
    price = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)

    class Meta:
        model  = WatchlistItem
        fields = ('id', 'symbol', 'name', 'price', 'action', 'added_at', 'updated_at')
        read_only_fields = ('id', 'added_at', 'updated_at')

    def create(self, validated_data):
        user = self.context['request'].user
        obj, _ = WatchlistItem.objects.update_or_create(
            user=user, symbol=validated_data['symbol'],
            defaults={k: v for k, v in validated_data.items() if k != 'symbol'},
        )
        return obj


# ─── Stocks ───────────────────────────────────────────────────────────────────

class AnalystRatingSerializer(serializers.ModelSerializer):
    price_target = serializers.DecimalField(max_digits=10, decimal_places=2, coerce_to_string=False)

    class Meta:
        model  = AnalystRating
        fields = ('label', 'percentage', 'analyst_count', 'price_target', 'updated_at')


class StockSerializer(serializers.ModelSerializer):
    price      = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)
    change     = serializers.DecimalField(max_digits=8, decimal_places=2, coerce_to_string=False)
    change_pct = serializers.DecimalField(max_digits=8, decimal_places=4, coerce_to_string=False)
    pe_ratio   = serializers.DecimalField(max_digits=8, decimal_places=2, coerce_to_string=False, allow_null=True)

    class Meta:
        model  = Stock
        fields = (
            'symbol', 'name', 'price', 'change', 'change_pct',
            'pe_ratio', 'gain_5y', 'description', 'updated_at',
        )


class StockDetailSerializer(StockSerializer):
    ratings = AnalystRatingSerializer(many=True, read_only=True)

    class Meta(StockSerializer.Meta):
        fields = StockSerializer.Meta.fields + ('ratings',)