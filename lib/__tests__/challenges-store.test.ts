import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    multiRemove: vi.fn(),
  },
}));

// Mock expense-store
vi.mock("../expense-store", () => ({
  getExpenses: vi.fn().mockResolvedValue([]),
}));

import {
  AVAILABLE_CHALLENGES,
  ACHIEVEMENTS,
} from "../challenges-store";

describe("Challenges Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("AVAILABLE_CHALLENGES", () => {
    it("should have predefined challenges", () => {
      expect(AVAILABLE_CHALLENGES.length).toBeGreaterThan(0);
    });

    it("should have required fields for each challenge", () => {
      for (const challenge of AVAILABLE_CHALLENGES) {
        expect(challenge.id).toBeDefined();
        expect(challenge.name).toBeDefined();
        expect(challenge.description).toBeDefined();
        expect(challenge.type).toBeDefined();
        expect(challenge.difficulty).toBeDefined();
        expect(challenge.icon).toBeDefined();
        expect(challenge.rewardPoints).toBeGreaterThan(0);
        expect(challenge.tips.length).toBeGreaterThan(0);
      }
    });

    it("should have valid difficulty levels", () => {
      const validDifficulties = ["easy", "medium", "hard"];
      for (const challenge of AVAILABLE_CHALLENGES) {
        expect(validDifficulties).toContain(challenge.difficulty);
      }
    });

    it("should have valid challenge types", () => {
      const validTypes = ["no-spend", "category-limit", "savings", "streak", "custom"];
      for (const challenge of AVAILABLE_CHALLENGES) {
        expect(validTypes).toContain(challenge.type);
      }
    });
  });

  describe("ACHIEVEMENTS", () => {
    it("should have predefined achievements", () => {
      expect(ACHIEVEMENTS.length).toBeGreaterThan(0);
    });

    it("should have required fields for each achievement", () => {
      for (const achievement of ACHIEVEMENTS) {
        expect(achievement.id).toBeDefined();
        expect(achievement.name).toBeDefined();
        expect(achievement.description).toBeDefined();
        expect(achievement.icon).toBeDefined();
        expect(achievement.points).toBeGreaterThan(0);
      }
    });

    it("should have unique achievement IDs", () => {
      const ids = ACHIEVEMENTS.map((a) => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });
  });

  describe("Challenge variety", () => {
    it("should include no-spend challenges", () => {
      const noSpendChallenges = AVAILABLE_CHALLENGES.filter(
        (c) => c.type === "no-spend"
      );
      expect(noSpendChallenges.length).toBeGreaterThan(0);
    });

    it("should include category-limit challenges", () => {
      const categoryLimitChallenges = AVAILABLE_CHALLENGES.filter(
        (c) => c.type === "category-limit"
      );
      expect(categoryLimitChallenges.length).toBeGreaterThan(0);
    });

    it("should include challenges of varying difficulty", () => {
      const easy = AVAILABLE_CHALLENGES.filter((c) => c.difficulty === "easy");
      const medium = AVAILABLE_CHALLENGES.filter((c) => c.difficulty === "medium");
      const hard = AVAILABLE_CHALLENGES.filter((c) => c.difficulty === "hard");

      expect(easy.length).toBeGreaterThan(0);
      expect(medium.length).toBeGreaterThan(0);
      expect(hard.length).toBeGreaterThan(0);
    });
  });
});
