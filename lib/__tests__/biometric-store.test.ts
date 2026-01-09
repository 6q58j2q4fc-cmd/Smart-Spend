import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock AsyncStorage - must be defined inline in vi.mock
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  },
}));

// Mock expo-local-authentication
vi.mock("expo-local-authentication", () => ({
  hasHardwareAsync: vi.fn(),
  isEnrolledAsync: vi.fn(),
  supportedAuthenticationTypesAsync: vi.fn(),
  authenticateAsync: vi.fn(),
  AuthenticationType: {
    FINGERPRINT: 1,
    FACIAL_RECOGNITION: 2,
    IRIS: 3,
  },
}));

// Mock Platform
vi.mock("react-native", () => ({
  Platform: {
    OS: "ios",
  },
}));

import {
  getBiometricDisplayName,
} from "../biometric-store";

describe("biometric-store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getBiometricDisplayName", () => {
    it("should return Face ID for facial on iOS", () => {
      expect(getBiometricDisplayName("facial")).toBe("Face ID");
    });

    it("should return Touch ID for fingerprint on iOS", () => {
      expect(getBiometricDisplayName("fingerprint")).toBe("Touch ID");
    });

    it("should return Iris Recognition for iris", () => {
      expect(getBiometricDisplayName("iris")).toBe("Iris Recognition");
    });

    it("should return Biometric for none", () => {
      expect(getBiometricDisplayName("none")).toBe("Biometric");
    });
  });
});
