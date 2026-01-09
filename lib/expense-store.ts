import AsyncStorage from '@react-native-async-storage/async-storage';
import { 
  Expense, 
  Budget, 
  ChatMessage, 
  UserSettings, 
  DEFAULT_SETTINGS,
  CategoryId,
  generateId 
} from './types';

const STORAGE_KEYS = {
  EXPENSES: '@smartspend_expenses',
  BUDGETS: '@smartspend_budgets',
  CHAT_HISTORY: '@smartspend_chat',
  SETTINGS: '@smartspend_settings',
};

// Expense operations
export async function getExpenses(): Promise<Expense[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.EXPENSES);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading expenses:', error);
    return [];
  }
}

export async function saveExpense(expense: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>): Promise<Expense> {
  const expenses = await getExpenses();
  const now = new Date().toISOString();
  const newExpense: Expense = {
    ...expense,
    id: generateId(),
    createdAt: now,
    updatedAt: now,
  };
  expenses.unshift(newExpense);
  await AsyncStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  return newExpense;
}

export async function updateExpense(id: string, updates: Partial<Expense>): Promise<Expense | null> {
  const expenses = await getExpenses();
  const index = expenses.findIndex(e => e.id === id);
  if (index === -1) return null;
  
  expenses[index] = {
    ...expenses[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  return expenses[index];
}

export async function deleteExpense(id: string): Promise<boolean> {
  const expenses = await getExpenses();
  const filtered = expenses.filter(e => e.id !== id);
  if (filtered.length === expenses.length) return false;
  
  await AsyncStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(filtered));
  return true;
}

// Budget operations
export async function getBudgets(): Promise<Budget[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.BUDGETS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading budgets:', error);
    return [];
  }
}

export async function saveBudget(budget: Omit<Budget, 'id'>): Promise<Budget> {
  const budgets = await getBudgets();
  const newBudget: Budget = {
    ...budget,
    id: generateId(),
  };
  budgets.push(newBudget);
  await AsyncStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
  return newBudget;
}

// Chat history operations
export async function getChatHistory(): Promise<ChatMessage[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.CHAT_HISTORY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading chat history:', error);
    return [];
  }
}

export async function saveChatMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): Promise<ChatMessage> {
  const history = await getChatHistory();
  const newMessage: ChatMessage = {
    ...message,
    id: generateId(),
    timestamp: new Date().toISOString(),
  };
  history.push(newMessage);
  // Keep only last 100 messages
  const trimmed = history.slice(-100);
  await AsyncStorage.setItem(STORAGE_KEYS.CHAT_HISTORY, JSON.stringify(trimmed));
  return newMessage;
}

export async function clearChatHistory(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.CHAT_HISTORY, JSON.stringify([]));
}

// Settings operations
export async function getSettings(): Promise<UserSettings> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
    return data ? { ...DEFAULT_SETTINGS, ...JSON.parse(data) } : DEFAULT_SETTINGS;
  } catch (error) {
    console.error('Error loading settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Partial<UserSettings>): Promise<UserSettings> {
  const current = await getSettings();
  const updated = { ...current, ...settings };
  await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
  return updated;
}

// Analytics helpers
export async function getMonthlyTotal(month?: number, year?: number): Promise<number> {
  const expenses = await getExpenses();
  const now = new Date();
  const targetMonth = month ?? now.getMonth();
  const targetYear = year ?? now.getFullYear();
  
  return expenses
    .filter(e => {
      const date = new Date(e.date);
      return date.getMonth() === targetMonth && date.getFullYear() === targetYear;
    })
    .reduce((sum, e) => sum + e.amount, 0);
}

export async function getCategoryTotals(month?: number, year?: number): Promise<Record<CategoryId, number>> {
  const expenses = await getExpenses();
  const now = new Date();
  const targetMonth = month ?? now.getMonth();
  const targetYear = year ?? now.getFullYear();
  
  const totals: Record<CategoryId, number> = {
    food: 0,
    transportation: 0,
    shopping: 0,
    entertainment: 0,
    bills: 0,
    health: 0,
    travel: 0,
    other: 0,
  };
  
  expenses
    .filter(e => {
      const date = new Date(e.date);
      return date.getMonth() === targetMonth && date.getFullYear() === targetYear;
    })
    .forEach(e => {
      totals[e.category] += e.amount;
    });
  
  return totals;
}

// Clear all data
export async function clearAllData(): Promise<void> {
  await AsyncStorage.multiRemove([
    STORAGE_KEYS.EXPENSES,
    STORAGE_KEYS.BUDGETS,
    STORAGE_KEYS.CHAT_HISTORY,
  ]);
}
