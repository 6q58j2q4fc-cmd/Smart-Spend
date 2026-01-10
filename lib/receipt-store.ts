import AsyncStorage from "@react-native-async-storage/async-storage";

const RECEIPTS_KEY = "@smartspend_receipts";

export interface Receipt {
  id: string;
  expenseId?: string;
  imageUri: string;
  thumbnailUri?: string;
  date: string;
  vendor?: string;
  amount?: number;
  category?: string;
  notes?: string;
  createdAt: string;
}

export interface ReceiptGroup {
  date: string;
  receipts: Receipt[];
}

// Get all receipts
export async function getReceipts(): Promise<Receipt[]> {
  try {
    const data = await AsyncStorage.getItem(RECEIPTS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Error loading receipts:", error);
    return [];
  }
}

// Save a new receipt
export async function saveReceipt(
  receipt: Omit<Receipt, "id" | "createdAt">
): Promise<Receipt> {
  const receipts = await getReceipts();
  const newReceipt: Receipt = {
    ...receipt,
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    createdAt: new Date().toISOString(),
  };
  receipts.unshift(newReceipt);
  await AsyncStorage.setItem(RECEIPTS_KEY, JSON.stringify(receipts));
  return newReceipt;
}

// Update an existing receipt
export async function updateReceipt(
  id: string,
  updates: Partial<Receipt>
): Promise<Receipt | null> {
  const receipts = await getReceipts();
  const index = receipts.findIndex((r) => r.id === id);
  if (index === -1) return null;

  receipts[index] = { ...receipts[index], ...updates };
  await AsyncStorage.setItem(RECEIPTS_KEY, JSON.stringify(receipts));
  return receipts[index];
}

// Delete a receipt
export async function deleteReceipt(id: string): Promise<void> {
  const receipts = await getReceipts();
  const filtered = receipts.filter((r) => r.id !== id);
  await AsyncStorage.setItem(RECEIPTS_KEY, JSON.stringify(filtered));
}

// Get receipts grouped by date
export async function getReceiptsGroupedByDate(): Promise<ReceiptGroup[]> {
  const receipts = await getReceipts();
  const groups: Map<string, Receipt[]> = new Map();

  receipts.forEach((receipt) => {
    const dateKey = receipt.date.split("T")[0];
    if (!groups.has(dateKey)) {
      groups.set(dateKey, []);
    }
    groups.get(dateKey)!.push(receipt);
  });

  return Array.from(groups.entries())
    .map(([date, receipts]) => ({ date, receipts }))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

// Get receipts for a specific month
export async function getReceiptsByMonth(
  year: number,
  month: number
): Promise<Receipt[]> {
  const receipts = await getReceipts();
  return receipts.filter((r) => {
    const date = new Date(r.date);
    return date.getFullYear() === year && date.getMonth() === month;
  });
}

// Get receipt by expense ID
export async function getReceiptByExpenseId(
  expenseId: string
): Promise<Receipt | null> {
  const receipts = await getReceipts();
  return receipts.find((r) => r.expenseId === expenseId) || null;
}

// Link receipt to expense
export async function linkReceiptToExpense(
  receiptId: string,
  expenseId: string
): Promise<Receipt | null> {
  return updateReceipt(receiptId, { expenseId });
}

// Get total receipt count
export async function getReceiptCount(): Promise<number> {
  const receipts = await getReceipts();
  return receipts.length;
}

// Get receipts by date range
export async function getReceiptsByDateRange(
  startDate: string,
  endDate: string
): Promise<Receipt[]> {
  const receipts = await getReceipts();
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();

  return receipts.filter((r) => {
    const date = new Date(r.date).getTime();
    return date >= start && date <= end;
  });
}

// Format date for display
export function formatReceiptDate(dateString: string): string {
  const date = new Date(dateString);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return "Today";
  } else if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  } else {
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  }
}

// Get storage size estimate
export async function getStorageSize(): Promise<string> {
  const receipts = await getReceipts();
  const count = receipts.length;
  // Estimate ~500KB per receipt image on average
  const estimatedMB = (count * 0.5).toFixed(1);
  return `${count} receipts (~${estimatedMB} MB)`;
}

// Clear all receipts
export async function clearAllReceipts(): Promise<void> {
  await AsyncStorage.removeItem(RECEIPTS_KEY);
}

// Demo receipts for testing
export async function addDemoReceipts(): Promise<void> {
  const demoReceipts: Omit<Receipt, "id" | "createdAt">[] = [
    {
      imageUri: "demo://receipt1",
      date: new Date().toISOString(),
      vendor: "Whole Foods Market",
      amount: 87.43,
      category: "food",
      notes: "Weekly groceries",
    },
    {
      imageUri: "demo://receipt2",
      date: new Date(Date.now() - 86400000).toISOString(),
      vendor: "Shell Gas Station",
      amount: 45.00,
      category: "transport",
      notes: "Full tank",
    },
    {
      imageUri: "demo://receipt3",
      date: new Date(Date.now() - 86400000 * 2).toISOString(),
      vendor: "Amazon",
      amount: 156.99,
      category: "shopping",
      notes: "Office supplies",
    },
    {
      imageUri: "demo://receipt4",
      date: new Date(Date.now() - 86400000 * 3).toISOString(),
      vendor: "Starbucks",
      amount: 12.50,
      category: "food",
      notes: "Coffee meeting",
    },
    {
      imageUri: "demo://receipt5",
      date: new Date(Date.now() - 86400000 * 5).toISOString(),
      vendor: "Target",
      amount: 234.67,
      category: "shopping",
      notes: "Household items",
    },
  ];

  for (const receipt of demoReceipts) {
    await saveReceipt(receipt);
  }
}
