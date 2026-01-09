import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  },
}));

// Mock expo-notifications
vi.mock("expo-notifications", () => ({
  scheduleNotificationAsync: vi.fn(),
  cancelScheduledNotificationAsync: vi.fn(),
  SchedulableTriggerInputTypes: {
    DATE: "date",
  },
}));

// Mock Platform
vi.mock("react-native", () => ({
  Platform: {
    OS: "ios",
  },
}));

import {
  calculateNextDueDate,
  getFrequencyDisplayText,
  ReminderFrequency,
} from "../reminder-store";

describe("reminder-store", () => {
  describe("calculateNextDueDate", () => {
    it("should calculate next daily due date", () => {
      const currentDate = "2024-01-15";
      const result = calculateNextDueDate(currentDate, "daily");
      expect(result).toBe("2024-01-16");
    });

    it("should calculate next weekly due date", () => {
      const currentDate = "2024-01-15";
      const result = calculateNextDueDate(currentDate, "weekly");
      expect(result).toBe("2024-01-22");
    });

    it("should calculate next biweekly due date", () => {
      const currentDate = "2024-01-15";
      const result = calculateNextDueDate(currentDate, "biweekly");
      expect(result).toBe("2024-01-29");
    });

    it("should calculate next monthly due date", () => {
      const currentDate = "2024-01-15";
      const result = calculateNextDueDate(currentDate, "monthly");
      expect(result).toBe("2024-02-15");
    });

    it("should calculate next yearly due date", () => {
      const currentDate = "2024-01-15";
      const result = calculateNextDueDate(currentDate, "yearly");
      expect(result).toBe("2025-01-15");
    });

    it("should handle month rollover for monthly frequency", () => {
      const currentDate = "2024-12-15";
      const result = calculateNextDueDate(currentDate, "monthly");
      expect(result).toBe("2025-01-15");
    });

    it("should handle year rollover for weekly frequency", () => {
      const currentDate = "2024-12-28";
      const result = calculateNextDueDate(currentDate, "weekly");
      expect(result).toBe("2025-01-04");
    });
  });

  describe("getFrequencyDisplayText", () => {
    it("should return correct text for daily", () => {
      expect(getFrequencyDisplayText("daily")).toBe("Daily");
    });

    it("should return correct text for weekly", () => {
      expect(getFrequencyDisplayText("weekly")).toBe("Weekly");
    });

    it("should return correct text for biweekly", () => {
      expect(getFrequencyDisplayText("biweekly")).toBe("Every 2 weeks");
    });

    it("should return correct text for monthly", () => {
      expect(getFrequencyDisplayText("monthly")).toBe("Monthly");
    });

    it("should return correct text for yearly", () => {
      expect(getFrequencyDisplayText("yearly")).toBe("Yearly");
    });
  });
});
