import { useState, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  Alert,
  Platform,
  Modal,
  Animated,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { formatCurrency } from "@/lib/types";
import {
  SavingsGoal,
  GoalCategory,
  GOAL_CATEGORIES,
  getSavingsGoals,
  saveSavingsGoal,
  deleteSavingsGoal,
  addContribution,
  withdrawFromGoal,
  getProgress,
  getRemainingAmount,
  getDaysUntilTarget,
  getRequiredMonthlyContribution,
  getTotalSavings,
  formatGoalProgress,
} from "@/lib/savings-store";

export default function SavingsGoalsScreen() {
  const colors = useColors();
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [totalSavings, setTotalSavings] = useState(0);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [showContribute, setShowContribute] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<SavingsGoal | null>(null);

  // Form state
  const [goalName, setGoalName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [initialAmount, setInitialAmount] = useState("");
  const [category, setCategory] = useState<GoalCategory>("vacation");
  const [targetDate, setTargetDate] = useState("");
  const [contributionAmount, setContributionAmount] = useState("");
  const [contributionNote, setContributionNote] = useState("");

  const loadData = useCallback(async () => {
    const [goalsData, total] = await Promise.all([
      getSavingsGoals(),
      getTotalSavings(),
    ]);
    setGoals(goalsData);
    setTotalSavings(total);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const resetGoalForm = () => {
    setGoalName("");
    setTargetAmount("");
    setInitialAmount("");
    setCategory("vacation");
    setTargetDate("");
  };

  const resetContributionForm = () => {
    setContributionAmount("");
    setContributionNote("");
    setSelectedGoal(null);
  };

  const handleAddGoal = async () => {
    if (!goalName.trim()) {
      Alert.alert("Error", "Please enter a goal name");
      return;
    }

    const target = parseFloat(targetAmount);
    if (isNaN(target) || target <= 0) {
      Alert.alert("Error", "Please enter a valid target amount");
      return;
    }

    const initial = parseFloat(initialAmount) || 0;
    const categoryInfo = GOAL_CATEGORIES.find((c) => c.id === category)!;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    await saveSavingsGoal({
      name: goalName.trim(),
      targetAmount: target,
      currentAmount: initial,
      category,
      targetDate: targetDate || undefined,
      icon: categoryInfo.icon,
      color: categoryInfo.color,
    });

    setShowAddGoal(false);
    resetGoalForm();
    loadData();

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleContribute = async (isWithdraw: boolean = false) => {
    if (!selectedGoal) return;

    const amount = parseFloat(contributionAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }

    if (isWithdraw && amount > selectedGoal.currentAmount) {
      Alert.alert("Error", "Cannot withdraw more than current balance");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    if (isWithdraw) {
      await withdrawFromGoal(selectedGoal.id, amount, contributionNote);
    } else {
      const result = await addContribution(selectedGoal.id, amount, contributionNote);
      if (result && getProgress(result) >= 100) {
        Alert.alert("🎉 Congratulations!", `You've reached your goal for "${selectedGoal.name}"!`);
      }
    }

    setShowContribute(false);
    resetContributionForm();
    loadData();

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleDeleteGoal = (goal: SavingsGoal) => {
    Alert.alert(
      "Delete Goal",
      `Delete "${goal.name}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteSavingsGoal(goal.id);
            loadData();
          },
        },
      ]
    );
  };

  const openContribute = (goal: SavingsGoal) => {
    setSelectedGoal(goal);
    setShowContribute(true);
  };

  const renderProgressBar = (goal: SavingsGoal) => {
    const progress = getProgress(goal);
    return (
      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(100, progress)}%`, backgroundColor: goal.color },
            ]}
          />
        </View>
        <Text style={[styles.progressText, { color: colors.muted }]}>
          {progress.toFixed(0)}%
        </Text>
      </View>
    );
  };

  const renderGoalCard = (goal: SavingsGoal) => {
    const progress = getProgress(goal);
    const remaining = getRemainingAmount(goal);
    const daysLeft = getDaysUntilTarget(goal);
    const monthlyNeeded = getRequiredMonthlyContribution(goal);
    const isCompleted = progress >= 100;

    return (
      <View
        key={goal.id}
        style={[
          styles.goalCard,
          { backgroundColor: colors.surface },
          isCompleted && { borderColor: colors.success, borderWidth: 2 },
        ]}
      >
        <View style={styles.goalHeader}>
          <View style={styles.goalLeft}>
            <View style={[styles.goalIcon, { backgroundColor: goal.color + "20" }]}>
              <Text style={styles.goalIconText}>{goal.icon}</Text>
            </View>
            <View>
              <Text style={[styles.goalName, { color: colors.foreground }]}>{goal.name}</Text>
              <Text style={[styles.goalStatus, { color: isCompleted ? colors.success : colors.muted }]}>
                {formatGoalProgress(goal)}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => handleDeleteGoal(goal)}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <IconSymbol name="trash.fill" size={18} color={colors.error} />
          </Pressable>
        </View>

        {renderProgressBar(goal)}

        <View style={styles.goalAmounts}>
          <View>
            <Text style={[styles.amountLabel, { color: colors.muted }]}>Saved</Text>
            <Text style={[styles.amountValue, { color: goal.color }]}>
              {formatCurrency(goal.currentAmount)}
            </Text>
          </View>
          <View style={styles.amountDivider}>
            <Text style={[styles.amountDividerText, { color: colors.muted }]}>of</Text>
          </View>
          <View>
            <Text style={[styles.amountLabel, { color: colors.muted }]}>Goal</Text>
            <Text style={[styles.amountValue, { color: colors.foreground }]}>
              {formatCurrency(goal.targetAmount)}
            </Text>
          </View>
        </View>

        {!isCompleted && (
          <View style={[styles.goalStats, { borderTopColor: colors.border }]}>
            <View style={styles.stat}>
              <Text style={[styles.statValue, { color: colors.foreground }]}>
                {formatCurrency(remaining)}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>remaining</Text>
            </View>
            {daysLeft !== null && (
              <View style={styles.stat}>
                <Text style={[styles.statValue, { color: daysLeft < 30 ? colors.warning : colors.foreground }]}>
                  {daysLeft > 0 ? daysLeft : 0}
                </Text>
                <Text style={[styles.statLabel, { color: colors.muted }]}>days left</Text>
              </View>
            )}
            {monthlyNeeded !== null && monthlyNeeded > 0 && (
              <View style={styles.stat}>
                <Text style={[styles.statValue, { color: colors.foreground }]}>
                  {formatCurrency(monthlyNeeded)}
                </Text>
                <Text style={[styles.statLabel, { color: colors.muted }]}>/month</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.goalActions}>
          <Pressable
            onPress={() => openContribute(goal)}
            style={({ pressed }) => [
              styles.contributeButton,
              { backgroundColor: goal.color },
              pressed && { opacity: 0.9 },
            ]}
          >
            <IconSymbol name="plus" size={18} color="#FFFFFF" />
            <Text style={styles.contributeButtonText}>
              {isCompleted ? "Add More" : "Contribute"}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="chevron.left" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Savings Goals</Text>
        <Pressable
          onPress={() => setShowAddGoal(true)}
          style={({ pressed }) => pressed && { opacity: 0.6 }}
        >
          <IconSymbol name="plus.circle.fill" size={28} color={colors.tint} />
        </Pressable>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Total Savings Card */}
        <View style={[styles.totalCard, { backgroundColor: colors.tint }]}>
          <Text style={styles.totalLabel}>Total Savings</Text>
          <Text style={styles.totalValue}>{formatCurrency(totalSavings)}</Text>
          <Text style={styles.totalSubtext}>
            across {goals.length} goal{goals.length !== 1 ? "s" : ""}
          </Text>
        </View>

        {/* Goals List */}
        {goals.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <Text style={styles.emptyIcon}>🎯</Text>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No savings goals yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              Set a goal to start tracking your savings progress
            </Text>
            <Pressable
              onPress={() => setShowAddGoal(true)}
              style={({ pressed }) => [
                styles.emptyButton,
                { backgroundColor: colors.tint },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.emptyButtonText}>Create Goal</Text>
            </Pressable>
          </View>
        ) : (
          goals.map(renderGoalCard)
        )}
      </ScrollView>

      {/* Add Goal Modal */}
      <Modal visible={showAddGoal} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => { setShowAddGoal(false); resetGoalForm(); }}>
              <Text style={[styles.modalCancel, { color: colors.tint }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>New Goal</Text>
            <Pressable onPress={handleAddGoal}>
              <Text style={[styles.modalSave, { color: colors.tint }]}>Create</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>GOAL NAME</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={goalName}
              onChangeText={setGoalName}
              placeholder="e.g., Summer Vacation"
              placeholderTextColor={colors.muted}
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>TARGET AMOUNT</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={targetAmount}
              onChangeText={setTargetAmount}
              placeholder="0.00"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>STARTING AMOUNT (OPTIONAL)</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={initialAmount}
              onChangeText={setInitialAmount}
              placeholder="0.00"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>CATEGORY</Text>
            <View style={styles.categoryGrid}>
              {GOAL_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(cat.id)}
                  style={[
                    styles.categoryOption,
                    { borderColor: colors.border },
                    category === cat.id && { backgroundColor: cat.color + "20", borderColor: cat.color },
                  ]}
                >
                  <Text style={styles.categoryIcon}>{cat.icon}</Text>
                  <Text
                    style={[
                      styles.categoryLabel,
                      { color: category === cat.id ? cat.color : colors.foreground },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>TARGET DATE (OPTIONAL)</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={targetDate}
              onChangeText={setTargetDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.muted}
            />
          </ScrollView>
        </View>
      </Modal>

      {/* Contribute Modal */}
      <Modal visible={showContribute} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => { setShowContribute(false); resetContributionForm(); }}>
              <Text style={[styles.modalCancel, { color: colors.tint }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {selectedGoal?.name}
            </Text>
            <View style={{ width: 60 }} />
          </View>
          <View style={styles.modalContent}>
            {selectedGoal && (
              <>
                <View style={[styles.contributePreview, { backgroundColor: colors.surface }]}>
                  <Text style={styles.contributeIcon}>{selectedGoal.icon}</Text>
                  <Text style={[styles.contributeBalance, { color: colors.foreground }]}>
                    Current: {formatCurrency(selectedGoal.currentAmount)}
                  </Text>
                  <Text style={[styles.contributeRemaining, { color: colors.muted }]}>
                    {formatCurrency(getRemainingAmount(selectedGoal))} to go
                  </Text>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.muted }]}>AMOUNT</Text>
                <TextInput
                  style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
                  value={contributionAmount}
                  onChangeText={setContributionAmount}
                  placeholder="0.00"
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  autoFocus
                />

                <Text style={[styles.fieldLabel, { color: colors.muted }]}>NOTE (OPTIONAL)</Text>
                <TextInput
                  style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
                  value={contributionNote}
                  onChangeText={setContributionNote}
                  placeholder="e.g., Birthday money"
                  placeholderTextColor={colors.muted}
                />

                <View style={styles.contributeActions}>
                  <Pressable
                    onPress={() => handleContribute(false)}
                    style={({ pressed }) => [
                      styles.contributeActionButton,
                      { backgroundColor: colors.success },
                      pressed && { opacity: 0.9 },
                    ]}
                  >
                    <IconSymbol name="plus" size={20} color="#FFFFFF" />
                    <Text style={styles.contributeActionText}>Add Money</Text>
                  </Pressable>
                  {selectedGoal.currentAmount > 0 && (
                    <Pressable
                      onPress={() => handleContribute(true)}
                      style={({ pressed }) => [
                        styles.contributeActionButton,
                        { backgroundColor: colors.error },
                        pressed && { opacity: 0.9 },
                      ]}
                    >
                      <IconSymbol name="minus" size={20} color="#FFFFFF" />
                      <Text style={styles.contributeActionText}>Withdraw</Text>
                    </Pressable>
                  )}
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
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
  totalCard: {
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginBottom: 24,
  },
  totalLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
  },
  totalValue: {
    fontSize: 36,
    fontWeight: "700",
    color: "#FFFFFF",
    marginVertical: 4,
  },
  totalSubtext: {
    fontSize: 14,
    color: "rgba(255,255,255,0.7)",
  },
  emptyState: {
    alignItems: "center",
    padding: 32,
    borderRadius: 16,
  },
  emptyIcon: {
    fontSize: 48,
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
  },
  emptyButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
  },
  emptyButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  goalCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  goalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  goalLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  goalIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  goalIconText: {
    fontSize: 24,
  },
  goalName: {
    fontSize: 17,
    fontWeight: "600",
  },
  goalStatus: {
    fontSize: 13,
    marginTop: 2,
  },
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  progressBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  progressText: {
    fontSize: 13,
    fontWeight: "600",
    width: 40,
    textAlign: "right",
  },
  goalAmounts: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  amountLabel: {
    fontSize: 12,
    textAlign: "center",
  },
  amountValue: {
    fontSize: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  amountDivider: {
    paddingTop: 16,
  },
  amountDividerText: {
    fontSize: 14,
  },
  goalStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 16,
    marginTop: 16,
    borderTopWidth: 1,
  },
  stat: {
    alignItems: "center",
  },
  statValue: {
    fontSize: 16,
    fontWeight: "600",
  },
  statLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  goalActions: {
    marginTop: 16,
  },
  contributeButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  contributeButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
  },
  modalCancel: {
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  modalSave: {
    fontSize: 16,
    fontWeight: "600",
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 16,
    letterSpacing: 0.5,
  },
  textInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  categoryOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  categoryIcon: {
    fontSize: 18,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  contributePreview: {
    alignItems: "center",
    padding: 24,
    borderRadius: 16,
    marginBottom: 8,
  },
  contributeIcon: {
    fontSize: 48,
    marginBottom: 8,
  },
  contributeBalance: {
    fontSize: 24,
    fontWeight: "700",
  },
  contributeRemaining: {
    fontSize: 14,
    marginTop: 4,
  },
  contributeActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },
  contributeActionButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  contributeActionText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
