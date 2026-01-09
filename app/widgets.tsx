import { useState, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
  Switch,
  Image,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";

const WIDGET_SETTINGS_KEY = "@smartspend_widget_settings";

interface WidgetSettings {
  dailySpendingEnabled: boolean;
  upcomingBillsEnabled: boolean;
  budgetProgressEnabled: boolean;
  savingsGoalsEnabled: boolean;
  showCurrency: boolean;
  refreshInterval: number; // minutes
}

const DEFAULT_SETTINGS: WidgetSettings = {
  dailySpendingEnabled: true,
  upcomingBillsEnabled: true,
  budgetProgressEnabled: false,
  savingsGoalsEnabled: false,
  showCurrency: true,
  refreshInterval: 15,
};

interface WidgetInfo {
  id: keyof Pick<WidgetSettings, "dailySpendingEnabled" | "upcomingBillsEnabled" | "budgetProgressEnabled" | "savingsGoalsEnabled">;
  name: string;
  description: string;
  icon: string;
  preview: string;
  size: "small" | "medium" | "large";
}

const WIDGETS: WidgetInfo[] = [
  {
    id: "dailySpendingEnabled",
    name: "Daily Spending",
    description: "Shows today's spending total and comparison to daily average",
    icon: "💰",
    preview: "Today: $45.20 • Avg: $52.00",
    size: "small",
  },
  {
    id: "upcomingBillsEnabled",
    name: "Upcoming Bills",
    description: "Displays your next 3 upcoming bill reminders",
    icon: "📅",
    preview: "Rent due in 3 days • $1,200",
    size: "medium",
  },
  {
    id: "budgetProgressEnabled",
    name: "Budget Progress",
    description: "Shows progress bars for your top spending categories",
    icon: "📊",
    preview: "Food: 75% • Shopping: 45%",
    size: "medium",
  },
  {
    id: "savingsGoalsEnabled",
    name: "Savings Goals",
    description: "Displays progress toward your savings goals",
    icon: "🎯",
    preview: "Vacation: $500 / $2,000",
    size: "small",
  },
];

export default function WidgetsScreen() {
  const colors = useColors();
  const [settings, setSettings] = useState<WidgetSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    try {
      const data = await AsyncStorage.getItem(WIDGET_SETTINGS_KEY);
      if (data) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(data) });
      }
    } catch (error) {
      console.error("Error loading widget settings:", error);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const saveSettings = async (newSettings: WidgetSettings) => {
    setSettings(newSettings);
    await AsyncStorage.setItem(WIDGET_SETTINGS_KEY, JSON.stringify(newSettings));
  };

  const toggleWidget = async (widgetId: keyof WidgetSettings) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const newSettings = {
      ...settings,
      [widgetId]: !settings[widgetId],
    };
    await saveSettings(newSettings);
  };

  const handleAddWidget = () => {
    if (Platform.OS === "web") {
      Alert.alert(
        "Widgets Not Available",
        "Home screen widgets are only available on iOS and Android devices. Please use the Expo Go app on your phone to add widgets."
      );
      return;
    }

    Alert.alert(
      "Add Widget to Home Screen",
      Platform.OS === "ios"
        ? "To add a widget:\n\n1. Go to your home screen\n2. Long press on empty space\n3. Tap the + button\n4. Search for 'SmartSpend'\n5. Choose your widget size\n6. Tap 'Add Widget'"
        : "To add a widget:\n\n1. Go to your home screen\n2. Long press on empty space\n3. Tap 'Widgets'\n4. Find 'SmartSpend'\n5. Drag the widget to your home screen",
      [{ text: "Got it!" }]
    );
  };

  const renderWidgetCard = (widget: WidgetInfo) => {
    const isEnabled = settings[widget.id];
    
    return (
      <View
        key={widget.id}
        style={[
          styles.widgetCard,
          { backgroundColor: colors.surface },
          isEnabled && { borderColor: colors.tint, borderWidth: 2 },
        ]}
      >
        <View style={styles.widgetHeader}>
          <View style={styles.widgetLeft}>
            <Text style={styles.widgetIcon}>{widget.icon}</Text>
            <View>
              <Text style={[styles.widgetName, { color: colors.foreground }]}>{widget.name}</Text>
              <View style={[styles.sizeBadge, { backgroundColor: colors.tint + "20" }]}>
                <Text style={[styles.sizeText, { color: colors.tint }]}>{widget.size}</Text>
              </View>
            </View>
          </View>
          <Switch
            value={isEnabled}
            onValueChange={() => toggleWidget(widget.id)}
            trackColor={{ false: colors.border, true: colors.tint }}
            thumbColor="#FFFFFF"
          />
        </View>
        
        <Text style={[styles.widgetDescription, { color: colors.muted }]}>
          {widget.description}
        </Text>

        {/* Widget Preview */}
        <View style={[styles.widgetPreview, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.previewHeader}>
            <Text style={[styles.previewTitle, { color: colors.foreground }]}>
              {widget.name}
            </Text>
            <Text style={styles.previewLogo}>💵</Text>
          </View>
          <Text style={[styles.previewContent, { color: colors.muted }]}>
            {widget.preview}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="chevron.left" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Home Screen Widgets</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Info Banner */}
        <View style={[styles.infoBanner, { backgroundColor: colors.tint + "15" }]}>
          <IconSymbol name="apps.iphone" size={32} color={colors.tint} />
          <View style={styles.infoText}>
            <Text style={[styles.infoTitle, { color: colors.foreground }]}>
              Quick Access to Your Finances
            </Text>
            <Text style={[styles.infoSubtitle, { color: colors.muted }]}>
              Add widgets to your home screen for at-a-glance spending updates
            </Text>
          </View>
        </View>

        {/* Add Widget Button */}
        <Pressable
          onPress={handleAddWidget}
          style={({ pressed }) => [
            styles.addButton,
            { backgroundColor: colors.tint },
            pressed && { opacity: 0.9 },
          ]}
        >
          <IconSymbol name="plus.circle.fill" size={22} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Add Widget to Home Screen</Text>
        </Pressable>

        {/* Available Widgets */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Available Widgets</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
          Enable widgets below, then add them to your home screen
        </Text>

        {WIDGETS.map(renderWidgetCard)}

        {/* Widget Settings */}
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>
          Widget Settings
        </Text>

        <View style={[styles.settingsCard, { backgroundColor: colors.surface }]}>
          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Show Currency Symbol</Text>
              <Text style={[styles.settingDescription, { color: colors.muted }]}>
                Display $ before amounts
              </Text>
            </View>
            <Switch
              value={settings.showCurrency}
              onValueChange={() => {
                const newSettings = { ...settings, showCurrency: !settings.showCurrency };
                saveSettings(newSettings);
              }}
              trackColor={{ false: colors.border, true: colors.tint }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.settingRow}>
            <View>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Refresh Interval</Text>
              <Text style={[styles.settingDescription, { color: colors.muted }]}>
                How often widgets update
              </Text>
            </View>
            <View style={styles.intervalOptions}>
              {[15, 30, 60].map((interval) => (
                <Pressable
                  key={interval}
                  onPress={() => {
                    const newSettings = { ...settings, refreshInterval: interval };
                    saveSettings(newSettings);
                  }}
                  style={[
                    styles.intervalOption,
                    { borderColor: colors.border },
                    settings.refreshInterval === interval && {
                      backgroundColor: colors.tint,
                      borderColor: colors.tint,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.intervalText,
                      {
                        color: settings.refreshInterval === interval ? "#FFFFFF" : colors.foreground,
                      },
                    ]}
                  >
                    {interval}m
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* Platform Note */}
        <View style={[styles.noteCard, { backgroundColor: colors.surface }]}>
          <IconSymbol name="info.circle.fill" size={20} color={colors.muted} />
          <Text style={[styles.noteText, { color: colors.muted }]}>
            {Platform.OS === "web"
              ? "Widgets are only available on iOS and Android. Use the Expo Go app to access widgets on your mobile device."
              : Platform.OS === "ios"
              ? "Widgets require iOS 14 or later. Long press on your home screen to add widgets."
              : "Widgets require Android 8.0 or later. Long press on your home screen to add widgets."}
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
    gap: 16,
  },
  infoText: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  infoSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginBottom: 24,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  widgetCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  widgetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  widgetLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  widgetIcon: {
    fontSize: 32,
  },
  widgetName: {
    fontSize: 16,
    fontWeight: "600",
  },
  sizeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
    alignSelf: "flex-start",
  },
  sizeText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  widgetDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  widgetPreview: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  previewTitle: {
    fontSize: 13,
    fontWeight: "600",
  },
  previewLogo: {
    fontSize: 16,
  },
  previewContent: {
    fontSize: 14,
  },
  settingsCard: {
    borderRadius: 12,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: "500",
  },
  settingDescription: {
    fontSize: 13,
    marginTop: 2,
  },
  intervalOptions: {
    flexDirection: "row",
    gap: 8,
  },
  intervalOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  intervalText: {
    fontSize: 14,
    fontWeight: "500",
  },
  noteCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
    gap: 12,
  },
  noteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
});
