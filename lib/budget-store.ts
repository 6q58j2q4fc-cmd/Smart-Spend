import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { CategoryId, Budget, CATEGORIES, formatCurrency, generateId } from './types';
import { getCategoryTotals } from './expense-store';

const STORAGE_KEY = '@smartspend_budgets';
const ALERTS_KEY = '@smartspend_budget_alerts';

export interface BudgetWithProgress extends Budget {
  spent: number;
  remaining: number;
  percentage: number;
  status: 'safe' | 'warning' | 'exceeded';
}

export interface BudgetAlert {
  id: string;
  budgetId: string;
  category: CategoryId | 'total';
  type: 'warning' | 'exceeded';
  amount: number;
  spent: number;
  timestamp: string;
  dismissed: boolean;
}

// Configure notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Request notification permissions
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  return finalStatus === 'granted';
}

// Get all budgets
export async function getBudgets(): Promise<Budget[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading budgets:', error);
    return [];
  }
}

// Save a new budget
export async function saveBudget(budget: Omit<Budget, 'id'>): Promise<Budget> {
  const budgets = await getBudgets();
  
  // Remove existing budget for this category if exists
  const filtered = budgets.filter(b => b.category !== budget.category);
  
  const newBudget: Budget = {
    ...budget,
    id: generateId(),
  };
  
  filtered.push(newBudget);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return newBudget;
}

// Delete a budget
export async function deleteBudget(id: string): Promise<boolean> {
  const budgets = await getBudgets();
  const filtered = budgets.filter(b => b.id !== id);
  
  if (filtered.length === budgets.length) return false;
  
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return true;
}

// Get budgets with current spending progress
export async function getBudgetsWithProgress(): Promise<BudgetWithProgress[]> {
  const budgets = await getBudgets();
  const categoryTotals = await getCategoryTotals();
  const totalSpent = Object.values(categoryTotals).reduce((sum, val) => sum + val, 0);
  
  return budgets.map(budget => {
    const spent = budget.category === 'total' 
      ? totalSpent 
      : categoryTotals[budget.category] || 0;
    
    const remaining = Math.max(0, budget.amount - spent);
    const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;
    
    let status: 'safe' | 'warning' | 'exceeded' = 'safe';
    if (percentage >= 100) {
      status = 'exceeded';
    } else if (percentage >= 80) {
      status = 'warning';
    }
    
    return {
      ...budget,
      spent,
      remaining,
      percentage,
      status,
    };
  });
}

// Get stored alerts
export async function getBudgetAlerts(): Promise<BudgetAlert[]> {
  try {
    const data = await AsyncStorage.getItem(ALERTS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading budget alerts:', error);
    return [];
  }
}

// Save alert
async function saveAlert(alert: BudgetAlert): Promise<void> {
  const alerts = await getBudgetAlerts();
  alerts.unshift(alert);
  // Keep only last 50 alerts
  const trimmed = alerts.slice(0, 50);
  await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(trimmed));
}

// Dismiss alert
export async function dismissAlert(id: string): Promise<void> {
  const alerts = await getBudgetAlerts();
  const updated = alerts.map(a => a.id === id ? { ...a, dismissed: true } : a);
  await AsyncStorage.setItem(ALERTS_KEY, JSON.stringify(updated));
}

// Check budgets and send notifications if needed
export async function checkBudgetsAndNotify(): Promise<BudgetAlert[]> {
  const budgetsWithProgress = await getBudgetsWithProgress();
  const existingAlerts = await getBudgetAlerts();
  const newAlerts: BudgetAlert[] = [];
  
  const today = new Date().toISOString().split('T')[0];
  
  for (const budget of budgetsWithProgress) {
    // Check if we already sent an alert for this budget today
    const hasWarningToday = existingAlerts.some(
      a => a.budgetId === budget.id && 
           a.type === 'warning' && 
           a.timestamp.startsWith(today)
    );
    
    const hasExceededToday = existingAlerts.some(
      a => a.budgetId === budget.id && 
           a.type === 'exceeded' && 
           a.timestamp.startsWith(today)
    );
    
    const categoryName = budget.category === 'total' 
      ? 'Total' 
      : CATEGORIES.find(c => c.id === budget.category)?.name || budget.category;
    
    // Send warning at 80%
    if (budget.percentage >= 80 && budget.percentage < 100 && !hasWarningToday) {
      const alert: BudgetAlert = {
        id: generateId(),
        budgetId: budget.id,
        category: budget.category,
        type: 'warning',
        amount: budget.amount,
        spent: budget.spent,
        timestamp: new Date().toISOString(),
        dismissed: false,
      };
      
      await saveAlert(alert);
      newAlerts.push(alert);
      
      // Send push notification
      if (Platform.OS !== 'web') {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '⚠️ Budget Warning',
            body: `You've spent ${budget.percentage.toFixed(0)}% of your ${categoryName} budget (${formatCurrency(budget.spent)} of ${formatCurrency(budget.amount)})`,
            data: { type: 'budget_warning', budgetId: budget.id },
          },
          trigger: null, // Send immediately
        });
      }
    }
    
    // Send exceeded alert at 100%
    if (budget.percentage >= 100 && !hasExceededToday) {
      const alert: BudgetAlert = {
        id: generateId(),
        budgetId: budget.id,
        category: budget.category,
        type: 'exceeded',
        amount: budget.amount,
        spent: budget.spent,
        timestamp: new Date().toISOString(),
        dismissed: false,
      };
      
      await saveAlert(alert);
      newAlerts.push(alert);
      
      // Send push notification
      if (Platform.OS !== 'web') {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '🚨 Budget Exceeded',
            body: `You've exceeded your ${categoryName} budget! Spent ${formatCurrency(budget.spent)} of ${formatCurrency(budget.amount)}`,
            data: { type: 'budget_exceeded', budgetId: budget.id },
          },
          trigger: null,
        });
      }
    }
  }
  
  return newAlerts;
}

// Get active (non-dismissed) alerts
export async function getActiveAlerts(): Promise<BudgetAlert[]> {
  const alerts = await getBudgetAlerts();
  return alerts.filter(a => !a.dismissed);
}
