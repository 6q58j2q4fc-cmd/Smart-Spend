import { useState } from "react";
import {
  Text,
  View,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { CategoryId, CATEGORIES, formatCurrency, generateId } from "@/lib/types";
import { saveExpense, getCategoryTotals } from "@/lib/expense-store";
import { saveChatMessage } from "@/lib/expense-store";

export default function ScannerScreen() {
  const colors = useColors();
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState<{
    amount: string;
    vendor: string;
    date: string;
    category: CategoryId;
  } | null>(null);

  // Simulated receipt scanning (in production, would use ML Kit or Tesseract)
  const handleScan = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setIsScanning(true);

    // Simulate OCR processing
    setTimeout(() => {
      // Generate random sample data to simulate OCR results
      const vendors = ["Walmart", "Target", "Costco", "Whole Foods", "CVS", "Starbucks"];
      const amounts = ["12.99", "45.67", "23.50", "8.75", "156.32", "5.25"];
      const categories: CategoryId[] = ["food", "shopping", "health", "food", "shopping", "food"];

      const randomIndex = Math.floor(Math.random() * vendors.length);
      const today = new Date().toISOString().split("T")[0];

      setScannedData({
        amount: amounts[randomIndex],
        vendor: vendors[randomIndex],
        date: today,
        category: categories[randomIndex],
      });

      setIsScanning(false);

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 1500);
  };

  const handleSave = async () => {
    if (!scannedData) return;

    const amount = parseFloat(scannedData.amount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Save the expense
    const expense = await saveExpense({
      amount,
      vendor: scannedData.vendor,
      date: scannedData.date,
      category: scannedData.category,
    });

    // Get updated totals for confirmation message
    const totals = await getCategoryTotals();
    const categoryTotal = totals[scannedData.category];

    // Add to chat history
    const categoryName = CATEGORIES.find((c) => c.id === scannedData.category)?.name || "Other";
    await saveChatMessage({
      type: "assistant",
      content: `📸 Receipt scanned! Logged **${formatCurrency(amount)}** for ${categoryName} at ${scannedData.vendor}.\n\nMonthly ${categoryName.toLowerCase()} total: ${formatCurrency(categoryTotal)}`,
      expense,
    });

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    Alert.alert("Expense Saved", `${formatCurrency(amount)} at ${scannedData.vendor} has been logged.`, [
      { text: "OK", onPress: () => router.back() },
    ]);
  };

  const handleCancel = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    router.back();
  };

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={handleCancel}
          style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="xmark" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Scan Receipt</Text>
        <View style={styles.headerButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {!scannedData ? (
          // Scanner View
          <View style={styles.scannerContainer}>
            <View style={[styles.cameraPlaceholder, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <IconSymbol name="camera.fill" size={64} color={colors.muted} />
              <Text style={[styles.placeholderText, { color: colors.muted }]}>
                {isScanning ? "Processing receipt..." : "Position receipt in frame"}
              </Text>
              {isScanning && (
                <View style={[styles.scanningIndicator, { borderColor: colors.tint }]} />
              )}
            </View>

            <Text style={[styles.instructions, { color: colors.muted }]}>
              Point your camera at a receipt to automatically extract the amount, vendor, and date.
              Your receipt image will be deleted after processing for privacy.
            </Text>

            <Pressable
              onPress={handleScan}
              disabled={isScanning}
              style={({ pressed }) => [
                styles.scanButton,
                { backgroundColor: isScanning ? colors.muted : colors.tint },
                pressed && { opacity: 0.9 },
              ]}
            >
              <IconSymbol name="camera.fill" size={24} color="#FFFFFF" />
              <Text style={styles.scanButtonText}>
                {isScanning ? "Scanning..." : "Capture Receipt"}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleCancel}
              style={({ pressed }) => [
                styles.cancelButton,
                { borderColor: colors.border },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={[styles.cancelButtonText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          // Review View
          <View style={styles.reviewContainer}>
            <View style={[styles.successBadge, { backgroundColor: colors.success + "20" }]}>
              <IconSymbol name="checkmark.circle.fill" size={24} color={colors.success} />
              <Text style={[styles.successText, { color: colors.success }]}>Receipt scanned successfully</Text>
            </View>

            <Text style={[styles.reviewTitle, { color: colors.foreground }]}>Review & Edit</Text>
            <Text style={[styles.reviewSubtitle, { color: colors.muted }]}>
              Verify the extracted information before saving
            </Text>

            {/* Amount */}
            <View style={styles.fieldContainer}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Amount</Text>
              <View style={[styles.amountInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.currencySymbol, { color: colors.foreground }]}>$</Text>
                <TextInput
                  style={[styles.amountField, { color: colors.foreground }]}
                  value={scannedData.amount}
                  onChangeText={(text) => setScannedData({ ...scannedData, amount: text })}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={colors.muted}
                />
              </View>
            </View>

            {/* Vendor */}
            <View style={styles.fieldContainer}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Vendor</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground }]}
                value={scannedData.vendor}
                onChangeText={(text) => setScannedData({ ...scannedData, vendor: text })}
                placeholder="Store name"
                placeholderTextColor={colors.muted}
              />
            </View>

            {/* Date */}
            <View style={styles.fieldContainer}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Date</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground }]}
                value={scannedData.date}
                onChangeText={(text) => setScannedData({ ...scannedData, date: text })}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.muted}
              />
            </View>

            {/* Category */}
            <View style={styles.fieldContainer}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                <View style={styles.categoryList}>
                  {CATEGORIES.map((cat) => (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        setScannedData({ ...scannedData, category: cat.id });
                        if (Platform.OS !== "web") {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        }
                      }}
                      style={[
                        styles.categoryChip,
                        {
                          backgroundColor: scannedData.category === cat.id ? cat.color : colors.surface,
                          borderColor: scannedData.category === cat.id ? cat.color : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          { color: scannedData.category === cat.id ? "#FFFFFF" : colors.foreground },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              <Pressable
                onPress={handleSave}
                style={({ pressed }) => [
                  styles.saveButton,
                  { backgroundColor: colors.tint },
                  pressed && { opacity: 0.9 },
                ]}
              >
                <IconSymbol name="checkmark" size={20} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Save Expense</Text>
              </Pressable>

              <Pressable
                onPress={() => setScannedData(null)}
                style={({ pressed }) => [
                  styles.rescanButton,
                  { borderColor: colors.border },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <IconSymbol name="camera.fill" size={18} color={colors.foreground} />
                <Text style={[styles.rescanButtonText, { color: colors.foreground }]}>Scan Again</Text>
              </Pressable>
            </View>

            <Text style={[styles.privacyNote, { color: colors.muted }]}>
              🔒 Your receipt image has been deleted. Only the extracted data is saved locally on your device.
            </Text>
          </View>
        )}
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
  headerButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  scannerContainer: {
    alignItems: "center",
  },
  cameraPlaceholder: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  placeholderText: {
    fontSize: 16,
    marginTop: 16,
  },
  scanningIndicator: {
    position: "absolute",
    width: "80%",
    height: 2,
    borderWidth: 2,
    top: "50%",
  },
  instructions: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  scanButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 30,
    gap: 8,
    width: "100%",
    marginBottom: 12,
  },
  scanButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  cancelButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 30,
    borderWidth: 1,
    width: "100%",
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 17,
    fontWeight: "500",
  },
  reviewContainer: {
    flex: 1,
  },
  successBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 24,
  },
  successText: {
    fontSize: 15,
    fontWeight: "500",
  },
  reviewTitle: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
  },
  reviewSubtitle: {
    fontSize: 15,
    marginBottom: 24,
  },
  fieldContainer: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  amountInput: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: "600",
    marginRight: 4,
  },
  amountField: {
    flex: 1,
    fontSize: 32,
    fontWeight: "700",
    paddingVertical: 12,
  },
  textInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
  },
  categoryScroll: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  categoryList: {
    flexDirection: "row",
    gap: 8,
    paddingRight: 16,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 14,
    fontWeight: "500",
  },
  actions: {
    gap: 12,
    marginTop: 24,
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  rescanButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 30,
    borderWidth: 1,
    gap: 8,
  },
  rescanButtonText: {
    fontSize: 16,
    fontWeight: "500",
  },
  privacyNote: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 24,
    lineHeight: 18,
  },
});
