import { useState, useEffect, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  RefreshControl,
} from "react-native";
import { useFocusEffect, router } from "expo-router";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import {
  Expense,
  CategoryId,
  CATEGORIES,
  getCategoryById,
  formatCurrency,
} from "@/lib/types";
import { getExpenses, getCategoryTotals, getMonthlyTotal } from "@/lib/expense-store";
import { getBudgetsWithProgress, checkBudgetsAndNotify, BudgetWithProgress } from "@/lib/budget-store";

interface CategoryData {
  id: CategoryId;
  name: string;
  color: string;
  amount: number;
  percentage: number;
}

export default function DashboardScreen() {
  const colors = useColors();
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [categoryData, setCategoryData] = useState<CategoryData[]>([]);
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [budgets, setBudgets] = useState<BudgetWithProgress[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const total = await getMonthlyTotal();
    const totals = await getCategoryTotals();
    const expenses = await getExpenses();

    setMonthlyTotal(total);

    // Build category data
    const data: CategoryData[] = CATEGORIES.map((cat) => ({
      id: cat.id,
      name: cat.name,
      color: cat.color,
      amount: totals[cat.id] || 0,
      percentage: total > 0 ? ((totals[cat.id] || 0) / total) * 100 : 0,
    }))
      .filter((cat) => cat.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    setCategoryData(data);

    // Get recent expenses (last 5)
    const now = new Date();
    const thisMonth = expenses.filter((e) => {
      const date = new Date(e.date);
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });
    setRecentExpenses(thisMonth.slice(0, 5));

    // Load budgets and check for alerts
    const budgetsData = await getBudgetsWithProgress();
    setBudgets(budgetsData);
    await checkBudgetsAndNotify();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const currentMonth = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Dashboard</Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>{currentMonth}</Text>
        </View>

        {/* Total Spent Card */}
        <Pressable
          onPress={() => router.push("/insights" as any)}
          style={({ pressed }) => [
            styles.totalCard,
            { backgroundColor: colors.tint },
            pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
          ]}
        >
          <View style={styles.totalCardHeader}>
            <Text style={styles.totalLabel}>Total Spent This Month</Text>
            <View style={styles.insightsBadge}>
              <IconSymbol name="chart.bar.fill" size={14} color="#FFFFFF" />
              <Text style={styles.insightsBadgeText}>Insights</Text>
            </View>
          </View>
          <Text style={styles.totalAmount}>{formatCurrency(monthlyTotal)}</Text>
          {categoryData.length > 0 && (
            <Text style={styles.totalSubtext}>
              Across {categoryData.length} {categoryData.length === 1 ? "category" : "categories"} • Tap for trends
            </Text>
          )}
        </Pressable>

        {/* Budget Progress */}
        {budgets.length > 0 && (
          <Pressable
            onPress={() => router.push("/budgets" as any)}
            style={({ pressed }) => [
              styles.section,
              { backgroundColor: colors.surface },
              pressed && { opacity: 0.8 },
            ]}
          >
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Budget Status</Text>
              <IconSymbol name="chevron.right" size={18} color={colors.muted} />
            </View>
            {budgets.slice(0, 3).map((budget) => {
              const statusColor = budget.status === "exceeded" ? colors.error : budget.status === "warning" ? colors.warning : colors.success;
              const categoryName = budget.category === "total" ? "Total" : CATEGORIES.find((c) => c.id === budget.category)?.name || budget.category;
              return (
                <View key={budget.id} style={styles.budgetRow}>
                  <View style={styles.budgetInfo}>
                    <Text style={[styles.budgetName, { color: colors.foreground }]}>{categoryName}</Text>
                    <Text style={[styles.budgetAmounts, { color: colors.muted }]}>
                      {formatCurrency(budget.spent)} / {formatCurrency(budget.amount)}
                    </Text>
                  </View>
                  <View style={styles.budgetProgress}>
                    <View style={[styles.budgetBar, { backgroundColor: colors.border }]}>
                      <View
                        style={[
                          styles.budgetFill,
                          { backgroundColor: statusColor, width: `${Math.min(budget.percentage, 100)}%` },
                        ]}
                      />
                    </View>
                    <Text style={[styles.budgetPercent, { color: statusColor }]}>
                      {budget.percentage.toFixed(0)}%
                    </Text>
                  </View>
                </View>
              );
            })}
          </Pressable>
        )}

        {/* Add Budget CTA */}
        {budgets.length === 0 && (
          <Pressable
            onPress={() => router.push("/budgets" as any)}
            style={({ pressed }) => [
              styles.addBudgetCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && { opacity: 0.8 },
            ]}
          >
            <IconSymbol name="plus.circle.fill" size={24} color={colors.tint} />
            <View style={styles.addBudgetText}>
              <Text style={[styles.addBudgetTitle, { color: colors.foreground }]}>Set a Budget</Text>
              <Text style={[styles.addBudgetSubtitle, { color: colors.muted }]}>
                Get alerts when approaching spending limits
              </Text>
            </View>
            <IconSymbol name="chevron.right" size={18} color={colors.muted} />
          </Pressable>
        )}

        {/* Category Breakdown */}
        {categoryData.length > 0 ? (
          <>
            {/* Simple Bar Chart */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Spending by Category
              </Text>
              <View style={styles.chartContainer}>
                {categoryData.map((cat) => (
                  <View key={cat.id} style={styles.barRow}>
                    <View style={styles.barLabelContainer}>
                      <View style={[styles.colorDot, { backgroundColor: cat.color }]} />
                      <Text style={[styles.barLabel, { color: colors.foreground }]} numberOfLines={1}>
                        {cat.name}
                      </Text>
                    </View>
                    <View style={styles.barContainer}>
                      <View
                        style={[
                          styles.bar,
                          {
                            backgroundColor: cat.color,
                            width: `${Math.max(cat.percentage, 5)}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.barAmount, { color: colors.muted }]}>
                      {formatCurrency(cat.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Category List */}
            <View style={[styles.section, { backgroundColor: colors.surface }]}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Category Details
              </Text>
              {categoryData.map((cat, index) => (
                <View
                  key={cat.id}
                  style={[
                    styles.categoryRow,
                    index < categoryData.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.categoryIcon, { backgroundColor: cat.color + "20" }]}>
                    <View style={[styles.categoryIconDot, { backgroundColor: cat.color }]} />
                  </View>
                  <View style={styles.categoryInfo}>
                    <Text style={[styles.categoryName, { color: colors.foreground }]}>
                      {cat.name}
                    </Text>
                    <Text style={[styles.categoryPercent, { color: colors.muted }]}>
                      {cat.percentage.toFixed(1)}% of total
                    </Text>
                  </View>
                  <Text style={[styles.categoryAmount, { color: colors.foreground }]}>
                    {formatCurrency(cat.amount)}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <IconSymbol name="chart.pie.fill" size={48} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No expenses yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              Start logging expenses in the Chat tab to see your spending breakdown here.
            </Text>
          </View>
        )}

        {/* Recent Transactions */}
        {recentExpenses.length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Recent Transactions
            </Text>
            {recentExpenses.map((expense, index) => {
              const category = getCategoryById(expense.category);
              const date = new Date(expense.date).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              });
              return (
                <View
                  key={expense.id}
                  style={[
                    styles.transactionRow,
                    index < recentExpenses.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    },
                  ]}
                >
                  <View style={[styles.transactionIcon, { backgroundColor: category.color + "20" }]}>
                    <View style={[styles.categoryIconDot, { backgroundColor: category.color }]} />
                  </View>
                  <View style={styles.transactionInfo}>
                    <Text style={[styles.transactionVendor, { color: colors.foreground }]}>
                      {expense.vendor}
                    </Text>
                    <Text style={[styles.transactionCategory, { color: colors.muted }]}>
                      {category.name} • {date}
                    </Text>
                  </View>
                  <Text style={[styles.transactionAmount, { color: colors.foreground }]}>
                    -{formatCurrency(expense.amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Disclaimer */}
        <Text style={[styles.disclaimer, { color: colors.muted }]}>
          SmartSpend is for personal budgeting only and does not constitute financial advice.
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
  },
  headerSubtitle: {
    fontSize: 15,
    marginTop: 2,
  },
  totalCard: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
  },
  totalCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  insightsBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  insightsBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  totalLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "500",
  },
  totalAmount: {
    fontSize: 42,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 4,
  },
  totalSubtext: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    marginTop: 8,
  },
  section: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 16,
  },
  chartContainer: {
    gap: 12,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  barLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
    width: 100,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  barLabel: {
    fontSize: 13,
    flex: 1,
  },
  barContainer: {
    flex: 1,
    height: 8,
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 4,
    marginHorizontal: 8,
    overflow: "hidden",
  },
  bar: {
    height: "100%",
    borderRadius: 4,
  },
  barAmount: {
    fontSize: 13,
    width: 70,
    textAlign: "right",
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  categoryIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  categoryIconDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: "500",
  },
  categoryPercent: {
    fontSize: 13,
    marginTop: 2,
  },
  categoryAmount: {
    fontSize: 16,
    fontWeight: "600",
  },
  transactionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionVendor: {
    fontSize: 15,
    fontWeight: "500",
  },
  transactionCategory: {
    fontSize: 13,
    marginTop: 2,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: "600",
  },
  emptyState: {
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    marginBottom: 16,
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
  },
  disclaimer: {
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  budgetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  budgetInfo: {
    flex: 1,
  },
  budgetName: {
    fontSize: 14,
    fontWeight: "500",
  },
  budgetAmounts: {
    fontSize: 12,
    marginTop: 2,
  },
  budgetProgress: {
    flexDirection: "row",
    alignItems: "center",
    width: 120,
  },
  budgetBar: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginRight: 8,
  },
  budgetFill: {
    height: "100%",
    borderRadius: 3,
  },
  budgetPercent: {
    fontSize: 12,
    fontWeight: "600",
    width: 35,
    textAlign: "right",
  },
  addBudgetCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    marginBottom: 16,
    gap: 12,
  },
  addBudgetText: {
    flex: 1,
  },
  addBudgetTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  addBudgetSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
});
