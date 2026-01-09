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
  getFriends,
  saveFriend,
  deleteFriend,
  getSplitExpenses,
  saveSplitExpense,
  getBalances,
  getTotalOwed,
  generateAvatar,
  getInitials,
} from "../friends-store";

describe("Friends Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getFriends", () => {
    it("should return empty array when no friends exist", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      const friends = await getFriends();
      expect(friends).toEqual([]);
    });

    it("should return parsed friends from storage", async () => {
      const mockFriends = [
        { id: "1", name: "Alice", createdAt: "2024-01-01" },
        { id: "2", name: "Bob", createdAt: "2024-01-02" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockFriends));
      
      const friends = await getFriends();
      expect(friends).toEqual(mockFriends);
    });
  });

  describe("saveFriend", () => {
    it("should save a new friend with generated id and timestamp", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      const friend = await saveFriend({ name: "Charlie", email: "charlie@test.com" });

      expect(friend.name).toBe("Charlie");
      expect(friend.email).toBe("charlie@test.com");
      expect(friend.id).toBeDefined();
      expect(friend.createdAt).toBeDefined();
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });
  });

  describe("deleteFriend", () => {
    it("should remove friend from storage", async () => {
      const mockFriends = [
        { id: "1", name: "Alice", createdAt: "2024-01-01" },
        { id: "2", name: "Bob", createdAt: "2024-01-02" },
      ];
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(mockFriends));
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      await deleteFriend("1");

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        "@smartspend_friends",
        expect.stringContaining("Bob")
      );
    });
  });

  describe("getSplitExpenses", () => {
    it("should return empty array when no splits exist", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      const splits = await getSplitExpenses();
      expect(splits).toEqual([]);
    });
  });

  describe("saveSplitExpense", () => {
    it("should save a new split expense", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      vi.mocked(AsyncStorage.setItem).mockResolvedValue(undefined);

      const split = await saveSplitExpense({
        expenseId: "exp1",
        description: "Dinner",
        totalAmount: 100,
        date: "2024-01-15",
        paidBy: "me",
        splits: [
          { friendId: "me", amount: 50, isPaid: true },
          { friendId: "friend1", amount: 50, isPaid: false },
        ],
        settled: false,
      });

      expect(split.description).toBe("Dinner");
      expect(split.totalAmount).toBe(100);
      expect(split.id).toBeDefined();
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });
  });

  describe("getBalances", () => {
    it("should return empty array when no friends or splits", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      const balances = await getBalances();
      expect(balances).toEqual([]);
    });
  });

  describe("getTotalOwed", () => {
    it("should return zeros when no balances", async () => {
      vi.mocked(AsyncStorage.getItem).mockResolvedValue(null);
      const totals = await getTotalOwed();
      expect(totals).toEqual({ youOwe: 0, theyOwe: 0 });
    });
  });

  describe("generateAvatar", () => {
    it("should return an emoji based on name hash", () => {
      const avatar1 = generateAvatar("Alice");
      const avatar2 = generateAvatar("Bob");
      
      expect(typeof avatar1).toBe("string");
      expect(typeof avatar2).toBe("string");
      // Same name should produce same avatar
      expect(generateAvatar("Alice")).toBe(avatar1);
    });
  });

  describe("getInitials", () => {
    it("should return first letters of name parts", () => {
      expect(getInitials("Alice")).toBe("A");
      expect(getInitials("Bob Smith")).toBe("BS");
      expect(getInitials("John Doe Jr")).toBe("JD");
    });
  });
});
