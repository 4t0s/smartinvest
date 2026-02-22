/**
 * SmartInvest - User Data Store
 * Handles all persistent user preferences and investment choices
 * for backend integration.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  USER_PROFILE: '@smartinvest_user_profile',
  INVESTMENT_PREFERENCES: '@smartinvest_investment_preferences',
  QUIZ_ANSWERS: '@smartinvest_quiz_answers',
  ONBOARDING_COMPLETE: '@smartinvest_onboarding_complete',
  SELECTED_CARDS: '@smartinvest_selected_cards',
  WATCHLIST: '@smartinvest_watchlist',
};

// ─── User Profile ────────────────────────────────────────────────────────────

export const saveUserProfile = async (profile) => {
  try {
    const data = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(data));
    return { success: true, data };
  } catch (error) {
    console.error('Error saving user profile:', error);
    return { success: false, error };
  }
};

export const getUserProfile = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error('Error getting user profile:', error);
    return null;
  }
};

// ─── Investment Preferences (from Onboarding Slider) ─────────────────────────

/**
 * Saves the user's chosen investing style from the onboarding slider.
 * @param {Object} preferences - { investingStyle, riskLevel, investingGoal }
 */
export const saveInvestmentPreferences = async (preferences) => {
  try {
    const data = {
      investingStyle: preferences.investingStyle || null,   // 'growth', 'income', 'balanced'
      riskLevel: preferences.riskLevel || null,             // 'low', 'medium', 'high'
      investingGoal: preferences.investingGoal || null,     // 'retirement', 'wealth', 'passive_income'
      selectedSlide: preferences.selectedSlide || 0,
      completedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(
      STORAGE_KEYS.INVESTMENT_PREFERENCES,
      JSON.stringify(data)
    );
    return { success: true, data };
  } catch (error) {
    console.error('Error saving investment preferences:', error);
    return { success: false, error };
  }
};

export const getInvestmentPreferences = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.INVESTMENT_PREFERENCES);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
};

// ─── Quiz Answers ─────────────────────────────────────────────────────────────

/**
 * Saves answers from the Investing Quiz screens.
 * @param {Object} quizData - { questionId, selectedAnswer, timestamp }
 */
export const saveQuizAnswer = async (quizData) => {
  try {
    const existing = await getQuizAnswers();
    const updated = {
      ...existing,
      [quizData.questionId]: {
        selectedAnswer: quizData.selectedAnswer,
        answeredAt: new Date().toISOString(),
      },
    };
    await AsyncStorage.setItem(
      STORAGE_KEYS.QUIZ_ANSWERS,
      JSON.stringify(updated)
    );
    return { success: true, data: updated };
  } catch (error) {
    console.error('Error saving quiz answer:', error);
    return { success: false, error };
  }
};

export const getQuizAnswers = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.QUIZ_ANSWERS);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    return {};
  }
};

// ─── Onboarding State ────────────────────────────────────────────────────────

export const markOnboardingComplete = async () => {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEYS.ONBOARDING_COMPLETE,
      JSON.stringify({ completedAt: new Date().toISOString() })
    );
    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
};

export const isOnboardingComplete = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETE);
    return raw !== null;
  } catch (error) {
    return false;
  }
};

// ─── Watchlist ────────────────────────────────────────────────────────────────

export const addToWatchlist = async (stock) => {
  try {
    const existing = await getWatchlist();
    const updated = [...existing.filter((s) => s.symbol !== stock.symbol), stock];
    await AsyncStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(updated));
    return { success: true, data: updated };
  } catch (error) {
    return { success: false, error };
  }
};

export const getWatchlist = async () => {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.WATCHLIST);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    return [];
  }
};

// ─── Clear All Data (for logout/reset) ───────────────────────────────────────

export const clearAllData = async () => {
  try {
    await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
    return { success: true };
  } catch (error) {
    return { success: false, error };
  }
};

// ─── Export all data as JSON (for backend sync) ───────────────────────────────

export const exportAllUserData = async () => {
  try {
    const [profile, preferences, quizAnswers, watchlist] = await Promise.all([
      getUserProfile(),
      getInvestmentPreferences(),
      getQuizAnswers(),
      getWatchlist(),
    ]);

    return {
      profile,
      preferences,
      quizAnswers,
      watchlist,
      exportedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.error('Error exporting user data:', error);
    return null;
  }
};
