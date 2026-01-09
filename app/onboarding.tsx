import { useState } from "react";
import {
  Text,
  View,
  ScrollView,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
  Dimensions,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import { saveSettings } from "@/lib/expense-store";

const { width } = Dimensions.get("window");

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  icon: string;
}

const STEPS: OnboardingStep[] = [
  {
    id: 1,
    title: "Welcome to SmartSpend",
    description:
      "Your personal finance tracker that makes logging expenses as easy as sending a text message.",
    icon: "dollarsign.circle.fill",
  },
  {
    id: 2,
    title: "Chat to Log Expenses",
    description:
      'Simply type your expenses in natural language, like "Spent $45 on groceries at Walmart" and we\'ll handle the rest.',
    icon: "message.fill",
  },
  {
    id: 3,
    title: "Scan Receipts",
    description:
      "Take a photo of any receipt and we'll automatically extract the amount, vendor, and date. Your image is deleted after processing for privacy.",
    icon: "camera.fill",
  },
  {
    id: 4,
    title: "Track Your Spending",
    description:
      "View beautiful charts and insights to understand where your money goes. Set budgets and get alerts when you're overspending.",
    icon: "chart.pie.fill",
  },
];

export default function OnboardingScreen() {
  const colors = useColors();
  const [currentStep, setCurrentStep] = useState(0);
  const [tutorialInput, setTutorialInput] = useState("");
  const [tutorialResponse, setTutorialResponse] = useState("");
  const [showTutorial, setShowTutorial] = useState(false);

  const handleNext = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      // Show interactive tutorial
      setShowTutorial(true);
    }
  };

  const handleTutorialSend = () => {
    if (!tutorialInput.trim()) return;

    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    // Simulate AI response
    const input = tutorialInput.toLowerCase();
    let response = "";

    if (input.includes("$") || input.includes("spent") || input.includes("paid")) {
      // Extract amount for demo
      const amountMatch = input.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
      const amount = amountMatch ? parseFloat(amountMatch[1]) : 20;
      response = `Got it! I logged **$${amount.toFixed(2)}** for you. In the real app, I'll also detect the category, vendor, and date automatically!`;
    } else if (input.includes("help")) {
      response = `I can help you track expenses! Try saying:\n• "Spent $45 on groceries"\n• "Coffee at Starbucks $5.50"\n• "$30 for gas yesterday"`;
    } else {
      response = `I'm not sure I understood that. Try typing something like "Spent $20 on lunch" to log an expense!`;
    }

    setTutorialResponse(response);
  };

  const handleComplete = async () => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    await saveSettings({ hasCompletedOnboarding: true });
    router.replace("/(tabs)");
  };

  const handleSkip = async () => {
    await saveSettings({ hasCompletedOnboarding: true });
    router.replace("/(tabs)");
  };

  if (showTutorial) {
    return (
      <ScreenContainer edges={["top", "left", "right", "bottom"]}>
        <View style={styles.tutorialContainer}>
          <View style={styles.tutorialHeader}>
            <Text style={[styles.tutorialTitle, { color: colors.foreground }]}>Try It Out!</Text>
            <Text style={[styles.tutorialSubtitle, { color: colors.muted }]}>
              Practice logging an expense. Type something like "Spent $20 on lunch"
            </Text>
          </View>

          <View style={styles.tutorialChat}>
            {/* Example message */}
            <View style={[styles.exampleBubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.exampleLabel, { color: colors.muted }]}>Example:</Text>
              <Text style={[styles.exampleText, { color: colors.foreground }]}>
                "Spent $20 on lunch at Chipotle"
              </Text>
            </View>

            {/* User input */}
            {tutorialInput && (
              <View style={[styles.userBubble, { backgroundColor: colors.tint }]}>
                <Text style={styles.userText}>{tutorialInput}</Text>
              </View>
            )}

            {/* AI response */}
            {tutorialResponse && (
              <View style={styles.aiMessageContainer}>
                <View style={[styles.aiAvatar, { backgroundColor: colors.tint }]}>
                  <IconSymbol name="dollarsign.circle.fill" size={16} color="#FFFFFF" />
                </View>
                <View style={[styles.aiBubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.aiText, { color: colors.foreground }]}>{tutorialResponse}</Text>
                </View>
              </View>
            )}
          </View>

          {/* Input */}
          <View style={[styles.tutorialInputContainer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
            <View style={[styles.tutorialInputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextInput
                style={[styles.tutorialInput, { color: colors.foreground }]}
                placeholder="Try typing an expense..."
                placeholderTextColor={colors.muted}
                value={tutorialInput}
                onChangeText={setTutorialInput}
                onSubmitEditing={handleTutorialSend}
                returnKeyType="send"
              />
              <Pressable
                onPress={handleTutorialSend}
                disabled={!tutorialInput.trim()}
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: tutorialInput.trim() ? colors.tint : colors.muted },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <IconSymbol name="paperplane.fill" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          {/* Complete button */}
          <View style={styles.tutorialActions}>
            <Pressable
              onPress={handleComplete}
              style={({ pressed }) => [
                styles.completeButton,
                { backgroundColor: colors.tint },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.completeButtonText}>Start Using SmartSpend</Text>
            </Pressable>
          </View>
        </View>
      </ScreenContainer>
    );
  }

  const step = STEPS[currentStep];

  return (
    <ScreenContainer edges={["top", "left", "right", "bottom"]}>
      <View style={styles.container}>
        {/* Skip button */}
        <Pressable
          onPress={handleSkip}
          style={({ pressed }) => [styles.skipButton, pressed && { opacity: 0.6 }]}
        >
          <Text style={[styles.skipText, { color: colors.muted }]}>Skip</Text>
        </Pressable>

        {/* Content */}
        <View style={styles.content}>
          <View style={[styles.iconContainer, { backgroundColor: colors.tint + "15" }]}>
            <IconSymbol name={step.icon as any} size={64} color={colors.tint} />
          </View>

          <Text style={[styles.title, { color: colors.foreground }]}>{step.title}</Text>
          <Text style={[styles.description, { color: colors.muted }]}>{step.description}</Text>
        </View>

        {/* Progress dots */}
        <View style={styles.dotsContainer}>
          {STEPS.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor: index === currentStep ? colors.tint : colors.border,
                  width: index === currentStep ? 24 : 8,
                },
              ]}
            />
          ))}
        </View>

        {/* Next button */}
        <Pressable
          onPress={handleNext}
          style={({ pressed }) => [
            styles.nextButton,
            { backgroundColor: colors.tint },
            pressed && { opacity: 0.9 },
          ]}
        >
          <Text style={styles.nextButtonText}>
            {currentStep < STEPS.length - 1 ? "Next" : "Try It Out"}
          </Text>
          <IconSymbol name="chevron.right" size={20} color="#FFFFFF" />
        </Pressable>

        {/* Legal disclaimer */}
        <Text style={[styles.legalText, { color: colors.muted }]}>
          By continuing, you agree to our Terms of Service. SmartSpend is for personal budgeting
          only and does not constitute financial advice.
        </Text>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
  },
  skipButton: {
    alignSelf: "flex-end",
    padding: 8,
  },
  skipText: {
    fontSize: 16,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 16,
  },
  description: {
    fontSize: 17,
    textAlign: "center",
    lineHeight: 26,
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginBottom: 32,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 30,
    gap: 8,
  },
  nextButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
  legalText: {
    fontSize: 12,
    textAlign: "center",
    marginTop: 16,
    lineHeight: 18,
  },
  // Tutorial styles
  tutorialContainer: {
    flex: 1,
  },
  tutorialHeader: {
    padding: 24,
    paddingBottom: 16,
  },
  tutorialTitle: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 8,
  },
  tutorialSubtitle: {
    fontSize: 16,
    lineHeight: 24,
  },
  tutorialChat: {
    flex: 1,
    padding: 16,
  },
  exampleBubble: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  exampleLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  exampleText: {
    fontSize: 16,
    fontStyle: "italic",
  },
  userBubble: {
    alignSelf: "flex-end",
    padding: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    maxWidth: "80%",
    marginBottom: 12,
  },
  userText: {
    color: "#FFFFFF",
    fontSize: 15,
  },
  aiMessageContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  aiBubble: {
    flex: 1,
    padding: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  aiText: {
    fontSize: 15,
    lineHeight: 22,
  },
  tutorialInputContainer: {
    padding: 16,
    borderTopWidth: 0.5,
  },
  tutorialInputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 4,
  },
  tutorialInput: {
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
  tutorialActions: {
    padding: 16,
    paddingTop: 0,
  },
  completeButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 30,
  },
  completeButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "600",
  },
});
