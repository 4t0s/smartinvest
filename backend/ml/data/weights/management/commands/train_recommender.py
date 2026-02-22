"""
Django management command: train_recommender
Usage: python manage.py train_recommender [--fetch] [--epochs N]
"""

from django.core.management.base import BaseCommand
import os
import sys

# Add backend root to path so ml package is importable
BASE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.abspath(__file__)
))))
if BASE not in sys.path:
    sys.path.insert(0, BASE)


class Command(BaseCommand):
    help = "Fetch stock data and train the PyTorch recommendation model"

    def add_arguments(self, parser):
        parser.add_argument("--fetch",  action="store_true",
                            help="Re-fetch stock data from Yahoo Finance before training")
        parser.add_argument("--epochs", type=int, default=80,
                            help="Number of training epochs (default: 80)")
        parser.add_argument("--top",    type=int, default=5,
                            help="Quick-test top-N after training")

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS("\n🤖 SmartInvest Recommender — Training Pipeline\n"))

        # Optional: re-fetch
        if options["fetch"]:
            self.stdout.write("📡 Fetching stock data from Yahoo Finance...")
            from ml.fetch_stocks import fetch_stock_data, TICKERS
            fetch_stock_data(TICKERS)
            self.stdout.write(self.style.SUCCESS("✅ Stock data fetched\n"))

        # Import here so Django is already set up
        import ml.train as trainer
        trainer.EPOCHS = options["epochs"]
        trainer.train()

        # Quick inference test
        self.stdout.write("\n🧪 Running inference test...")
        try:
            from ml.recommend import get_recommendations
            recs = get_recommendations(
                investing_style="growth",
                risk_level="high",
                investing_goal="wealth",
                quiz_answers={"starting_amount": "a1", "experience": "b2", "time_horizon": "c3"},
                top_k=options["top"],
            )
            self.stdout.write(f"\nTop {len(recs)} Growth recommendations:")
            for i, r in enumerate(recs, 1):
                self.stdout.write(
                    f"  {i}. {r['symbol']:5s} {r['name'][:28]:28s}  "
                    f"score={r['recommendation_score']:.3f}  "
                    f"→ {r['match_reason']}"
                )
        except Exception as e:
            self.stdout.write(self.style.WARNING(f"Inference test skipped: {e}"))

        self.stdout.write(self.style.SUCCESS("\n Done! Model is ready to serve recommendations.\n"))