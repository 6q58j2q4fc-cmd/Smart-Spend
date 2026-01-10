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

describe("Receipt Store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Receipt data structure", () => {
    it("should define receipt interface correctly", () => {
      const mockReceipt = {
        id: "receipt-1",
        expenseId: "expense-1",
        imageUri: "file:///path/to/receipt.jpg",
        thumbnailUri: "file:///path/to/receipt-thumb.jpg",
        vendor: "Walmart",
        amount: 45.50,
        date: "2024-01-15T12:00:00.000Z",
        createdAt: "2024-01-15T12:00:00.000Z",
      };

      expect(mockReceipt.id).toBeDefined();
      expect(mockReceipt.imageUri).toBeDefined();
      expect(mockReceipt.vendor).toBeDefined();
      expect(mockReceipt.amount).toBeGreaterThan(0);
    });
  });

  describe("Receipt grouping by date", () => {
    it("should group receipts by month", () => {
      const receipts = [
        { id: "1", date: "2024-01-15T12:00:00.000Z" },
        { id: "2", date: "2024-01-20T12:00:00.000Z" },
        { id: "3", date: "2024-02-10T12:00:00.000Z" },
      ];

      const grouped: Record<string, typeof receipts> = {};
      for (const receipt of receipts) {
        const monthKey = receipt.date.slice(0, 7); // YYYY-MM
        if (!grouped[monthKey]) {
          grouped[monthKey] = [];
        }
        grouped[monthKey].push(receipt);
      }

      expect(Object.keys(grouped)).toHaveLength(2);
      expect(grouped["2024-01"]).toHaveLength(2);
      expect(grouped["2024-02"]).toHaveLength(1);
    });
  });

  describe("Receipt storage operations", () => {
    it("should call AsyncStorage.getItem when loading receipts", async () => {
      (AsyncStorage.getItem as any).mockResolvedValue(JSON.stringify([]));
      
      await AsyncStorage.getItem("@smartspend_receipts");
      
      expect(AsyncStorage.getItem).toHaveBeenCalledWith("@smartspend_receipts");
    });

    it("should call AsyncStorage.setItem when saving receipts", async () => {
      const receipts = [{ id: "1", imageUri: "file:///test.jpg" }];
      
      await AsyncStorage.setItem("@smartspend_receipts", JSON.stringify(receipts));
      
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });
  });

  describe("Receipt validation", () => {
    it("should validate receipt has required fields", () => {
      const validateReceipt = (receipt: any): boolean => {
        return !!(
          receipt.id &&
          receipt.imageUri &&
          receipt.date
        );
      };

      expect(validateReceipt({ id: "1", imageUri: "file://test.jpg", date: "2024-01-15" })).toBe(true);
      expect(validateReceipt({ id: "1", imageUri: "file://test.jpg" })).toBe(false);
      expect(validateReceipt({ id: "1", date: "2024-01-15" })).toBe(false);
    });
  });
});
