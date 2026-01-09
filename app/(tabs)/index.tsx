import { useState, useEffect, useRef, useCallback } from "react";
import {
  Text,
  View,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { ChatMessage, getCategoryById, formatCurrency } from "@/lib/types";
import {
  getChatHistory,
  saveChatMessage,
  saveExpense,
  getExpenses,
  getCategoryTotals,
} from "@/lib/expense-store";
import {
  parseExpenseFromText,
  generateConfirmationMessage,
  getHelpMessage,
  getSuggestions,
} from "@/lib/expense-parser";

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    loadChatHistory();
  }, []);

  const loadChatHistory = async () => {
    const history = await getChatHistory();
    if (history.length === 0) {
      // Add welcome message
      const welcomeMessage: ChatMessage = {
        id: "welcome",
        type: "assistant",
        content: `Welcome to SmartSpend! 👋\n\n${getHelpMessage()}`,
        timestamp: new Date().toISOString(),
      };
      setMessages([welcomeMessage]);
      await saveChatMessage({ type: "assistant", content: welcomeMessage.content });
    } else {
      setMessages(history);
    }
  };

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || isLoading) return;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const userMessage = inputText.trim();
    setInputText("");
    setIsLoading(true);

    // Add user message
    const userMsg = await saveChatMessage({ type: "user", content: userMessage });
    setMessages((prev) => [...prev, userMsg]);

    // Process the message
    setTimeout(async () => {
      let responseContent = "";
      let expense = undefined;

      const lowerMessage = userMessage.toLowerCase();

      if (lowerMessage === "help" || lowerMessage === "?" || lowerMessage.includes("how to")) {
        responseContent = getHelpMessage();
      } else if (lowerMessage.includes("summary") || lowerMessage.includes("total")) {
        const totals = await getCategoryTotals();
        const total = Object.values(totals).reduce((sum, val) => sum + val, 0);
        responseContent = `📊 **This Month's Summary**\n\nTotal spent: **${formatCurrency(total)}**\n\n`;
        
        const sortedCategories = Object.entries(totals)
          .filter(([_, amount]) => amount > 0)
          .sort(([, a], [, b]) => b - a);
        
        if (sortedCategories.length > 0) {
          responseContent += "By category:\n";
          sortedCategories.forEach(([cat, amount]) => {
            const category = getCategoryById(cat as any);
            responseContent += `• ${category.name}: ${formatCurrency(amount)}\n`;
          });
        } else {
          responseContent += "No expenses logged yet this month.";
        }
      } else {
        // Try to parse as expense
        const parsed = parseExpenseFromText(userMessage);
        
        if (parsed) {
          // Save the expense
          const savedExpense = await saveExpense({
            amount: parsed.amount,
            category: parsed.category,
            vendor: parsed.vendor,
            date: parsed.date,
            notes: parsed.notes,
          });
          
          // Get updated totals
          const totals = await getCategoryTotals();
          const categoryTotal = totals[parsed.category];
          const monthlyTotal = Object.values(totals).reduce((sum, val) => sum + val, 0);
          
          responseContent = generateConfirmationMessage(parsed, monthlyTotal, categoryTotal);
          expense = savedExpense;
          
          if (Platform.OS !== "web") {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          }
        } else {
          responseContent = `I couldn't understand that expense. ${getHelpMessage()}`;
        }
      }

      const assistantMsg = await saveChatMessage({
        type: "assistant",
        content: responseContent,
        expense,
      });
      setMessages((prev) => [...prev, assistantMsg]);
      setIsLoading(false);
    }, 500);
  }, [inputText, isLoading]);

  const handleSuggestion = (suggestion: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    
    if (suggestion === "Add expense") {
      setInputText("Spent $ on ");
    } else if (suggestion === "Show summary") {
      setInputText("Show my summary");
      setTimeout(() => handleSend(), 100);
    } else if (suggestion === "Scan receipt") {
      router.push("/scanner" as any);
    } else if (suggestion === "Help") {
      setInputText("help");
      setTimeout(() => handleSend(), 100);
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.type === "user";
    
    return (
      <View
        style={[
          styles.messageContainer,
          isUser ? styles.userMessageContainer : styles.assistantMessageContainer,
        ]}
      >
        {!isUser && (
          <View style={[styles.avatar, { backgroundColor: colors.tint }]}>
            <IconSymbol name="dollarsign.circle.fill" size={20} color="#FFFFFF" />
          </View>
        )}
        <View
          style={[
            styles.messageBubble,
            isUser
              ? { backgroundColor: colors.tint }
              : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.messageText,
              { color: isUser ? "#FFFFFF" : colors.foreground },
            ]}
          >
            {item.content}
          </Text>
          {item.expense && (
            <View style={[styles.expenseTag, { backgroundColor: isUser ? "rgba(255,255,255,0.2)" : colors.background }]}>
              <Text style={[styles.expenseTagText, { color: isUser ? "#FFFFFF" : colors.muted }]}>
                💰 Expense logged
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>SmartSpend</Text>
          <View style={styles.headerButtons}>
            <Pressable
              onPress={() => router.push("/assistant" as any)}
              style={({ pressed }) => [
                styles.headerButton,
                pressed && { opacity: 0.6 },
              ]}
            >
              <IconSymbol name="message.fill" size={22} color={colors.tint} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/scanner" as any)}
              style={({ pressed }) => [
                styles.headerButton,
                pressed && { opacity: 0.6 },
              ]}
            >
              <IconSymbol name="camera.fill" size={24} color={colors.tint} />
            </Pressable>
          </View>
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />

        {/* Suggestions */}
        {messages.length <= 2 && (
          <View style={styles.suggestionsContainer}>
            {getSuggestions().map((suggestion) => (
              <Pressable
                key={suggestion}
                onPress={() => handleSuggestion(suggestion)}
                style={({ pressed }) => [
                  styles.suggestionChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[styles.suggestionText, { color: colors.tint }]}>{suggestion}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Input Area */}
        <View style={[styles.inputContainer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
          <View style={[styles.inputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              placeholder="Type an expense..."
              placeholderTextColor={colors.muted}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={handleSend}
              returnKeyType="send"
              multiline={false}
            />
            <Pressable
              onPress={handleSend}
              disabled={!inputText.trim() || isLoading}
              style={({ pressed }) => [
                styles.sendButton,
                { backgroundColor: inputText.trim() ? colors.tint : colors.muted },
                pressed && { opacity: 0.8 },
              ]}
            >
              <IconSymbol name="paperplane.fill" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
  },
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  headerButton: {
    padding: 8,
  },
  messagesList: {
    padding: 16,
    paddingBottom: 8,
  },
  messageContainer: {
    flexDirection: "row",
    marginBottom: 12,
    maxWidth: "85%",
  },
  userMessageContainer: {
    alignSelf: "flex-end",
  },
  assistantMessageContainer: {
    alignSelf: "flex-start",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  messageBubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "100%",
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  expenseTag: {
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  expenseTagText: {
    fontSize: 12,
    fontWeight: "500",
  },
  suggestionsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  suggestionText: {
    fontSize: 14,
    fontWeight: "500",
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 0.5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 4,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 10,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
