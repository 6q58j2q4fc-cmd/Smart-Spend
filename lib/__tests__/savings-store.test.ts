import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getSavingsGoals,
  saveSavingsGoal,
  deleteSavingsGoal,
  addContribution,
  getProgress,
  getRemainingAmount,
  getDaysUntilTarget,
  getRequiredMonthlyContribution,
  getTotalSavings,
  formatGoalProgress,
  GOAL_CATEGORIES,
  type SavingsGoal,
} from "../savings-store";

describe("Savings Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getSavingsGoals", () => {
    it("should return empty array when no goals exist", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      const goals = await getSavingsGoals();
      expect(goals).toEqual([]);
    });

    it("should return parsed goals from storage", async () => {
      const mockGoals = [
        { id: "1", name: "Vacation", targetAmount: 2000, currentAmount: 500 },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockGoals));
      
      const goals = await getSavingsGoals();
      expect(goals).toEqual(mockGoals);
    });
  });

  describe("saveSavingsGoal", () => {
    it("should save a new goal with generated id and timestamp", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      const goal = await saveSavingsGoal({
        name: "New Car",
        targetAmount: 10000,
        currentAmount: 1000,
        category: "car",
        icon: "🚗",
        color: "#8B5CF6",
      });

      expect(goal.name).toBe("New Car");
      expect(goal.targetAmount).toBe(10000);
      expect(goal.currentAmount).toBe(1000);
      expect(goal.id).toBeDefined();
      expect(goal.createdAt).toBeDefined();
      expect(goal.contributions).toEqual([]);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });
  });

  describe("deleteSavingsGoal", () => {
    it("should remove goal from storage", async () => {
      const mockGoals = [
        { id: "1", name: "Vacation", targetAmount: 2000, currentAmount: 500, contributions: [], createdAt: "2024-01-01" },
        { id: "2", name: "Emergency", targetAmount: 5000, currentAmount: 1000, contributions: [], createdAt: "2024-01-02" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockGoals));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      await deleteSavingsGoal("1");

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        "@smartspend_savings_goals",
        expect.stringContaining("Emergency")
      );
    });
  });

  describe("addContribution", () => {
    it("should add contribution and update current amount", async () => {
      const mockGoals = [
        { id: "1", name: "Vacation", targetAmount: 2000, currentAmount: 500, contributions: [], createdAt: "2024-01-01", category: "vacation", icon: "✈️", color: "#3B82F6" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockGoals));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      const result = await addContribution("1", 200, "Birthday gift");

      expect(result).not.toBeNull();
      expect(result?.currentAmount).toBe(700);
      expect(result?.contributions.length).toBe(1);
      expect(result?.contributions[0].amount).toBe(200);
      expect(result?.contributions[0].note).toBe("Birthday gift");
    });

    it("should mark goal as completed when target is reached", async () => {
      const mockGoals = [
        { id: "1", name: "Vacation", targetAmount: 1000, currentAmount: 900, contributions: [], createdAt: "2024-01-01", category: "vacation", icon: "✈️", color: "#3B82F6" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockGoals));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      const result = await addContribution("1", 200);

      expect(result?.currentAmount).toBe(1100);
      expect(result?.completedAt).toBeDefined();
    });
  });

  describe("getProgress", () => {
    it("should calculate correct percentage", () => {
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 1000,
        currentAmount: 250,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      };
      
      expect(getProgress(goal)).toBe(25);
    });

    it("should cap at 100%", () => {
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 1000,
        currentAmount: 1500,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      };
      
      expect(getProgress(goal)).toBe(100);
    });

    it("should handle zero target", () => {
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 0,
        currentAmount: 100,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      };
      
      expect(getProgress(goal)).toBe(0);
    });
  });

  describe("getRemainingAmount", () => {
    it("should calculate remaining amount", () => {
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 1000,
        currentAmount: 300,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      };
      
      expect(getRemainingAmount(goal)).toBe(700);
    });

    it("should return 0 when goal exceeded", () => {
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 1000,
        currentAmount: 1500,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      };
      
      expect(getRemainingAmount(goal)).toBe(0);
    });
  });

  describe("getDaysUntilTarget", () => {
    it("should return null when no target date", () => {
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 1000,
        currentAmount: 300,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      };
      
      expect(getDaysUntilTarget(goal)).toBeNull();
    });

    it("should calculate days until target date", () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);
      
      const goal: SavingsGoal = {
        id: "1",
        name: "Test",
        targetAmount: 1000,
        currentAmount: 300,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
        targetDate: futureDate.toISOString(),
      };
      
      const days = getDaysUntilTarget(goal);
      expect(days).toBeGreaterThanOrEqual(29);
      expect(days).toBeLessThanOrEqual(31);
    });
  });

  describe("getTotalSavings", () => {
    it("should sum all current amounts", async () => {
      const mockGoals = [
        { id: "1", name: "Goal 1", targetAmount: 1000, currentAmount: 500, contributions: [], createdAt: "2024-01-01" },
        { id: "2", name: "Goal 2", targetAmount: 2000, currentAmount: 750, contributions: [], createdAt: "2024-01-02" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockGoals));
      
      const total = await getTotalSavings();
      expect(total).toBe(1250);
    });
  });

  describe("formatGoalProgress", () => {
    it("should return appropriate message based on progress", () => {
      const makeGoal = (current: number, target: number): SavingsGoal => ({
        id: "1",
        name: "Test",
        targetAmount: target,
        currentAmount: current,
        category: "other",
        icon: "🎯",
        color: "#000",
        contributions: [],
        createdAt: "2024-01-01",
      });

      expect(formatGoalProgress(makeGoal(1000, 1000))).toContain("reached");
      expect(formatGoalProgress(makeGoal(800, 1000))).toBe("Almost there!");
      expect(formatGoalProgress(makeGoal(500, 1000))).toBe("Halfway there!");
      expect(formatGoalProgress(makeGoal(300, 1000))).toBe("Good progress!");
      expect(formatGoalProgress(makeGoal(100, 1000))).toBe("Just getting started");
    });
  });

  describe("GOAL_CATEGORIES", () => {
    it("should have required categories", () => {
      const categoryIds = GOAL_CATEGORIES.map((c) => c.id);
      expect(categoryIds).toContain("vacation");
      expect(categoryIds).toContain("emergency");
      expect(categoryIds).toContain("car");
      expect(categoryIds).toContain("home");
    });

    it("should have icon and color for each category", () => {
      GOAL_CATEGORIES.forEach((cat) => {
        expect(cat.icon).toBeDefined();
        expect(cat.color).toBeDefined();
        expect(cat.name).toBeDefined();
      });
    });
  });
});
