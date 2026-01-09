import { TRPCError } from "@trpc/server";

// Plaid API configuration
const PLAID_ENV = process.env.PLAID_ENV || "sandbox"; // sandbox, development, or production
const PLAID_CLIENT_ID = process.env.PLAID_CLIENT_ID;
const PLAID_SECRET = process.env.PLAID_SECRET;

const PLAID_BASE_URLS: Record<string, string> = {
  sandbox: "https://sandbox.plaid.com",
  development: "https://development.plaid.com",
  production: "https://production.plaid.com",
};

const getBaseUrl = () => PLAID_BASE_URLS[PLAID_ENV] || PLAID_BASE_URLS.sandbox;

// Check if Plaid is configured
export function isPlaidConfigured(): boolean {
  return Boolean(PLAID_CLIENT_ID && PLAID_SECRET);
}

// Create a link token for Plaid Link
export async function createLinkToken(userId: string): Promise<{ linkToken: string }> {
  if (!isPlaidConfigured()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Plaid API is not configured. Please add PLAID_CLIENT_ID and PLAID_SECRET to your environment.",
    });
  }

  const response = await fetch(`${getBaseUrl()}/link/token/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: PLAID_CLIENT_ID,
      secret: PLAID_SECRET,
      user: {
        client_user_id: userId,
      },
      client_name: "SmartSpend",
      products: ["transactions"],
      country_codes: ["US"],
      language: "en",
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    console.error("Plaid link token error:", error);
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create Plaid link token",
    });
  }

  const data = await response.json();
  return { linkToken: data.link_token };
}

// Exchange public token for access token
export async function exchangePublicToken(publicToken: string): Promise<{
  accessToken: string;
  itemId: string;
}> {
  if (!isPlaidConfigured()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Plaid API is not configured",
    });
  }

  const response = await fetch(`${getBaseUrl()}/item/public_token/exchange`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: PLAID_CLIENT_ID,
      secret: PLAID_SECRET,
      public_token: publicToken,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    console.error("Plaid token exchange error:", error);
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to exchange Plaid token",
    });
  }

  const data = await response.json();
  return {
    accessToken: data.access_token,
    itemId: data.item_id,
  };
}

// Get transactions from Plaid
export async function getTransactions(
  accessToken: string,
  startDate: string,
  endDate: string
): Promise<PlaidTransaction[]> {
  if (!isPlaidConfigured()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Plaid API is not configured",
    });
  }

  const response = await fetch(`${getBaseUrl()}/transactions/get`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: PLAID_CLIENT_ID,
      secret: PLAID_SECRET,
      access_token: accessToken,
      start_date: startDate,
      end_date: endDate,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    console.error("Plaid transactions error:", error);
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to fetch transactions from Plaid",
    });
  }

  const data = await response.json();
  return data.transactions.map((t: any) => ({
    id: t.transaction_id,
    accountId: t.account_id,
    amount: Math.abs(t.amount), // Plaid uses negative for debits
    date: t.date,
    name: t.name,
    merchantName: t.merchant_name || t.name,
    category: mapPlaidCategory(t.category),
    pending: t.pending,
  }));
}

// Get linked accounts info
export async function getAccounts(accessToken: string): Promise<PlaidAccount[]> {
  if (!isPlaidConfigured()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Plaid API is not configured",
    });
  }

  const response = await fetch(`${getBaseUrl()}/accounts/get`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: PLAID_CLIENT_ID,
      secret: PLAID_SECRET,
      access_token: accessToken,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    console.error("Plaid accounts error:", error);
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to fetch accounts from Plaid",
    });
  }

  const data = await response.json();
  return data.accounts.map((a: any) => ({
    id: a.account_id,
    name: a.name,
    officialName: a.official_name,
    type: a.type,
    subtype: a.subtype,
    mask: a.mask,
    balanceCurrent: a.balances.current,
    balanceAvailable: a.balances.available,
  }));
}

// Map Plaid categories to our app categories
function mapPlaidCategory(plaidCategories: string[] | null): string {
  if (!plaidCategories || plaidCategories.length === 0) return "other";

  const primary = plaidCategories[0].toLowerCase();

  if (primary.includes("food") || primary.includes("restaurant")) return "food";
  if (primary.includes("travel") || primary.includes("transportation")) return "transportation";
  if (primary.includes("entertainment") || primary.includes("recreation")) return "entertainment";
  if (primary.includes("shop") || primary.includes("merchandise")) return "shopping";
  if (primary.includes("health") || primary.includes("medical")) return "health";
  if (primary.includes("home") || primary.includes("rent") || primary.includes("utilities")) return "bills";
  if (primary.includes("transfer") || primary.includes("payment")) return "other";

  return "other";
}

// Types
export interface PlaidTransaction {
  id: string;
  accountId: string;
  amount: number;
  date: string;
  name: string;
  merchantName: string;
  category: string;
  pending: boolean;
}

export interface PlaidAccount {
  id: string;
  name: string;
  officialName: string | null;
  type: string;
  subtype: string | null;
  mask: string | null;
  balanceCurrent: number | null;
  balanceAvailable: number | null;
}
