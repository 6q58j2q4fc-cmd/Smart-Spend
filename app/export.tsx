import { useState, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
  Share,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import {
  exportExpenses,
  getExportHistory,
  getFormatInfo,
  getDestinationInfo,
  type ExportFormat,
  type ExportDestination,
  type ExportRecord,
} from "@/lib/export-store";
import { getExpenses } from "@/lib/expense-store";

type Step = "destination" | "format" | "dateRange" | "confirm";

const DESTINATIONS: ExportDestination[] = ["quickbooks", "quicken", "mint", "ynab", "general"];
const FORMATS: ExportFormat[] = ["csv", "qif", "ofx"];

export default function ExportScreen() {
  const colors = useColors();
  const [step, setStep] = useState<Step>("destination");
  const [selectedDestination, setSelectedDestination] = useState<ExportDestination | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat | null>(null);
  const [dateRange, setDateRange] = useState<"all" | "month" | "quarter" | "year">("all");
  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);
  const [expenseCount, setExpenseCount] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  const loadData = useCallback(async () => {
    const [history, expenses] = await Promise.all([
      getExportHistory(),
      getExpenses(),
    ]);
    setExportHistory(history);
    setExpenseCount(expenses.length);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const getDateRangeValues = (): { start?: string; end?: string } => {
    const now = new Date();
    const end = now.toISOString();

    switch (dateRange) {
      case "month":
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        return { start: monthStart.toISOString(), end };
      case "quarter":
        const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
        return { start: quarterStart.toISOString(), end };
      case "year":
        const yearStart = new Date(now.getFullYear(), 0, 1);
        return { start: yearStart.toISOString(), end };
      default:
        return {};
    }
  };

  const handleExport = async () => {
    if (!selectedDestination || !selectedFormat) return;

    setIsExporting(true);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    try {
      const { start, end } = getDateRangeValues();
      const { content, filename, mimeType } = await exportExpenses(
        selectedFormat,
        selectedDestination,
        start,
        end
      );

      // Share the exported file
      if (Platform.OS === "web") {
        // For web, create a download link
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        Alert.alert("Export Complete", `File "${filename}" has been downloaded.`);
      } else {
        // For mobile, use Share API
        await Share.share({
          message: content,
          title: filename,
        });
      }

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Reset and reload
      setStep("destination");
      setSelectedDestination(null);
      setSelectedFormat(null);
      await loadData();
    } catch (error) {
      console.error("Export error:", error);
      Alert.alert("Export Failed", "There was an error exporting your data. Please try again.");
    }

    setIsExporting(false);
  };

  const renderDestinationStep = () => (
    <>
      <Text style={[styles.stepTitle, { color: colors.foreground }]}>
        Choose Destination
      </Text>
      <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
        Select where you want to import your expenses
      </Text>

      {DESTINATIONS.map((dest) => {
        const info = getDestinationInfo(dest);
        const isSelected = selectedDestination === dest;

        return (
          <Pressable
            key={dest}
            onPress={() => {
              if (Platform.OS !== "web") {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
              setSelectedDestination(dest);
            }}
            style={({ pressed }) => [
              styles.optionCard,
              { backgroundColor: colors.surface },
              isSelected && { borderColor: colors.tint, borderWidth: 2 },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.optionIcon}>{info.icon}</Text>
            <View style={styles.optionInfo}>
              <Text style={[styles.optionName, { color: colors.foreground }]}>
                {info.name}
              </Text>
              <Text style={[styles.optionDesc, { color: colors.muted }]}>
                {info.description}
              </Text>
            </View>
            {isSelected && (
              <IconSymbol name="checkmark.circle.fill" size={24} color={colors.tint} />
            )}
          </Pressable>
        );
      })}

      <Pressable
        onPress={() => selectedDestination && setStep("format")}
        disabled={!selectedDestination}
        style={({ pressed }) => [
          styles.nextButton,
          { backgroundColor: selectedDestination ? colors.tint : colors.border },
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text style={styles.nextButtonText}>Continue</Text>
        <IconSymbol name="chevron.right" size={18} color="#FFFFFF" />
      </Pressable>
    </>
  );

  const renderFormatStep = () => (
    <>
      <Text style={[styles.stepTitle, { color: colors.foreground }]}>
        Choose Format
      </Text>
      <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
        Select the file format for your export
      </Text>

      {FORMATS.map((format) => {
        const info = getFormatInfo(format);
        const isSelected = selectedFormat === format;

        return (
          <Pressable
            key={format}
            onPress={() => {
              if (Platform.OS !== "web") {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
              setSelectedFormat(format);
            }}
            style={({ pressed }) => [
              styles.optionCard,
              { backgroundColor: colors.surface },
              isSelected && { borderColor: colors.tint, borderWidth: 2 },
              pressed && { opacity: 0.9 },
            ]}
          >
            <View style={[styles.formatBadge, { backgroundColor: colors.tint + "20" }]}>
              <Text style={[styles.formatBadgeText, { color: colors.tint }]}>
                .{format.toUpperCase()}
              </Text>
            </View>
            <View style={styles.optionInfo}>
              <Text style={[styles.optionName, { color: colors.foreground }]}>
                {info.name}
              </Text>
              <Text style={[styles.optionDesc, { color: colors.muted }]}>
                {info.description}
              </Text>
              <Text style={[styles.compatibleText, { color: colors.muted }]}>
                Works with: {info.compatibleWith.slice(0, 3).join(", ")}
              </Text>
            </View>
            {isSelected && (
              <IconSymbol name="checkmark.circle.fill" size={24} color={colors.tint} />
            )}
          </Pressable>
        );
      })}

      <View style={styles.buttonRow}>
        <Pressable
          onPress={() => setStep("destination")}
          style={({ pressed }) => [
            styles.backButton,
            { borderColor: colors.border },
            pressed && { opacity: 0.7 },
          ]}
        >
          <IconSymbol name="chevron.left" size={18} color={colors.foreground} />
          <Text style={[styles.backButtonText, { color: colors.foreground }]}>Back</Text>
        </Pressable>

        <Pressable
          onPress={() => selectedFormat && setStep("dateRange")}
          disabled={!selectedFormat}
          style={({ pressed }) => [
            styles.nextButton,
            { backgroundColor: selectedFormat ? colors.tint : colors.border, flex: 1 },
            pressed && { opacity: 0.9 },
          ]}
        >
          <Text style={styles.nextButtonText}>Continue</Text>
          <IconSymbol name="chevron.right" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </>
  );

  const renderDateRangeStep = () => {
    const ranges = [
      { id: "all", label: "All Time", desc: "Export all expenses" },
      { id: "month", label: "This Month", desc: "Current month only" },
      { id: "quarter", label: "This Quarter", desc: "Last 3 months" },
      { id: "year", label: "This Year", desc: "Current year" },
    ] as const;

    return (
      <>
        <Text style={[styles.stepTitle, { color: colors.foreground }]}>
          Select Date Range
        </Text>
        <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
          Choose which expenses to include
        </Text>

        {ranges.map((range) => {
          const isSelected = dateRange === range.id;

          return (
            <Pressable
              key={range.id}
              onPress={() => {
                if (Platform.OS !== "web") {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                setDateRange(range.id);
              }}
              style={({ pressed }) => [
                styles.rangeCard,
                { backgroundColor: colors.surface },
                isSelected && { borderColor: colors.tint, borderWidth: 2 },
                pressed && { opacity: 0.9 },
              ]}
            >
              <View style={styles.rangeInfo}>
                <Text style={[styles.rangeName, { color: colors.foreground }]}>
                  {range.label}
                </Text>
                <Text style={[styles.rangeDesc, { color: colors.muted }]}>
                  {range.desc}
                </Text>
              </View>
              {isSelected && (
                <IconSymbol name="checkmark.circle.fill" size={24} color={colors.tint} />
              )}
            </Pressable>
          );
        })}

        <View style={styles.buttonRow}>
          <Pressable
            onPress={() => setStep("format")}
            style={({ pressed }) => [
              styles.backButton,
              { borderColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <IconSymbol name="chevron.left" size={18} color={colors.foreground} />
            <Text style={[styles.backButtonText, { color: colors.foreground }]}>Back</Text>
          </Pressable>

          <Pressable
            onPress={() => setStep("confirm")}
            style={({ pressed }) => [
              styles.nextButton,
              { backgroundColor: colors.tint, flex: 1 },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.nextButtonText}>Review Export</Text>
            <IconSymbol name="chevron.right" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </>
    );
  };

  const renderConfirmStep = () => {
    const destInfo = selectedDestination ? getDestinationInfo(selectedDestination) : null;
    const formatInfo = selectedFormat ? getFormatInfo(selectedFormat) : null;

    return (
      <>
        <Text style={[styles.stepTitle, { color: colors.foreground }]}>
          Review Export
        </Text>
        <Text style={[styles.stepSubtitle, { color: colors.muted }]}>
          Confirm your export settings
        </Text>

        <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Destination</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>
              {destInfo?.icon} {destInfo?.name}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Format</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>
              {formatInfo?.name} (.{selectedFormat})
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Date Range</Text>
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>
              {dateRange === "all" ? "All Time" : dateRange === "month" ? "This Month" : dateRange === "quarter" ? "This Quarter" : "This Year"}
            </Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.muted }]}>Total Expenses</Text>
            <Text style={[styles.summaryValue, { color: colors.tint }]}>
              {expenseCount} transactions
            </Text>
          </View>
        </View>

        <View style={styles.buttonRow}>
          <Pressable
            onPress={() => setStep("dateRange")}
            style={({ pressed }) => [
              styles.backButton,
              { borderColor: colors.border },
              pressed && { opacity: 0.7 },
            ]}
          >
            <IconSymbol name="chevron.left" size={18} color={colors.foreground} />
            <Text style={[styles.backButtonText, { color: colors.foreground }]}>Back</Text>
          </Pressable>

          <Pressable
            onPress={handleExport}
            disabled={isExporting}
            style={({ pressed }) => [
              styles.exportButton,
              { backgroundColor: colors.success },
              pressed && { opacity: 0.9 },
              isExporting && { opacity: 0.6 },
            ]}
          >
            <IconSymbol name="square.and.arrow.up" size={18} color="#FFFFFF" />
            <Text style={styles.exportButtonText}>
              {isExporting ? "Exporting..." : "Export Now"}
            </Text>
          </Pressable>
        </View>
      </>
    );
  };

  const renderHistory = () => {
    if (exportHistory.length === 0) return null;

    return (
      <View style={styles.historySection}>
        <Text style={[styles.historyTitle, { color: colors.foreground }]}>
          Recent Exports
        </Text>
        {exportHistory.slice(0, 5).map((record) => (
          <View
            key={record.id}
            style={[styles.historyItem, { backgroundColor: colors.surface }]}
          >
            <View style={styles.historyInfo}>
              <Text style={[styles.historyFilename, { color: colors.foreground }]}>
                {record.filename}
              </Text>
              <Text style={[styles.historyMeta, { color: colors.muted }]}>
                {record.expenseCount} expenses · ${record.totalAmount.toFixed(2)}
              </Text>
            </View>
            <Text style={[styles.historyDate, { color: colors.muted }]}>
              {new Date(record.createdAt).toLocaleDateString()}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  // Progress indicator
  const steps: Step[] = ["destination", "format", "dateRange", "confirm"];
  const currentStepIndex = steps.indexOf(step);

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="chevron.left" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Export Data</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        {steps.map((s, index) => (
          <View key={s} style={styles.progressStep}>
            <View
              style={[
                styles.progressDot,
                {
                  backgroundColor: index <= currentStepIndex ? colors.tint : colors.border,
                },
              ]}
            />
            {index < steps.length - 1 && (
              <View
                style={[
                  styles.progressLine,
                  {
                    backgroundColor: index < currentStepIndex ? colors.tint : colors.border,
                  },
                ]}
              />
            )}
          </View>
        ))}
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {step === "destination" && renderDestinationStep()}
        {step === "format" && renderFormatStep()}
        {step === "dateRange" && renderDateRangeStep()}
        {step === "confirm" && renderConfirmStep()}

        {step === "destination" && renderHistory()}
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
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  progressStep: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  progressLine: {
    flex: 1,
    height: 2,
    marginHorizontal: 4,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 4,
  },
  stepSubtitle: {
    fontSize: 15,
    marginBottom: 20,
  },
  optionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  optionInfo: {
    flex: 1,
  },
  optionName: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  optionDesc: {
    fontSize: 13,
  },
  compatibleText: {
    fontSize: 11,
    marginTop: 4,
  },
  formatBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 16,
  },
  formatBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  rangeCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: "transparent",
  },
  rangeInfo: {
    flex: 1,
  },
  rangeName: {
    fontSize: 16,
    fontWeight: "600",
  },
  rangeDesc: {
    fontSize: 13,
    marginTop: 2,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  summaryLabel: {
    fontSize: 14,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  summaryDivider: {
    height: 1,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
  },
  nextButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  exportButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  exportButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  historySection: {
    marginTop: 32,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  historyInfo: {
    flex: 1,
  },
  historyFilename: {
    fontSize: 14,
    fontWeight: "500",
  },
  historyMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  historyDate: {
    fontSize: 12,
  },
});
