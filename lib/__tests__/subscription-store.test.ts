import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
  },
}));

// Mock expense-store
vi.mock("../expense-store", () => ({
  getExpenses: vi.fn(),
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { getExpenses } from "../expense-store";

describe("Subscription Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  describe("detectSubscriptions", () => {
    it("should return empty array when no expenses", async () => {
      vi.mocked(getExpenses).mockResolvedValue([]);
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { detectSubscriptions } = await import("../subscription-store");
      const subscriptions = await detectSubscriptions();
      
      expect(subscriptions).toEqual([]);
    });

    it("should detect monthly subscription pattern", async () => {
      const mockExpenses = [
        { id: "1", vendor: "Netflix", amount: 15.99, category: "entertainment" as const, date: "2025-11-01", notes: "", createdAt: "2025-11-01", updatedAt: "2025-11-01" },
        { id: "2", vendor: "Netflix", amount: 15.99, category: "entertainment" as const, date: "2025-12-01", notes: "", createdAt: "2025-12-01", updatedAt: "2025-12-01" },
        { id: "3", vendor: "Netflix", amount: 15.99, category: "entertainment" as const, date: "2026-01-01", notes: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
      ];
      vi.mocked(getExpenses).mockResolvedValue(mockExpenses);
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { detectSubscriptions } = await import("../subscription-store");
      const subscriptions = await detectSubscriptions();
      
      expect(subscriptions.length).toBeGreaterThan(0);
      const netflix = subscriptions.find(s => s.vendor.toLowerCase().includes("netflix"));
      expect(netflix).toBeDefined();
      expect(netflix?.frequency).toBe("monthly");
      expect(netflix?.amount).toBeCloseTo(15.99, 2);
    });

    it("should not detect non-recurring expenses", async () => {
      const mockExpenses = [
        { id: "1", vendor: "Random Store", amount: 50, category: "shopping" as const, date: "2025-11-15", notes: "", createdAt: "2025-11-15", updatedAt: "2025-11-15" },
        { id: "2", vendor: "Another Place", amount: 30, category: "food" as const, date: "2025-12-20", notes: "", createdAt: "2025-12-20", updatedAt: "2025-12-20" },
      ];
      vi.mocked(getExpenses).mockResolvedValue(mockExpenses);
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { detectSubscriptions } = await import("../subscription-store");
      const subscriptions = await detectSubscriptions();
      
      expect(subscriptions.length).toBe(0);
    });

    it("should calculate confidence based on pattern consistency", async () => {
      const mockExpenses = [
        { id: "1", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2025-09-01", notes: "", createdAt: "2025-09-01", updatedAt: "2025-09-01" },
        { id: "2", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2025-10-01", notes: "", createdAt: "2025-10-01", updatedAt: "2025-10-01" },
        { id: "3", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2025-11-01", notes: "", createdAt: "2025-11-01", updatedAt: "2025-11-01" },
        { id: "4", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2025-12-01", notes: "", createdAt: "2025-12-01", updatedAt: "2025-12-01" },
        { id: "5", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2026-01-01", notes: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
      ];
      vi.mocked(getExpenses).mockResolvedValue(mockExpenses);
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { detectSubscriptions } = await import("../subscription-store");
      const subscriptions = await detectSubscriptions();
      
      const spotify = subscriptions.find(s => s.vendor.toLowerCase().includes("spotify"));
      expect(spotify).toBeDefined();
      expect(spotify?.confidence).toBeGreaterThan(70);
    });
  });

  describe("generateInsights", () => {
    it("should identify high-cost subscriptions", async () => {
      const mockExpenses = [
        { id: "1", vendor: "Premium Service", amount: 50, category: "other" as const, date: "2025-11-01", notes: "", createdAt: "2025-11-01", updatedAt: "2025-11-01" },
        { id: "2", vendor: "Premium Service", amount: 50, category: "other" as const, date: "2025-12-01", notes: "", createdAt: "2025-12-01", updatedAt: "2025-12-01" },
        { id: "3", vendor: "Premium Service", amount: 50, category: "other" as const, date: "2026-01-01", notes: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
      ];
      vi.mocked(getExpenses).mockResolvedValue(mockExpenses);
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { generateInsights } = await import("../subscription-store");
      const insights = await generateInsights();
      
      const highCostInsight = insights.find(i => i.type === "savings");
      expect(highCostInsight).toBeDefined();
      expect(highCostInsight?.potentialSavings).toBeGreaterThan(0);
    });
  });

  describe("dismissSubscription", () => {
    it("should mark subscription as dismissed", async () => {
      const existingSubscriptions = [
        { id: "sub1", vendor: "Netflix", dismissed: false },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(existingSubscriptions));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { dismissSubscription } = await import("../subscription-store");
      await dismissSubscription("sub1");
      
      const setItemCall = vi.mocked(AsyncStorage.setItem).mock.calls[0];
      const savedSubs = JSON.parse(setItemCall[1]);
      expect(savedSubs[0].dismissed).toBe(true);
    });
  });

  describe("getMonthlySubscriptionTotal", () => {
    it("should calculate total monthly cost", async () => {
      const mockExpenses = [
        { id: "1", vendor: "Netflix", amount: 15.99, category: "entertainment" as const, date: "2025-11-01", notes: "", createdAt: "2025-11-01", updatedAt: "2025-11-01" },
        { id: "2", vendor: "Netflix", amount: 15.99, category: "entertainment" as const, date: "2025-12-01", notes: "", createdAt: "2025-12-01", updatedAt: "2025-12-01" },
        { id: "3", vendor: "Netflix", amount: 15.99, category: "entertainment" as const, date: "2026-01-01", notes: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
        { id: "4", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2025-11-01", notes: "", createdAt: "2025-11-01", updatedAt: "2025-11-01" },
        { id: "5", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2025-12-01", notes: "", createdAt: "2025-12-01", updatedAt: "2025-12-01" },
        { id: "6", vendor: "Spotify", amount: 9.99, category: "entertainment" as const, date: "2026-01-01", notes: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
      ];
      vi.mocked(getExpenses).mockResolvedValue(mockExpenses);
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);
      
      const { getMonthlySubscriptionTotal } = await import("../subscription-store");
      const total = await getMonthlySubscriptionTotal();
      
      // Should be approximately 15.99 + 9.99 = 25.98
      expect(total).toBeGreaterThan(20);
      expect(total).toBeLessThan(35);
    });
  });
});
