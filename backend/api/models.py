from django.db import models
from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager
from django.utils import timezone


# ─── Custom User ──────────────────────────────────────────────────────────────

class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user  = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault('is_staff',     True)
        extra.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    email       = models.EmailField(unique=True)
    name        = models.CharField(max_length=120, blank=True)
    avatar      = models.ImageField(upload_to='avatars/', blank=True, null=True)
    date_joined = models.DateTimeField(default=timezone.now)
    is_active   = models.BooleanField(default=True)
    is_staff    = models.BooleanField(default=False)

    objects  = UserManager()
    USERNAME_FIELD  = 'email'
    REQUIRED_FIELDS = []

    class Meta:
        verbose_name = 'User'

    def __str__(self):
        return self.email


# ─── Investment Preferences (saved from Onboarding slider) ───────────────────

class InvestmentPreference(models.Model):
    STYLE_CHOICES = [
        ('growth',   'Growth'),
        ('income',   'Income'),
        ('balanced', 'Balanced'),
    ]
    RISK_CHOICES = [
        ('low',    'Low'),
        ('medium', 'Medium'),
        ('high',   'High'),
    ]
    GOAL_CHOICES = [
        ('wealth',         'Wealth Building'),
        ('passive_income', 'Passive Income'),
        ('retirement',     'Retirement'),
    ]

    user           = models.OneToOneField(User, on_delete=models.CASCADE, related_name='preference')
    investing_style = models.CharField(max_length=20, choices=STYLE_CHOICES)
    risk_level      = models.CharField(max_length=20, choices=RISK_CHOICES)
    investing_goal  = models.CharField(max_length=30, choices=GOAL_CHOICES)
    created_at      = models.DateTimeField(auto_now_add=True)
    updated_at      = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.user.email} — {self.investing_style}'


# ─── Quiz Answers (saved per question from InvestingQuiz screen) ──────────────

class QuizAnswer(models.Model):
    user            = models.ForeignKey(User, on_delete=models.CASCADE, related_name='quiz_answers')
    question_id     = models.CharField(max_length=60)
    selected_answer = models.CharField(max_length=60)
    answered_at     = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'question_id')
        ordering = ['answered_at']

    def __str__(self):
        return f'{self.user.email} — {self.question_id}: {self.selected_answer}'


# ─── Cards (credit/debit cards shown on Home screen) ─────────────────────────

class Card(models.Model):
    CARD_TYPES = [('visa', 'Visa'), ('mastercard', 'Mastercard'), ('amex', 'Amex')]

    user      = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cards')
    label     = models.CharField(max_length=60, default='My Card')
    card_type = models.CharField(max_length=20, choices=CARD_TYPES, default='visa')
    last4     = models.CharField(max_length=4)
    expiry    = models.CharField(max_length=7)          # MM/YY
    balance   = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f'{self.user.email} — {self.label} •••• {self.last4}'


# ─── Payments ─────────────────────────────────────────────────────────────────

class Payment(models.Model):
    STATUS_CHOICES = [('pending', 'Pending'), ('completed', 'Completed'), ('failed', 'Failed')]

    user        = models.ForeignKey(User, on_delete=models.CASCADE, related_name='payments')
    card        = models.ForeignKey(Card, on_delete=models.SET_NULL, null=True, blank=True)
    label       = models.CharField(max_length=100)
    amount      = models.DecimalField(max_digits=12, decimal_places=2)
    status      = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    highlighted = models.BooleanField(default=False)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.email} — {self.label} ${self.amount}'


# ─── Transactions ─────────────────────────────────────────────────────────────

class Transaction(models.Model):
    TYPE_CHOICES = [
        ('purchase',  'Purchase'),
        ('dividend',  'Dividend'),
        ('payment',   'Payment'),
        ('deposit',   'Deposit'),
        ('withdrawal','Withdrawal'),
    ]

    user       = models.ForeignKey(User, on_delete=models.CASCADE, related_name='transactions')
    card       = models.ForeignKey(Card, on_delete=models.SET_NULL, null=True, blank=True)
    label      = models.CharField(max_length=120)
    subtitle   = models.CharField(max_length=120, blank=True)
    icon       = models.CharField(max_length=10, blank=True)
    amount     = models.DecimalField(max_digits=12, decimal_places=2)  # negative = debit
    txn_type   = models.CharField(max_length=20, choices=TYPE_CHOICES, default='purchase')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.user.email} — {self.label} {self.amount}'

    @property
    def display_amount(self):
        prefix = '+' if self.amount > 0 else ''
        return f'{prefix}${abs(self.amount):,.2f}'


# ─── Watchlist ────────────────────────────────────────────────────────────────

class WatchlistItem(models.Model):
    ACTION_CHOICES = [
        ('watch',         'Watching'),
        ('buy_confirmed', 'Buy Confirmed'),
    ]

    user       = models.ForeignKey(User, on_delete=models.CASCADE, related_name='watchlist')
    symbol     = models.CharField(max_length=10)
    name       = models.CharField(max_length=100)
    price      = models.DecimalField(max_digits=12, decimal_places=2)
    action     = models.CharField(max_length=20, choices=ACTION_CHOICES, default='watch')
    added_at   = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'symbol')
        ordering = ['-added_at']

    def __str__(self):
        return f'{self.user.email} — {self.symbol}'


# ─── Stock (cached data from external API or manual entry) ───────────────────

class Stock(models.Model):
    symbol      = models.CharField(max_length=10, unique=True)
    name        = models.CharField(max_length=100)
    price       = models.DecimalField(max_digits=12, decimal_places=2)
    change      = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    change_pct  = models.DecimalField(max_digits=8, decimal_places=4, default=0)
    pe_ratio    = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    gain_5y     = models.CharField(max_length=20, blank=True)
    description = models.TextField(blank=True)
    updated_at  = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.symbol} — ${self.price}'


# ─── Analyst Ratings ─────────────────────────────────────────────────────────

class AnalystRating(models.Model):
    LABEL_CHOICES = [
        ('BUY',         'Buy'),
        ('STRONG BUY',  'Strong Buy'),
        ('HOLD',        'Hold'),
        ('SELL',        'Sell'),
        ('STRONG SELL', 'Strong Sell'),
    ]

    stock        = models.ForeignKey(Stock, on_delete=models.CASCADE, related_name='ratings')
    label        = models.CharField(max_length=20, choices=LABEL_CHOICES)
    percentage   = models.IntegerField()
    analyst_count = models.IntegerField()
    price_target = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    updated_at   = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-percentage']

    def __str__(self):
        return f'{self.stock.symbol} — {self.label} {self.percentage}%'