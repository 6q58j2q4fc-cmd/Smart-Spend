import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const REMINDERS_KEY = "@smartspend_reminders";

export type ReminderFrequency = "daily" | "weekly" | "biweekly" | "monthly" | "yearly";

export interface Reminder {
  id: string;
  title: string;
  amount: number;
  category: string;
  frequency: ReminderFrequency;
  nextDueDate: string; // ISO date string
  isEnabled: boolean;
  notes?: string;
  createdAt: string;
}

/**
 * Get all reminders
 */
export async function getReminders(): Promise<Reminder[]> {
  try {
    const data = await AsyncStorage.getItem(REMINDERS_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch (error) {
    console.error("Error loading reminders:", error);
    return [];
  }
}

/**
 * Save a new reminder
 */
export async function saveReminder(reminder: Omit<Reminder, "id" | "createdAt">): Promise<Reminder> {
  const reminders = await getReminders();
  
  const newReminder: Reminder = {
    ...reminder,
    id: Date.now().toString(),
    createdAt: new Date().toISOString(),
  };
  
  reminders.push(newReminder);
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
  
  // Schedule notification if enabled
  if (newReminder.isEnabled) {
    await scheduleReminderNotification(newReminder);
  }
  
  return newReminder;
}

/**
 * Update an existing reminder
 */
export async function updateReminder(id: string, updates: Partial<Reminder>): Promise<Reminder | null> {
  const reminders = await getReminders();
  const index = reminders.findIndex((r) => r.id === id);
  
  if (index === -1) return null;
  
  const updatedReminder = { ...reminders[index], ...updates };
  reminders[index] = updatedReminder;
  
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
  
  // Cancel existing notification and reschedule if enabled
  await cancelReminderNotification(id);
  if (updatedReminder.isEnabled) {
    await scheduleReminderNotification(updatedReminder);
  }
  
  return updatedReminder;
}

/**
 * Delete a reminder
 */
export async function deleteReminder(id: string): Promise<void> {
  const reminders = await getReminders();
  const filtered = reminders.filter((r) => r.id !== id);
  await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(filtered));
  await cancelReminderNotification(id);
}

/**
 * Toggle reminder enabled state
 */
export async function toggleReminder(id: string): Promise<Reminder | null> {
  const reminders = await getReminders();
  const reminder = reminders.find((r) => r.id === id);
  
  if (!reminder) return null;
  
  return updateReminder(id, { isEnabled: !reminder.isEnabled });
}

/**
 * Get upcoming reminders (due within next 7 days)
 */
export async function getUpcomingReminders(): Promise<Reminder[]> {
  const reminders = await getReminders();
  const now = new Date();
  const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  
  return reminders
    .filter((r) => {
      if (!r.isEnabled) return false;
      const dueDate = new Date(r.nextDueDate);
      return dueDate >= now && dueDate <= weekFromNow;
    })
    .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());
}

/**
 * Get overdue reminders
 */
export async function getOverdueReminders(): Promise<Reminder[]> {
  const reminders = await getReminders();
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  
  return reminders
    .filter((r) => {
      if (!r.isEnabled) return false;
      const dueDate = new Date(r.nextDueDate);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate < now;
    })
    .sort((a, b) => new Date(a.nextDueDate).getTime() - new Date(b.nextDueDate).getTime());
}

/**
 * Calculate next due date based on frequency
 */
export function calculateNextDueDate(currentDate: string, frequency: ReminderFrequency): string {
  const date = new Date(currentDate);
  
  switch (frequency) {
    case "daily":
      date.setDate(date.getDate() + 1);
      break;
    case "weekly":
      date.setDate(date.getDate() + 7);
      break;
    case "biweekly":
      date.setDate(date.getDate() + 14);
      break;
    case "monthly":
      date.setMonth(date.getMonth() + 1);
      break;
    case "yearly":
      date.setFullYear(date.getFullYear() + 1);
      break;
  }
  
  return date.toISOString().split("T")[0];
}

/**
 * Mark a reminder as paid and advance to next due date
 */
export async function markReminderPaid(id: string): Promise<Reminder | null> {
  const reminders = await getReminders();
  const reminder = reminders.find((r) => r.id === id);
  
  if (!reminder) return null;
  
  const nextDueDate = calculateNextDueDate(reminder.nextDueDate, reminder.frequency);
  return updateReminder(id, { nextDueDate });
}

/**
 * Schedule a notification for a reminder
 */
async function scheduleReminderNotification(reminder: Reminder): Promise<void> {
  if (Platform.OS === "web") return;
  
  try {
    const dueDate = new Date(reminder.nextDueDate);
    dueDate.setHours(9, 0, 0, 0); // Notify at 9 AM on due date
    
    // Only schedule if due date is in the future
    if (dueDate <= new Date()) return;
    
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Payment Due: ${reminder.title}`,
        body: `$${reminder.amount.toFixed(2)} is due today`,
        data: { reminderId: reminder.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: dueDate,
      },
      identifier: `reminder-${reminder.id}`,
    });
  } catch (error) {
    console.error("Error scheduling reminder notification:", error);
  }
}

/**
 * Cancel a scheduled notification for a reminder
 */
async function cancelReminderNotification(id: string): Promise<void> {
  if (Platform.OS === "web") return;
  
  try {
    await Notifications.cancelScheduledNotificationAsync(`reminder-${id}`);
  } catch (error) {
    console.error("Error canceling reminder notification:", error);
  }
}

/**
 * Get frequency display text
 */
export function getFrequencyDisplayText(frequency: ReminderFrequency): string {
  switch (frequency) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Every 2 weeks";
    case "monthly":
      return "Monthly";
    case "yearly":
      return "Yearly";
  }
}

/**
 * Check and send notifications for due reminders
 */
export async function checkDueReminders(): Promise<void> {
  if (Platform.OS === "web") return;
  
  const reminders = await getReminders();
  const today = new Date().toISOString().split("T")[0];
  
  for (const reminder of reminders) {
    if (!reminder.isEnabled) continue;
    
    if (reminder.nextDueDate === today) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Payment Due Today: ${reminder.title}`,
          body: `Don't forget to pay $${reminder.amount.toFixed(2)}`,
          data: { reminderId: reminder.id },
        },
        trigger: null, // Send immediately
      });
    }
  }
}
