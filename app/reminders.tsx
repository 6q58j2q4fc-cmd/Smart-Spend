import { useState, useEffect, useCallback } from "react";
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
  Switch,
} from "react-native";
import { router } from "expo-router";
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { CATEGORIES, formatCurrency, CategoryId } from "@/lib/types";
import {
  Reminder,
  ReminderFrequency,
  getReminders,
  saveReminder,
  updateReminder,
  deleteReminder,
  toggleReminder,
  markReminderPaid,
  getFrequencyDisplayText,
  getUpcomingReminders,
  getOverdueReminders,
} from "@/lib/reminder-store";

const FREQUENCIES: { value: ReminderFrequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Every 2 weeks" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export default function RemindersScreen() {
  const colors = useColors();
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [upcomingReminders, setUpcomingReminders] = useState<Reminder[]>([]);
  const [overdueReminders, setOverdueReminders] = useState<Reminder[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryId>("bills");
  const [frequency, setFrequency] = useState<ReminderFrequency>("monthly");
  const [nextDueDate, setNextDueDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  const loadData = useCallback(async () => {
    const all = await getReminders();
    const upcoming = await getUpcomingReminders();
    const overdue = await getOverdueReminders();
    setReminders(all);
    setUpcomingReminders(upcoming);
    setOverdueReminders(overdue);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const resetForm = () => {
    setTitle("");
    setAmount("");
    setCategory("bills");
    setFrequency("monthly");
    setNextDueDate(new Date().toISOString().split("T")[0]);
    setNotes("");
    setEditingReminder(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setShowAddModal(true);
  };

  const handleOpenEdit = (reminder: Reminder) => {
    setTitle(reminder.title);
    setAmount(reminder.amount.toString());
    setCategory(reminder.category as CategoryId);
    setFrequency(reminder.frequency);
    setNextDueDate(reminder.nextDueDate);
    setNotes(reminder.notes || "");
    setEditingReminder(reminder);
    setShowAddModal(true);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert("Error", "Please enter a title for the reminder");
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Error", "Please enter a valid amount");
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    if (editingReminder) {
      await updateReminder(editingReminder.id, {
        title: title.trim(),
        amount: parsedAmount,
        category,
        frequency,
        nextDueDate,
        notes: notes.trim() || undefined,
      });
    } else {
      await saveReminder({
        title: title.trim(),
        amount: parsedAmount,
        category,
        frequency,
        nextDueDate,
        isEnabled: true,
        notes: notes.trim() || undefined,
      });
    }

    setShowAddModal(false);
    resetForm();
    loadData();
  };

  const handleDelete = (reminder: Reminder) => {
    Alert.alert(
      "Delete Reminder",
      `Are you sure you want to delete "${reminder.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
            await deleteReminder(reminder.id);
            loadData();
          },
        },
      ]
    );
  };

  const handleToggle = async (reminder: Reminder) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    await toggleReminder(reminder.id);
    loadData();
  };

  const handleMarkPaid = async (reminder: Reminder) => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    await markReminderPaid(reminder.id);
    Alert.alert(
      "Marked as Paid",
      `Next payment for "${reminder.title}" is due on ${new Date(
        reminder.nextDueDate
      ).toLocaleDateString()}`
    );
    loadData();
  };

  const getDaysUntilDue = (dueDate: string): number => {
    const due = new Date(dueDate);
    const now = new Date();
    due.setHours(0, 0, 0, 0);
    now.setHours(0, 0, 0, 0);
    return Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  };

  const getDueDateText = (dueDate: string): string => {
    const days = getDaysUntilDue(dueDate);
    if (days < 0) return `${Math.abs(days)} days overdue`;
    if (days === 0) return "Due today";
    if (days === 1) return "Due tomorrow";
    return `Due in ${days} days`;
  };

  const renderReminderCard = (reminder: Reminder, isOverdue: boolean = false) => {
    const categoryInfo = CATEGORIES.find((c) => c.id === reminder.category);
    const daysUntil = getDaysUntilDue(reminder.nextDueDate);

    return (
      <View
        key={reminder.id}
        style={[
          styles.reminderCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
          isOverdue && { borderColor: colors.error },
        ]}
      >
        <View style={styles.reminderHeader}>
          <View style={styles.reminderLeft}>
            <Text style={styles.reminderIcon}>{categoryInfo?.icon || "📋"}</Text>
            <View>
              <Text style={[styles.reminderTitle, { color: colors.foreground }]}>
                {reminder.title}
              </Text>
              <Text style={[styles.reminderFrequency, { color: colors.muted }]}>
                {getFrequencyDisplayText(reminder.frequency)}
              </Text>
            </View>
          </View>
          <View style={styles.reminderRight}>
            <Text style={[styles.reminderAmount, { color: colors.foreground }]}>
              {formatCurrency(reminder.amount)}
            </Text>
            <Switch
              value={reminder.isEnabled}
              onValueChange={() => handleToggle(reminder)}
              trackColor={{ false: colors.border, true: colors.tint }}
              thumbColor="#FFFFFF"
              style={styles.reminderSwitch}
            />
          </View>
        </View>

        <View style={[styles.reminderDue, { borderTopColor: colors.border }]}>
          <View style={styles.dueLeft}>
            <IconSymbol
              name={isOverdue ? "exclamationmark.triangle.fill" : "alarm.fill"}
              size={16}
              color={isOverdue ? colors.error : daysUntil <= 3 ? colors.warning : colors.muted}
            />
            <Text
              style={[
                styles.dueText,
                {
                  color: isOverdue ? colors.error : daysUntil <= 3 ? colors.warning : colors.muted,
                },
              ]}
            >
              {getDueDateText(reminder.nextDueDate)}
            </Text>
          </View>
          <View style={styles.dueActions}>
            <Pressable
              onPress={() => handleMarkPaid(reminder)}
              style={({ pressed }) => [
                styles.actionButton,
                { backgroundColor: colors.success + "20" },
                pressed && { opacity: 0.7 },
              ]}
            >
              <IconSymbol name="checkmark" size={14} color={colors.success} />
              <Text style={[styles.actionText, { color: colors.success }]}>Paid</Text>
            </Pressable>
            <Pressable
              onPress={() => handleOpenEdit(reminder)}
              style={({ pressed }) => [
                styles.actionButton,
                { backgroundColor: colors.tint + "20" },
                pressed && { opacity: 0.7 },
              ]}
            >
              <IconSymbol name="pencil" size={14} color={colors.tint} />
            </Pressable>
            <Pressable
              onPress={() => handleDelete(reminder)}
              style={({ pressed }) => [
                styles.actionButton,
                { backgroundColor: colors.error + "20" },
                pressed && { opacity: 0.7 },
              ]}
            >
              <IconSymbol name="trash.fill" size={14} color={colors.error} />
            </Pressable>
          </View>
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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Bill Reminders</Text>
        <Pressable
          onPress={handleOpenAdd}
          style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="plus.circle.fill" size={28} color={colors.tint} />
        </Pressable>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.tint }]}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{reminders.length}</Text>
              <Text style={styles.summaryLabel}>Total Reminders</Text>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: "rgba(255,255,255,0.3)" }]} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{upcomingReminders.length}</Text>
              <Text style={styles.summaryLabel}>Due This Week</Text>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: "rgba(255,255,255,0.3)" }]} />
            <View style={styles.summaryItem}>
              <Text style={[styles.summaryValue, overdueReminders.length > 0 && { color: "#FFCDD2" }]}>
                {overdueReminders.length}
              </Text>
              <Text style={styles.summaryLabel}>Overdue</Text>
            </View>
          </View>
        </View>

        {/* Overdue Section */}
        {overdueReminders.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.error }]}>Overdue</Text>
            {overdueReminders.map((r) => renderReminderCard(r, true))}
          </>
        )}

        {/* Upcoming Section */}
        {upcomingReminders.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Due This Week</Text>
            {upcomingReminders.map((r) => renderReminderCard(r))}
          </>
        )}

        {/* All Reminders */}
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>All Reminders</Text>
        {reminders.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: colors.surface }]}>
            <IconSymbol name="bell.fill" size={48} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No reminders yet</Text>
            <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
              Add reminders for recurring bills like rent, utilities, or subscriptions.
            </Text>
            <Pressable
              onPress={handleOpenAdd}
              style={({ pressed }) => [
                styles.emptyButton,
                { backgroundColor: colors.tint },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.emptyButtonText}>Add Reminder</Text>
            </Pressable>
          </View>
        ) : (
          reminders.map((r) => renderReminderCard(r))
        )}
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Pressable
              onPress={() => {
                setShowAddModal(false);
                resetForm();
              }}
              style={({ pressed }) => pressed && { opacity: 0.6 }}
            >
              <Text style={[styles.modalCancel, { color: colors.tint }]}>Cancel</Text>
            </Pressable>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {editingReminder ? "Edit Reminder" : "New Reminder"}
            </Text>
            <Pressable
              onPress={handleSave}
              style={({ pressed }) => pressed && { opacity: 0.6 }}
            >
              <Text style={[styles.modalSave, { color: colors.tint }]}>Save</Text>
            </Pressable>
          </View>

          <ScrollView style={styles.modalContent}>
            {/* Title */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>TITLE</Text>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border },
              ]}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Rent, Netflix, Electric Bill"
              placeholderTextColor={colors.muted}
            />

            {/* Amount */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>AMOUNT</Text>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border },
              ]}
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
            />

            {/* Category */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>CATEGORY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(cat.id)}
                  style={[
                    styles.categoryChip,
                    { borderColor: colors.border },
                    category === cat.id && { backgroundColor: colors.tint, borderColor: colors.tint },
                  ]}
                >
                  <Text style={styles.categoryIcon}>{cat.icon}</Text>
                  <Text
                    style={[
                      styles.categoryLabel,
                      { color: category === cat.id ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Frequency */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>FREQUENCY</Text>
            <View style={styles.frequencyContainer}>
              {FREQUENCIES.map((freq) => (
                <Pressable
                  key={freq.value}
                  onPress={() => setFrequency(freq.value)}
                  style={[
                    styles.frequencyChip,
                    { borderColor: colors.border },
                    frequency === freq.value && { backgroundColor: colors.tint, borderColor: colors.tint },
                  ]}
                >
                  <Text
                    style={[
                      styles.frequencyLabel,
                      { color: frequency === freq.value ? "#FFFFFF" : colors.foreground },
                    ]}
                  >
                    {freq.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Next Due Date */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>NEXT DUE DATE</Text>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border },
              ]}
              value={nextDueDate}
              onChangeText={setNextDueDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.muted}
            />

            {/* Notes */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>NOTES (OPTIONAL)</Text>
            <TextInput
              style={[
                styles.textInput,
                styles.notesInput,
                { backgroundColor: colors.surface, color: colors.foreground, borderColor: colors.border },
              ]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Add any notes..."
              placeholderTextColor={colors.muted}
              multiline
              numberOfLines={3}
            />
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
  addButton: {
    padding: 4,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
  },
  summaryValue: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  summaryLabel: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 4,
  },
  summaryDivider: {
    width: 1,
    height: 40,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 12,
    marginTop: 8,
  },
  reminderCard: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    overflow: "hidden",
  },
  reminderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  reminderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  reminderIcon: {
    fontSize: 28,
  },
  reminderTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  reminderFrequency: {
    fontSize: 13,
    marginTop: 2,
  },
  reminderRight: {
    alignItems: "flex-end",
  },
  reminderAmount: {
    fontSize: 18,
    fontWeight: "600",
  },
  reminderSwitch: {
    marginTop: 4,
    transform: [{ scale: 0.8 }],
  },
  reminderDue: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  dueLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dueText: {
    fontSize: 13,
    fontWeight: "500",
  },
  dueActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "500",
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
    lineHeight: 20,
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
  notesInput: {
    height: 100,
    textAlignVertical: "top",
  },
  categoryScroll: {
    marginBottom: 8,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
    gap: 6,
  },
  categoryIcon: {
    fontSize: 16,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  frequencyContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  frequencyChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  frequencyLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
});
