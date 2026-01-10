import AsyncStorage from "@react-native-async-storage/async-storage";
import { getExpenses } from "./expense-store";
import { CategoryId } from "./types";

const CHALLENGES_KEY = "@smartspend_challenges";
const USER_CHALLENGES_KEY = "@smartspend_user_challenges";
const ACHIEVEMENTS_KEY = "@smartspend_achievements";

export type ChallengeType = "no-spend" | "category-limit" | "savings" | "streak" | "custom";
export type ChallengeDifficulty = "easy" | "medium" | "hard";
export type ChallengeStatus = "active" | "completed" | "failed" | "upcoming";

export interface Challenge {
  id: string;
  name: string;
  description: string;
  type: ChallengeType;
  difficulty: ChallengeDifficulty;
  icon: string;
  targetAmount?: number;
  targetCategory?: CategoryId;
  targetDays?: number;
  rewardPoints: number;
  tips: string[];
}

export interface UserChallenge {
  id: string;
  challengeId: string;
  startDate: string;
  endDate: string;
  status: ChallengeStatus;
  progress: number; // 0-100
  currentAmount?: number;
  targetAmount?: number;
  streakDays?: number;
  completedAt?: string;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockedAt?: string;
  points: number;
}

// Predefined challenges
export const AVAILABLE_CHALLENGES: Challenge[] = [
  {
    id: "no-spend-weekend",
    name: "No-Spend Weekend",
    description: "Don't spend any money from Friday evening to Sunday night",
    type: "no-spend",
    difficulty: "easy",
    icon: "🏠",
    targetDays: 2,
    rewardPoints: 50,
    tips: [
      "Plan free activities like hiking or movie nights at home",
      "Prepare meals in advance on Thursday",
      "Avoid going to stores or malls",
    ],
  },
  {
    id: "no-spend-week",
    name: "No-Spend Week",
    description: "Go an entire week without discretionary spending",
    type: "no-spend",
    difficulty: "hard",
    icon: "💪",
    targetDays: 7,
    rewardPoints: 200,
    tips: [
      "Stock up on groceries before starting",
      "Cancel any subscriptions you won't use",
      "Find free entertainment options",
    ],
  },
  {
    id: "pack-lunch-week",
    name: "Pack Lunch All Week",
    description: "Bring your own lunch to work every day for a week",
    type: "category-limit",
    difficulty: "medium",
    icon: "🥗",
    targetCategory: "food",
    targetAmount: 50,
    targetDays: 5,
    rewardPoints: 100,
    tips: [
      "Meal prep on Sunday for the whole week",
      "Keep healthy snacks at your desk",
      "Try batch cooking soups or salads",
    ],
  },
  {
    id: "coffee-challenge",
    name: "Skip the Coffee Shop",
    description: "Make coffee at home instead of buying for 2 weeks",
    type: "category-limit",
    difficulty: "medium",
    icon: "☕",
    targetCategory: "food",
    targetAmount: 0,
    targetDays: 14,
    rewardPoints: 75,
    tips: [
      "Invest in a good coffee maker or French press",
      "Try new coffee beans to keep it interesting",
      "Calculate how much you're saving each day",
    ],
  },
  {
    id: "entertainment-diet",
    name: "Entertainment Diet",
    description: "Limit entertainment spending to $20 for the month",
    type: "category-limit",
    difficulty: "medium",
    icon: "🎬",
    targetCategory: "entertainment",
    targetAmount: 20,
    targetDays: 30,
    rewardPoints: 150,
    tips: [
      "Use free streaming trials",
      "Check out library events and free concerts",
      "Host game nights instead of going out",
    ],
  },
  {
    id: "shopping-freeze",
    name: "Shopping Freeze",
    description: "No non-essential shopping for 30 days",
    type: "category-limit",
    difficulty: "hard",
    icon: "🛒",
    targetCategory: "shopping",
    targetAmount: 0,
    targetDays: 30,
    rewardPoints: 250,
    tips: [
      "Unsubscribe from retail emails",
      "Delete shopping apps from your phone",
      "Make a list of items you want and wait 30 days",
    ],
  },
  {
    id: "savings-sprint",
    name: "Savings Sprint",
    description: "Save $100 extra this week",
    type: "savings",
    difficulty: "medium",
    icon: "🏃",
    targetAmount: 100,
    targetDays: 7,
    rewardPoints: 100,
    tips: [
      "Sell items you no longer need",
      "Skip one takeout meal",
      "Cancel unused subscriptions",
    ],
  },
  {
    id: "daily-tracker",
    name: "Daily Expense Tracker",
    description: "Log every expense for 7 days straight",
    type: "streak",
    difficulty: "easy",
    icon: "📝",
    targetDays: 7,
    rewardPoints: 50,
    tips: [
      "Set a daily reminder to log expenses",
      "Keep receipts and log at end of day",
      "Use quick voice notes for on-the-go tracking",
    ],
  },
  {
    id: "budget-master",
    name: "Budget Master",
    description: "Stay under budget in all categories for a month",
    type: "custom",
    difficulty: "hard",
    icon: "👑",
    targetDays: 30,
    rewardPoints: 300,
    tips: [
      "Review your budget at the start of each week",
      "Track daily to catch overspending early",
      "Build in a small buffer for unexpected expenses",
    ],
  },
];

// Achievements
export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-challenge", name: "Challenge Accepted", description: "Complete your first challenge", icon: "🎯", points: 25 },
  { id: "streak-3", name: "On a Roll", description: "Complete 3 challenges in a row", icon: "🔥", points: 50 },
  { id: "streak-7", name: "Unstoppable", description: "Complete 7 challenges", icon: "⚡", points: 100 },
  { id: "no-spend-master", name: "Frugal Master", description: "Complete 5 no-spend challenges", icon: "🏆", points: 150 },
  { id: "savings-hero", name: "Savings Hero", description: "Save $500 through challenges", icon: "💎", points: 200 },
  { id: "perfect-month", name: "Perfect Month", description: "Complete all challenges in a month", icon: "🌟", points: 500 },
];

// Get user's active and completed challenges
export async function getUserChallenges(): Promise<UserChallenge[]> {
  try {
    const data = await AsyncStorage.getItem(USER_CHALLENGES_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Error loading user challenges:", error);
    return [];
  }
}

// Start a new challenge
export async function startChallenge(challengeId: string): Promise<UserChallenge> {
  const challenges = await getUserChallenges();
  const challenge = AVAILABLE_CHALLENGES.find((c) => c.id === challengeId);
  
  if (!challenge) throw new Error("Challenge not found");

  const startDate = new Date();
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + (challenge.targetDays || 7));

  const userChallenge: UserChallenge = {
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    challengeId,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    status: "active",
    progress: 0,
    currentAmount: 0,
    targetAmount: challenge.targetAmount,
    streakDays: 0,
  };

  challenges.push(userChallenge);
  await AsyncStorage.setItem(USER_CHALLENGES_KEY, JSON.stringify(challenges));
  return userChallenge;
}

// Update challenge progress
export async function updateChallengeProgress(
  userChallengeId: string
): Promise<UserChallenge | null> {
  const challenges = await getUserChallenges();
  const index = challenges.findIndex((c) => c.id === userChallengeId);
  if (index === -1) return null;

  const userChallenge = challenges[index];
  const challenge = AVAILABLE_CHALLENGES.find((c) => c.id === userChallenge.challengeId);
  if (!challenge) return null;

  // Calculate progress based on challenge type
  const expenses = await getExpenses();
  const startDate = new Date(userChallenge.startDate);
  const now = new Date();
  const endDate = new Date(userChallenge.endDate);

  // Filter expenses within challenge period
  const challengeExpenses = expenses.filter((e) => {
    const expenseDate = new Date(e.date);
    return expenseDate >= startDate && expenseDate <= now;
  });

  let progress = 0;
  let currentAmount = 0;

  switch (challenge.type) {
    case "no-spend":
      // Progress based on days without spending
      const daysElapsed = Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const daysWithoutSpending = challengeExpenses.length === 0 ? daysElapsed : 0;
      progress = Math.min(100, (daysWithoutSpending / (challenge.targetDays || 1)) * 100);
      break;

    case "category-limit":
      // Progress based on staying under category limit
      const categoryExpenses = challengeExpenses.filter(
        (e) => e.category === challenge.targetCategory
      );
      currentAmount = categoryExpenses.reduce((sum, e) => sum + e.amount, 0);
      const targetAmount = challenge.targetAmount || 0;
      if (targetAmount === 0) {
        progress = currentAmount === 0 ? 100 : 0;
      } else {
        progress = Math.max(0, 100 - (currentAmount / targetAmount) * 100);
      }
      break;

    case "savings":
      // Progress based on amount saved (simplified - based on reduced spending)
      const avgDailySpend = 50; // Assume average daily spend
      const expectedSpend = avgDailySpend * Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const actualSpend = challengeExpenses.reduce((sum, e) => sum + e.amount, 0);
      currentAmount = Math.max(0, expectedSpend - actualSpend);
      progress = Math.min(100, (currentAmount / (challenge.targetAmount || 100)) * 100);
      break;

    case "streak":
      // Progress based on consecutive days with logged expenses
      const uniqueDays = new Set(
        expenses.map((e) => new Date(e.date).toDateString())
      );
      let streak = 0;
      for (let i = 0; i < (challenge.targetDays || 7); i++) {
        const checkDate = new Date(startDate);
        checkDate.setDate(checkDate.getDate() + i);
        if (uniqueDays.has(checkDate.toDateString())) {
          streak++;
        } else if (checkDate <= now) {
          break;
        }
      }
      userChallenge.streakDays = streak;
      progress = Math.min(100, (streak / (challenge.targetDays || 7)) * 100);
      break;

    default:
      // Custom challenges - time-based progress
      const totalDays = challenge.targetDays || 30;
      const daysPassed = Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      progress = Math.min(100, (daysPassed / totalDays) * 100);
  }

  userChallenge.progress = Math.round(progress);
  userChallenge.currentAmount = currentAmount;

  // Check if challenge is completed or failed
  if (now >= endDate) {
    if (progress >= 100) {
      userChallenge.status = "completed";
      userChallenge.completedAt = now.toISOString();
      await checkAndUnlockAchievements();
    } else {
      userChallenge.status = "failed";
    }
  }

  challenges[index] = userChallenge;
  await AsyncStorage.setItem(USER_CHALLENGES_KEY, JSON.stringify(challenges));
  return userChallenge;
}

// Complete a challenge manually
export async function completeChallenge(userChallengeId: string): Promise<void> {
  const challenges = await getUserChallenges();
  const index = challenges.findIndex((c) => c.id === userChallengeId);
  if (index === -1) return;

  challenges[index].status = "completed";
  challenges[index].progress = 100;
  challenges[index].completedAt = new Date().toISOString();
  
  await AsyncStorage.setItem(USER_CHALLENGES_KEY, JSON.stringify(challenges));
  await checkAndUnlockAchievements();
}

// Abandon a challenge
export async function abandonChallenge(userChallengeId: string): Promise<void> {
  const challenges = await getUserChallenges();
  const filtered = challenges.filter((c) => c.id !== userChallengeId);
  await AsyncStorage.setItem(USER_CHALLENGES_KEY, JSON.stringify(filtered));
}

// Get user's achievements
export async function getUserAchievements(): Promise<Achievement[]> {
  try {
    const data = await AsyncStorage.getItem(ACHIEVEMENTS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Error loading achievements:", error);
    return [];
  }
}

// Check and unlock achievements
export async function checkAndUnlockAchievements(): Promise<Achievement[]> {
  const userChallenges = await getUserChallenges();
  const completedChallenges = userChallenges.filter((c) => c.status === "completed");
  const unlockedAchievements = await getUserAchievements();
  const newlyUnlocked: Achievement[] = [];

  for (const achievement of ACHIEVEMENTS) {
    if (unlockedAchievements.find((a) => a.id === achievement.id)) continue;

    let shouldUnlock = false;

    switch (achievement.id) {
      case "first-challenge":
        shouldUnlock = completedChallenges.length >= 1;
        break;
      case "streak-3":
        shouldUnlock = completedChallenges.length >= 3;
        break;
      case "streak-7":
        shouldUnlock = completedChallenges.length >= 7;
        break;
      case "no-spend-master":
        const noSpendCompleted = completedChallenges.filter((c) => {
          const challenge = AVAILABLE_CHALLENGES.find((ch) => ch.id === c.challengeId);
          return challenge?.type === "no-spend";
        });
        shouldUnlock = noSpendCompleted.length >= 5;
        break;
      case "savings-hero":
        const totalSaved = completedChallenges.reduce((sum, c) => sum + (c.currentAmount || 0), 0);
        shouldUnlock = totalSaved >= 500;
        break;
    }

    if (shouldUnlock) {
      const unlocked = { ...achievement, unlockedAt: new Date().toISOString() };
      unlockedAchievements.push(unlocked);
      newlyUnlocked.push(unlocked);
    }
  }

  if (newlyUnlocked.length > 0) {
    await AsyncStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(unlockedAchievements));
  }

  return newlyUnlocked;
}

// Get total points earned
export async function getTotalPoints(): Promise<number> {
  const userChallenges = await getUserChallenges();
  const completedChallenges = userChallenges.filter((c) => c.status === "completed");
  
  let points = 0;
  for (const uc of completedChallenges) {
    const challenge = AVAILABLE_CHALLENGES.find((c) => c.id === uc.challengeId);
    if (challenge) {
      points += challenge.rewardPoints;
    }
  }

  const achievements = await getUserAchievements();
  for (const a of achievements) {
    points += a.points;
  }

  return points;
}

// Get challenge stats
export async function getChallengeStats(): Promise<{
  completed: number;
  active: number;
  totalPoints: number;
  currentStreak: number;
}> {
  const userChallenges = await getUserChallenges();
  const completed = userChallenges.filter((c) => c.status === "completed").length;
  const active = userChallenges.filter((c) => c.status === "active").length;
  const totalPoints = await getTotalPoints();

  // Calculate current streak
  let currentStreak = 0;
  const sortedCompleted = userChallenges
    .filter((c) => c.status === "completed" && c.completedAt)
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());

  if (sortedCompleted.length > 0) {
    currentStreak = 1;
    for (let i = 1; i < sortedCompleted.length; i++) {
      const prev = new Date(sortedCompleted[i - 1].completedAt!);
      const curr = new Date(sortedCompleted[i].completedAt!);
      const daysDiff = Math.floor((prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24));
      if (daysDiff <= 7) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return { completed, active, totalPoints, currentStreak };
}

// Clear all challenge data
export async function clearChallengeData(): Promise<void> {
  await AsyncStorage.multiRemove([USER_CHALLENGES_KEY, ACHIEVEMENTS_KEY]);
}
