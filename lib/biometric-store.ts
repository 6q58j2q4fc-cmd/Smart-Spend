import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

const BIOMETRIC_ENABLED_KEY = "@smartspend_biometric_enabled";
const BIOMETRIC_AUTHENTICATED_KEY = "@smartspend_biometric_authenticated";

export interface BiometricCapabilities {
  isAvailable: boolean;
  biometryType: "fingerprint" | "facial" | "iris" | "none";
  isEnrolled: boolean;
}

/**
 * Check if biometric authentication is available on the device
 */
export async function checkBiometricCapabilities(): Promise<BiometricCapabilities> {
  // On web, biometrics are not available
  if (Platform.OS === "web") {
    return {
      isAvailable: false,
      biometryType: "none",
      isEnrolled: false,
    };
  }

  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    const supportedTypes = await LocalAuthentication.supportedAuthenticationTypesAsync();

    let biometryType: BiometricCapabilities["biometryType"] = "none";
    
    if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      biometryType = "facial";
    } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      biometryType = "fingerprint";
    } else if (supportedTypes.includes(LocalAuthentication.AuthenticationType.IRIS)) {
      biometryType = "iris";
    }

    return {
      isAvailable: hasHardware,
      biometryType,
      isEnrolled,
    };
  } catch (error) {
    console.error("Error checking biometric capabilities:", error);
    return {
      isAvailable: false,
      biometryType: "none",
      isEnrolled: false,
    };
  }
}

/**
 * Get the display name for the biometric type
 */
export function getBiometricDisplayName(type: BiometricCapabilities["biometryType"]): string {
  switch (type) {
    case "facial":
      return Platform.OS === "ios" ? "Face ID" : "Face Recognition";
    case "fingerprint":
      return Platform.OS === "ios" ? "Touch ID" : "Fingerprint";
    case "iris":
      return "Iris Recognition";
    default:
      return "Biometric";
  }
}

/**
 * Check if biometric lock is enabled by the user
 */
export async function isBiometricEnabled(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(BIOMETRIC_ENABLED_KEY);
    return value === "true";
  } catch (error) {
    console.error("Error reading biometric setting:", error);
    return false;
  }
}

/**
 * Enable or disable biometric lock
 */
export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(BIOMETRIC_ENABLED_KEY, enabled ? "true" : "false");
    // Reset authentication state when toggling
    if (!enabled) {
      await AsyncStorage.setItem(BIOMETRIC_AUTHENTICATED_KEY, "true");
    }
  } catch (error) {
    console.error("Error saving biometric setting:", error);
    throw error;
  }
}

/**
 * Check if user has authenticated in current session
 */
export async function isSessionAuthenticated(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(BIOMETRIC_AUTHENTICATED_KEY);
    return value === "true";
  } catch (error) {
    console.error("Error reading authentication state:", error);
    return false;
  }
}

/**
 * Set session authentication state
 */
export async function setSessionAuthenticated(authenticated: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(BIOMETRIC_AUTHENTICATED_KEY, authenticated ? "true" : "false");
  } catch (error) {
    console.error("Error saving authentication state:", error);
    throw error;
  }
}

/**
 * Reset authentication state (call when app goes to background)
 */
export async function resetAuthentication(): Promise<void> {
  try {
    const isEnabled = await isBiometricEnabled();
    if (isEnabled) {
      await AsyncStorage.setItem(BIOMETRIC_AUTHENTICATED_KEY, "false");
    }
  } catch (error) {
    console.error("Error resetting authentication:", error);
  }
}

/**
 * Authenticate using biometrics
 */
export async function authenticateWithBiometrics(
  reason: string = "Authenticate to access SmartSpend"
): Promise<{ success: boolean; error?: string }> {
  // On web, skip biometrics
  if (Platform.OS === "web") {
    return { success: true };
  }

  try {
    const capabilities = await checkBiometricCapabilities();
    
    if (!capabilities.isAvailable || !capabilities.isEnrolled) {
      return { 
        success: false, 
        error: "Biometric authentication is not available on this device" 
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: "Cancel",
      disableDeviceFallback: false, // Allow passcode fallback
      fallbackLabel: "Use Passcode",
    });

    if (result.success) {
      await setSessionAuthenticated(true);
      return { success: true };
    } else {
      let error = "Authentication failed";
      if (result.error === "user_cancel") {
        error = "Authentication cancelled";
      } else if (result.error === "lockout") {
        error = "Too many attempts. Please try again later.";
      } else if (result.error === "user_fallback") {
        error = "Passcode required";
      }
      return { success: false, error };
    }
  } catch (error) {
    console.error("Biometric authentication error:", error);
    return { 
      success: false, 
      error: "An error occurred during authentication" 
    };
  }
}

/**
 * Check if authentication is required
 */
export async function requiresAuthentication(): Promise<boolean> {
  const isEnabled = await isBiometricEnabled();
  if (!isEnabled) {
    return false;
  }
  
  const isAuthenticated = await isSessionAuthenticated();
  return !isAuthenticated;
}
