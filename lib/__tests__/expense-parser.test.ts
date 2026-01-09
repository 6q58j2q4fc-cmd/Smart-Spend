import { describe, it, expect, beforeEach } from "vitest";
import { parseExpenseFromText, generateConfirmationMessage, getHelpMessage, getSuggestions } from "../expense-parser";

describe("parseExpenseFromText", () => {
  it("should parse expense with dollar sign and vendor", () => {
    const result = parseExpenseFromText("Spent $45 on groceries at Walmart");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(45);
    expect(result!.vendor).toBe("Walmart");
    expect(result!.category).toBe("food");
  });

  it("should parse expense with decimal amount", () => {
    const result = parseExpenseFromText("Coffee at Starbucks $5.50");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(5.5);
    expect(result!.vendor).toBe("Starbucks");
    expect(result!.category).toBe("food");
  });

  it("should parse expense with 'dollars' word", () => {
    const result = parseExpenseFromText("Paid 30 dollars for gas");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(30);
    expect(result!.category).toBe("transportation");
  });

  it("should detect transportation category for Uber", () => {
    const result = parseExpenseFromText("Uber ride $15");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(15);
    expect(result!.category).toBe("transportation");
  });

  it("should detect entertainment category for Netflix", () => {
    const result = parseExpenseFromText("Netflix subscription $15.99");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(15.99);
    expect(result!.category).toBe("entertainment");
  });

  it("should detect health category for pharmacy", () => {
    const result = parseExpenseFromText("CVS pharmacy $25");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(25);
    expect(result!.category).toBe("health");
  });

  it("should detect shopping category for Amazon", () => {
    const result = parseExpenseFromText("Amazon order $89.99");
    expect(result).not.toBeNull();
    expect(result!.amount).toBe(89.99);
    expect(result!.category).toBe("shopping");
  });

  it("should return null for text without amount", () => {
    const result = parseExpenseFromText("Went to the store");
    expect(result).toBeNull();
  });

  it("should return null for zero amount", () => {
    const result = parseExpenseFromText("Spent $0 on nothing");
    expect(result).toBeNull();
  });

  it("should parse yesterday date", () => {
    const result = parseExpenseFromText("Spent $20 on lunch yesterday");
    expect(result).not.toBeNull();
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const expectedDate = yesterday.toISOString().split("T")[0];
    
    expect(result!.date).toBe(expectedDate);
  });

  it("should default to today for no date specified", () => {
    const result = parseExpenseFromText("Spent $20 on lunch");
    expect(result).not.toBeNull();
    
    const today = new Date().toISOString().split("T")[0];
    expect(result!.date).toBe(today);
  });

  it("should extract vendor from 'at' pattern", () => {
    const result = parseExpenseFromText("Spent $50 at Target");
    expect(result).not.toBeNull();
    expect(result!.vendor).toBe("Target");
  });
});

describe("generateConfirmationMessage", () => {
  it("should generate a confirmation message with expense details", () => {
    const expense = {
      amount: 45,
      category: "food" as const,
      vendor: "Walmart",
      date: "2026-01-09",
    };
    
    const message = generateConfirmationMessage(expense, 500, 200);
    
    expect(message).toContain("$45.00");
    expect(message).toContain("Food & Dining");
    expect(message).toContain("Walmart");
    expect(message).toContain("$200.00");
  });
});

describe("getHelpMessage", () => {
  it("should return a help message with examples", () => {
    const message = getHelpMessage();
    
    expect(message).toContain("groceries");
    expect(message).toContain("Starbucks");
    expect(message).toContain("gas");
  });
});

describe("getSuggestions", () => {
  it("should return an array of suggestions", () => {
    const suggestions = getSuggestions();
    
    expect(Array.isArray(suggestions)).toBe(true);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions).toContain("Add expense");
    expect(suggestions).toContain("Help");
  });
});
