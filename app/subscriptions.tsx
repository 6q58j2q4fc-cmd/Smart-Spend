import { useState, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  RefreshControl,
  Platform,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { CATEGORIES, formatCurrency } from "@/lib/types";
import {
  DetectedSubscription,
  SubscriptionInsight,
  detectSubscriptions,
  generateInsights,
  dismissSubscription,
  getMonthlySubscriptionTotal,
} from "@/lib/subscription-store";

export default function SubscriptionsScreen() {
  const colors = useColors();
  const [subscriptions, setSubscriptions] = useState<DetectedSubscription[]>([]);
  const [insights, setInsights] = useState<SubscriptionInsight[]>([]);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const subs = await detectSubscriptions();
    setSubscriptions(subs);
    
    const insightsData = await generateInsights();
    setInsights(insightsData);
    
    const total = await getMonthlySubscriptionTotal();
    setMonthlyTotal(total);
    
    setLoading(false);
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

  const handleDismiss = async (id: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    await dismissSubscription(id);
    loadData();
  };

  const getFrequencyLabel = (frequency: string) => {
    switch (frequency) {
      case "weekly":
        return "/week";
      case "monthly":
        return "/month";
      case "yearly":
        return "/year";
      default:
        return "";
    }
  };

  const getCategoryColor = (categoryId: string) => {
    return CATEGORIES.find((c) => c.id === categoryId)?.color || colors.muted;
  };

  const getInsightColor = (type: string) => {
    switch (type) {
      case "savings":
        return colors.warning;
      case "duplicate":
        return colors.error;
      case "unused":
        return colors.muted;
      case "price_increase":
        return colors.error;
      default:
        return colors.tint;
    }
  };

  const getInsightIcon = (type: string): "exclamationmark.triangle.fill" | "info.circle.fill" => {
    switch (type) {
      case "savings":
      case "duplicate":
      case "price_increase":
        return "exclamationmark.triangle.fill";
      default:
        return "info.circle.fill";
    }
  };

  const activeSubscriptions = subscriptions.filter((s) => s.isActive);
  const yearlyTotal = monthlyTotal * 12;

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Subscriptions</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />
        }
      >
        {/* Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.tint }]}>
          <Text style={styles.summaryLabel}>Estimated Monthly Subscriptions</Text>
          <Text style={styles.summaryAmount}>{formatCurrency(monthlyTotal)}</Text>
          <Text style={styles.summarySubtext}>
            {formatCurrency(yearlyTotal)}/year across {activeSubscriptions.length} active subscriptions
          </Text>
        </View>

        {/* Insights Section */}
        {insights.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              💡 Savings Opportunities
            </Text>
            {insights.slice(0, 3).map((insight, index) => (
              <View
                key={index}
                style={[
                  styles.insightCard,
                  {
                    backgroundColor: getInsightColor(insight.type) + "10",
                    borderColor: getInsightColor(insight.type) + "30",
                  },
                ]}
              >
                <View style={styles.insightHeader}>
                  <IconSymbol
                    name={getInsightIcon(insight.type)}
                    size={20}
                    color={getInsightColor(insight.type)}
                  />
                  <Text style={[styles.insightTitle, { color: getInsightColor(insight.type) }]}>
                    {insight.title}
                  </Text>
                </View>
                <Text style={[styles.insightDescription, { color: colors.foreground }]}>
                  {insight.description}
                </Text>
                {insight.potentialSavings && (
                  <Text style={[styles.insightSavings, { color: colors.success }]}>
                    Potential savings: {formatCurrency(insight.potentialSavings)}/year
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Active Subscriptions */}
        {activeSubscriptions.length > 0 ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Active Subscriptions
            </Text>
            {activeSubscriptions.map((sub) => (
              <View
                key={sub.id}
                style={[styles.subscriptionCard, { backgroundColor: colors.surface }]}
              >
                <View style={styles.subscriptionHeader}>
                  <View style={styles.subscriptionInfo}>
                    <View
                      style={[
                        styles.categoryDot,
                        { backgroundColor: getCategoryColor(sub.category) },
                      ]}
                    />
                    <View>
                      <Text style={[styles.subscriptionVendor, { color: colors.foreground }]}>
                        {sub.vendor}
                      </Text>
                      <Text style={[styles.subscriptionMeta, { color: colors.muted }]}>
                        {CATEGORIES.find((c) => c.id === sub.category)?.name} • {sub.occurrences}{" "}
                        charges
                      </Text>
                    </View>
                  </View>
                  <View style={styles.subscriptionAmount}>
                    <Text style={[styles.amountText, { color: colors.foreground }]}>
                      {formatCurrency(sub.amount)}
                    </Text>
                    <Text style={[styles.frequencyText, { color: colors.muted }]}>
                      {getFrequencyLabel(sub.frequency)}
                    </Text>
                  </View>
                </View>

                <View style={styles.subscriptionDetails}>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.muted }]}>Last charge:</Text>
                    <Text style={[styles.detailValue, { color: colors.foreground }]}>
                      {new Date(sub.lastCharge).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.muted }]}>Next expected:</Text>
                    <Text style={[styles.detailValue, { color: colors.foreground }]}>
                      {new Date(sub.nextExpected).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.muted }]}>Total spent:</Text>
                    <Text style={[styles.detailValue, { color: colors.foreground }]}>
                      {formatCurrency(sub.totalSpent)}
                    </Text>
                  </View>
                </View>

                <View style={styles.confidenceRow}>
                  <View style={[styles.confidenceBar, { backgroundColor: colors.border }]}>
                    <View
                      style={[
                        styles.confidenceFill,
                        {
                          backgroundColor: sub.confidence > 70 ? colors.success : colors.warning,
                          width: `${sub.confidence}%`,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.confidenceText, { color: colors.muted }]}>
                    {sub.confidence}% confidence
                  </Text>
                </View>

                <Pressable
                  onPress={() => handleDismiss(sub.id)}
                  style={({ pressed }) => [
                    styles.dismissButton,
                    { borderColor: colors.border },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <Text style={[styles.dismissText, { color: colors.muted }]}>
                    Not a subscription
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : loading ? (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              Analyzing your expenses...
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              Looking for recurring payment patterns
            </Text>
          </View>
        ) : (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <IconSymbol name="arrow.triangle.2.circlepath" size={48} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No subscriptions detected
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              As you log more expenses, we'll automatically detect recurring payments like streaming
              services, gym memberships, and other subscriptions.
            </Text>
          </View>
        )}

        {/* Info Card */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
          <IconSymbol name="info.circle.fill" size={20} color={colors.tint} />
          <Text style={[styles.infoText, { color: colors.muted }]}>
            Subscriptions are detected automatically by analyzing your expense patterns. The more
            expenses you log, the more accurate the detection becomes.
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
    padding: 16,
    paddingBottom: 32,
  },
  summaryCard: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
  },
  summaryLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "500",
  },
  summaryAmount: {
    fontSize: 42,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 4,
  },
  summarySubtext: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    marginTop: 8,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 12,
  },
  insightCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  insightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  insightDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  insightSavings: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 8,
  },
  subscriptionCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  subscriptionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  subscriptionInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  subscriptionVendor: {
    fontSize: 16,
    fontWeight: "600",
  },
  subscriptionMeta: {
    fontSize: 13,
    marginTop: 2,
  },
  subscriptionAmount: {
    alignItems: "flex-end",
  },
  amountText: {
    fontSize: 18,
    fontWeight: "700",
  },
  frequencyText: {
    fontSize: 13,
    marginTop: 2,
  },
  subscriptionDetails: {
    gap: 8,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  detailLabel: {
    fontSize: 13,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: "500",
  },
  confidenceRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  confidenceBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginRight: 12,
  },
  confidenceFill: {
    height: "100%",
    borderRadius: 2,
  },
  confidenceText: {
    fontSize: 12,
  },
  dismissButton: {
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  dismissText: {
    fontSize: 14,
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
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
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
});
