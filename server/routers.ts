import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import {
  isPlaidConfigured,
  createLinkToken,
  exchangePublicToken,
  getTransactions,
  getAccounts,
} from "./plaid";
import { invokeLLM } from "./_core/llm";

// System prompts for different AI assistant contexts
function getAssistantSystemPrompt(context: string): string {
  const basePrompt = `You are SmartSpend Assistant, a helpful AI assistant for the SmartSpend personal finance app. You help users with budgeting, expense tracking, and navigating the app. Be friendly, concise, and practical. Keep responses under 150 words unless more detail is specifically requested.`;

  const contextPrompts: Record<string, string> = {
    general: `${basePrompt}

You can help with:
- Understanding app features
- Budgeting tips and advice
- Expense categorization questions
- General financial literacy
- Troubleshooting common issues`,
    
    tutorial: `${basePrompt}

You are in tutorial mode. Guide users through SmartSpend features:
- Chat Tab: Type expenses naturally like "Coffee $5" or "Groceries at Walmart $45"
- Dashboard: View spending summaries, category breakdowns, and budget progress
- History: Search, filter, and manage past expenses
- Settings: Set budgets, track subscriptions, connect bank accounts
- Receipt Scanner: Tap the camera icon to scan receipts

Provide step-by-step instructions when asked about specific features.`,
    
    budgeting: `${basePrompt}

You are a budgeting advisor. Help users with:
- Creating realistic budgets based on income
- The 50/30/20 rule (needs/wants/savings)
- Identifying areas to cut spending
- Setting financial goals
- Understanding spending patterns

Provide actionable, personalized advice based on their questions.`,
    
    support: `${basePrompt}

You are in customer support mode. Help with:
- App troubleshooting
- Feature explanations
- Data privacy questions (remind: all data stored locally)
- Account issues
- Bug reports (acknowledge and suggest workarounds)

Be empathetic and solution-focused. If you can't solve an issue, suggest they contact support.`,
  };

  return contextPrompts[context] || contextPrompts.general;
}

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // AI Assistant for customer service and tutorials
  assistant: router({
    chat: publicProcedure
      .input(
        z.object({
          message: z.string(),
          context: z.enum(["general", "tutorial", "budgeting", "support"]).optional(),
          history: z.array(
            z.object({
              role: z.enum(["user", "assistant"]),
              content: z.string(),
            })
          ).optional(),
        })
      )
      .mutation(async ({ input }) => {
        const systemPrompt = getAssistantSystemPrompt(input.context || "general");
        
        const messages = [
          { role: "system" as const, content: systemPrompt },
          ...(input.history || []).map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
          { role: "user" as const, content: input.message },
        ];

        try {
          const result = await invokeLLM({ messages });
          const responseContent = result.choices[0]?.message?.content;
          const response = typeof responseContent === "string" 
            ? responseContent 
            : Array.isArray(responseContent) 
              ? responseContent.map(c => c.type === "text" ? c.text : "").join("")
              : "I apologize, but I couldn't generate a response. Please try again.";
          
          return { response };
        } catch (error) {
          console.error("AI Assistant error:", error);
          return {
            response: "I'm having trouble connecting right now. Please try again in a moment, or check our FAQ section for common questions.",
          };
        }
      }),
  }),

  // Plaid bank sync integration
  plaid: router({
    // Check if Plaid is configured
    isConfigured: publicProcedure.query(() => {
      return { configured: isPlaidConfigured() };
    }),

    // Create a link token for Plaid Link (requires auth)
    createLinkToken: protectedProcedure.mutation(async ({ ctx }) => {
      const userId = ctx.user.id.toString();
      return createLinkToken(userId);
    }),

    // Exchange public token for access token (requires auth)
    exchangeToken: protectedProcedure
      .input(z.object({ publicToken: z.string() }))
      .mutation(async ({ input }) => {
        return exchangePublicToken(input.publicToken);
      }),

    // Get transactions (requires auth and access token)
    getTransactions: protectedProcedure
      .input(
        z.object({
          accessToken: z.string(),
          startDate: z.string(),
          endDate: z.string(),
        })
      )
      .query(async ({ input }) => {
        return getTransactions(input.accessToken, input.startDate, input.endDate);
      }),

    // Get linked accounts (requires auth and access token)
    getAccounts: protectedProcedure
      .input(z.object({ accessToken: z.string() }))
      .query(async ({ input }) => {
        return getAccounts(input.accessToken);
      }),
  }),
});

export type AppRouter = typeof appRouter;
