import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Change this to your machine's local IP when testing on a device ──────────
// For Android emulator use: 10.0.2.2
// For iOS simulator use: 127.0.0.1
// For physical device use: your machine's local IP e.g. 192.168.1.10
const BASE_URL = 'http://10.0.2.2:8000/api';

const TOKEN_KEY = '@smartinvest_token';
const REFRESH_KEY = '@smartinvest_refresh';

// ── Token helpers ─────────────────────────────────────────────────────────────
export const saveTokens = async (access, refresh) => {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, access],
    [REFRESH_KEY, refresh],
  ]);
};

export const getToken = async () => AsyncStorage.getItem(TOKEN_KEY);
export const getRefresh = async () => AsyncStorage.getItem(REFRESH_KEY);

export const clearTokens = async () => {
  await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_KEY]);
};

// ── Core fetch wrapper ────────────────────────────────────────────────────────
async function apiFetch(path, options = {}, retry = true) {
  const token = await getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

    // Token expired — try refresh once
    if (res.status === 401 && retry) {
      const refreshed = await refreshAccessToken();
      if (refreshed) return apiFetch(path, options, false);
    }

    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    console.error('[API]', path, err.message);
    return { ok: false, status: 0, data: { error: 'Network error' } };
  }
}

async function refreshAccessToken() {
  const refresh = await getRefresh();
  if (!refresh) return false;
  const res = await fetch(`${BASE_URL}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  if (res.ok) {
    const { access } = await res.json();
    await AsyncStorage.setItem(TOKEN_KEY, access);
    return true;
  }
  await clearTokens();
  return false;
}

// ── Auth ───────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (email, password, name) =>
    apiFetch('/auth/register/', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),

  login: async (email, password) => {
    const res = await apiFetch('/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) await saveTokens(res.data.access, res.data.refresh);
    return res;
  },

  logout: async () => {
    await apiFetch('/auth/logout/', { method: 'POST' });
    await clearTokens();
  },

  me: () => apiFetch('/auth/me/'),
};

// ── User Profile ───────────────────────────────────────────────────────────────
export const profileAPI = {
  get: () => apiFetch('/profile/'),
  update: (data) =>
    apiFetch('/profile/', { method: 'PATCH', body: JSON.stringify(data) }),
};

// ── Investment Preferences (Onboarding) ───────────────────────────────────────
export const preferencesAPI = {
  save: (data) =>
    apiFetch('/preferences/', { method: 'POST', body: JSON.stringify(data) }),
  get: () => apiFetch('/preferences/'),
};

// ── Quiz ───────────────────────────────────────────────────────────────────────
export const quizAPI = {
  saveAnswer: (questionId, selectedAnswer) =>
    apiFetch('/quiz/answers/', {
      method: 'POST',
      body: JSON.stringify({ question_id: questionId, selected_answer: selectedAnswer }),
    }),
  getAnswers: () => apiFetch('/quiz/answers/'),
  submitAll: (answers) =>
    apiFetch('/quiz/submit/', { method: 'POST', body: JSON.stringify({ answers }) }),
};

// ── Watchlist ──────────────────────────────────────────────────────────────────
export const watchlistAPI = {
  get: () => apiFetch('/watchlist/'),
  add: (stock) =>
    apiFetch('/watchlist/', { method: 'POST', body: JSON.stringify(stock) }),
  remove: (symbol) =>
    apiFetch(`/watchlist/${symbol}/`, { method: 'DELETE' }),
};

// ── Cards ──────────────────────────────────────────────────────────────────────
export const cardsAPI = {
  get: () => apiFetch('/cards/'),
  getById: (id) => apiFetch(`/cards/${id}/`),
};

// ── Payments ───────────────────────────────────────────────────────────────────
export const paymentsAPI = {
  get: () => apiFetch('/payments/'),
  create: (data) =>
    apiFetch('/payments/', { method: 'POST', body: JSON.stringify(data) }),
};

// ── Stocks ─────────────────────────────────────────────────────────────────────
export const stocksAPI = {
  getDetail: (symbol) => apiFetch(`/stocks/${symbol}/`),
  getChart: (symbol, period) => apiFetch(`/stocks/${symbol}/chart/?period=${period}`),
  getAnalystRatings: (symbol) => apiFetch(`/stocks/${symbol}/ratings/`),
};

// ── Transactions ───────────────────────────────────────────────────────────────
export const transactionsAPI = {
  get: () => apiFetch('/transactions/'),
};