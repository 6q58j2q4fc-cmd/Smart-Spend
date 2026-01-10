import { useState, useEffect, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  Alert,
  Platform,
  Linking,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { UserSettings, formatCurrency } from "@/lib/types";
import { getSettings, saveSettings, clearAllData, getExpenses } from "@/lib/expense-store";
import {
  isBiometricEnabled,
  setBiometricEnabled,
  checkBiometricCapabilities,
  getBiometricDisplayName,
  BiometricCapabilities,
} from "@/lib/biometric-store";

const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
];

export default function SettingsScreen() {
  const colors = useColors();
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [expenseCount, setExpenseCount] = useState(0);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const [biometricCapabilities, setBiometricCapabilities] = useState<BiometricCapabilities | null>(null);

  const loadSettings = useCallback(async () => {
    const data = await getSettings();
    setSettings(data);
    const expenses = await getExpenses();
    setExpenseCount(expenses.length);
    
    // Load biometric settings
    const biometricOn = await isBiometricEnabled();
    setBiometricEnabledState(biometricOn);
    const caps = await checkBiometricCapabilities();
    setBiometricCapabilities(caps);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const updateSetting = async <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    if (!settings) return;
    const updated = await saveSettings({ [key]: value });
    setSettings(updated);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const handleCurrencyChange = () => {
    Alert.alert(
      "Select Currency",
      undefined,
      CURRENCIES.map((curr) => ({
        text: `${curr.symbol} ${curr.name}`,
        onPress: () => {
          updateSetting("currency", curr.code);
          updateSetting("currencySymbol", curr.symbol);
        },
      }))
    );
  };

  const handleExportData = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    const expenses = await getExpenses();
    if (expenses.length === 0) {
      Alert.alert("No Data", "You don't have any expenses to export yet.");
      return;
    }

    // Generate CSV content
    const headers = "Date,Vendor,Category,Amount,Notes\n";
    const rows = expenses
      .map(
        (e) =>
          `${e.date},"${e.vendor}",${e.category},${e.amount},"${e.notes || ""}"`
      )
      .join("\n");
    const csv = headers + rows;

    Alert.alert(
      "Export Data",
      `Ready to export ${expenses.length} expenses.\n\nIn a production app, this would save a CSV file or open a share sheet.`,
      [{ text: "OK" }]
    );
  };

  const handleClearData = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }

    Alert.alert(
      "Clear All Data",
      "This will permanently delete all your expenses and chat history. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear All",
          style: "destructive",
          onPress: async () => {
            await clearAllData();
            setExpenseCount(0);
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
            Alert.alert("Data Cleared", "All your data has been deleted.");
          },
        },
      ]
    );
  };

  const handlePrivacyPolicy = () => {
    Alert.alert(
      "Privacy Policy",
      "SmartSpend Tracker stores all your data locally on your device. We do not collect, transmit, or sell any personal information.\n\n• All expense data is stored on-device only\n• Receipt images are deleted after processing\n• No analytics or tracking\n• No account required\n\nYour financial data stays private and under your control.",
      [{ text: "OK" }]
    );
  };

  const handleTerms = () => {
    Alert.alert(
      "Terms of Service",
      "By using SmartSpend Tracker, you agree to the following:\n\n1. This app is for personal budgeting purposes only and does not constitute financial advice.\n\n2. Please consult a qualified financial professional for personalized guidance.\n\n3. We are not responsible for any financial decisions made based on information in this app.\n\n4. All disputes shall be resolved through binding arbitration per AAA rules.\n\n5. This app does not transfer money or provide banking services.",
      [{ text: "I Understand" }]
    );
  };

  const handleBiometricToggle = async (enabled: boolean) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    
    if (enabled && biometricCapabilities && !biometricCapabilities.isEnrolled) {
      Alert.alert(
        "Biometric Not Set Up",
        "Please set up Face ID or Touch ID in your device settings first.",
        [{ text: "OK" }]
      );
      return;
    }
    
    await setBiometricEnabled(enabled);
    setBiometricEnabledState(enabled);
    
    if (enabled) {
      Alert.alert(
        "Biometric Lock Enabled",
        `Your app will now require ${biometricCapabilities ? getBiometricDisplayName(biometricCapabilities.biometryType) : "biometric authentication"} to access.`,
        [{ text: "OK" }]
      );
    }
  };

  if (!settings) {
    return (
      <ScreenContainer>
        <View style={styles.loading}>
          <Text style={{ color: colors.muted }}>Loading...</Text>
        </View>
      </ScreenContainer>
    );
  }

  const currentCurrency = CURRENCIES.find((c) => c.code === settings.currency) || CURRENCIES[0];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Settings</Text>
        </View>

        {/* Profile Section */}
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: colors.tint }]}>
              <IconSymbol name="person.fill" size={32} color="#FFFFFF" />
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.foreground }]}>Local User</Text>
              <Text style={[styles.profileSubtext, { color: colors.muted }]}>
                {expenseCount} {expenseCount === 1 ? "expense" : "expenses"} logged
              </Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={[styles.sectionHeader, { color: colors.muted }]}>MANAGE</Text>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={() => router.push("/budgets" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="chart.pie.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Budgets</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Set limits</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/subscriptions" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="arrow.triangle.2.circlepath" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Subscriptions</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Track recurring</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/bank-sync" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="building.columns.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Bank Sync</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Connect accounts</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/reminders" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="alarm.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Bill Reminders</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Set payment alerts</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/split-expenses" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="person.2.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Split Expenses</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Track shared costs</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/savings-goals" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="target" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Savings Goals</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Track your targets</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/widgets" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="apps.iphone" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Home Screen Widgets</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Quick access</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/receipts" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="doc.text.image.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Receipt Gallery</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>View all receipts</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push("/challenges" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomWidth: 0 },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="flag.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Spending Challenges</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>Gamify savings</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>
        </View>

        {/* Preferences */}
        <Text style={[styles.sectionHeader, { color: colors.muted }]}>PREFERENCES</Text>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={handleCurrencyChange}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="dollarsign.circle.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Currency</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>
                {currentCurrency.symbol} {currentCurrency.code}
              </Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <View style={styles.settingLeft}>
              <IconSymbol name="bell.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Notifications</Text>
            </View>
            <Switch
              value={settings.notificationsEnabled}
              onValueChange={(value) => updateSetting("notificationsEnabled", value)}
              trackColor={{ false: colors.border, true: colors.tint }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Biometric Lock */}
          {biometricCapabilities?.isAvailable && (
            <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
              <View style={styles.settingLeft}>
                <IconSymbol
                  name={biometricCapabilities.biometryType === "facial" ? "faceid" : "touchid"}
                  size={22}
                  color={colors.tint}
                />
                <View>
                  <Text style={[styles.settingLabel, { color: colors.foreground }]}>
                    {getBiometricDisplayName(biometricCapabilities.biometryType)}
                  </Text>
                  <Text style={[styles.settingSubLabel, { color: colors.muted }]}>
                    Require authentication to open app
                  </Text>
                </View>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={handleBiometricToggle}
                trackColor={{ false: colors.border, true: colors.tint }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}
        </View>

        {/* Data Management */}
        <Text style={[styles.sectionHeader, { color: colors.muted }]}>DATA MANAGEMENT</Text>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={() => router.push("/export" as any)}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="square.and.arrow.up" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Export Data</Text>
            </View>
            <View style={styles.settingRight}>
              <Text style={[styles.settingValue, { color: colors.muted }]}>CSV, QIF, OFX</Text>
              <IconSymbol name="chevron.right" size={16} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={handleClearData}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomWidth: 0 },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="trash.fill" size={22} color={colors.error} />
              <Text style={[styles.settingLabel, { color: colors.error }]}>Clear All Data</Text>
            </View>
            <IconSymbol name="chevron.right" size={16} color={colors.muted} />
          </Pressable>
        </View>

        {/* Legal */}
        <Text style={[styles.sectionHeader, { color: colors.muted }]}>LEGAL</Text>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={handlePrivacyPolicy}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="doc.text.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Privacy Policy</Text>
            </View>
            <IconSymbol name="chevron.right" size={16} color={colors.muted} />
          </Pressable>

          <Pressable
            onPress={handleTerms}
            style={({ pressed }) => [
              styles.settingRow,
              { borderBottomWidth: 0 },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name="doc.text.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Terms of Service</Text>
            </View>
            <IconSymbol name="chevron.right" size={16} color={colors.muted} />
          </Pressable>
        </View>

        {/* About */}
        <Text style={[styles.sectionHeader, { color: colors.muted }]}>ABOUT</Text>
        <View style={[styles.section, { backgroundColor: colors.surface }]}>
          <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
            <View style={styles.settingLeft}>
              <IconSymbol name="info.circle.fill" size={22} color={colors.tint} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Version</Text>
            </View>
            <Text style={[styles.settingValue, { color: colors.muted }]}>1.0.0</Text>
          </View>
        </View>

        {/* Disclaimer */}
        <View style={styles.disclaimer}>
          <Text style={[styles.disclaimerText, { color: colors.muted }]}>
            SmartSpend Tracker is for personal budgeting purposes only and does not constitute
            financial advice. Please consult a qualified financial professional for personalized
            guidance. Your data is stored locally on your device and is not shared with third parties.
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingBottom: 32,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
  },
  section: {
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: "hidden",
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: "600",
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: "600",
  },
  profileSubtext: {
    fontSize: 14,
    marginTop: 2,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingLabel: {
    fontSize: 16,
  },
  settingSubLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  settingRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  settingValue: {
    fontSize: 15,
  },
  disclaimer: {
    marginHorizontal: 16,
    marginTop: 24,
    padding: 16,
  },
  disclaimerText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
});
