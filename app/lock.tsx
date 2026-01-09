import { useState, useEffect, useCallback } from "react";
import {
  Text,
  View,
  Pressable,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import {
  authenticateWithBiometrics,
  checkBiometricCapabilities,
  getBiometricDisplayName,
  BiometricCapabilities,
} from "@/lib/biometric-store";

export default function LockScreen() {
  const colors = useColors();
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<BiometricCapabilities | null>(null);

  useEffect(() => {
    loadCapabilities();
  }, []);

  useEffect(() => {
    if (capabilities?.isAvailable && capabilities?.isEnrolled) {
      // Auto-trigger authentication on mount
      handleAuthenticate();
    }
  }, [capabilities]);

  const loadCapabilities = async () => {
    const caps = await checkBiometricCapabilities();
    setCapabilities(caps);
  };

  const handleAuthenticate = useCallback(async () => {
    if (isAuthenticating) return;

    setIsAuthenticating(true);
    setError(null);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const result = await authenticateWithBiometrics(
      "Authenticate to access your expenses"
    );

    setIsAuthenticating(false);

    if (result.success) {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      // Navigate back to the app
      router.replace("/(tabs)");
    } else {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      setError(result.error || "Authentication failed");
    }
  }, [isAuthenticating]);

  const getBiometricIcon = () => {
    if (!capabilities) return "lock.fill";
    switch (capabilities.biometryType) {
      case "facial":
        return "faceid";
      case "fingerprint":
        return "touchid";
      default:
        return "lock.fill";
    }
  };

  const biometricName = capabilities
    ? getBiometricDisplayName(capabilities.biometryType)
    : "Biometric";

  return (
    <ScreenContainer edges={["top", "bottom", "left", "right"]}>
      <View style={styles.container}>
        {/* App Icon */}
        <View style={[styles.iconContainer, { backgroundColor: colors.tint }]}>
          <IconSymbol name="dollarsign.circle.fill" size={48} color="#FFFFFF" />
        </View>

        <Text style={[styles.title, { color: colors.foreground }]}>SmartSpend</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Your financial data is protected
        </Text>

        {/* Biometric Icon */}
        <View style={styles.biometricSection}>
          <View style={[styles.biometricIcon, { backgroundColor: colors.surface }]}>
            <IconSymbol name={getBiometricIcon()} size={64} color={colors.tint} />
          </View>
        </View>

        {/* Error Message */}
        {error && (
          <View style={[styles.errorContainer, { backgroundColor: colors.error + "20" }]}>
            <IconSymbol name="exclamationmark.triangle.fill" size={16} color={colors.error} />
            <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
          </View>
        )}

        {/* Authenticate Button */}
        <Pressable
          onPress={handleAuthenticate}
          disabled={isAuthenticating}
          style={({ pressed }) => [
            styles.authButton,
            { backgroundColor: colors.tint },
            pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
            isAuthenticating && { opacity: 0.7 },
          ]}
        >
          {isAuthenticating ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <IconSymbol name={getBiometricIcon()} size={20} color="#FFFFFF" />
              <Text style={styles.authButtonText}>
                Unlock with {biometricName}
              </Text>
            </>
          )}
        </Pressable>

        {/* Help Text */}
        <Text style={[styles.helpText, { color: colors.muted }]}>
          {capabilities?.isAvailable && capabilities?.isEnrolled
            ? `Tap the button above to authenticate with ${biometricName}`
            : "Biometric authentication is not available on this device"}
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    textAlign: "center",
    marginBottom: 48,
  },
  biometricSection: {
    marginBottom: 32,
  },
  biometricIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 24,
    gap: 8,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "500",
  },
  authButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    gap: 10,
    minWidth: 240,
  },
  authButtonText: {
    fontSize: 17,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  helpText: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 24,
    paddingHorizontal: 16,
  },
});
