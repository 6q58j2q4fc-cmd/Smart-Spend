import { useState, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
  Alert,
  Platform,
  Modal,
  Dimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import {
  getReceiptsGroupedByDate,
  deleteReceipt,
  formatReceiptDate,
  addDemoReceipts,
  getReceiptCount,
  type Receipt,
  type ReceiptGroup,
} from "@/lib/receipt-store";
import { CATEGORIES } from "@/lib/types";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const THUMBNAIL_SIZE = (SCREEN_WIDTH - 48 - 16) / 3;

// Demo receipt images (colored placeholders)
const DEMO_COLORS: Record<string, string> = {
  "demo://receipt1": "#4CAF50",
  "demo://receipt2": "#2196F3",
  "demo://receipt3": "#FF9800",
  "demo://receipt4": "#9C27B0",
  "demo://receipt5": "#F44336",
};

export default function ReceiptsScreen() {
  const colors = useColors();
  const [receiptGroups, setReceiptGroups] = useState<ReceiptGroup[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [receiptCount, setReceiptCount] = useState(0);

  const loadReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const groups = await getReceiptsGroupedByDate();
      setReceiptGroups(groups);
      const count = await getReceiptCount();
      setReceiptCount(count);
    } catch (error) {
      console.error("Error loading receipts:", error);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReceipts();
    }, [loadReceipts])
  );

  const handleAddDemo = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    await addDemoReceipts();
    await loadReceipts();
  };

  const handleDeleteReceipt = (receipt: Receipt) => {
    Alert.alert(
      "Delete Receipt",
      `Are you sure you want to delete this receipt${receipt.vendor ? ` from ${receipt.vendor}` : ""}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
            await deleteReceipt(receipt.id);
            setSelectedReceipt(null);
            await loadReceipts();
          },
        },
      ]
    );
  };

  const getCategoryInfo = (categoryId?: string) => {
    if (!categoryId) return { icon: "📄", name: "Receipt" };
    const category = CATEGORIES.find((c) => c.id === categoryId);
    return category || { icon: "📄", name: "Receipt" };
  };

  const renderReceiptThumbnail = (receipt: Receipt) => {
    const isDemoImage = receipt.imageUri.startsWith("demo://");
    const bgColor = isDemoImage
      ? DEMO_COLORS[receipt.imageUri] || colors.muted
      : colors.surface;
    const categoryInfo = getCategoryInfo(receipt.category);

    return (
      <Pressable
        key={receipt.id}
        onPress={() => {
          if (Platform.OS !== "web") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
          setSelectedReceipt(receipt);
        }}
        style={({ pressed }) => [
          styles.thumbnail,
          { backgroundColor: bgColor },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Text style={styles.thumbnailIcon}>{categoryInfo.icon}</Text>
        {receipt.amount && (
          <View style={[styles.amountBadge, { backgroundColor: "rgba(0,0,0,0.6)" }]}>
            <Text style={styles.amountText}>${receipt.amount.toFixed(0)}</Text>
          </View>
        )}
      </Pressable>
    );
  };

  const renderReceiptGroup = (group: ReceiptGroup) => (
    <View key={group.date} style={styles.group}>
      <Text style={[styles.groupDate, { color: colors.foreground }]}>
        {formatReceiptDate(group.date)}
      </Text>
      <View style={styles.thumbnailGrid}>
        {group.receipts.map(renderReceiptThumbnail)}
      </View>
    </View>
  );

  const renderReceiptDetail = () => {
    if (!selectedReceipt) return null;

    const isDemoImage = selectedReceipt.imageUri.startsWith("demo://");
    const bgColor = isDemoImage
      ? DEMO_COLORS[selectedReceipt.imageUri] || colors.muted
      : colors.surface;
    const categoryInfo = getCategoryInfo(selectedReceipt.category);

    return (
      <Modal
        visible={!!selectedReceipt}
        animationType="fade"
        transparent
        onRequestClose={() => setSelectedReceipt(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: "rgba(0,0,0,0.9)" }]}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => setSelectedReceipt(null)}
              style={({ pressed }) => [styles.modalClose, pressed && { opacity: 0.6 }]}
            >
              <IconSymbol name="xmark.circle.fill" size={32} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => handleDeleteReceipt(selectedReceipt)}
              style={({ pressed }) => [styles.modalDelete, pressed && { opacity: 0.6 }]}
            >
              <IconSymbol name="trash.fill" size={24} color="#FF6B6B" />
            </Pressable>
          </View>

          {/* Receipt Image */}
          <View style={[styles.receiptImageContainer, { backgroundColor: bgColor }]}>
            <Text style={styles.receiptImageIcon}>{categoryInfo.icon}</Text>
            <Text style={styles.receiptImageLabel}>Receipt Image</Text>
          </View>

          {/* Receipt Details */}
          <View style={[styles.receiptDetails, { backgroundColor: colors.surface }]}>
            {selectedReceipt.vendor && (
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.muted }]}>Vendor</Text>
                <Text style={[styles.detailValue, { color: colors.foreground }]}>
                  {selectedReceipt.vendor}
                </Text>
              </View>
            )}
            {selectedReceipt.amount && (
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.muted }]}>Amount</Text>
                <Text style={[styles.detailValue, { color: colors.foreground }]}>
                  ${selectedReceipt.amount.toFixed(2)}
                </Text>
              </View>
            )}
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.muted }]}>Date</Text>
              <Text style={[styles.detailValue, { color: colors.foreground }]}>
                {new Date(selectedReceipt.date).toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </Text>
            </View>
            {selectedReceipt.category && (
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.muted }]}>Category</Text>
                <Text style={[styles.detailValue, { color: colors.foreground }]}>
                  {categoryInfo.icon} {categoryInfo.name}
                </Text>
              </View>
            )}
            {selectedReceipt.notes && (
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.muted }]}>Notes</Text>
                <Text style={[styles.detailValue, { color: colors.foreground }]}>
                  {selectedReceipt.notes}
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    );
  };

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Receipt Gallery</Text>
        <Pressable
          onPress={handleAddDemo}
          style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="plus.circle.fill" size={24} color={colors.tint} />
        </Pressable>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Stats Banner */}
        <View style={[styles.statsBanner, { backgroundColor: colors.tint + "15" }]}>
          <IconSymbol name="doc.text.image.fill" size={32} color={colors.tint} />
          <View style={styles.statsText}>
            <Text style={[styles.statsCount, { color: colors.foreground }]}>
              {receiptCount} Receipts
            </Text>
            <Text style={[styles.statsSubtitle, { color: colors.muted }]}>
              Organized by date for easy record-keeping
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: colors.muted }]}>Loading receipts...</Text>
          </View>
        ) : receiptGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📷</Text>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No Receipts Yet
            </Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              Scan receipts from the chat screen to add them here
            </Text>
            <Pressable
              onPress={handleAddDemo}
              style={({ pressed }) => [
                styles.demoButton,
                { backgroundColor: colors.tint },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.demoButtonText}>Add Demo Receipts</Text>
            </Pressable>
          </View>
        ) : (
          receiptGroups.map(renderReceiptGroup)
        )}

        {/* Tips */}
        {receiptGroups.length > 0 && (
          <View style={[styles.tipCard, { backgroundColor: colors.surface }]}>
            <IconSymbol name="lightbulb.fill" size={20} color={colors.warning} />
            <Text style={[styles.tipText, { color: colors.muted }]}>
              Tap any receipt to view details or delete. Receipts are automatically linked to your expenses when scanned.
            </Text>
          </View>
        )}
      </ScrollView>

      {renderReceiptDetail()}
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
  statsBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    marginBottom: 20,
    gap: 16,
  },
  statsText: {
    flex: 1,
  },
  statsCount: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  statsSubtitle: {
    fontSize: 14,
  },
  group: {
    marginBottom: 24,
  },
  groupDate: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  thumbnailGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  thumbnail: {
    width: THUMBNAIL_SIZE,
    height: THUMBNAIL_SIZE,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  thumbnailIcon: {
    fontSize: 32,
  },
  amountBadge: {
    position: "absolute",
    bottom: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  amountText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  demoButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  demoButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  tipCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
    gap: 12,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalHeader: {
    position: "absolute",
    top: 60,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    zIndex: 10,
  },
  modalClose: {
    padding: 4,
  },
  modalDelete: {
    padding: 4,
  },
  receiptImageContainer: {
    width: SCREEN_WIDTH - 40,
    height: SCREEN_WIDTH - 40,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  receiptImageIcon: {
    fontSize: 80,
    marginBottom: 12,
  },
  receiptImageLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 16,
    fontWeight: "500",
  },
  receiptDetails: {
    width: SCREEN_WIDTH - 40,
    borderRadius: 16,
    padding: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  detailLabel: {
    fontSize: 14,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "500",
    textAlign: "right",
    flex: 1,
    marginLeft: 16,
  },
});
