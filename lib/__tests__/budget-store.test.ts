import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
  },
}));

// Mock expo-notifications
vi.mock("expo-notifications", () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(() => Promise.resolve({ status: "granted" })),
  requestPermissionsAsync: vi.fn(() => Promise.resolve({ status: "granted" })),
  scheduleNotificationAsync: vi.fn(() => Promise.resolve("notification-id")),
}));

// Mock react-native Platform
vi.mock("react-native", () => ({
  Platform: { OS: "ios" },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";

describe("Budget Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getBudgets", () => {
    it("should return empty array when no budgets stored", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      
      const { getBudgets } = await import("../budget-store");
      const budgets = await getBudgets();
      
      expect(budgets).toEqual([]);
    });

    it("should return parsed budgets from storage", async () => {
      const mockBudgets = [
        { id: "1", category: "food", amount: 500, period: "monthly" },
        { id: "2", category: "total", amount: 2000, period: "monthly" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockBudgets));
      
      const { getBudgets } = await import("../budget-store");
      const budgets = await getBudgets();
      
      expect(budgets).toEqual(mockBudgets);
    });
  });

  describe("saveBudget", () => {
    it("should save a new budget", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { saveBudget } = await import("../budget-store");
      const newBudget = await saveBudget({
        category: "food",
        amount: 500,
        period: "monthly",
      });
      
      expect(newBudget).toHaveProperty("id");
      expect(newBudget.category).toBe("food");
      expect(newBudget.amount).toBe(500);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    it("should replace existing budget for same category", async () => {
      const existingBudgets = [
        { id: "1", category: "food", amount: 300, period: "monthly" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(existingBudgets));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { saveBudget } = await import("../budget-store");
      const newBudget = await saveBudget({
        category: "food",
        amount: 500,
        period: "monthly",
      });
      
      expect(newBudget.amount).toBe(500);
      
      // Check that setItem was called with only one food budget
      const setItemCall = vi.mocked(AsyncStorage.setItem).mock.calls[0];
      const savedBudgets = JSON.parse(setItemCall[1]);
      const foodBudgets = savedBudgets.filter((b: any) => b.category === "food");
      expect(foodBudgets.length).toBe(1);
    });
  });

  describe("deleteBudget", () => {
    it("should delete a budget by id", async () => {
      const existingBudgets = [
        { id: "1", category: "food", amount: 500, period: "monthly" },
        { id: "2", category: "transportation", amount: 200, period: "monthly" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(existingBudgets));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { deleteBudget } = await import("../budget-store");
      const result = await deleteBudget("1");
      
      expect(result).toBe(true);
      
      const setItemCall = vi.mocked(AsyncStorage.setItem).mock.calls[0];
      const savedBudgets = JSON.parse(setItemCall[1]);
      expect(savedBudgets.length).toBe(1);
      expect(savedBudgets[0].id).toBe("2");
    });

    it("should return false when budget not found", async () => {
      const existingBudgets = [
        { id: "1", category: "food", amount: 500, period: "monthly" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(existingBudgets));
      
      const { deleteBudget } = await import("../budget-store");
      const result = await deleteBudget("nonexistent");
      
      expect(result).toBe(false);
    });
  });
});
