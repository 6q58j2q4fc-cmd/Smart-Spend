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
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useColors } from "@/hooks/use-colors";
import {
  AVAILABLE_CHALLENGES,
  ACHIEVEMENTS,
  getUserChallenges,
  getUserAchievements,
  startChallenge,
  updateChallengeProgress,
  completeChallenge,
  abandonChallenge,
  getChallengeStats,
  type Challenge,
  type UserChallenge,
  type Achievement,
} from "@/lib/challenges-store";

type TabType = "available" | "active" | "achievements";

const DIFFICULTY_COLORS = {
  easy: "#22C55E",
  medium: "#F59E0B",
  hard: "#EF4444",
};

export default function ChallengesScreen() {
  const colors = useColors();
  const [activeTab, setActiveTab] = useState<TabType>("available");
  const [userChallenges, setUserChallenges] = useState<UserChallenge[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [stats, setStats] = useState({ completed: 0, active: 0, totalPoints: 0, currentStreak: 0 });
  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [challenges, userAchievements, challengeStats] = await Promise.all([
        getUserChallenges(),
        getUserAchievements(),
        getChallengeStats(),
      ]);

      // Update progress for active challenges
      for (const uc of challenges.filter((c) => c.status === "active")) {
        await updateChallengeProgress(uc.id);
      }

      const updatedChallenges = await getUserChallenges();
      setUserChallenges(updatedChallenges);
      setAchievements(userAchievements);
      setStats(challengeStats);
    } catch (error) {
      console.error("Error loading challenges:", error);
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleStartChallenge = async (challenge: Challenge) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    const existingActive = userChallenges.find(
      (uc) => uc.challengeId === challenge.id && uc.status === "active"
    );

    if (existingActive) {
      Alert.alert("Already Active", "You're already doing this challenge!");
      return;
    }

    try {
      await startChallenge(challenge.id);
      setSelectedChallenge(null);
      await loadData();
      Alert.alert("Challenge Started!", `Good luck with "${challenge.name}"!`);
    } catch (error) {
      Alert.alert("Error", "Failed to start challenge");
    }
  };

  const handleCompleteChallenge = async (userChallenge: UserChallenge) => {
    Alert.alert(
      "Complete Challenge",
      "Are you sure you want to mark this challenge as complete?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Complete",
          onPress: async () => {
            if (Platform.OS !== "web") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
            await completeChallenge(userChallenge.id);
            await loadData();
            Alert.alert("🎉 Congratulations!", "You've completed the challenge!");
          },
        },
      ]
    );
  };

  const handleAbandonChallenge = async (userChallenge: UserChallenge) => {
    Alert.alert(
      "Abandon Challenge",
      "Are you sure you want to give up on this challenge?",
      [
        { text: "Keep Going", style: "cancel" },
        {
          text: "Abandon",
          style: "destructive",
          onPress: async () => {
            await abandonChallenge(userChallenge.id);
            await loadData();
          },
        },
      ]
    );
  };

  const getActiveChallengeForId = (challengeId: string) => {
    return userChallenges.find(
      (uc) => uc.challengeId === challengeId && uc.status === "active"
    );
  };

  const renderStatsBar = () => (
    <View style={[styles.statsBar, { backgroundColor: colors.surface }]}>
      <View style={styles.statItem}>
        <Text style={[styles.statValue, { color: colors.tint }]}>{stats.totalPoints}</Text>
        <Text style={[styles.statLabel, { color: colors.muted }]}>Points</Text>
      </View>
      <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
      <View style={styles.statItem}>
        <Text style={[styles.statValue, { color: colors.success }]}>{stats.completed}</Text>
        <Text style={[styles.statLabel, { color: colors.muted }]}>Completed</Text>
      </View>
      <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
      <View style={styles.statItem}>
        <Text style={[styles.statValue, { color: colors.warning }]}>{stats.currentStreak}</Text>
        <Text style={[styles.statLabel, { color: colors.muted }]}>Streak</Text>
      </View>
    </View>
  );

  const renderTabs = () => (
    <View style={[styles.tabs, { backgroundColor: colors.surface }]}>
      {(["available", "active", "achievements"] as TabType[]).map((tab) => (
        <Pressable
          key={tab}
          onPress={() => {
            if (Platform.OS !== "web") {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
            setActiveTab(tab);
          }}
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
            {tab === "available" ? "Challenges" : tab === "active" ? "Active" : "Badges"}
          </Text>
          {tab === "active" && stats.active > 0 && (
            <View style={[styles.badge, { backgroundColor: colors.tint }]}>
              <Text style={styles.badgeText}>{stats.active}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );

  const renderChallengeCard = (challenge: Challenge) => {
    const activeChallenge = getActiveChallengeForId(challenge.id);
    const isActive = !!activeChallenge;

    return (
      <Pressable
        key={challenge.id}
        onPress={() => setSelectedChallenge(challenge)}
        style={({ pressed }) => [
          styles.challengeCard,
          { backgroundColor: colors.surface },
          pressed && { opacity: 0.9 },
        ]}
      >
        <View style={styles.challengeHeader}>
          <Text style={styles.challengeIcon}>{challenge.icon}</Text>
          <View style={styles.challengeInfo}>
            <Text style={[styles.challengeName, { color: colors.foreground }]}>
              {challenge.name}
            </Text>
            <View style={styles.challengeMeta}>
              <View
                style={[
                  styles.difficultyBadge,
                  { backgroundColor: DIFFICULTY_COLORS[challenge.difficulty] + "20" },
                ]}
              >
                <Text
                  style={[styles.difficultyText, { color: DIFFICULTY_COLORS[challenge.difficulty] }]}
                >
                  {challenge.difficulty}
                </Text>
              </View>
              <Text style={[styles.pointsText, { color: colors.muted }]}>
                +{challenge.rewardPoints} pts
              </Text>
            </View>
          </View>
          {isActive && (
            <View style={[styles.activeBadge, { backgroundColor: colors.success + "20" }]}>
              <Text style={[styles.activeText, { color: colors.success }]}>Active</Text>
            </View>
          )}
        </View>
        <Text style={[styles.challengeDescription, { color: colors.muted }]} numberOfLines={2}>
          {challenge.description}
        </Text>
      </Pressable>
    );
  };

  const renderActiveChallenge = (userChallenge: UserChallenge) => {
    const challenge = AVAILABLE_CHALLENGES.find((c) => c.id === userChallenge.challengeId);
    if (!challenge) return null;

    const daysLeft = Math.max(
      0,
      Math.ceil(
        (new Date(userChallenge.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      )
    );

    return (
      <View
        key={userChallenge.id}
        style={[styles.activeCard, { backgroundColor: colors.surface }]}
      >
        <View style={styles.activeHeader}>
          <Text style={styles.activeIcon}>{challenge.icon}</Text>
          <View style={styles.activeInfo}>
            <Text style={[styles.activeName, { color: colors.foreground }]}>
              {challenge.name}
            </Text>
            <Text style={[styles.activeDays, { color: colors.muted }]}>
              {daysLeft} days left
            </Text>
          </View>
          <Text style={[styles.activeProgress, { color: colors.tint }]}>
            {userChallenge.progress}%
          </Text>
        </View>

        {/* Progress Bar */}
        <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: userChallenge.progress >= 100 ? colors.success : colors.tint,
                width: `${Math.min(100, userChallenge.progress)}%`,
              },
            ]}
          />
        </View>

        <View style={styles.activeActions}>
          <Pressable
            onPress={() => handleAbandonChallenge(userChallenge)}
            style={({ pressed }) => [
              styles.abandonButton,
              { borderColor: colors.error },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.abandonText, { color: colors.error }]}>Abandon</Text>
          </Pressable>
          <Pressable
            onPress={() => handleCompleteChallenge(userChallenge)}
            style={({ pressed }) => [
              styles.completeButton,
              { backgroundColor: colors.success },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.completeText}>Mark Complete</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  const renderAchievement = (achievement: Achievement) => {
    const isUnlocked = achievements.find((a) => a.id === achievement.id);

    return (
      <View
        key={achievement.id}
        style={[
          styles.achievementCard,
          { backgroundColor: colors.surface },
          !isUnlocked && { opacity: 0.5 },
        ]}
      >
        <Text style={[styles.achievementIcon, !isUnlocked && styles.lockedIcon]}>
          {isUnlocked ? achievement.icon : "🔒"}
        </Text>
        <View style={styles.achievementInfo}>
          <Text style={[styles.achievementName, { color: colors.foreground }]}>
            {achievement.name}
          </Text>
          <Text style={[styles.achievementDesc, { color: colors.muted }]}>
            {achievement.description}
          </Text>
        </View>
        <Text style={[styles.achievementPoints, { color: isUnlocked ? colors.tint : colors.muted }]}>
          +{achievement.points}
        </Text>
      </View>
    );
  };

  const renderChallengeDetail = () => {
    if (!selectedChallenge) return null;

    const activeChallenge = getActiveChallengeForId(selectedChallenge.id);

    return (
      <Modal
        visible={!!selectedChallenge}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedChallenge(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <View style={styles.modalHeader}>
              <Pressable
                onPress={() => setSelectedChallenge(null)}
                style={({ pressed }) => [styles.modalClose, pressed && { opacity: 0.6 }]}
              >
                <IconSymbol name="xmark.circle.fill" size={28} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.modalIcon}>{selectedChallenge.icon}</Text>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>
                {selectedChallenge.name}
              </Text>

              <View style={styles.modalMeta}>
                <View
                  style={[
                    styles.difficultyBadge,
                    { backgroundColor: DIFFICULTY_COLORS[selectedChallenge.difficulty] + "20" },
                  ]}
                >
                  <Text
                    style={[
                      styles.difficultyText,
                      { color: DIFFICULTY_COLORS[selectedChallenge.difficulty] },
                    ]}
                  >
                    {selectedChallenge.difficulty}
                  </Text>
                </View>
                <Text style={[styles.modalPoints, { color: colors.tint }]}>
                  +{selectedChallenge.rewardPoints} points
                </Text>
                {selectedChallenge.targetDays && (
                  <Text style={[styles.modalDuration, { color: colors.muted }]}>
                    {selectedChallenge.targetDays} days
                  </Text>
                )}
              </View>

              <Text style={[styles.modalDescription, { color: colors.foreground }]}>
                {selectedChallenge.description}
              </Text>

              <Text style={[styles.tipsTitle, { color: colors.foreground }]}>Tips for Success</Text>
              {selectedChallenge.tips.map((tip, index) => (
                <View key={index} style={styles.tipRow}>
                  <Text style={[styles.tipBullet, { color: colors.tint }]}>•</Text>
                  <Text style={[styles.tipText, { color: colors.muted }]}>{tip}</Text>
                </View>
              ))}

              {!activeChallenge ? (
                <Pressable
                  onPress={() => handleStartChallenge(selectedChallenge)}
                  style={({ pressed }) => [
                    styles.startButton,
                    { backgroundColor: colors.tint },
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <Text style={styles.startButtonText}>Start Challenge</Text>
                </Pressable>
              ) : (
                <View style={[styles.alreadyActive, { backgroundColor: colors.success + "15" }]}>
                  <IconSymbol name="checkmark.circle.fill" size={24} color={colors.success} />
                  <Text style={[styles.alreadyActiveText, { color: colors.success }]}>
                    Challenge in progress ({activeChallenge.progress}%)
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  const activeChallenges = userChallenges.filter((c) => c.status === "active");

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Challenges</Text>
        <View style={{ width: 32 }} />
      </View>

      {renderStatsBar()}
      {renderTabs()}

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {activeTab === "available" && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Available Challenges
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
              Pick a challenge to start saving
            </Text>
            {AVAILABLE_CHALLENGES.map(renderChallengeCard)}
          </>
        )}

        {activeTab === "active" && (
          <>
            {activeChallenges.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🎯</Text>
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                  No Active Challenges
                </Text>
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  Start a challenge to begin your savings journey
                </Text>
              </View>
            ) : (
              <>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  Your Active Challenges
                </Text>
                {activeChallenges.map(renderActiveChallenge)}
              </>
            )}
          </>
        )}

        {activeTab === "achievements" && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Achievements
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
              {achievements.length} of {ACHIEVEMENTS.length} unlocked
            </Text>
            {ACHIEVEMENTS.map(renderAchievement)}
          </>
        )}
      </ScrollView>

      {renderChallengeDetail()}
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
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 16,
  },
  statItem: {
    alignItems: "center",
  },
  statValue: {
    fontSize: 24,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 12,
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 32,
  },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    overflow: "hidden",
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 6,
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600",
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "600",
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  challengeCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  challengeHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  challengeIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  challengeInfo: {
    flex: 1,
  },
  challengeName: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  challengeMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  pointsText: {
    fontSize: 12,
  },
  activeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  challengeDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  activeCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  activeHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  activeIcon: {
    fontSize: 28,
    marginRight: 12,
  },
  activeInfo: {
    flex: 1,
  },
  activeName: {
    fontSize: 16,
    fontWeight: "600",
  },
  activeDays: {
    fontSize: 13,
    marginTop: 2,
  },
  activeProgress: {
    fontSize: 18,
    fontWeight: "700",
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    marginBottom: 16,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  activeActions: {
    flexDirection: "row",
    gap: 12,
  },
  abandonButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  abandonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  completeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  completeText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  achievementCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
  },
  achievementIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  lockedIcon: {
    opacity: 0.5,
  },
  achievementInfo: {
    flex: 1,
  },
  achievementName: {
    fontSize: 15,
    fontWeight: "600",
  },
  achievementDesc: {
    fontSize: 13,
    marginTop: 2,
  },
  achievementPoints: {
    fontSize: 14,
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
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
  },
  modalHeader: {
    alignItems: "flex-end",
    padding: 16,
  },
  modalClose: {
    padding: 4,
  },
  modalBody: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: "center",
  },
  modalIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 12,
  },
  modalMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  modalPoints: {
    fontSize: 14,
    fontWeight: "600",
  },
  modalDuration: {
    fontSize: 14,
  },
  modalDescription: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    marginBottom: 24,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: "600",
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  tipRow: {
    flexDirection: "row",
    alignSelf: "stretch",
    marginBottom: 8,
  },
  tipBullet: {
    fontSize: 16,
    marginRight: 8,
  },
  tipText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  startButton: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 24,
  },
  startButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  alreadyActive: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginTop: 24,
    gap: 12,
  },
  alreadyActiveText: {
    fontSize: 15,
    fontWeight: "500",
  },
});
