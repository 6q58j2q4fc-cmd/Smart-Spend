import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  },
}));

// Mock expense-store
vi.mock("../expense-store", () => ({
  getExpenses: vi.fn().mockResolvedValue([
    {
      id: "1",
      amount: 45.50,
      category: "food",
      vendor: "Walmart",
      date: "2024-01-15T12:00:00.000Z",
      notes: "Groceries",
      createdAt: "2024-01-15T12:00:00.000Z",
      updatedAt: "2024-01-15T12:00:00.000Z",
    },
    {
      id: "2",
      amount: 25.00,
      category: "transportation",
      vendor: "Shell",
      date: "2024-01-16T12:00:00.000Z",
      notes: "Gas",
      createdAt: "2024-01-16T12:00:00.000Z",
      updatedAt: "2024-01-16T12:00:00.000Z",
    },
  ]),
}));

import {
  generateCSV,
  generateQIF,
  generateOFX,
  getFormatInfo,
  getDestinationInfo,
} from "../export-store";
import { Expense } from "../types";

describe("Export Store", () => {
  const mockExpenses: Expense[] = [
    {
      id: "1",
      amount: 45.50,
      category: "food",
      vendor: "Walmart",
      date: "2024-01-15T12:00:00.000Z",
      notes: "Groceries",
      createdAt: "2024-01-15T12:00:00.000Z",
      updatedAt: "2024-01-15T12:00:00.000Z",
    },
    {
      id: "2",
      amount: 25.00,
      category: "transportation",
      vendor: "Shell",
      date: "2024-01-16T12:00:00.000Z",
      notes: "Gas",
      createdAt: "2024-01-16T12:00:00.000Z",
      updatedAt: "2024-01-16T12:00:00.000Z",
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("generateCSV", () => {
    it("should generate CSV for general destination", () => {
      const csv = generateCSV(mockExpenses, "general");
      expect(csv).toContain("Date,Description,Vendor,Amount,Category,Notes");
      expect(csv).toContain("Walmart");
      expect(csv).toContain("45.50");
    });

    it("should generate CSV for QuickBooks", () => {
      const csv = generateCSV(mockExpenses, "quickbooks");
      expect(csv).toContain("Date,Description,Amount,Category,Account,Memo");
      expect(csv).toContain("-45.50"); // QuickBooks uses negative for expenses
    });

    it("should generate CSV for YNAB", () => {
      const csv = generateCSV(mockExpenses, "ynab");
      expect(csv).toContain("Date,Payee,Category,Memo,Outflow,Inflow");
      expect(csv).toContain("Walmart");
    });

    it("should generate CSV for Mint", () => {
      const csv = generateCSV(mockExpenses, "mint");
      expect(csv).toContain("Transaction Type");
      expect(csv).toContain("debit");
    });

    it("should escape CSV values with commas", () => {
      const expensesWithComma: Expense[] = [
        {
          id: "1",
          amount: 100,
          category: "food",
          vendor: "Store, Inc.",
          date: "2024-01-15T12:00:00.000Z",
          notes: "Test, with comma",
          createdAt: "2024-01-15T12:00:00.000Z",
          updatedAt: "2024-01-15T12:00:00.000Z",
        },
      ];
      const csv = generateCSV(expensesWithComma, "general");
      expect(csv).toContain('"Store, Inc."');
      expect(csv).toContain('"Test, with comma"');
    });
  });

  describe("generateQIF", () => {
    it("should generate valid QIF format", () => {
      const qif = generateQIF(mockExpenses);
      expect(qif).toContain("!Type:Bank");
      expect(qif).toContain("PWalmart");
      expect(qif).toContain("T-45.50");
      expect(qif).toContain("^"); // Transaction separator
    });

    it("should include category as label", () => {
      const qif = generateQIF(mockExpenses);
      expect(qif).toContain("LFood & Dining");
    });

    it("should include memo when notes exist", () => {
      const qif = generateQIF(mockExpenses);
      expect(qif).toContain("MGroceries");
    });
  });

  describe("generateOFX", () => {
    it("should generate valid OFX format", () => {
      const ofx = generateOFX(mockExpenses);
      expect(ofx).toContain("OFXHEADER:100");
      expect(ofx).toContain("<OFX>");
      expect(ofx).toContain("</OFX>");
    });

    it("should include transaction data", () => {
      const ofx = generateOFX(mockExpenses);
      expect(ofx).toContain("<STMTTRN>");
      expect(ofx).toContain("<TRNTYPE>DEBIT");
      expect(ofx).toContain("<TRNAMT>-45.50");
      expect(ofx).toContain("<NAME>Walmart");
    });

    it("should escape XML special characters", () => {
      const expensesWithSpecialChars: Expense[] = [
        {
          id: "1",
          amount: 100,
          category: "food",
          vendor: "Store & Co",
          date: "2024-01-15T12:00:00.000Z",
          createdAt: "2024-01-15T12:00:00.000Z",
          updatedAt: "2024-01-15T12:00:00.000Z",
        },
      ];
      const ofx = generateOFX(expensesWithSpecialChars);
      expect(ofx).toContain("Store &amp; Co");
    });
  });

  describe("getFormatInfo", () => {
    it("should return info for CSV format", () => {
      const info = getFormatInfo("csv");
      expect(info.name).toBe("CSV");
      expect(info.compatibleWith).toContain("Excel");
    });

    it("should return info for QIF format", () => {
      const info = getFormatInfo("qif");
      expect(info.name).toBe("QIF");
      expect(info.compatibleWith).toContain("Quicken");
    });

    it("should return info for OFX format", () => {
      const info = getFormatInfo("ofx");
      expect(info.name).toBe("OFX");
      expect(info.compatibleWith).toContain("QuickBooks");
    });
  });

  describe("getDestinationInfo", () => {
    it("should return info for QuickBooks", () => {
      const info = getDestinationInfo("quickbooks");
      expect(info.name).toBe("QuickBooks");
      expect(info.icon).toBeDefined();
    });

    it("should return info for YNAB", () => {
      const info = getDestinationInfo("ynab");
      expect(info.name).toBe("YNAB");
    });

    it("should return info for general destination", () => {
      const info = getDestinationInfo("general");
      expect(info.name).toBe("General");
    });
  });
});
