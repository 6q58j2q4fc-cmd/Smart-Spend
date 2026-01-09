import { CategoryId, Expense, generateId } from './types';

interface ParsedExpense {
  amount: number;
  category: CategoryId;
  vendor: string;
  date: string;
  notes?: string;
}

// Keywords for category detection
const CATEGORY_KEYWORDS: Record<CategoryId, string[]> = {
  food: ['grocery', 'groceries', 'restaurant', 'food', 'lunch', 'dinner', 'breakfast', 'coffee', 'cafe', 'starbucks', 'mcdonalds', 'pizza', 'burger', 'sushi', 'walmart', 'costco', 'trader joe', 'whole foods', 'chipotle', 'subway', 'taco', 'bakery', 'snack', 'drink', 'bar', 'pub'],
  transportation: ['uber', 'lyft', 'taxi', 'gas', 'fuel', 'parking', 'metro', 'bus', 'train', 'transit', 'toll', 'car wash', 'oil change', 'mechanic', 'auto', 'vehicle'],
  shopping: ['amazon', 'target', 'shop', 'store', 'mall', 'clothes', 'clothing', 'shoes', 'electronics', 'best buy', 'apple', 'ikea', 'furniture', 'home depot', 'lowes'],
  entertainment: ['movie', 'cinema', 'netflix', 'spotify', 'hulu', 'disney', 'concert', 'game', 'gaming', 'theater', 'museum', 'zoo', 'park', 'subscription', 'streaming'],
  bills: ['electric', 'electricity', 'water', 'internet', 'phone', 'mobile', 'rent', 'mortgage', 'insurance', 'utility', 'utilities', 'cable', 'bill'],
  health: ['pharmacy', 'cvs', 'walgreens', 'doctor', 'hospital', 'medical', 'dental', 'dentist', 'gym', 'fitness', 'vitamin', 'medicine', 'prescription', 'therapy'],
  travel: ['hotel', 'airbnb', 'flight', 'airline', 'airport', 'vacation', 'trip', 'travel', 'booking', 'expedia', 'resort'],
  other: [],
};

// Common vendor name mappings
const VENDOR_MAPPINGS: Record<string, string> = {
  'starbucks': 'Starbucks',
  'walmart': 'Walmart',
  'amazon': 'Amazon',
  'target': 'Target',
  'costco': 'Costco',
  'uber': 'Uber',
  'lyft': 'Lyft',
  'netflix': 'Netflix',
  'spotify': 'Spotify',
  'mcdonalds': "McDonald's",
  'chipotle': 'Chipotle',
  'whole foods': 'Whole Foods',
  'trader joe': "Trader Joe's",
  'best buy': 'Best Buy',
  'home depot': 'Home Depot',
  'cvs': 'CVS',
  'walgreens': 'Walgreens',
};

function detectCategory(text: string): CategoryId {
  const lowerText = text.toLowerCase();
  
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        return category as CategoryId;
      }
    }
  }
  
  return 'other';
}

function extractAmount(text: string): number | null {
  // Match patterns like $45, $45.50, 45 dollars, 45.50
  const patterns = [
    /\$\s*(\d+(?:\.\d{1,2})?)/,
    /(\d+(?:\.\d{1,2})?)\s*(?:dollars?|bucks?)/i,
    /(?:spent|paid|cost|was)\s*(\d+(?:\.\d{1,2})?)/i,
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return parseFloat(match[1]);
    }
  }
  
  // Try to find any number that looks like a price
  const numberMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
  if (numberMatch) {
    const num = parseFloat(numberMatch[1]);
    if (num > 0 && num < 100000) {
      return num;
    }
  }
  
  return null;
}

function extractVendor(text: string): string {
  const lowerText = text.toLowerCase();
  
  // Check for known vendors
  for (const [key, name] of Object.entries(VENDOR_MAPPINGS)) {
    if (lowerText.includes(key)) {
      return name;
    }
  }
  
  // Try to extract vendor from "at [vendor]" pattern
  const atMatch = text.match(/(?:at|from|to)\s+([A-Za-z][A-Za-z\s']+?)(?:\s+(?:for|on|yesterday|today|last|\d|$))/i);
  if (atMatch) {
    return atMatch[1].trim();
  }
  
  // Try to extract vendor from "on [item] at [vendor]" pattern
  const onAtMatch = text.match(/on\s+.+?\s+at\s+([A-Za-z][A-Za-z\s']+)/i);
  if (onAtMatch) {
    return onAtMatch[1].trim();
  }
  
  return 'Unknown';
}

function extractDate(text: string): string {
  const today = new Date();
  const lowerText = text.toLowerCase();
  
  // Check for relative dates
  if (lowerText.includes('yesterday')) {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().split('T')[0];
  }
  
  if (lowerText.includes('last week')) {
    const lastWeek = new Date(today);
    lastWeek.setDate(lastWeek.getDate() - 7);
    return lastWeek.toISOString().split('T')[0];
  }
  
  // Check for day names
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  for (let i = 0; i < days.length; i++) {
    if (lowerText.includes(days[i]) || lowerText.includes(`last ${days[i]}`)) {
      const targetDay = i;
      const currentDay = today.getDay();
      let daysAgo = currentDay - targetDay;
      if (daysAgo <= 0) daysAgo += 7;
      const date = new Date(today);
      date.setDate(date.getDate() - daysAgo);
      return date.toISOString().split('T')[0];
    }
  }
  
  // Check for explicit dates (MM/DD, MM-DD, Month DD)
  const datePatterns = [
    /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/,
    /(\d{1,2})-(\d{1,2})(?:-(\d{2,4}))?/,
    /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:,?\s*(\d{4}))?/i,
  ];
  
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      // Handle month name format
      if (isNaN(parseInt(match[1]))) {
        const months: Record<string, number> = {
          jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
          jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
        };
        const month = months[match[1].toLowerCase().substring(0, 3)];
        const day = parseInt(match[2]);
        const year = match[3] ? parseInt(match[3]) : today.getFullYear();
        return new Date(year, month, day).toISOString().split('T')[0];
      }
      
      const month = parseInt(match[1]) - 1;
      const day = parseInt(match[2]);
      const year = match[3] ? parseInt(match[3]) : today.getFullYear();
      return new Date(year, month, day).toISOString().split('T')[0];
    }
  }
  
  // Default to today
  return today.toISOString().split('T')[0];
}

export function parseExpenseFromText(text: string): ParsedExpense | null {
  const amount = extractAmount(text);
  
  if (amount === null || amount <= 0) {
    return null;
  }
  
  return {
    amount,
    category: detectCategory(text),
    vendor: extractVendor(text),
    date: extractDate(text),
  };
}

export function generateConfirmationMessage(expense: ParsedExpense, monthlyTotal: number, categoryTotal: number): string {
  const categoryNames: Record<CategoryId, string> = {
    food: 'Food & Dining',
    transportation: 'Transportation',
    shopping: 'Shopping',
    entertainment: 'Entertainment',
    bills: 'Bills & Utilities',
    health: 'Health',
    travel: 'Travel',
    other: 'Other',
  };
  
  const formattedDate = new Date(expense.date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  
  return `Got it! Logged **$${expense.amount.toFixed(2)}** for ${categoryNames[expense.category]} at ${expense.vendor} (${formattedDate}).\n\nMonthly ${categoryNames[expense.category].toLowerCase()} total: $${categoryTotal.toFixed(2)}`;
}

export function getHelpMessage(): string {
  return `I can help you track expenses! Try saying things like:

• "Spent $45 on groceries at Walmart"
• "Coffee at Starbucks $5.50"
• "$30 for gas yesterday"
• "Paid $120 for electric bill"
• "Uber ride $15"

I'll automatically categorize and log your expenses. You can also tap the camera icon to scan a receipt!`;
}

export function getSuggestions(): string[] {
  return [
    'Add expense',
    'Show summary',
    'Scan receipt',
    'Help',
  ];
}
