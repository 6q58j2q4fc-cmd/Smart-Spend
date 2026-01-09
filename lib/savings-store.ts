import AsyncStorage from "@react-native-async-storage/async-storage";
import { generateId } from "./types";

const SAVINGS_KEY = "@smartspend_savings_goals";

export type GoalCategory = "vacation" | "emergency" | "car" | "home" | "education" | "gadget" | "wedding" | "other";

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  category: GoalCategory;
  targetDate?: string; // ISO date string
  icon: string;
  color: string;
  contributions: Contribution[];
  createdAt: string;
  completedAt?: string;
}

export interface Contribution {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export const GOAL_CATEGORIES: { id: GoalCategory; name: string; icon: string; color: string }[] = [
  { id: "vacation", name: "Vacation", icon: "✈️", color: "#3B82F6" },
  { id: "emergency", name: "Emergency Fund", icon: "🛡️", color: "#EF4444" },
  { id: "car", name: "Car", icon: "🚗", color: "#8B5CF6" },
  { id: "home", name: "Home", icon: "🏠", color: "#10B981" },
  { id: "education", name: "Education", icon: "📚", color: "#F59E0B" },
  { id: "gadget", name: "Gadget", icon: "📱", color: "#6366F1" },
  { id: "wedding", name: "Wedding", icon: "💒", color: "#EC4899" },
  { id: "other", name: "Other", icon: "🎯", color: "#64748B" },
];

export async function getSavingsGoals(): Promise<SavingsGoal[]> {
  try {
    const data = await AsyncStorage.getItem(SAVINGS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (error) {
    console.error("Error loading savings goals:", error);
    return [];
  }
}

export async function saveSavingsGoal(goal: Omit<SavingsGoal, "id" | "createdAt" | "contributions">): Promise<SavingsGoal> {
  const goals = await getSavingsGoals();
  
  const newGoal: SavingsGoal = {
    ...goal,
    id: generateId(),
    contributions: [],
    createdAt: new Date().toISOString(),
  };
  
  goals.push(newGoal);
  await AsyncStorage.setItem(SAVINGS_KEY, JSON.stringify(goals));
  return newGoal;
}

export async function updateSavingsGoal(id: string, updates: Partial<SavingsGoal>): Promise<SavingsGoal | null> {
  const goals = await getSavingsGoals();
  const index = goals.findIndex((g) => g.id === id);
  
  if (index === -1) return null;
  
  goals[index] = { ...goals[index], ...updates };
  await AsyncStorage.setItem(SAVINGS_KEY, JSON.stringify(goals));
  return goals[index];
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  const goals = await getSavingsGoals();
  const filtered = goals.filter((g) => g.id !== id);
  await AsyncStorage.setItem(SAVINGS_KEY, JSON.stringify(filtered));
}

export async function addContribution(goalId: string, amount: number, note?: string): Promise<SavingsGoal | null> {
  const goals = await getSavingsGoals();
  const goal = goals.find((g) => g.id === goalId);
  
  if (!goal) return null;
  
  const contribution: Contribution = {
    id: generateId(),
    amount,
    date: new Date().toISOString(),
    note,
  };
  
  const newCurrentAmount = goal.currentAmount + amount;
  const isCompleted = newCurrentAmount >= goal.targetAmount;
  
  return updateSavingsGoal(goalId, {
    currentAmount: newCurrentAmount,
    contributions: [...goal.contributions, contribution],
    completedAt: isCompleted && !goal.completedAt ? new Date().toISOString() : goal.completedAt,
  });
}

export async function withdrawFromGoal(goalId: string, amount: number, note?: string): Promise<SavingsGoal | null> {
  const goals = await getSavingsGoals();
  const goal = goals.find((g) => g.id === goalId);
  
  if (!goal) return null;
  
  const contribution: Contribution = {
    id: generateId(),
    amount: -amount,
    date: new Date().toISOString(),
    note: note || "Withdrawal",
  };
  
  const newCurrentAmount = Math.max(0, goal.currentAmount - amount);
  
  return updateSavingsGoal(goalId, {
    currentAmount: newCurrentAmount,
    contributions: [...goal.contributions, contribution],
    completedAt: undefined, // Reset completion if withdrawing
  });
}

export function getProgress(goal: SavingsGoal): number {
  if (goal.targetAmount <= 0) return 0;
  return Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
}

export function getRemainingAmount(goal: SavingsGoal): number {
  return Math.max(0, goal.targetAmount - goal.currentAmount);
}

export function getDaysUntilTarget(goal: SavingsGoal): number | null {
  if (!goal.targetDate) return null;
  const target = new Date(goal.targetDate);
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getRequiredMonthlyContribution(goal: SavingsGoal): number | null {
  const days = getDaysUntilTarget(goal);
  if (days === null || days <= 0) return null;
  
  const remaining = getRemainingAmount(goal);
  const months = days / 30;
  
  if (months <= 0) return remaining;
  return remaining / months;
}

export async function getTotalSavings(): Promise<number> {
  const goals = await getSavingsGoals();
  return goals.reduce((sum, goal) => sum + goal.currentAmount, 0);
}

export async function getActiveGoals(): Promise<SavingsGoal[]> {
  const goals = await getSavingsGoals();
  return goals.filter((g) => !g.completedAt);
}

export async function getCompletedGoals(): Promise<SavingsGoal[]> {
  const goals = await getSavingsGoals();
  return goals.filter((g) => g.completedAt);
}

export function formatGoalProgress(goal: SavingsGoal): string {
  const progress = getProgress(goal);
  if (progress >= 100) return "Goal reached! 🎉";
  if (progress >= 75) return "Almost there!";
  if (progress >= 50) return "Halfway there!";
  if (progress >= 25) return "Good progress!";
  return "Just getting started";
}
