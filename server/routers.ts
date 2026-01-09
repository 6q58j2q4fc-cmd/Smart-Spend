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
