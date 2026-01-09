import AsyncStorage from '@react-native-async-storage/async-storage';
import { Expense, CategoryId, generateId, formatCurrency } from './types';
import { getExpenses } from './expense-store';

const STORAGE_KEY = '@smartspend_subscriptions';

export interface DetectedSubscription {
  id: string;
  vendor: string;
  amount: number;
  frequency: 'weekly' | 'monthly' | 'yearly';
  category: CategoryId;
  lastCharge: string;
  nextExpected: string;
  confidence: number; // 0-100
  occurrences: number;
  totalSpent: number;
  isActive: boolean;
  dismissed: boolean;
}

export interface SubscriptionInsight {
  type: 'savings' | 'duplicate' | 'unused' | 'price_increase';
  title: string;
  description: string;
  subscription: DetectedSubscription;
  potentialSavings?: number;
}

// Known subscription services for better detection
const KNOWN_SUBSCRIPTIONS: Record<string, { category: CategoryId; frequency: 'monthly' | 'yearly' }> = {
  'netflix': { category: 'entertainment', frequency: 'monthly' },
  'spotify': { category: 'entertainment', frequency: 'monthly' },
  'hulu': { category: 'entertainment', frequency: 'monthly' },
  'disney+': { category: 'entertainment', frequency: 'monthly' },
  'disney plus': { category: 'entertainment', frequency: 'monthly' },
  'hbo max': { category: 'entertainment', frequency: 'monthly' },
  'amazon prime': { category: 'shopping', frequency: 'yearly' },
  'apple music': { category: 'entertainment', frequency: 'monthly' },
  'youtube premium': { category: 'entertainment', frequency: 'monthly' },
  'gym': { category: 'health', frequency: 'monthly' },
  'planet fitness': { category: 'health', frequency: 'monthly' },
  'la fitness': { category: 'health', frequency: 'monthly' },
  'equinox': { category: 'health', frequency: 'monthly' },
  'peloton': { category: 'health', frequency: 'monthly' },
  'dropbox': { category: 'other', frequency: 'monthly' },
  'icloud': { category: 'other', frequency: 'monthly' },
  'google one': { category: 'other', frequency: 'monthly' },
  'microsoft 365': { category: 'other', frequency: 'yearly' },
  'adobe': { category: 'other', frequency: 'monthly' },
  'notion': { category: 'other', frequency: 'monthly' },
  'slack': { category: 'other', frequency: 'monthly' },
  'zoom': { category: 'other', frequency: 'monthly' },
  'audible': { category: 'entertainment', frequency: 'monthly' },
  'kindle unlimited': { category: 'entertainment', frequency: 'monthly' },
  'nytimes': { category: 'entertainment', frequency: 'monthly' },
  'new york times': { category: 'entertainment', frequency: 'monthly' },
  'wsj': { category: 'entertainment', frequency: 'monthly' },
  'wall street journal': { category: 'entertainment', frequency: 'monthly' },
  'headspace': { category: 'health', frequency: 'monthly' },
  'calm': { category: 'health', frequency: 'yearly' },
};

// Detect recurring patterns in expenses
export async function detectSubscriptions(): Promise<DetectedSubscription[]> {
  const expenses = await getExpenses();
  const savedSubscriptions = await getSavedSubscriptions();
  
  // Group expenses by vendor (normalized)
  const vendorGroups = new Map<string, Expense[]>();
  
  for (const expense of expenses) {
    const normalizedVendor = expense.vendor.toLowerCase().trim();
    if (!vendorGroups.has(normalizedVendor)) {
      vendorGroups.set(normalizedVendor, []);
    }
    vendorGroups.get(normalizedVendor)!.push(expense);
  }
  
  const detected: DetectedSubscription[] = [];
  
  for (const [vendor, vendorExpenses] of vendorGroups) {
    // Need at least 2 occurrences to detect a pattern
    if (vendorExpenses.length < 2) continue;
    
    // Sort by date
    const sorted = vendorExpenses.sort((a, b) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    
    // Check for recurring pattern
    const pattern = analyzePattern(sorted);
    
    if (pattern) {
      const lastExpense = sorted[sorted.length - 1];
      const totalSpent = sorted.reduce((sum, e) => sum + e.amount, 0);
      
      // Check if this is a known subscription
      const knownSub = Object.entries(KNOWN_SUBSCRIPTIONS).find(([name]) => 
        vendor.includes(name)
      );
      
      // Check if already saved/dismissed
      const existing = savedSubscriptions.find(s => 
        s.vendor.toLowerCase() === vendor
      );
      
      const subscription: DetectedSubscription = {
        id: existing?.id || generateId(),
        vendor: lastExpense.vendor,
        amount: pattern.averageAmount,
        frequency: pattern.frequency,
        category: knownSub?.[1].category || lastExpense.category,
        lastCharge: lastExpense.date,
        nextExpected: calculateNextExpected(lastExpense.date, pattern.frequency),
        confidence: pattern.confidence,
        occurrences: sorted.length,
        totalSpent,
        isActive: isSubscriptionActive(lastExpense.date, pattern.frequency),
        dismissed: existing?.dismissed || false,
      };
      
      detected.push(subscription);
    }
  }
  
  // Save detected subscriptions
  await saveSubscriptions(detected);
  
  return detected.filter(s => !s.dismissed);
}

interface PatternResult {
  frequency: 'weekly' | 'monthly' | 'yearly';
  averageAmount: number;
  confidence: number;
}

function analyzePattern(expenses: Expense[]): PatternResult | null {
  if (expenses.length < 2) return null;
  
  // Calculate intervals between expenses
  const intervals: number[] = [];
  for (let i = 1; i < expenses.length; i++) {
    const days = Math.abs(
      (new Date(expenses[i].date).getTime() - new Date(expenses[i - 1].date).getTime()) 
      / (1000 * 60 * 60 * 24)
    );
    intervals.push(days);
  }
  
  const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const amounts = expenses.map(e => e.amount);
  const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
  
  // Check amount consistency (within 20% of average)
  const amountVariance = amounts.every(a => Math.abs(a - avgAmount) / avgAmount < 0.2);
  
  // Determine frequency based on average interval
  let frequency: 'weekly' | 'monthly' | 'yearly';
  let expectedInterval: number;
  
  if (avgInterval >= 5 && avgInterval <= 9) {
    frequency = 'weekly';
    expectedInterval = 7;
  } else if (avgInterval >= 25 && avgInterval <= 35) {
    frequency = 'monthly';
    expectedInterval = 30;
  } else if (avgInterval >= 350 && avgInterval <= 380) {
    frequency = 'yearly';
    expectedInterval = 365;
  } else {
    return null; // No clear pattern
  }
  
  // Calculate confidence based on interval consistency and amount consistency
  const intervalVariance = intervals.reduce((sum, i) => 
    sum + Math.abs(i - expectedInterval), 0
  ) / intervals.length;
  
  const intervalScore = Math.max(0, 100 - (intervalVariance / expectedInterval) * 100);
  const amountScore = amountVariance ? 100 : 50;
  const occurrenceScore = Math.min(100, expenses.length * 20);
  
  const confidence = Math.round((intervalScore * 0.5 + amountScore * 0.3 + occurrenceScore * 0.2));
  
  if (confidence < 50) return null;
  
  return {
    frequency,
    averageAmount: Math.round(avgAmount * 100) / 100,
    confidence,
  };
}

function calculateNextExpected(lastDate: string, frequency: 'weekly' | 'monthly' | 'yearly'): string {
  const date = new Date(lastDate);
  
  switch (frequency) {
    case 'weekly':
      date.setDate(date.getDate() + 7);
      break;
    case 'monthly':
      date.setMonth(date.getMonth() + 1);
      break;
    case 'yearly':
      date.setFullYear(date.getFullYear() + 1);
      break;
  }
  
  return date.toISOString().split('T')[0];
}

function isSubscriptionActive(lastDate: string, frequency: 'weekly' | 'monthly' | 'yearly'): boolean {
  const last = new Date(lastDate);
  const now = new Date();
  const daysSince = (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24);
  
  switch (frequency) {
    case 'weekly':
      return daysSince <= 14; // Allow 2 weeks grace
    case 'monthly':
      return daysSince <= 45; // Allow 1.5 months grace
    case 'yearly':
      return daysSince <= 400; // Allow some grace for yearly
  }
}

// Generate insights and savings recommendations
export async function generateInsights(): Promise<SubscriptionInsight[]> {
  const subscriptions = await detectSubscriptions();
  const insights: SubscriptionInsight[] = [];
  
  // Calculate monthly cost for each subscription
  const monthlyCosts = subscriptions.map(sub => ({
    sub,
    monthlyCost: sub.frequency === 'weekly' ? sub.amount * 4.33 :
                 sub.frequency === 'yearly' ? sub.amount / 12 :
                 sub.amount,
  }));
  
  // Sort by monthly cost
  monthlyCosts.sort((a, b) => b.monthlyCost - a.monthlyCost);
  
  // Insight: High-cost subscriptions
  for (const { sub, monthlyCost } of monthlyCosts) {
    if (monthlyCost > 30) {
      insights.push({
        type: 'savings',
        title: 'High-Cost Subscription',
        description: `${sub.vendor} costs ${formatCurrency(monthlyCost)}/month. Consider if you're getting full value from this service.`,
        subscription: sub,
        potentialSavings: monthlyCost * 12,
      });
    }
  }
  
  // Insight: Potentially unused subscriptions (not charged recently)
  for (const sub of subscriptions) {
    if (!sub.isActive) {
      const monthlyCost = sub.frequency === 'weekly' ? sub.amount * 4.33 :
                         sub.frequency === 'yearly' ? sub.amount / 12 :
                         sub.amount;
      insights.push({
        type: 'unused',
        title: 'Potentially Unused',
        description: `No recent charges from ${sub.vendor}. If you've cancelled, great! If not, verify your subscription status.`,
        subscription: sub,
        potentialSavings: monthlyCost * 12,
      });
    }
  }
  
  // Insight: Duplicate streaming services
  const streamingServices = subscriptions.filter(s => 
    s.category === 'entertainment' && 
    ['netflix', 'hulu', 'disney', 'hbo', 'amazon prime video', 'apple tv', 'peacock', 'paramount']
      .some(name => s.vendor.toLowerCase().includes(name))
  );
  
  if (streamingServices.length > 2) {
    const totalMonthly = streamingServices.reduce((sum, s) => {
      const monthly = s.frequency === 'yearly' ? s.amount / 12 : s.amount;
      return sum + monthly;
    }, 0);
    
    insights.push({
      type: 'duplicate',
      title: 'Multiple Streaming Services',
      description: `You have ${streamingServices.length} streaming subscriptions totaling ${formatCurrency(totalMonthly)}/month. Consider rotating services instead of keeping all active.`,
      subscription: streamingServices[0],
      potentialSavings: totalMonthly * 6, // Assume could save half
    });
  }
  
  return insights;
}

// Storage functions
async function getSavedSubscriptions(): Promise<DetectedSubscription[]> {
  try {
    const data = await AsyncStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading subscriptions:', error);
    return [];
  }
}

async function saveSubscriptions(subscriptions: DetectedSubscription[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(subscriptions));
}

export async function dismissSubscription(id: string): Promise<void> {
  const subscriptions = await getSavedSubscriptions();
  const updated = subscriptions.map(s => 
    s.id === id ? { ...s, dismissed: true } : s
  );
  await saveSubscriptions(updated);
}

export async function getMonthlySubscriptionTotal(): Promise<number> {
  const subscriptions = await detectSubscriptions();
  
  return subscriptions
    .filter(s => s.isActive)
    .reduce((total, sub) => {
      const monthly = sub.frequency === 'weekly' ? sub.amount * 4.33 :
                     sub.frequency === 'yearly' ? sub.amount / 12 :
                     sub.amount;
      return total + monthly;
    }, 0);
}
