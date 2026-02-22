# SmartInvest — Full Stack App

React Native (Expo) frontend + Django REST Framework backend.

## 🐍 Backend Setup (Django)

### 1. Create virtual environment
```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# Mac/Linux
source venv/bin/activate
```

### 2. Install dependencies
```bash
pip install -r requirements.txt
```

### 3. Run migrations
```bash
python manage.py makemigrations
python manage.py migrate
```

### 4. Create a superuser (for /admin panel)
```bash
python manage.py createsuperuser
```

### 5. Start the server
```bash
python manage.py runserver 0.0.0.0:8000
```

The API is now live at **http://localhost:8000/api/**

---

## 📱 Frontend Setup (React Native)

### 1. Install dependencies
```bash
cd frontend
npm install --legacy-peer-deps
```

### 2. Set your backend URL
Open `src/api/client.js` and update `BASE_URL`:

```js
// Android emulator → Django on same machine:
const BASE_URL = 'http://10.0.2.2:8000/api';

// iOS simulator → Django on same machine:
const BASE_URL = 'http://127.0.0.1:8000/api';

// Physical device → your machine's local IP:
const BASE_URL = 'http://192.168.1.10:8000/api';
```

### 3. Start Expo
```bash
npx expo start
```

---

## 🔌 API Reference

All endpoints (except `/auth/register/` and `/auth/login/`) require:
```
Authorization: Bearer <access_token>
```

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register/` | Create account → returns JWT |
| POST | `/api/auth/login/` | Login → returns JWT |
| POST | `/api/auth/logout/` | Blacklist refresh token |
| GET  | `/api/auth/me/` | Current user |
| PATCH | `/api/auth/me/` | Update name/avatar |
| POST | `/api/auth/token/refresh/` | Get new access token |

### Preferences (Onboarding)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/preferences/` | Get saved investing style |
| POST | `/api/preferences/` | Save/update style (upsert) |

**POST body:**
```json
{
  "investing_style": "growth",
  "risk_level": "high",
  "investing_goal": "wealth"
}
```

### Quiz
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/quiz/answers/` | All quiz answers |
| POST | `/api/quiz/answers/` | Save single answer (upsert) |
| POST | `/api/quiz/submit/` | Bulk-save all answers at once |

**POST /quiz/answers/ body:**
```json
{ "question_id": "starting_amount", "selected_answer": "a1" }
```

**POST /quiz/submit/ body:**
```json
{ "answers": { "starting_amount": "a1", "experience": "b1", "time_horizon": "c2" } }
```

### Cards
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/cards/` | List all cards |
| POST | `/api/cards/` | Add a card |
| GET  | `/api/cards/<id>/` | Card detail |
| PATCH | `/api/cards/<id>/` | Update card |
| DELETE | `/api/cards/<id>/` | Delete card |

### Payments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/payments/` | List payments |
| POST | `/api/payments/` | Create payment |

### Transactions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/transactions/` | List all transactions |
| POST | `/api/transactions/` | Add transaction |

### Watchlist
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/watchlist/` | Get watchlist |
| POST | `/api/watchlist/` | Add stock (upsert by symbol) |
| GET  | `/api/watchlist/<symbol>/` | Get item |
| DELETE | `/api/watchlist/<symbol>/` | Remove from watchlist |

**POST body:**
```json
{ "symbol": "AAPL", "name": "Apple Inc", "price": 176.02, "action": "buy_confirmed" }
```

### Stocks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stocks/<symbol>/` | Stock info |
| GET | `/api/stocks/<symbol>/chart/?period=1D` | Chart data points |
| GET | `/api/stocks/<symbol>/ratings/` | Analyst ratings |

**Period options:** `1D` `1W` `1M` `3M` `1Y` `5Y`

**Chart response:**
```json
{
  "symbol": "AAPL",
  "period": "1D",
  "points": [0.12, 0.45, 0.67, ...],
  "raw": [145.2, 148.8, 151.3, ...],
  "min": 144.0,
  "max": 177.2
}
```

---

## 🗺️ Data Flow

```
User opens app
     ↓
OnboardingScreen → POST /api/preferences/  (investing style)
     ↓
HomeScreen       → GET  /api/cards/        (card balance)
                 → GET  /api/payments/     (payment rows)
                 → GET  /api/transactions/ (recent activity)
     ↓
InvestingQuiz    → POST /api/quiz/answers/ (per question tap)
                 → POST /api/quiz/submit/  (on completion)
     ↓
StockDetail      → GET  /api/stocks/AAPL/
                 → GET  /api/stocks/AAPL/chart/?period=1D
     ↓
AnalystRatings   → GET  /api/stocks/AAPL/ratings/
                 → POST /api/watchlist/     (Buy/Add button)
     ↓
QRCode           → GET  /api/profile/       (name, email)
```

---

## 🔐 Environment Variables (.env in backend/)

```env
SECRET_KEY=your-super-secret-key
DEBUG=True
ALLOWED_HOSTS=*

# Optional PostgreSQL
DB_NAME=smartinvest
DB_USER=postgres
DB_PASSWORD=yourpassword
DB_HOST=localhost
DB_PORT=5432

# Production CORS
CORS_ORIGINS=https://yourapp.com
```

---
