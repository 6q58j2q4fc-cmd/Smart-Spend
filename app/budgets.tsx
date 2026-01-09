import { useState, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { CategoryId, CATEGORIES, formatCurrency } from "@/lib/types";
import {
  BudgetWithProgress,
  getBudgetsWithProgress,
  saveBudget,
  deleteBudget,
  requestNotificationPermissions,
  getActiveAlerts,
  dismissAlert,
  BudgetAlert,
} from "@/lib/budget-store";

export default function BudgetsScreen() {
  const colors = useColors();
  const [budgets, setBudgets] = useState<BudgetWithProgress[]>([]);
  const [alerts, setAlerts] = useState<BudgetAlert[]>([]);
  const [showAddBudget, setShowAddBudget] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | "total">("total");
  const [budgetAmount, setBudgetAmount] = useState("");

  const loadData = useCallback(async () => {
    const budgetsData = await getBudgetsWithProgress();
    setBudgets(budgetsData);
    const alertsData = await getActiveAlerts();
    setAlerts(alertsData);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleAddBudget = async () => {
    const amount = parseFloat(budgetAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Invalid Amount", "Please enter a valid budget amount");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Request notification permissions
    await requestNotificationPermissions();

    await saveBudget({
      category: selectedCategory,
      amount,
      period: "monthly",
    });

    setBudgetAmount("");
    setShowAddBudget(false);
    loadData();

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleDeleteBudget = (budget: BudgetWithProgress) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    const categoryName =
      budget.category === "total"
        ? "Total"
        : CATEGORIES.find((c) => c.id === budget.category)?.name || budget.category;

    Alert.alert("Delete Budget", `Remove ${categoryName} budget of ${formatCurrency(budget.amount)}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await deleteBudget(budget.id);
          loadData();
        },
      },
    ]);
  };

  const handleDismissAlert = async (alert: BudgetAlert) => {
    await dismissAlert(alert.id);
    loadData();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "exceeded":
        return colors.error;
      case "warning":
        return colors.warning;
      default:
        return colors.success;
    }
  };

  const getCategoryName = (category: CategoryId | "total") => {
    if (category === "total") return "Total Monthly";
    return CATEGORIES.find((c) => c.id === category)?.name || category;
  };

  const getCategoryColor = (category: CategoryId | "total") => {
    if (category === "total") return colors.tint;
    return CATEGORIES.find((c) => c.id === category)?.color || colors.muted;
  };

  // Get categories that don't have budgets yet
  const hasTotalBudget = budgets.some((b) => b.category === "total");
  const availableCategories: Array<{ id: CategoryId | "total"; name: string }> = [
    ...(hasTotalBudget ? [] : [{ id: "total" as const, name: "Total Monthly" }]),
    ...CATEGORIES.filter((c) => !budgets.some((b) => b.category === c.id)).map((c) => ({ id: c.id, name: c.name })),
  ];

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Budgets</Text>
        <Pressable
          onPress={() => setShowAddBudget(true)}
          style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="plus.circle.fill" size={28} color={colors.tint} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Active Alerts */}
        {alerts.length > 0 && (
          <View style={styles.alertsSection}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Active Alerts</Text>
            {alerts.map((alert) => (
              <View
                key={alert.id}
                style={[
                  styles.alertCard,
                  {
                    backgroundColor: alert.type === "exceeded" ? colors.error + "15" : colors.warning + "15",
                    borderColor: alert.type === "exceeded" ? colors.error : colors.warning,
                  },
                ]}
              >
                <View style={styles.alertContent}>
                  <Text style={[styles.alertTitle, { color: alert.type === "exceeded" ? colors.error : colors.warning }]}>
                    {alert.type === "exceeded" ? "🚨 Budget Exceeded" : "⚠️ Budget Warning"}
                  </Text>
                  <Text style={[styles.alertText, { color: colors.foreground }]}>
                    {getCategoryName(alert.category)}: {formatCurrency(alert.spent)} of {formatCurrency(alert.amount)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => handleDismissAlert(alert)}
                  style={({ pressed }) => [styles.dismissButton, pressed && { opacity: 0.6 }]}
                >
                  <IconSymbol name="xmark" size={18} color={colors.muted} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {/* Budget List */}
        {budgets.length > 0 ? (
          <View style={styles.budgetsSection}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your Budgets</Text>
            {budgets.map((budget) => (
              <Pressable
                key={budget.id}
                onLongPress={() => handleDeleteBudget(budget)}
                style={[styles.budgetCard, { backgroundColor: colors.surface }]}
              >
                <View style={styles.budgetHeader}>
                  <View style={styles.budgetInfo}>
                    <View style={[styles.categoryDot, { backgroundColor: getCategoryColor(budget.category) }]} />
                    <Text style={[styles.budgetCategory, { color: colors.foreground }]}>
                      {getCategoryName(budget.category)}
                    </Text>
                  </View>
                  <Pressable onPress={() => handleDeleteBudget(budget)} hitSlop={8}>
                    <IconSymbol name="trash.fill" size={18} color={colors.muted} />
                  </Pressable>
                </View>

                <View style={styles.budgetAmounts}>
                  <Text style={[styles.spentAmount, { color: colors.foreground }]}>
                    {formatCurrency(budget.spent)}
                  </Text>
                  <Text style={[styles.budgetTotal, { color: colors.muted }]}>
                    of {formatCurrency(budget.amount)}
                  </Text>
                </View>

                <View style={styles.progressContainer}>
                  <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: getStatusColor(budget.status),
                          width: `${Math.min(budget.percentage, 100)}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.percentageText, { color: getStatusColor(budget.status) }]}>
                    {budget.percentage.toFixed(0)}%
                  </Text>
                </View>

                <View style={styles.budgetFooter}>
                  <Text style={[styles.remainingText, { color: colors.muted }]}>
                    {budget.remaining > 0
                      ? `${formatCurrency(budget.remaining)} remaining`
                      : `${formatCurrency(Math.abs(budget.remaining))} over budget`}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(budget.status) + "20" }]}>
                    <Text style={[styles.statusText, { color: getStatusColor(budget.status) }]}>
                      {budget.status === "exceeded" ? "Over" : budget.status === "warning" ? "Warning" : "On Track"}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <IconSymbol name="dollarsign.circle.fill" size={48} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No budgets set</Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              Set spending limits to get alerts when you're approaching or exceeding your budget.
            </Text>
            <Pressable
              onPress={() => setShowAddBudget(true)}
              style={({ pressed }) => [
                styles.emptyButton,
                { backgroundColor: colors.tint },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.emptyButtonText}>Add Your First Budget</Text>
            </Pressable>
          </View>
        )}

        {/* Info Card */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
          <IconSymbol name="bell.fill" size={20} color={colors.tint} />
          <Text style={[styles.infoText, { color: colors.muted }]}>
            You'll receive notifications when you reach 80% of your budget (warning) and when you exceed 100%.
          </Text>
        </View>
      </ScrollView>

      {/* Add Budget Modal */}
      {showAddBudget && (
        <View style={[styles.modalOverlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Add Budget</Text>
              <Pressable onPress={() => setShowAddBudget(false)}>
                <IconSymbol name="xmark" size={24} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>CATEGORY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
              <View style={styles.categoryList}>
                {availableCategories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategory(cat.id)}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: selectedCategory === cat.id ? colors.tint : colors.surface,
                        borderColor: selectedCategory === cat.id ? colors.tint : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        { color: selectedCategory === cat.id ? "#FFFFFF" : colors.foreground },
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>MONTHLY LIMIT</Text>
            <View style={[styles.amountInput, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.currencySymbol, { color: colors.foreground }]}>$</Text>
              <TextInput
                style={[styles.amountField, { color: colors.foreground }]}
                value={budgetAmount}
                onChangeText={setBudgetAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.muted}
              />
            </View>

            <Pressable
              onPress={handleAddBudget}
              disabled={!budgetAmount}
              style={({ pressed }) => [
                styles.saveButton,
                { backgroundColor: budgetAmount ? colors.tint : colors.muted },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.saveButtonText}>Save Budget</Text>
            </Pressable>
          </View>
        </View>
      )}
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
  addButton: {
    padding: 4,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  alertsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 12,
  },
  alertCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 2,
  },
  alertText: {
    fontSize: 13,
  },
  dismissButton: {
    padding: 8,
  },
  budgetsSection: {
    marginBottom: 24,
  },
  budgetCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  budgetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  budgetInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  budgetCategory: {
    fontSize: 16,
    fontWeight: "600",
  },
  budgetAmounts: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 12,
  },
  spentAmount: {
    fontSize: 28,
    fontWeight: "700",
  },
  budgetTotal: {
    fontSize: 16,
    marginLeft: 8,
  },
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  progressBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginRight: 12,
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  percentageText: {
    fontSize: 14,
    fontWeight: "600",
    width: 45,
    textAlign: "right",
  },
  budgetFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  remainingText: {
    fontSize: 13,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  emptyState: {
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  emptyButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  modalOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  categoryScroll: {
    marginBottom: 20,
    marginHorizontal: -24,
    paddingHorizontal: 24,
  },
  categoryList: {
    flexDirection: "row",
    gap: 8,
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
  amountInput: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    marginBottom: 24,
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
  saveButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 30,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
});
