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
  Linking,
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

// Demo bank data for simulation
const DEMO_BANKS = [
  { name: "Chase", icon: "🏦", accounts: ["Checking", "Savings", "Credit Card"] },
  { name: "Bank of America", icon: "🏛️", accounts: ["Checking", "Credit Card"] },
  { name: "Wells Fargo", icon: "🏧", accounts: ["Checking", "Savings"] },
  { name: "Citi", icon: "💳", accounts: ["Credit Card", "Checking"] },
  { name: "Capital One", icon: "💰", accounts: ["360 Checking", "Venture Card"] },
];

export default function BankSyncScreen() {
  const colors = useColors();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [linkedAccounts, setLinkedAccounts] = useState<LinkedAccount[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showBankSelector, setShowBankSelector] = useState(false);
  const [connectingBank, setConnectingBank] = useState<string | null>(null);

  // Check if Plaid is configured
  const { data: plaidConfig, isLoading: configLoading } = trpc.plaid.isConfigured.useQuery();

  // Mutations
  const createLinkTokenMutation = trpc.plaid.createLinkToken.useMutation();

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
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Show bank selector
    setShowBankSelector(true);
  };

  const handleSelectBank = async (bankName: string) => {
    setConnectingBank(bankName);
    setShowBankSelector(false);

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    // Simulate connection delay
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const bank = DEMO_BANKS.find((b) => b.name === bankName);
    if (!bank) return;

    // Create simulated linked account
    const newAccount: LinkedAccount = {
      id: generateId(),
      itemId: `item_${generateId()}`,
      accessToken: `access_${generateId()}`,
      institutionName: bank.name,
      accounts: bank.accounts.map((accName, index) => ({
        id: `acc_${generateId()}`,
        name: accName,
        mask: String(1000 + Math.floor(Math.random() * 9000)),
        type: accName.toLowerCase().includes("credit") ? "credit" : "depository",
        balanceCurrent: accName.toLowerCase().includes("credit")
          ? -(Math.random() * 2000 + 100)
          : Math.random() * 10000 + 500,
      })),
      linkedAt: new Date().toISOString(),
      lastSynced: null,
    };

    const updated = [...linkedAccounts, newAccount];
    await saveLinkedAccounts(updated);

    setConnectingBank(null);

    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    Alert.alert(
      "Account Connected!",
      `Successfully linked your ${bank.name} account${bank.accounts.length > 1 ? "s" : ""}.`,
      [{ text: "Great!" }]
    );
  };

  const handleSyncTransactions = async (account: LinkedAccount) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    setSyncing(true);

    try {
      // Simulate fetching transactions with realistic data
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const merchants = [
        { name: "Whole Foods", category: "food" as CategoryId, minAmount: 20, maxAmount: 150 },
        { name: "Starbucks", category: "food" as CategoryId, minAmount: 4, maxAmount: 15 },
        { name: "Amazon", category: "shopping" as CategoryId, minAmount: 10, maxAmount: 200 },
        { name: "Uber", category: "transportation" as CategoryId, minAmount: 8, maxAmount: 45 },
        { name: "Netflix", category: "entertainment" as CategoryId, minAmount: 15.99, maxAmount: 15.99 },
        { name: "Spotify", category: "entertainment" as CategoryId, minAmount: 9.99, maxAmount: 9.99 },
        { name: "Shell Gas", category: "transportation" as CategoryId, minAmount: 30, maxAmount: 80 },
        { name: "Target", category: "shopping" as CategoryId, minAmount: 15, maxAmount: 100 },
        { name: "CVS Pharmacy", category: "health" as CategoryId, minAmount: 10, maxAmount: 60 },
        { name: "Chipotle", category: "food" as CategoryId, minAmount: 10, maxAmount: 25 },
      ];

      // Generate 5-10 random transactions
      const numTransactions = Math.floor(Math.random() * 6) + 5;
      const mockTransactions = [];

      for (let i = 0; i < numTransactions; i++) {
        const merchant = merchants[Math.floor(Math.random() * merchants.length)];
        const daysAgo = Math.floor(Math.random() * 14);
        const date = new Date();
        date.setDate(date.getDate() - daysAgo);

        mockTransactions.push({
          id: generateId(),
          amount: Number(
            (Math.random() * (merchant.maxAmount - merchant.minAmount) + merchant.minAmount).toFixed(2)
          ),
          date: date.toISOString().split("T")[0],
          merchantName: merchant.name,
          category: merchant.category,
        });
      }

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

      Alert.alert(
        "Sync Complete",
        `Imported ${mockTransactions.length} transactions from ${account.institutionName}.`,
        [{ text: "View in History", onPress: () => router.push("/(tabs)/history") }, { text: "OK" }]
      );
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
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          },
        },
      ]
    );
  };

  const handleRefreshBalances = async (account: LinkedAccount) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Simulate balance refresh
    const updated = linkedAccounts.map((a) => {
      if (a.id !== account.id) return a;
      return {
        ...a,
        accounts: a.accounts.map((acc) => ({
          ...acc,
          balanceCurrent: acc.type === "credit"
            ? -(Math.random() * 2000 + 100)
            : Math.random() * 10000 + 500,
        })),
      };
    });
    await saveLinkedAccounts(updated);

    Alert.alert("Balances Updated", "Account balances have been refreshed.");
  };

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
                    style={({ pressed }) => [styles.removeButton, pressed && { opacity: 0.6 }]}
                  >
                    <IconSymbol name="xmark" size={20} color={colors.muted} />
                  </Pressable>
                </View>

                {account.accounts.map((acc) => (
                  <Pressable
                    key={acc.id}
                    onPress={() => handleRefreshBalances(account)}
                    style={({ pressed }) => [
                      styles.subAccountRow,
                      { borderTopColor: colors.border },
                      pressed && { opacity: 0.7 },
                    ]}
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
                        {acc.balanceCurrent < 0 ? "-" : ""}
                        {formatCurrency(Math.abs(acc.balanceCurrent))}
                      </Text>
                    )}
                  </Pressable>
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
          disabled={connectingBank !== null}
          style={({ pressed }) => [
            styles.connectButton,
            { backgroundColor: colors.tint },
            (pressed || connectingBank !== null) && { opacity: 0.9 },
          ]}
        >
          {connectingBank ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.connectButtonText}>Connecting to {connectingBank}...</Text>
            </>
          ) : (
            <>
              <IconSymbol name="link" size={22} color="#FFFFFF" />
              <Text style={styles.connectButtonText}>
                {linkedAccounts.length > 0 ? "Add Another Bank" : "Connect Your Bank"}
              </Text>
            </>
          )}
        </Pressable>

        {/* Bank Selector Modal */}
        {showBankSelector && (
          <View style={[styles.bankSelectorOverlay]}>
            <View style={[styles.bankSelector, { backgroundColor: colors.background }]}>
              <View style={[styles.bankSelectorHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.bankSelectorTitle, { color: colors.foreground }]}>
                  Select Your Bank
                </Text>
                <Pressable
                  onPress={() => setShowBankSelector(false)}
                  style={({ pressed }) => pressed && { opacity: 0.6 }}
                >
                  <IconSymbol name="xmark" size={24} color={colors.muted} />
                </Pressable>
              </View>
              <ScrollView style={styles.bankList}>
                {DEMO_BANKS.map((bank) => (
                  <Pressable
                    key={bank.name}
                    onPress={() => handleSelectBank(bank.name)}
                    style={({ pressed }) => [
                      styles.bankOption,
                      { borderBottomColor: colors.border },
                      pressed && { backgroundColor: colors.surface },
                    ]}
                  >
                    <Text style={styles.bankIcon}>{bank.icon}</Text>
                    <View style={styles.bankInfo}>
                      <Text style={[styles.bankName, { color: colors.foreground }]}>{bank.name}</Text>
                      <Text style={[styles.bankAccounts, { color: colors.muted }]}>
                        {bank.accounts.join(", ")}
                      </Text>
                    </View>
                    <IconSymbol name="chevron.right" size={20} color={colors.muted} />
                  </Pressable>
                ))}
              </ScrollView>
              <View style={[styles.bankSelectorFooter, { borderTopColor: colors.border }]}>
                <Text style={[styles.bankSelectorNote, { color: colors.muted }]}>
                  Demo mode: Select a bank to simulate connection
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* How It Works */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>How It Works</Text>
          <View style={[styles.stepCard, { backgroundColor: colors.surface }]}>
            <View style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: colors.tint }]}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Select Your Bank</Text>
                <Text style={[styles.stepDescription, { color: colors.muted }]}>
                  Choose from thousands of supported banks and credit unions
                </Text>
              </View>
            </View>
            <View style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: colors.tint }]}>
                <Text style={styles.stepNumberText}>2</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Log In Securely</Text>
                <Text style={[styles.stepDescription, { color: colors.muted }]}>
                  Enter your credentials directly with your bank via Plaid
                </Text>
              </View>
            </View>
            <View style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: colors.tint }]}>
                <Text style={styles.stepNumberText}>3</Text>
              </View>
              <View style={styles.stepContent}>
                <Text style={[styles.stepTitle, { color: colors.foreground }]}>Auto-Import</Text>
                <Text style={[styles.stepDescription, { color: colors.muted }]}>
                  Transactions are automatically imported and categorized
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Supported Banks */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Supported Banks</Text>
          <View style={[styles.bankLogos, { backgroundColor: colors.surface }]}>
            <Text style={styles.bankLogoText}>🏦 Chase</Text>
            <Text style={styles.bankLogoText}>🏛️ Bank of America</Text>
            <Text style={styles.bankLogoText}>🏧 Wells Fargo</Text>
            <Text style={styles.bankLogoText}>💳 Citi</Text>
            <Text style={styles.bankLogoText}>💰 Capital One</Text>
            <Text style={[styles.moreText, { color: colors.muted }]}>+ 10,000 more institutions</Text>
          </View>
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
    paddingBottom: 100,
  },
  premiumBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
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
    marginBottom: 4,
  },
  premiumSubtitle: {
    fontSize: 14,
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
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 12,
  },
  accountCard: {
    borderRadius: 12,
    marginBottom: 12,
    overflow: "hidden",
  },
  accountHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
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
  removeButton: {
    padding: 4,
  },
  subAccountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  subAccountName: {
    fontSize: 15,
    fontWeight: "500",
  },
  subAccountMask: {
    fontSize: 13,
    marginTop: 2,
  },
  subAccountBalance: {
    fontSize: 16,
    fontWeight: "600",
  },
  accountActions: {
    padding: 16,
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
    borderRadius: 12,
    gap: 10,
    marginBottom: 24,
  },
  connectButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  bankSelectorOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
    zIndex: 100,
  },
  bankSelector: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "70%",
  },
  bankSelectorHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
  },
  bankSelectorTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  bankList: {
    maxHeight: 400,
  },
  bankOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  bankIcon: {
    fontSize: 32,
  },
  bankInfo: {
    flex: 1,
  },
  bankName: {
    fontSize: 16,
    fontWeight: "600",
  },
  bankAccounts: {
    fontSize: 13,
    marginTop: 2,
  },
  bankSelectorFooter: {
    padding: 16,
    borderTopWidth: 1,
  },
  bankSelectorNote: {
    fontSize: 12,
    textAlign: "center",
  },
  stepCard: {
    padding: 16,
    borderRadius: 12,
    gap: 16,
  },
  step: {
    flexDirection: "row",
    gap: 12,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  stepNumberText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  stepDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  bankLogos: {
    padding: 16,
    borderRadius: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  bankLogoText: {
    fontSize: 14,
  },
  moreText: {
    fontSize: 13,
    width: "100%",
    textAlign: "center",
    marginTop: 8,
  },
});
