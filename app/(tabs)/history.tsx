import { useState, useCallback } from "react";
import {
  Text,
  View,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
} from "react-native";
import { useFocusEffect, router } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { Expense, CategoryId, CATEGORIES, getCategoryById, formatCurrency } from "@/lib/types";
import { getExpenses, deleteExpense } from "@/lib/expense-store";

interface GroupedExpenses {
  date: string;
  dateLabel: string;
  expenses: Expense[];
}

export default function HistoryScreen() {
  const colors = useColors();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadExpenses = useCallback(async () => {
    setIsLoading(true);
    const data = await getExpenses();
    setExpenses(data);
    setIsLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadExpenses();
    }, [loadExpenses])
  );

  // Filter expenses
  const filteredExpenses = expenses.filter((expense) => {
    const matchesSearch =
      searchQuery === "" ||
      expense.vendor.toLowerCase().includes(searchQuery.toLowerCase()) ||
      expense.notes?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === null || expense.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Group expenses by date
  const groupedExpenses: GroupedExpenses[] = [];
  const dateMap = new Map<string, Expense[]>();

  filteredExpenses.forEach((expense) => {
    const dateKey = expense.date;
    if (!dateMap.has(dateKey)) {
      dateMap.set(dateKey, []);
    }
    dateMap.get(dateKey)!.push(expense);
  });

  dateMap.forEach((expenses, date) => {
    const dateObj = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let dateLabel: string;
    if (dateObj.toDateString() === today.toDateString()) {
      dateLabel = "Today";
    } else if (dateObj.toDateString() === yesterday.toDateString()) {
      dateLabel = "Yesterday";
    } else {
      dateLabel = dateObj.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      });
    }

    groupedExpenses.push({ date, dateLabel, expenses });
  });

  // Sort by date descending
  groupedExpenses.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handleDelete = (expense: Expense) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    Alert.alert(
      "Delete Expense",
      `Delete ${formatCurrency(expense.amount)} at ${expense.vendor}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteExpense(expense.id);
            loadExpenses();
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
        },
      ]
    );
  };

  const renderExpenseItem = ({ item }: { item: Expense }) => {
    const category = getCategoryById(item.category);
    return (
      <Pressable
        onLongPress={() => handleDelete(item)}
        style={({ pressed }) => [
          styles.expenseItem,
          { backgroundColor: colors.surface },
          pressed && { opacity: 0.8 },
        ]}
      >
        <View style={[styles.expenseIcon, { backgroundColor: category.color + "20" }]}>
          <View style={[styles.expenseIconDot, { backgroundColor: category.color }]} />
        </View>
        <View style={styles.expenseInfo}>
          <Text style={[styles.expenseVendor, { color: colors.foreground }]}>{item.vendor}</Text>
          <Text style={[styles.expenseCategory, { color: colors.muted }]}>
            {category.name}
            {item.notes ? ` • ${item.notes}` : ""}
          </Text>
        </View>
        <View style={styles.expenseRight}>
          <Text style={[styles.expenseAmount, { color: colors.foreground }]}>
            -{formatCurrency(item.amount)}
          </Text>
          <Pressable
            onPress={() => handleDelete(item)}
            hitSlop={8}
            style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.6 }]}
          >
            <IconSymbol name="trash.fill" size={16} color={colors.error} />
          </Pressable>
        </View>
      </Pressable>
    );
  };

  const renderDateGroup = ({ item }: { item: GroupedExpenses }) => (
    <View style={styles.dateGroup}>
      <Text style={[styles.dateLabel, { color: colors.muted }]}>{item.dateLabel}</Text>
      {item.expenses.map((expense) => (
        <View key={expense.id}>{renderExpenseItem({ item: expense })}</View>
      ))}
    </View>
  );

  return (
    <ScreenContainer>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>History</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <IconSymbol name="magnifyingglass" size={20} color={colors.muted} />
          <TextInput
            style={[styles.searchInput, { color: colors.foreground }]}
            placeholder="Search expenses..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery !== "" && (
            <Pressable onPress={() => setSearchQuery("")}>
              <IconSymbol name="xmark" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Category Filter */}
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ id: null, name: "All" }, ...CATEGORIES]}
          keyExtractor={(item) => item.id || "all"}
          contentContainerStyle={styles.filterList}
          renderItem={({ item }) => {
            const isSelected = selectedCategory === item.id;
            return (
              <Pressable
                onPress={() => {
                  setSelectedCategory(item.id as CategoryId | null);
                  if (Platform.OS !== "web") {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isSelected ? colors.tint : colors.surface,
                    borderColor: isSelected ? colors.tint : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: isSelected ? "#FFFFFF" : colors.foreground },
                  ]}
                >
                  {item.name}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* Expense List */}
      {groupedExpenses.length > 0 ? (
        <FlatList
          data={groupedExpenses}
          renderItem={renderDateGroup}
          keyExtractor={(item) => item.date}
          contentContainerStyle={styles.listContent}
        />
      ) : (
        <View style={styles.emptyState}>
          <IconSymbol name="clock.fill" size={48} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
            {searchQuery || selectedCategory ? "No matching expenses" : "No expenses yet"}
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
            {searchQuery || selectedCategory
              ? "Try adjusting your search or filters"
              : "Start logging expenses in the Chat tab"}
          </Text>
        </View>
      )}

      {/* Total */}
      {filteredExpenses.length > 0 && (
        <View style={[styles.totalBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <Text style={[styles.totalLabel, { color: colors.muted }]}>
            {filteredExpenses.length} {filteredExpenses.length === 1 ? "expense" : "expenses"}
          </Text>
          <Text style={[styles.totalAmount, { color: colors.foreground }]}>
            Total: {formatCurrency(filteredExpenses.reduce((sum, e) => sum + e.amount, 0))}
          </Text>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
  },
  searchContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  filterContainer: {
    marginBottom: 8,
  },
  filterList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  filterText: {
    fontSize: 14,
    fontWeight: "500",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 80,
  },
  dateGroup: {
    marginBottom: 16,
  },
  dateLabel: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  expenseItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  expenseIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  expenseIconDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseVendor: {
    fontSize: 15,
    fontWeight: "500",
  },
  expenseCategory: {
    fontSize: 13,
    marginTop: 2,
  },
  expenseRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: "600",
  },
  deleteButton: {
    padding: 4,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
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
  totalBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: 14,
  },
  totalAmount: {
    fontSize: 16,
    fontWeight: "600",
  },
});
