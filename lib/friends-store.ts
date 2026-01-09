import AsyncStorage from "@react-native-async-storage/async-storage";
import { generateId } from "./types";

const FRIENDS_KEY = "@smartspend_friends";
const SPLITS_KEY = "@smartspend_splits";

export interface Friend {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  avatar?: string; // Emoji or initials
  createdAt: string;
}

export interface SplitExpense {
  id: string;
  expenseId: string;
  description: string;
  totalAmount: number;
  date: string;
  paidBy: string; // "me" or friend id
  splits: SplitItem[];
  settled: boolean;
  createdAt: string;
}

export interface SplitItem {
  friendId: string; // "me" for self
  amount: number;
  isPaid: boolean;
}

export interface Balance {
  friendId: string;
  friendName: string;
  amount: number; // Positive = they owe you, Negative = you owe them
}

// Friends Management
export async function getFriends(): Promise<Friend[]> {
  try {
    const data = await AsyncStorage.getItem(FRIENDS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (error) {
    console.error("Error loading friends:", error);
    return [];
  }
}

export async function saveFriend(friend: Omit<Friend, "id" | "createdAt">): Promise<Friend> {
  const friends = await getFriends();
  
  const newFriend: Friend = {
    ...friend,
    id: generateId(),
    createdAt: new Date().toISOString(),
  };
  
  friends.push(newFriend);
  await AsyncStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  return newFriend;
}

export async function updateFriend(id: string, updates: Partial<Friend>): Promise<Friend | null> {
  const friends = await getFriends();
  const index = friends.findIndex((f) => f.id === id);
  
  if (index === -1) return null;
  
  friends[index] = { ...friends[index], ...updates };
  await AsyncStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  return friends[index];
}

export async function deleteFriend(id: string): Promise<void> {
  const friends = await getFriends();
  const filtered = friends.filter((f) => f.id !== id);
  await AsyncStorage.setItem(FRIENDS_KEY, JSON.stringify(filtered));
}

// Split Expenses Management
export async function getSplitExpenses(): Promise<SplitExpense[]> {
  try {
    const data = await AsyncStorage.getItem(SPLITS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (error) {
    console.error("Error loading split expenses:", error);
    return [];
  }
}

export async function saveSplitExpense(split: Omit<SplitExpense, "id" | "createdAt">): Promise<SplitExpense> {
  const splits = await getSplitExpenses();
  
  const newSplit: SplitExpense = {
    ...split,
    id: generateId(),
    createdAt: new Date().toISOString(),
  };
  
  splits.push(newSplit);
  await AsyncStorage.setItem(SPLITS_KEY, JSON.stringify(splits));
  return newSplit;
}

export async function updateSplitExpense(id: string, updates: Partial<SplitExpense>): Promise<SplitExpense | null> {
  const splits = await getSplitExpenses();
  const index = splits.findIndex((s) => s.id === id);
  
  if (index === -1) return null;
  
  splits[index] = { ...splits[index], ...updates };
  await AsyncStorage.setItem(SPLITS_KEY, JSON.stringify(splits));
  return splits[index];
}

export async function deleteSplitExpense(id: string): Promise<void> {
  const splits = await getSplitExpenses();
  const filtered = splits.filter((s) => s.id !== id);
  await AsyncStorage.setItem(SPLITS_KEY, JSON.stringify(filtered));
}

export async function markSplitAsPaid(splitId: string, friendId: string): Promise<void> {
  const splits = await getSplitExpenses();
  const split = splits.find((s) => s.id === splitId);
  
  if (!split) return;
  
  const updatedSplits = split.splits.map((s) =>
    s.friendId === friendId ? { ...s, isPaid: true } : s
  );
  
  const allPaid = updatedSplits.every((s) => s.isPaid || s.friendId === "me");
  
  await updateSplitExpense(splitId, {
    splits: updatedSplits,
    settled: allPaid,
  });
}

export async function settleAllWithFriend(friendId: string): Promise<void> {
  const splits = await getSplitExpenses();
  
  const updatedSplits = splits.map((split) => {
    const updatedItems = split.splits.map((s) =>
      s.friendId === friendId ? { ...s, isPaid: true } : s
    );
    const allPaid = updatedItems.every((s) => s.isPaid || s.friendId === "me");
    return { ...split, splits: updatedItems, settled: allPaid };
  });
  
  await AsyncStorage.setItem(SPLITS_KEY, JSON.stringify(updatedSplits));
}

// Balance Calculations
export async function getBalances(): Promise<Balance[]> {
  const friends = await getFriends();
  const splits = await getSplitExpenses();
  
  const balanceMap = new Map<string, number>();
  
  // Initialize balances for all friends
  friends.forEach((f) => balanceMap.set(f.id, 0));
  
  // Calculate balances from splits
  for (const split of splits) {
    if (split.settled) continue;
    
    for (const item of split.splits) {
      if (item.friendId === "me" || item.isPaid) continue;
      
      const currentBalance = balanceMap.get(item.friendId) || 0;
      
      if (split.paidBy === "me") {
        // I paid, they owe me
        balanceMap.set(item.friendId, currentBalance + item.amount);
      } else if (split.paidBy === item.friendId) {
        // They paid their own share - no change
      } else {
        // Someone else paid for them - they owe that person (not tracked here)
      }
    }
    
    // If friend paid and I owe them
    if (split.paidBy !== "me") {
      const myShare = split.splits.find((s) => s.friendId === "me");
      if (myShare && !myShare.isPaid) {
        const currentBalance = balanceMap.get(split.paidBy) || 0;
        balanceMap.set(split.paidBy, currentBalance - myShare.amount);
      }
    }
  }
  
  // Convert to array with friend names
  const balances: Balance[] = [];
  for (const friend of friends) {
    const amount = balanceMap.get(friend.id) || 0;
    if (Math.abs(amount) > 0.01) {
      balances.push({
        friendId: friend.id,
        friendName: friend.name,
        amount,
      });
    }
  }
  
  return balances.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
}

export async function getTotalOwed(): Promise<{ youOwe: number; theyOwe: number }> {
  const balances = await getBalances();
  
  let youOwe = 0;
  let theyOwe = 0;
  
  for (const balance of balances) {
    if (balance.amount > 0) {
      theyOwe += balance.amount;
    } else {
      youOwe += Math.abs(balance.amount);
    }
  }
  
  return { youOwe, theyOwe };
}

// Get split expenses involving a specific friend
export async function getSplitsWithFriend(friendId: string): Promise<SplitExpense[]> {
  const splits = await getSplitExpenses();
  return splits.filter(
    (s) => s.paidBy === friendId || s.splits.some((item) => item.friendId === friendId)
  );
}

// Get unsettled splits
export async function getUnsettledSplits(): Promise<SplitExpense[]> {
  const splits = await getSplitExpenses();
  return splits.filter((s) => !s.settled);
}

// Generate avatar from name
export function generateAvatar(name: string): string {
  const emojis = ["😀", "😎", "🤓", "🥳", "😊", "🙂", "😄", "🤗", "😇", "🤩"];
  const hash = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return emojis[hash % emojis.length];
}

// Get initials from name
export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}
