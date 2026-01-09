import { useState, useEffect, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Dimensions,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { getExpenses } from "@/lib/expense-store";
import { Expense, getCategoryById, formatCurrency, CATEGORIES, CategoryId } from "@/lib/types";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_WIDTH = SCREEN_WIDTH - 64;

type TimeRange = "week" | "month" | "year";

interface DayData {
  label: string;
  amount: number;
  date: string;
}

interface CategoryTrend {
  category: string;
  current: number;
  previous: number;
  change: number;
  changePercent: number;
}

export default function InsightsScreen() {
  const colors = useColors();
  const [timeRange, setTimeRange] = useState<TimeRange>("week");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [currentPeriodData, setCurrentPeriodData] = useState<DayData[]>([]);
  const [previousPeriodData, setPreviousPeriodData] = useState<DayData[]>([]);
  const [categoryTrends, setCategoryTrends] = useState<CategoryTrend[]>([]);
  const [totalCurrent, setTotalCurrent] = useState(0);
  const [totalPrevious, setTotalPrevious] = useState(0);

  useEffect(() => {
    loadExpenses();
  }, []);

  useEffect(() => {
    if (expenses.length > 0) {
      calculateInsights();
    }
  }, [expenses, timeRange]);

  const loadExpenses = async () => {
    const data = await getExpenses();
    setExpenses(data);
  };

  const calculateInsights = useCallback(() => {
    const now = new Date();
    let currentStart: Date;
    let previousStart: Date;
    let previousEnd: Date;
    let labels: string[] = [];

    if (timeRange === "week") {
      // Current week (last 7 days)
      currentStart = new Date(now);
      currentStart.setDate(now.getDate() - 6);
      currentStart.setHours(0, 0, 0, 0);
      
      // Previous week
      previousEnd = new Date(currentStart);
      previousEnd.setDate(previousEnd.getDate() - 1);
      previousStart = new Date(previousEnd);
      previousStart.setDate(previousStart.getDate() - 6);
      
      labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    } else if (timeRange === "month") {
      // Current month
      currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
      
      // Previous month
      previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      previousEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      
      labels = ["Week 1", "Week 2", "Week 3", "Week 4"];
    } else {
      // Current year
      currentStart = new Date(now.getFullYear(), 0, 1);
      
      // Previous year
      previousStart = new Date(now.getFullYear() - 1, 0, 1);
      previousEnd = new Date(now.getFullYear() - 1, 11, 31);
      
      labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    }

    // Filter expenses for current and previous periods
    const currentExpenses = expenses.filter((e) => {
      const date = new Date(e.date);
      return date >= currentStart && date <= now;
    });

    const previousExpenses = expenses.filter((e) => {
      const date = new Date(e.date);
      return date >= previousStart && date <= (previousEnd || currentStart);
    });

    // Calculate totals
    const currentTotal = currentExpenses.reduce((sum, e) => sum + e.amount, 0);
    const previousTotal = previousExpenses.reduce((sum, e) => sum + e.amount, 0);
    setTotalCurrent(currentTotal);
    setTotalPrevious(previousTotal);

    // Generate chart data
    const currentData = generateChartData(currentExpenses, currentStart, now, timeRange, labels);
    const previousData = generateChartData(previousExpenses, previousStart, previousEnd || currentStart, timeRange, labels);
    setCurrentPeriodData(currentData);
    setPreviousPeriodData(previousData);

    // Calculate category trends
    const trends = calculateCategoryTrends(currentExpenses, previousExpenses);
    setCategoryTrends(trends);
  }, [expenses, timeRange]);

  const generateChartData = (
    expenseList: Expense[],
    start: Date,
    end: Date,
    range: TimeRange,
    labels: string[]
  ): DayData[] => {
    const data: DayData[] = [];

    if (range === "week") {
      for (let i = 0; i < 7; i++) {
        const date = new Date(start);
        date.setDate(start.getDate() + i);
        const dateStr = date.toISOString().split("T")[0];
        const dayExpenses = expenseList.filter((e) => e.date === dateStr);
        const amount = dayExpenses.reduce((sum, e) => sum + e.amount, 0);
        data.push({ label: labels[i], amount, date: dateStr });
      }
    } else if (range === "month") {
      for (let i = 0; i < 4; i++) {
        const weekStart = new Date(start);
        weekStart.setDate(start.getDate() + i * 7);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        
        const weekExpenses = expenseList.filter((e) => {
          const date = new Date(e.date);
          return date >= weekStart && date <= weekEnd;
        });
        const amount = weekExpenses.reduce((sum, e) => sum + e.amount, 0);
        data.push({ label: labels[i], amount, date: weekStart.toISOString().split("T")[0] });
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const monthExpenses = expenseList.filter((e) => {
          const date = new Date(e.date);
          return date.getMonth() === i;
        });
        const amount = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
        data.push({ label: labels[i], amount, date: `${start.getFullYear()}-${String(i + 1).padStart(2, "0")}-01` });
      }
    }

    return data;
  };

  const calculateCategoryTrends = (current: Expense[], previous: Expense[]): CategoryTrend[] => {
    const trends: CategoryTrend[] = [];

    CATEGORIES.forEach((cat) => {
      const currentAmount = current
        .filter((e) => e.category === cat.id)
        .reduce((sum, e) => sum + e.amount, 0);
      const previousAmount = previous
        .filter((e) => e.category === cat.id)
        .reduce((sum, e) => sum + e.amount, 0);

      if (currentAmount > 0 || previousAmount > 0) {
        const change = currentAmount - previousAmount;
        const changePercent = previousAmount > 0 ? (change / previousAmount) * 100 : currentAmount > 0 ? 100 : 0;
        trends.push({
          category: cat.id,
          current: currentAmount,
          previous: previousAmount,
          change,
          changePercent,
        });
      }
    });

    return trends.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
  };

  const maxAmount = Math.max(
    ...currentPeriodData.map((d) => d.amount),
    ...previousPeriodData.map((d) => d.amount),
    1
  );

  const overallChange = totalPrevious > 0 ? ((totalCurrent - totalPrevious) / totalPrevious) * 100 : 0;

  const handleTimeRangeChange = (range: TimeRange) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setTimeRange(range);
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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Spending Insights</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Time Range Selector */}
        <View style={[styles.timeSelector, { backgroundColor: colors.surface }]}>
          {(["week", "month", "year"] as TimeRange[]).map((range) => (
            <Pressable
              key={range}
              onPress={() => handleTimeRangeChange(range)}
              style={[
                styles.timeOption,
                timeRange === range && { backgroundColor: colors.tint },
              ]}
            >
              <Text
                style={[
                  styles.timeOptionText,
                  { color: timeRange === range ? "#FFFFFF" : colors.muted },
                ]}
              >
                {range.charAt(0).toUpperCase() + range.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.summaryLabel, { color: colors.muted }]}>
            {timeRange === "week" ? "This Week" : timeRange === "month" ? "This Month" : "This Year"}
          </Text>
          <Text style={[styles.summaryAmount, { color: colors.foreground }]}>
            {formatCurrency(totalCurrent)}
          </Text>
          <View style={styles.changeRow}>
            <View
              style={[
                styles.changeBadge,
                { backgroundColor: overallChange <= 0 ? colors.success + "20" : colors.error + "20" },
              ]}
            >
              <IconSymbol
                name={overallChange <= 0 ? "arrow.down" : "arrow.up"}
                size={12}
                color={overallChange <= 0 ? colors.success : colors.error}
              />
              <Text
                style={[
                  styles.changeText,
                  { color: overallChange <= 0 ? colors.success : colors.error },
                ]}
              >
                {Math.abs(overallChange).toFixed(1)}%
              </Text>
            </View>
            <Text style={[styles.comparisonText, { color: colors.muted }]}>
              vs {timeRange === "week" ? "last week" : timeRange === "month" ? "last month" : "last year"} ({formatCurrency(totalPrevious)})
            </Text>
          </View>
        </View>

        {/* Comparison Chart */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.foreground }]}>Spending Comparison</Text>
          
          {/* Legend */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.tint }]} />
              <Text style={[styles.legendText, { color: colors.muted }]}>Current</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.muted, opacity: 0.5 }]} />
              <Text style={[styles.legendText, { color: colors.muted }]}>Previous</Text>
            </View>
          </View>

          {/* Bar Chart */}
          <View style={styles.chart}>
            {currentPeriodData.map((item, index) => {
              const currentHeight = maxAmount > 0 ? (item.amount / maxAmount) * 120 : 0;
              const previousHeight = previousPeriodData[index]
                ? (previousPeriodData[index].amount / maxAmount) * 120
                : 0;

              return (
                <View key={index} style={styles.barGroup}>
                  <View style={styles.barsContainer}>
                    <View
                      style={[
                        styles.bar,
                        styles.previousBar,
                        { height: previousHeight, backgroundColor: colors.muted, opacity: 0.3 },
                      ]}
                    />
                    <View
                      style={[
                        styles.bar,
                        styles.currentBar,
                        { height: currentHeight, backgroundColor: colors.tint },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, { color: colors.muted }]}>{item.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Category Trends */}
        <View style={[styles.trendsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.foreground }]}>Category Trends</Text>
          
          {categoryTrends.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              No spending data to compare yet
            </Text>
          ) : (
            categoryTrends.slice(0, 5).map((trend) => {
              const category = getCategoryById(trend.category as CategoryId);
              const isIncrease = trend.change > 0;

              return (
                <View key={trend.category} style={[styles.trendRow, { borderBottomColor: colors.border }]}>
                  <View style={styles.trendLeft}>
                    <Text style={styles.trendIcon}>{category?.icon}</Text>
                    <View>
                      <Text style={[styles.trendCategory, { color: colors.foreground }]}>
                        {category?.name}
                      </Text>
                      <Text style={[styles.trendAmount, { color: colors.muted }]}>
                        {formatCurrency(trend.current)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.trendRight}>
                    <View
                      style={[
                        styles.trendBadge,
                        { backgroundColor: isIncrease ? colors.error + "20" : colors.success + "20" },
                      ]}
                    >
                      <IconSymbol
                        name={isIncrease ? "arrow.up" : "arrow.down"}
                        size={10}
                        color={isIncrease ? colors.error : colors.success}
                      />
                      <Text
                        style={[
                          styles.trendPercent,
                          { color: isIncrease ? colors.error : colors.success },
                        ]}
                      >
                        {Math.abs(trend.changePercent).toFixed(0)}%
                      </Text>
                    </View>
                    <Text style={[styles.trendDiff, { color: colors.muted }]}>
                      {isIncrease ? "+" : "-"}{formatCurrency(Math.abs(trend.change))}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Insights Tips */}
        <View style={[styles.tipsCard, { backgroundColor: colors.tint + "15", borderColor: colors.tint + "30" }]}>
          <IconSymbol name="lightbulb.fill" size={24} color={colors.tint} />
          <View style={styles.tipsContent}>
            <Text style={[styles.tipsTitle, { color: colors.foreground }]}>Spending Tip</Text>
            <Text style={[styles.tipsText, { color: colors.muted }]}>
              {overallChange > 10
                ? "Your spending increased significantly. Review your categories to find areas to cut back."
                : overallChange < -10
                ? "Great job! You've reduced your spending. Keep up the good work!"
                : "Your spending is consistent. Consider setting category budgets to optimize further."}
            </Text>
          </View>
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
  placeholder: {
    width: 32,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  timeSelector: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  timeOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  timeOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  summaryCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  summaryLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 36,
    fontWeight: "700",
    marginBottom: 8,
  },
  changeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  changeBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  changeText: {
    fontSize: 13,
    fontWeight: "600",
  },
  comparisonText: {
    fontSize: 13,
  },
  chartCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  chartTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 16,
  },
  legend: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 16,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 13,
  },
  chart: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 160,
  },
  barGroup: {
    alignItems: "center",
    flex: 1,
  },
  barsContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 120,
    gap: 2,
  },
  bar: {
    width: 12,
    borderRadius: 4,
    minHeight: 4,
  },
  previousBar: {},
  currentBar: {},
  barLabel: {
    fontSize: 10,
    marginTop: 8,
  },
  trendsCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 20,
  },
  trendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  trendLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  trendIcon: {
    fontSize: 24,
  },
  trendCategory: {
    fontSize: 15,
    fontWeight: "500",
  },
  trendAmount: {
    fontSize: 13,
    marginTop: 2,
  },
  trendRight: {
    alignItems: "flex-end",
  },
  trendBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 2,
  },
  trendPercent: {
    fontSize: 12,
    fontWeight: "600",
  },
  trendDiff: {
    fontSize: 12,
    marginTop: 2,
  },
  tipsCard: {
    flexDirection: "row",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  tipsContent: {
    flex: 1,
  },
  tipsTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  tipsText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
