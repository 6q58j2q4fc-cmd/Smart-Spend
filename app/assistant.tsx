import { useState, useRef, useCallback } from "react";
import {
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";

type AssistantContext = "general" | "tutorial" | "budgeting" | "support";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

const CONTEXT_OPTIONS: { id: AssistantContext; label: string; icon: string; description: string }[] = [
  { id: "general", label: "General Help", icon: "💬", description: "Ask anything about SmartSpend" },
  { id: "tutorial", label: "App Tutorial", icon: "📱", description: "Learn how to use features" },
  { id: "budgeting", label: "Budget Advice", icon: "💰", description: "Get personalized tips" },
  { id: "support", label: "Support", icon: "🛠️", description: "Troubleshoot issues" },
];

const QUICK_QUESTIONS: Record<AssistantContext, string[]> = {
  general: [
    "How do I add an expense?",
    "What categories are available?",
    "How does the AI parsing work?",
  ],
  tutorial: [
    "Show me how to log expenses",
    "How do I set up budgets?",
    "How to scan receipts?",
  ],
  budgeting: [
    "How should I budget my income?",
    "Tips to reduce spending",
    "What's the 50/30/20 rule?",
  ],
  support: [
    "My expenses aren't saving",
    "How is my data stored?",
    "Can I export my data?",
  ],
};

export default function AssistantScreen() {
  const colors = useColors();
  const scrollViewRef = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [context, setContext] = useState<AssistantContext>("general");
  const [showContextPicker, setShowContextPicker] = useState(true);

  const chatMutation = trpc.assistant.chat.useMutation();

  const generateId = () => Math.random().toString(36).substring(2, 9);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const userMessage: Message = {
      id: generateId(),
      role: "user",
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText("");
    setShowContextPicker(false);

    // Scroll to bottom
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);

    try {
      const history = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const result = await chatMutation.mutateAsync({
        message: text.trim(),
        context,
        history,
      });

      const assistantMessage: Message = {
        id: generateId(),
        role: "assistant",
        content: result.response,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);

      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    } catch (error) {
      const errorMessage: Message = {
        id: generateId(),
        role: "assistant",
        content: "I'm sorry, I couldn't process your request. Please try again.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    }
  }, [messages, context, chatMutation]);

  const handleQuickQuestion = (question: string) => {
    sendMessage(question);
  };

  const handleContextSelect = (newContext: AssistantContext) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setContext(newContext);
    setShowContextPicker(false);

    // Send initial greeting based on context
    const greetings: Record<AssistantContext, string> = {
      general: "Hi! I'm your SmartSpend Assistant. How can I help you today?",
      tutorial: "Welcome to the SmartSpend tutorial! I'll help you learn how to use all the features. What would you like to learn about?",
      budgeting: "Hello! I'm here to help you with budgeting advice. Tell me about your financial goals or ask me any budgeting questions!",
      support: "Hi there! I'm here to help troubleshoot any issues you're having with SmartSpend. What's going on?",
    };

    const greeting: Message = {
      id: generateId(),
      role: "assistant",
      content: greetings[newContext],
      timestamp: new Date(),
    };
    setMessages([greeting]);
  };

  const clearChat = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setMessages([]);
    setShowContextPicker(true);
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
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>AI Assistant</Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>
            {CONTEXT_OPTIONS.find((c) => c.id === context)?.label}
          </Text>
        </View>
        <Pressable
          onPress={clearChat}
          style={({ pressed }) => [styles.clearButton, pressed && { opacity: 0.6 }]}
        >
          <IconSymbol name="trash.fill" size={20} color={colors.muted} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Context Picker */}
          {showContextPicker && (
            <View style={styles.contextSection}>
              <Text style={[styles.contextTitle, { color: colors.foreground }]}>
                How can I help you today?
              </Text>
              <Text style={[styles.contextSubtitle, { color: colors.muted }]}>
                Choose a topic to get started
              </Text>
              <View style={styles.contextGrid}>
                {CONTEXT_OPTIONS.map((option) => (
                  <Pressable
                    key={option.id}
                    onPress={() => handleContextSelect(option.id)}
                    style={({ pressed }) => [
                      styles.contextCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] },
                    ]}
                  >
                    <Text style={styles.contextIcon}>{option.icon}</Text>
                    <Text style={[styles.contextLabel, { color: colors.foreground }]}>
                      {option.label}
                    </Text>
                    <Text style={[styles.contextDescription, { color: colors.muted }]}>
                      {option.description}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Messages */}
          {messages.map((message) => (
            <View
              key={message.id}
              style={[
                styles.messageBubble,
                message.role === "user"
                  ? [styles.userBubble, { backgroundColor: colors.tint }]
                  : [styles.assistantBubble, { backgroundColor: colors.surface }],
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  { color: message.role === "user" ? "#FFFFFF" : colors.foreground },
                ]}
              >
                {message.content}
              </Text>
            </View>
          ))}

          {/* Loading indicator */}
          {chatMutation.isPending && (
            <View style={[styles.assistantBubble, styles.messageBubble, { backgroundColor: colors.surface }]}>
              <ActivityIndicator size="small" color={colors.tint} />
            </View>
          )}

          {/* Quick Questions */}
          {messages.length > 0 && messages.length < 4 && !chatMutation.isPending && (
            <View style={styles.quickQuestions}>
              <Text style={[styles.quickTitle, { color: colors.muted }]}>Quick questions:</Text>
              <View style={styles.quickButtons}>
                {QUICK_QUESTIONS[context].map((question, index) => (
                  <Pressable
                    key={index}
                    onPress={() => handleQuickQuestion(question)}
                    style={({ pressed }) => [
                      styles.quickButton,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={[styles.quickButtonText, { color: colors.foreground }]}>
                      {question}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input Area */}
        {!showContextPicker && (
          <View style={[styles.inputContainer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
            <View style={[styles.inputWrapper, { backgroundColor: colors.surface }]}>
              <TextInput
                style={[styles.input, { color: colors.foreground }]}
                placeholder="Ask me anything..."
                placeholderTextColor={colors.muted}
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={500}
                returnKeyType="send"
                onSubmitEditing={() => sendMessage(inputText)}
              />
              <Pressable
                onPress={() => sendMessage(inputText)}
                disabled={!inputText.trim() || chatMutation.isPending}
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: colors.tint },
                  (!inputText.trim() || chatMutation.isPending) && { opacity: 0.5 },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <IconSymbol name="paperplane.fill" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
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
  headerCenter: {
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  clearButton: {
    padding: 4,
  },
  container: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 100,
  },
  contextSection: {
    alignItems: "center",
    paddingVertical: 24,
  },
  contextTitle: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  contextSubtitle: {
    fontSize: 15,
    marginTop: 8,
    marginBottom: 24,
  },
  contextGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  contextCard: {
    width: "45%",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
  },
  contextIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  contextLabel: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 4,
  },
  contextDescription: {
    fontSize: 12,
    textAlign: "center",
  },
  messageBubble: {
    maxWidth: "80%",
    padding: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  userBubble: {
    alignSelf: "flex-end",
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    alignSelf: "flex-start",
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  quickQuestions: {
    marginTop: 16,
  },
  quickTitle: {
    fontSize: 13,
    marginBottom: 8,
  },
  quickButtons: {
    gap: 8,
  },
  quickButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  quickButtonText: {
    fontSize: 14,
  },
  inputContainer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
    paddingBottom: Platform.OS === "ios" ? 34 : 12,
    borderTopWidth: 0.5,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderRadius: 24,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    fontSize: 16,
    maxHeight: 100,
    paddingVertical: 8,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
