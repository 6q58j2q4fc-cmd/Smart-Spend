// SmartSpend Tracker - Shared Types

export type CategoryId = 
  | 'food'
  | 'transportation'
  | 'shopping'
  | 'entertainment'
  | 'bills'
  | 'health'
  | 'travel'
  | 'other';

export interface Category {
  id: CategoryId;
  name: string;
  icon: string;
  color: string;
}

export interface Expense {
  id: string;
  amount: number;
  category: CategoryId;
  vendor: string;
  date: string; // ISO date string
  notes?: string;
  receiptUri?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  category: CategoryId | 'total';
  amount: number;
  period: 'weekly' | 'monthly';
}

export interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: string;
  expense?: Expense; // If message resulted in an expense being logged
}

export interface UserSettings {
  currency: string;
  currencySymbol: string;
  theme: 'light' | 'dark' | 'system';
  hasCompletedOnboarding: boolean;
  notificationsEnabled: boolean;
}

export interface AppState {
  expenses: Expense[];
  budgets: Budget[];
  chatHistory: ChatMessage[];
  settings: UserSettings;
}

// Category definitions with icons and colors
export const CATEGORIES: Category[] = [
  { id: 'food', name: 'Food & Dining', icon: 'fork.knife', color: '#F97316' },
  { id: 'transportation', name: 'Transportation', icon: 'car.fill', color: '#8B5CF6' },
  { id: 'shopping', name: 'Shopping', icon: 'cart.fill', color: '#EC4899' },
  { id: 'entertainment', name: 'Entertainment', icon: 'film.fill', color: '#14B8A6' },
  { id: 'bills', name: 'Bills & Utilities', icon: 'creditcard.fill', color: '#64748B' },
  { id: 'health', name: 'Health', icon: 'heart.fill', color: '#22C55E' },
  { id: 'travel', name: 'Travel', icon: 'airplane', color: '#0EA5E9' },
  { id: 'other', name: 'Other', icon: 'tag.fill', color: '#A1A1AA' },
];

export const DEFAULT_SETTINGS: UserSettings = {
  currency: 'USD',
  currencySymbol: '$',
  theme: 'system',
  hasCompletedOnboarding: false,
  notificationsEnabled: true,
};

// Helper to get category by ID
export function getCategoryById(id: CategoryId): Category {
  return CATEGORIES.find(c => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
}

// Helper to format currency
export function formatCurrency(amount: number, symbol: string = '$'): string {
  return `${symbol}${amount.toFixed(2)}`;
}

// Helper to generate unique ID
export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
