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
  FlatList,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { formatCurrency } from "@/lib/types";
import {
  Friend,
  SplitExpense,
  Balance,
  getFriends,
  saveFriend,
  deleteFriend,
  getSplitExpenses,
  saveSplitExpense,
  getBalances,
  getTotalOwed,
  settleAllWithFriend,
  markSplitAsPaid,
  generateAvatar,
  getInitials,
} from "@/lib/friends-store";

type Tab = "balances" | "activity" | "friends";

export default function SplitExpensesScreen() {
  const colors = useColors();
  const [activeTab, setActiveTab] = useState<Tab>("balances");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [splits, setSplits] = useState<SplitExpense[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [totals, setTotals] = useState({ youOwe: 0, theyOwe: 0 });
  
  // Modals
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showAddSplit, setShowAddSplit] = useState(false);
  
  // Form state
  const [friendName, setFriendName] = useState("");
  const [friendEmail, setFriendEmail] = useState("");
  const [splitDescription, setSplitDescription] = useState("");
  const [splitAmount, setSplitAmount] = useState("");
  const [splitPaidBy, setSplitPaidBy] = useState<string>("me");
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [splitEvenly, setSplitEvenly] = useState(true);

  const loadData = useCallback(async () => {
    const [friendsData, splitsData, balancesData, totalsData] = await Promise.all([
      getFriends(),
      getSplitExpenses(),
      getBalances(),
      getTotalOwed(),
    ]);
    setFriends(friendsData);
    setSplits(splitsData);
    setBalances(balancesData);
    setTotals(totalsData);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const resetFriendForm = () => {
    setFriendName("");
    setFriendEmail("");
  };

  const resetSplitForm = () => {
    setSplitDescription("");
    setSplitAmount("");
    setSplitPaidBy("me");
    setSelectedFriends([]);
    setSplitEvenly(true);
  };

  const handleAddFriend = async () => {
    if (!friendName.trim()) {
      Alert.alert("Error", "Please enter a name");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    await saveFriend({
      name: friendName.trim(),
      email: friendEmail.trim() || undefined,
      avatar: generateAvatar(friendName),
    });

    setShowAddFriend(false);
    resetFriendForm();
    loadData();
  };

  const handleDeleteFriend = (friend: Friend) => {
    Alert.alert(
      "Remove Friend",
      `Remove ${friend.name}? This won't delete any split expenses.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            await deleteFriend(friend.id);
            loadData();
          },
        },
      ]
    );
  };

  const handleAddSplit = async () => {
    if (!splitDescription.trim()) {
      Alert.alert("Error", "Please enter a description");
      return;
    }

    const amount = parseFloat(splitAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }

    if (selectedFriends.length === 0) {
      Alert.alert("Error", "Please select at least one friend to split with");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    // Calculate splits
    const participants = ["me", ...selectedFriends];
    const perPerson = amount / participants.length;

    const splitItems = participants.map((id) => ({
      friendId: id,
      amount: Number(perPerson.toFixed(2)),
      isPaid: id === splitPaidBy,
    }));

    await saveSplitExpense({
      expenseId: "",
      description: splitDescription.trim(),
      totalAmount: amount,
      date: new Date().toISOString().split("T")[0],
      paidBy: splitPaidBy,
      splits: splitItems,
      settled: false,
    });

    setShowAddSplit(false);
    resetSplitForm();
    loadData();

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleSettleUp = (balance: Balance) => {
    const action = balance.amount > 0 ? "received payment from" : "paid";
    const amount = Math.abs(balance.amount);

    Alert.alert(
      "Settle Up",
      `Mark as ${action} ${balance.friendName} (${formatCurrency(amount)})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            await settleAllWithFriend(balance.friendId);
            loadData();
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
        },
      ]
    );
  };

  const toggleFriendSelection = (friendId: string) => {
    setSelectedFriends((prev) =>
      prev.includes(friendId)
        ? prev.filter((id) => id !== friendId)
        : [...prev, friendId]
    );
  };

  const renderBalancesTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* Summary Card */}
      <View style={[styles.summaryCard, { backgroundColor: colors.tint }]}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>You owe</Text>
            <Text style={styles.summaryValue}>{formatCurrency(totals.youOwe)}</Text>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: "rgba(255,255,255,0.3)" }]} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryLabel}>You're owed</Text>
            <Text style={styles.summaryValue}>{formatCurrency(totals.theyOwe)}</Text>
          </View>
        </View>
      </View>

      {/* Balances List */}
      {balances.length === 0 ? (
        <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
          <IconSymbol name="person.2.fill" size={48} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>All settled up!</Text>
          <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
            No outstanding balances with friends
          </Text>
        </View>
      ) : (
        balances.map((balance) => (
          <View
            key={balance.friendId}
            style={[styles.balanceCard, { backgroundColor: colors.surface }]}
          >
            <View style={styles.balanceLeft}>
              <View style={[styles.avatar, { backgroundColor: colors.tint + "20" }]}>
                <Text style={styles.avatarText}>
                  {getInitials(balance.friendName)}
                </Text>
              </View>
              <View>
                <Text style={[styles.balanceName, { color: colors.foreground }]}>
                  {balance.friendName}
                </Text>
                <Text
                  style={[
                    styles.balanceStatus,
                    { color: balance.amount > 0 ? colors.success : colors.error },
                  ]}
                >
                  {balance.amount > 0
                    ? `owes you ${formatCurrency(balance.amount)}`
                    : `you owe ${formatCurrency(Math.abs(balance.amount))}`}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => handleSettleUp(balance)}
              style={({ pressed }) => [
                styles.settleButton,
                { backgroundColor: colors.success },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.settleButtonText}>Settle</Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );

  const renderActivityTab = () => (
    <FlatList
      data={splits.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.tabContent}
      ListEmptyComponent={
        <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
          <IconSymbol name="doc.text.fill" size={48} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No split expenses</Text>
          <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
            Tap the + button to add a split expense
          </Text>
        </View>
      }
      renderItem={({ item }) => {
        const payer = item.paidBy === "me" ? "You" : friends.find((f) => f.id === item.paidBy)?.name || "Unknown";
        return (
          <View style={[styles.activityCard, { backgroundColor: colors.surface }]}>
            <View style={styles.activityHeader}>
              <Text style={[styles.activityDescription, { color: colors.foreground }]}>
                {item.description}
              </Text>
              <Text style={[styles.activityAmount, { color: colors.foreground }]}>
                {formatCurrency(item.totalAmount)}
              </Text>
            </View>
            <Text style={[styles.activityMeta, { color: colors.muted }]}>
              {payer} paid • {new Date(item.date).toLocaleDateString()}
            </Text>
            <View style={styles.activitySplits}>
              {item.splits.map((split) => {
                const name = split.friendId === "me" ? "You" : friends.find((f) => f.id === split.friendId)?.name || "Unknown";
                return (
                  <View key={split.friendId} style={styles.splitRow}>
                    <Text style={[styles.splitName, { color: colors.foreground }]}>{name}</Text>
                    <View style={styles.splitRight}>
                      <Text style={[styles.splitAmount, { color: colors.muted }]}>
                        {formatCurrency(split.amount)}
                      </Text>
                      {split.isPaid ? (
                        <IconSymbol name="checkmark" size={16} color={colors.success} />
                      ) : (
                        <View style={[styles.pendingDot, { backgroundColor: colors.warning }]} />
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
            {item.settled && (
              <View style={[styles.settledBadge, { backgroundColor: colors.success + "20" }]}>
                <IconSymbol name="checkmark" size={14} color={colors.success} />
                <Text style={[styles.settledText, { color: colors.success }]}>Settled</Text>
              </View>
            )}
          </View>
        );
      }}
    />
  );

  const renderFriendsTab = () => (
    <FlatList
      data={friends}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.tabContent}
      ListEmptyComponent={
        <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
          <IconSymbol name="person.badge.plus" size={48} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No friends yet</Text>
          <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
            Add friends to start splitting expenses
          </Text>
          <Pressable
            onPress={() => setShowAddFriend(true)}
            style={({ pressed }) => [
              styles.emptyButton,
              { backgroundColor: colors.tint },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.emptyButtonText}>Add Friend</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item }) => (
        <View style={[styles.friendCard, { backgroundColor: colors.surface }]}>
          <View style={styles.friendLeft}>
            <View style={[styles.avatar, { backgroundColor: colors.tint + "20" }]}>
              <Text style={styles.avatarText}>{item.avatar || getInitials(item.name)}</Text>
            </View>
            <View>
              <Text style={[styles.friendName, { color: colors.foreground }]}>{item.name}</Text>
              {item.email && (
                <Text style={[styles.friendEmail, { color: colors.muted }]}>{item.email}</Text>
              )}
            </View>
          </View>
          <Pressable
            onPress={() => handleDeleteFriend(item)}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <IconSymbol name="trash.fill" size={20} color={colors.error} />
          </Pressable>
        </View>
      )}
    />
  );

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Split Expenses</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setShowAddFriend(true)}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <IconSymbol name="person.badge.plus" size={24} color={colors.tint} />
          </Pressable>
          <Pressable
            onPress={() => {
              if (friends.length === 0) {
                Alert.alert("Add Friends First", "You need to add friends before splitting expenses.");
                return;
              }
              setShowAddSplit(true);
            }}
            style={({ pressed }) => [{ marginLeft: 16 }, pressed && { opacity: 0.6 }]}
          >
            <IconSymbol name="plus.circle.fill" size={28} color={colors.tint} />
          </Pressable>
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
        {(["balances", "activity", "friends"] as Tab[]).map((tab) => (
          <Pressable
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={[
              styles.tab,
              activeTab === tab && { borderBottomColor: colors.tint, borderBottomWidth: 2 },
            ]}
          >
            <Text
              style={[
                styles.tabText,
                { color: activeTab === tab ? colors.tint : colors.muted },
              ]}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Tab Content */}
      {activeTab === "balances" && renderBalancesTab()}
      {activeTab === "activity" && renderActivityTab()}
      {activeTab === "friends" && renderFriendsTab()}

      {/* Add Friend Modal */}
      <Modal visible={showAddFriend} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => { setShowAddFriend(false); resetFriendForm(); }}>
              <Text style={[styles.modalCancel, { color: colors.tint }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Add Friend</Text>
            <Pressable onPress={handleAddFriend}>
              <Text style={[styles.modalSave, { color: colors.tint }]}>Add</Text>
            </Pressable>
          </View>
          <View style={styles.modalContent}>
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>NAME</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={friendName}
              onChangeText={setFriendName}
              placeholder="Friend's name"
              placeholderTextColor={colors.muted}
              autoFocus
            />
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>EMAIL (OPTIONAL)</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={friendEmail}
              onChangeText={setFriendEmail}
              placeholder="friend@email.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>
      </Modal>

      {/* Add Split Modal */}
      <Modal visible={showAddSplit} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable onPress={() => { setShowAddSplit(false); resetSplitForm(); }}>
              <Text style={[styles.modalCancel, { color: colors.tint }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Split Expense</Text>
            <Pressable onPress={handleAddSplit}>
              <Text style={[styles.modalSave, { color: colors.tint }]}>Add</Text>
            </Pressable>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>DESCRIPTION</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={splitDescription}
              onChangeText={setSplitDescription}
              placeholder="e.g., Dinner at restaurant"
              placeholderTextColor={colors.muted}
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>TOTAL AMOUNT</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border }]}
              value={splitAmount}
              onChangeText={setSplitAmount}
              placeholder="0.00"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>WHO PAID?</Text>
            <View style={styles.paidByOptions}>
              <Pressable
                onPress={() => setSplitPaidBy("me")}
                style={[
                  styles.paidByOption,
                  { borderColor: colors.border },
                  splitPaidBy === "me" && { backgroundColor: colors.tint, borderColor: colors.tint },
                ]}
              >
                <Text style={[styles.paidByText, { color: splitPaidBy === "me" ? "#FFF" : colors.foreground }]}>
                  You
                </Text>
              </Pressable>
              {friends.map((friend) => (
                <Pressable
                  key={friend.id}
                  onPress={() => setSplitPaidBy(friend.id)}
                  style={[
                    styles.paidByOption,
                    { borderColor: colors.border },
                    splitPaidBy === friend.id && { backgroundColor: colors.tint, borderColor: colors.tint },
                  ]}
                >
                  <Text style={[styles.paidByText, { color: splitPaidBy === friend.id ? "#FFF" : colors.foreground }]}>
                    {friend.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>SPLIT WITH</Text>
            <View style={styles.friendsSelector}>
              {friends.map((friend) => (
                <Pressable
                  key={friend.id}
                  onPress={() => toggleFriendSelection(friend.id)}
                  style={[
                    styles.friendOption,
                    { borderColor: colors.border },
                    selectedFriends.includes(friend.id) && { backgroundColor: colors.tint + "20", borderColor: colors.tint },
                  ]}
                >
                  <View style={[styles.checkbox, { borderColor: colors.border }]}>
                    {selectedFriends.includes(friend.id) && (
                      <IconSymbol name="checkmark" size={14} color={colors.tint} />
                    )}
                  </View>
                  <Text style={[styles.friendOptionText, { color: colors.foreground }]}>
                    {friend.name}
                  </Text>
                </Pressable>
              ))}
            </View>

            {selectedFriends.length > 0 && splitAmount && (
              <View style={[styles.splitPreview, { backgroundColor: colors.surface }]}>
                <Text style={[styles.splitPreviewTitle, { color: colors.foreground }]}>
                  Split Preview
                </Text>
                <Text style={[styles.splitPreviewText, { color: colors.muted }]}>
                  Each person pays: {formatCurrency(parseFloat(splitAmount) / (selectedFriends.length + 1))}
                </Text>
              </View>
            )}
          </ScrollView>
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
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  tabText: {
    fontSize: 15,
    fontWeight: "600",
  },
  tabContent: {
    padding: 16,
    paddingBottom: 100,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: 14,
    color: "rgba(255,255,255,0.8)",
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  summaryDivider: {
    width: 1,
    height: 40,
  },
  emptyState: {
    alignItems: "center",
    padding: 32,
    borderRadius: 16,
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
  balanceCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  balanceLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 18,
  },
  balanceName: {
    fontSize: 16,
    fontWeight: "600",
  },
  balanceStatus: {
    fontSize: 14,
    marginTop: 2,
  },
  settleButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  settleButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  activityCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  activityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  activityDescription: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  activityAmount: {
    fontSize: 16,
    fontWeight: "600",
  },
  activityMeta: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  activitySplits: {
    gap: 8,
  },
  splitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  splitName: {
    fontSize: 14,
  },
  splitRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  splitAmount: {
    fontSize: 14,
  },
  pendingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  settledBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 12,
    gap: 4,
  },
  settledText: {
    fontSize: 12,
    fontWeight: "600",
  },
  friendCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  friendLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  friendName: {
    fontSize: 16,
    fontWeight: "600",
  },
  friendEmail: {
    fontSize: 13,
    marginTop: 2,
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
  paidByOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  paidByOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  paidByText: {
    fontSize: 14,
    fontWeight: "500",
  },
  friendsSelector: {
    gap: 8,
  },
  friendOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  friendOptionText: {
    fontSize: 15,
  },
  splitPreview: {
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  splitPreviewTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  splitPreviewText: {
    fontSize: 14,
  },
});
