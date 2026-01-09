import { useState, useCallback, useEffect } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { formatCurrency, CategoryId, generateId } from "@/lib/types";
import { saveExpense } from "@/lib/expense-store";

const LINKED_ACCOUNTS_KEY = "@smartspend_linked_accounts";

interface LinkedAccount {
  id: string;
  itemId: string;
  accessToken: string;
  institutionName: string;
  accounts: Array<{
    id: string;
    name: string;
    mask: string | null;
    type: string;
    balanceCurrent: number | null;
  }>;
  linkedAt: string;
  lastSynced: string | null;
}

export default function BankSyncScreen() {
  const colors = useColors();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [linkedAccounts, setLinkedAccounts] = useState<LinkedAccount[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check if Plaid is configured
  const { data: plaidConfig, isLoading: configLoading } = trpc.plaid.isConfigured.useQuery();

  // Mutations
  const createLinkTokenMutation = trpc.plaid.createLinkToken.useMutation();
  const exchangeTokenMutation = trpc.plaid.exchangeToken.useMutation();

  const loadLinkedAccounts = useCallback(async () => {
    try {
      const data = await AsyncStorage.getItem(LINKED_ACCOUNTS_KEY);
      if (data) {
        setLinkedAccounts(JSON.parse(data));
      }
    } catch (error) {
      console.error("Error loading linked accounts:", error);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLinkedAccounts();
    }, [loadLinkedAccounts])
  );

  const saveLinkedAccounts = async (accounts: LinkedAccount[]) => {
    await AsyncStorage.setItem(LINKED_ACCOUNTS_KEY, JSON.stringify(accounts));
    setLinkedAccounts(accounts);
  };

  const handleConnectBank = async () => {
    if (!isAuthenticated) {
      Alert.alert(
        "Login Required",
        "You need to sign in to connect your bank account. This ensures your financial data is secure.",
        [{ text: "OK" }]
      );
      return;
    }

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    try {
      // Create link token
      const { linkToken } = await createLinkTokenMutation.mutateAsync();

      // In a real app, this would open Plaid Link
      // For now, we'll show a simulated flow
      Alert.alert(
        "Connect Bank Account",
        "In a production app, this would open Plaid Link to securely connect your bank.\n\nPlaid Link allows you to:\n• Select your bank\n• Log in securely\n• Choose accounts to link\n\nYour credentials are never shared with SmartSpend.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Simulate Connection",
            onPress: () => simulateBankConnection(),
          },
        ]
      );
    } catch (error: any) {
      if (error.data?.code === "PRECONDITION_FAILED") {
        Alert.alert(
          "Setup Required",
          "Bank sync requires Plaid API credentials. Please contact the app administrator to enable this feature.",
          [{ text: "OK" }]
        );
      } else if (error.data?.code === "UNAUTHORIZED") {
        Alert.alert("Login Required", "Please sign in to connect your bank account.");
      } else {
        Alert.alert("Error", "Failed to start bank connection. Please try again.");
      }
    }
  };

  const simulateBankConnection = async () => {
    // Simulate a successful bank connection for demo purposes
    const newAccount: LinkedAccount = {
      id: generateId(),
      itemId: `item_${generateId()}`,
      accessToken: `access_${generateId()}`, // In production, this would be from Plaid
      institutionName: "Demo Bank",
      accounts: [
        {
          id: `acc_${generateId()}`,
          name: "Checking Account",
          mask: "1234",
          type: "depository",
          balanceCurrent: 2543.67,
        },
        {
          id: `acc_${generateId()}`,
          name: "Credit Card",
          mask: "5678",
          type: "credit",
          balanceCurrent: -432.15,
        },
      ],
      linkedAt: new Date().toISOString(),
      lastSynced: null,
    };

    const updated = [...linkedAccounts, newAccount];
    await saveLinkedAccounts(updated);

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    Alert.alert("Success", "Bank account connected successfully!");
  };

  const handleSyncTransactions = async (account: LinkedAccount) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setSyncing(true);

    try {
      // Simulate fetching transactions
      // In production, this would call the Plaid API
      const mockTransactions = [
        {
          id: generateId(),
          amount: 45.99,
          date: new Date().toISOString().split("T")[0],
          merchantName: "Whole Foods",
          category: "food" as CategoryId,
        },
        {
          id: generateId(),
          amount: 15.0,
          date: new Date().toISOString().split("T")[0],
          merchantName: "Uber",
          category: "transportation" as CategoryId,
        },
        {
          id: generateId(),
          amount: 12.99,
          date: new Date().toISOString().split("T")[0],
          merchantName: "Netflix",
          category: "entertainment" as CategoryId,
        },
      ];

      // Add transactions as expenses
      for (const tx of mockTransactions) {
        await saveExpense({
          amount: tx.amount,
          category: tx.category,
          vendor: tx.merchantName,
          date: tx.date,
          notes: `Imported from ${account.institutionName}`,
        });
      }

      // Update last synced time
      const updated = linkedAccounts.map((a) =>
        a.id === account.id ? { ...a, lastSynced: new Date().toISOString() } : a
      );
      await saveLinkedAccounts(updated);

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      Alert.alert("Sync Complete", `Imported ${mockTransactions.length} new transactions.`);
    } catch (error) {
      Alert.alert("Sync Failed", "Unable to sync transactions. Please try again.");
    } finally {
      setSyncing(false);
    }
  };

  const handleRemoveAccount = (account: LinkedAccount) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }

    Alert.alert(
      "Remove Account",
      `Disconnect ${account.institutionName}? This won't delete any imported transactions.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            const updated = linkedAccounts.filter((a) => a.id !== account.id);
            await saveLinkedAccounts(updated);
          },
        },
      ]
    );
  };

  const isPlaidAvailable = plaidConfig?.configured ?? false;

  if (loading || configLoading || authLoading) {
    return (
      <ScreenContainer edges={["top", "left", "right", "bottom"]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.tint} />
        </View>
      </ScreenContainer>
    );
  }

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Bank Sync</Text>
        <View style={{ width: 32 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Premium Feature Banner */}
        <View style={[styles.premiumBanner, { backgroundColor: colors.tint + "15" }]}>
          <IconSymbol name="building.columns.fill" size={32} color={colors.tint} />
          <View style={styles.premiumText}>
            <Text style={[styles.premiumTitle, { color: colors.foreground }]}>
              Automatic Transaction Import
            </Text>
            <Text style={[styles.premiumSubtitle, { color: colors.muted }]}>
              Connect your bank to automatically import and categorize transactions
            </Text>
          </View>
        </View>

        {/* Security Info */}
        <View style={[styles.securityCard, { backgroundColor: colors.surface }]}>
          <View style={styles.securityHeader}>
            <IconSymbol name="lock.fill" size={20} color={colors.success} />
            <Text style={[styles.securityTitle, { color: colors.foreground }]}>
              Bank-Level Security
            </Text>
          </View>
          <Text style={[styles.securityText, { color: colors.muted }]}>
            SmartSpend uses Plaid, a trusted service used by major financial apps. Your bank
            credentials are never stored on our servers.
          </Text>
        </View>

        {/* Linked Accounts */}
        {linkedAccounts.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Linked Accounts</Text>
            {linkedAccounts.map((account) => (
              <View key={account.id} style={[styles.accountCard, { backgroundColor: colors.surface }]}>
                <View style={styles.accountHeader}>
                  <View style={styles.accountInfo}>
                    <IconSymbol name="building.columns.fill" size={24} color={colors.tint} />
                    <View>
                      <Text style={[styles.accountName, { color: colors.foreground }]}>
                        {account.institutionName}
                      </Text>
                      <Text style={[styles.accountMeta, { color: colors.muted }]}>
                        {account.accounts.length} account{account.accounts.length !== 1 ? "s" : ""}{" "}
                        linked
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => handleRemoveAccount(account)}
                    style={({ pressed }) => pressed && { opacity: 0.6 }}
                  >
                    <IconSymbol name="xmark" size={20} color={colors.muted} />
                  </Pressable>
                </View>

                {account.accounts.map((acc) => (
                  <View
                    key={acc.id}
                    style={[styles.subAccountRow, { borderTopColor: colors.border }]}
                  >
                    <View>
                      <Text style={[styles.subAccountName, { color: colors.foreground }]}>
                        {acc.name}
                      </Text>
                      <Text style={[styles.subAccountMask, { color: colors.muted }]}>
                        ••••{acc.mask}
                      </Text>
                    </View>
                    {acc.balanceCurrent !== null && (
                      <Text
                        style={[
                          styles.subAccountBalance,
                          { color: acc.balanceCurrent >= 0 ? colors.foreground : colors.error },
                        ]}
                      >
                        {formatCurrency(Math.abs(acc.balanceCurrent))}
                      </Text>
                    )}
                  </View>
                ))}

                <View style={styles.accountActions}>
                  <Pressable
                    onPress={() => handleSyncTransactions(account)}
                    disabled={syncing}
                    style={({ pressed }) => [
                      styles.syncButton,
                      { backgroundColor: colors.tint },
                      (pressed || syncing) && { opacity: 0.7 },
                    ]}
                  >
                    {syncing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <IconSymbol name="arrow.triangle.2.circlepath" size={18} color="#FFFFFF" />
                        <Text style={styles.syncButtonText}>Sync Transactions</Text>
                      </>
                    )}
                  </Pressable>
                  {account.lastSynced && (
                    <Text style={[styles.lastSynced, { color: colors.muted }]}>
                      Last synced:{" "}
                      {new Date(account.lastSynced).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Connect Button */}
        <Pressable
          onPress={handleConnectBank}
          style={({ pressed }) => [
            styles.connectButton,
            { backgroundColor: colors.tint },
            pressed && { opacity: 0.9 },
          ]}
        >
          <IconSymbol name="link" size={22} color="#FFFFFF" />
          <Text style={styles.connectButtonText}>
            {linkedAccounts.length > 0 ? "Connect Another Bank" : "Connect Your Bank"}
          </Text>
        </Pressable>

        {/* Requirements */}
        {!isAuthenticated && (
          <View style={[styles.requirementCard, { backgroundColor: colors.warning + "15" }]}>
            <IconSymbol name="exclamationmark.triangle.fill" size={20} color={colors.warning} />
            <Text style={[styles.requirementText, { color: colors.foreground }]}>
              Sign in required to connect bank accounts. Your financial data will be securely
              associated with your account.
            </Text>
          </View>
        )}

        {!isPlaidAvailable && (
          <View style={[styles.requirementCard, { backgroundColor: colors.muted + "15" }]}>
            <IconSymbol name="info.circle.fill" size={20} color={colors.muted} />
            <Text style={[styles.requirementText, { color: colors.foreground }]}>
              Bank sync requires Plaid API credentials. Contact the administrator to enable this
              feature.
            </Text>
          </View>
        )}

        {/* Info Card */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
          <IconSymbol name="info.circle.fill" size={20} color={colors.tint} />
          <Text style={[styles.infoText, { color: colors.muted }]}>
            Imported transactions are automatically categorized based on merchant information. You
            can always edit categories manually in the History tab.
          </Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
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
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    gap: 16,
  },
  premiumText: {
    flex: 1,
  },
  premiumTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  premiumSubtitle: {
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
  },
  securityCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  securityHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  securityTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  securityText: {
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 12,
  },
  accountCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  accountHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  accountInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  accountName: {
    fontSize: 16,
    fontWeight: "600",
  },
  accountMeta: {
    fontSize: 13,
    marginTop: 2,
  },
  subAccountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  subAccountName: {
    fontSize: 14,
    fontWeight: "500",
  },
  subAccountMask: {
    fontSize: 12,
    marginTop: 2,
  },
  subAccountBalance: {
    fontSize: 15,
    fontWeight: "600",
  },
  accountActions: {
    marginTop: 12,
    gap: 8,
  },
  syncButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 10,
    gap: 8,
  },
  syncButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  lastSynced: {
    fontSize: 12,
    textAlign: "center",
  },
  connectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 30,
    gap: 10,
    marginBottom: 16,
  },
  connectButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  requirementCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 16,
  },
  requirementText: {
    flex: 1,
    fontSize: 14,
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
