import { describe, it, expect } from "vitest";
import { 
  CATEGORIES, 
  DEFAULT_SETTINGS, 
  getCategoryById, 
  formatCurrency, 
  generateId 
} from "../types";

describe("CATEGORIES", () => {
  it("should have 8 categories defined", () => {
    expect(CATEGORIES.length).toBe(8);
  });

  it("should have required properties for each category", () => {
    CATEGORIES.forEach((category) => {
      expect(category).toHaveProperty("id");
      expect(category).toHaveProperty("name");
      expect(category).toHaveProperty("icon");
      expect(category).toHaveProperty("color");
    });
  });

  it("should include food category", () => {
    const food = CATEGORIES.find((c) => c.id === "food");
    expect(food).toBeDefined();
    expect(food!.name).toBe("Food & Dining");
  });

  it("should include transportation category", () => {
    const transport = CATEGORIES.find((c) => c.id === "transportation");
    expect(transport).toBeDefined();
    expect(transport!.name).toBe("Transportation");
  });
});

describe("DEFAULT_SETTINGS", () => {
  it("should have default currency as USD", () => {
    expect(DEFAULT_SETTINGS.currency).toBe("USD");
    expect(DEFAULT_SETTINGS.currencySymbol).toBe("$");
  });

  it("should have onboarding not completed by default", () => {
    expect(DEFAULT_SETTINGS.hasCompletedOnboarding).toBe(false);
  });

  it("should have notifications enabled by default", () => {
    expect(DEFAULT_SETTINGS.notificationsEnabled).toBe(true);
  });

  it("should have theme set to system by default", () => {
    expect(DEFAULT_SETTINGS.theme).toBe("system");
  });
});

describe("getCategoryById", () => {
  it("should return the correct category for valid ID", () => {
    const food = getCategoryById("food");
    expect(food.id).toBe("food");
    expect(food.name).toBe("Food & Dining");
  });

  it("should return other category for invalid ID", () => {
    const result = getCategoryById("invalid" as any);
    expect(result.id).toBe("other");
  });

  it("should return shopping category", () => {
    const shopping = getCategoryById("shopping");
    expect(shopping.id).toBe("shopping");
    expect(shopping.name).toBe("Shopping");
  });
});

describe("formatCurrency", () => {
  it("should format whole numbers with two decimal places", () => {
    expect(formatCurrency(45)).toBe("$45.00");
  });

  it("should format decimal numbers correctly", () => {
    expect(formatCurrency(45.5)).toBe("$45.50");
    expect(formatCurrency(45.99)).toBe("$45.99");
  });

  it("should use custom currency symbol", () => {
    expect(formatCurrency(100, "€")).toBe("€100.00");
    expect(formatCurrency(100, "£")).toBe("£100.00");
  });

  it("should handle zero", () => {
    expect(formatCurrency(0)).toBe("$0.00");
  });

  it("should handle large numbers", () => {
    expect(formatCurrency(1234.56)).toBe("$1234.56");
  });
});

describe("generateId", () => {
  it("should generate a non-empty string", () => {
    const id = generateId();
    expect(typeof id).toBe("string");
    expect(id.length).toBeGreaterThan(0);
  });

  it("should generate unique IDs", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(generateId());
    }
    expect(ids.size).toBe(100);
  });
});
