import AsyncStorage from "@react-native-async-storage/async-storage";
import { getExpenses } from "./expense-store";
import { type Expense } from "./types";
import { CATEGORIES } from "./types";

const EXPORT_HISTORY_KEY = "@smartspend_export_history";

export type ExportFormat = "csv" | "qif" | "ofx";
export type ExportDestination = "quickbooks" | "quicken" | "mint" | "ynab" | "general";

export interface ExportRecord {
  id: string;
  format: ExportFormat;
  destination: ExportDestination;
  dateRange: {
    start: string;
    end: string;
  };
  expenseCount: number;
  totalAmount: number;
  createdAt: string;
  filename: string;
}

// Get export history
export async function getExportHistory(): Promise<ExportRecord[]> {
  try {
    const data = await AsyncStorage.getItem(EXPORT_HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error("Error loading export history:", error);
    return [];
  }
}

// Save export record
async function saveExportRecord(record: ExportRecord): Promise<void> {
  const history = await getExportHistory();
  history.unshift(record);
  // Keep only last 20 exports
  const trimmed = history.slice(0, 20);
  await AsyncStorage.setItem(EXPORT_HISTORY_KEY, JSON.stringify(trimmed));
}

// Get category name by ID
function getCategoryName(categoryId: string): string {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  return category?.name || "Other";
}

// Format date for exports
function formatDate(dateString: string, format: "iso" | "us" | "qif"): string {
  const date = new Date(dateString);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  switch (format) {
    case "iso":
      return `${year}-${month}-${day}`;
    case "us":
      return `${month}/${day}/${year}`;
    case "qif":
      return `${month}/${day}'${String(year).slice(-2)}`;
    default:
      return dateString;
  }
}

// Generate CSV export
export function generateCSV(
  expenses: Expense[],
  destination: ExportDestination
): string {
  let headers: string[];
  let rows: string[][];

  switch (destination) {
    case "quickbooks":
      headers = ["Date", "Description", "Amount", "Category", "Account", "Memo"];
      rows = expenses.map((e) => [
        formatDate(e.date, "us"),
        e.vendor || "Expense",
        (-e.amount).toFixed(2), // QuickBooks uses negative for expenses
        getCategoryName(e.category),
        "Cash/Bank",
        e.notes || "",
      ]);
      break;

    case "mint":
      headers = ["Date", "Description", "Original Description", "Amount", "Transaction Type", "Category", "Account Name", "Labels", "Notes"];
      rows = expenses.map((e) => [
        formatDate(e.date, "us"),
        e.vendor || "Expense",
        e.vendor || "Expense",
        e.amount.toFixed(2),
        "debit",
        getCategoryName(e.category),
        "SmartSpend",
        "",
        e.notes || "",
      ]);
      break;

    case "ynab":
      headers = ["Date", "Payee", "Category", "Memo", "Outflow", "Inflow"];
      rows = expenses.map((e) => [
        formatDate(e.date, "iso"),
        e.vendor || "Unknown",
        getCategoryName(e.category),
        e.notes || e.vendor || "Expense",
        e.amount.toFixed(2),
        "0.00",
      ]);
      break;

    default: // general
      headers = ["Date", "Description", "Vendor", "Amount", "Category", "Notes"];
      rows = expenses.map((e) => [
        formatDate(e.date, "iso"),
        e.vendor || "Expense",
        e.vendor || "",
        e.amount.toFixed(2),
        getCategoryName(e.category),
        e.notes || "",
      ]);
  }

  // Escape CSV values
  const escapeCSV = (value: string): string => {
    if (value.includes(",") || value.includes('"') || value.includes("\n")) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const csvContent = [
    headers.join(","),
    ...rows.map((row) => row.map(escapeCSV).join(",")),
  ].join("\n");

  return csvContent;
}

// Generate QIF export (Quicken Interchange Format)
export function generateQIF(expenses: Expense[]): string {
  const lines: string[] = ["!Type:Bank"]; // Header for bank transactions

  for (const expense of expenses) {
    lines.push(`D${formatDate(expense.date, "qif")}`); // Date
    lines.push(`T-${expense.amount.toFixed(2)}`); // Amount (negative for expenses)
    lines.push(`P${expense.vendor || "Expense"}`); // Payee
    lines.push(`L${getCategoryName(expense.category)}`); // Category
    if (expense.notes) {
      lines.push(`M${expense.notes}`); // Memo
    }
    lines.push("^"); // End of transaction
  }

  return lines.join("\n");
}

// Generate OFX export (Open Financial Exchange)
export function generateOFX(expenses: Expense[]): string {
  const now = new Date();
  const dtServer = formatOFXDate(now);
  
  // Calculate date range
  const dates = expenses.map((e) => new Date(e.date));
  const minDate = new Date(Math.min(...dates.map((d) => d.getTime())));
  const maxDate = new Date(Math.max(...dates.map((d) => d.getTime())));

  const transactions = expenses
    .map((expense, index) => {
      const date = formatOFXDate(new Date(expense.date));
      const fitid = `${expense.id || index}`;
      return `
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>${date}
<TRNAMT>-${expense.amount.toFixed(2)}
<FITID>${fitid}
<NAME>${escapeXML(expense.vendor || "Expense")}
<MEMO>${escapeXML(expense.notes || getCategoryName(expense.category))}
</STMTTRN>`;
    })
    .join("");

  const ofxContent = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE
OLDFILEUID:NONE
NEWFILEUID:NONE

<OFX>
<SIGNONMSGSRSV1>
<SONRS>
<STATUS>
<CODE>0
<SEVERITY>INFO
</STATUS>
<DTSERVER>${dtServer}
<LANGUAGE>ENG
</SONRS>
</SIGNONMSGSRSV1>
<BANKMSGSRSV1>
<STMTTRNRS>
<TRNUID>1
<STATUS>
<CODE>0
<SEVERITY>INFO
</STATUS>
<STMTRS>
<CURDEF>USD
<BANKACCTFROM>
<BANKID>SmartSpend
<ACCTID>001
<ACCTTYPE>CHECKING
</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>${formatOFXDate(minDate)}
<DTEND>${formatOFXDate(maxDate)}
${transactions}
</BANKTRANLIST>
<LEDGERBAL>
<BALAMT>0.00
<DTASOF>${dtServer}
</LEDGERBAL>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>`;

  return ofxContent;
}

// Format date for OFX (YYYYMMDDHHMMSS)
function formatOFXDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

// Escape XML special characters
function escapeXML(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Main export function
export async function exportExpenses(
  format: ExportFormat,
  destination: ExportDestination,
  startDate?: string,
  endDate?: string
): Promise<{ content: string; filename: string; mimeType: string }> {
  let expenses = await getExpenses();

  // Filter by date range if provided
  if (startDate || endDate) {
    expenses = expenses.filter((e) => {
      const date = new Date(e.date);
      if (startDate && date < new Date(startDate)) return false;
      if (endDate && date > new Date(endDate)) return false;
      return true;
    });
  }

  // Sort by date
  expenses.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let content: string;
  let extension: string;
  let mimeType: string;

  switch (format) {
    case "csv":
      content = generateCSV(expenses, destination);
      extension = "csv";
      mimeType = "text/csv";
      break;
    case "qif":
      content = generateQIF(expenses);
      extension = "qif";
      mimeType = "application/qif";
      break;
    case "ofx":
      content = generateOFX(expenses);
      extension = "ofx";
      mimeType = "application/x-ofx";
      break;
    default:
      throw new Error(`Unsupported format: ${format}`);
  }

  const timestamp = new Date().toISOString().split("T")[0];
  const filename = `smartspend_${destination}_${timestamp}.${extension}`;

  // Calculate totals for record
  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
  const dateRange = {
    start: startDate || (expenses[0]?.date || new Date().toISOString()),
    end: endDate || (expenses[expenses.length - 1]?.date || new Date().toISOString()),
  };

  // Save export record
  const record: ExportRecord = {
    id: Date.now().toString(),
    format,
    destination,
    dateRange,
    expenseCount: expenses.length,
    totalAmount,
    createdAt: new Date().toISOString(),
    filename,
  };
  await saveExportRecord(record);

  return { content, filename, mimeType };
}

// Get format info
export function getFormatInfo(format: ExportFormat): {
  name: string;
  description: string;
  compatibleWith: string[];
} {
  switch (format) {
    case "csv":
      return {
        name: "CSV",
        description: "Comma-separated values, universal format",
        compatibleWith: ["Excel", "Google Sheets", "QuickBooks", "Mint", "YNAB"],
      };
    case "qif":
      return {
        name: "QIF",
        description: "Quicken Interchange Format",
        compatibleWith: ["Quicken", "QuickBooks Desktop", "Microsoft Money"],
      };
    case "ofx":
      return {
        name: "OFX",
        description: "Open Financial Exchange format",
        compatibleWith: ["QuickBooks", "Quicken", "Microsoft Money", "GnuCash"],
      };
    default:
      return { name: format, description: "", compatibleWith: [] };
  }
}

// Get destination info
export function getDestinationInfo(destination: ExportDestination): {
  name: string;
  icon: string;
  description: string;
} {
  switch (destination) {
    case "quickbooks":
      return {
        name: "QuickBooks",
        icon: "📊",
        description: "Optimized for QuickBooks Online/Desktop",
      };
    case "quicken":
      return {
        name: "Quicken",
        icon: "💹",
        description: "Optimized for Quicken personal finance",
      };
    case "mint":
      return {
        name: "Mint",
        icon: "🌿",
        description: "Optimized for Mint budgeting app",
      };
    case "ynab":
      return {
        name: "YNAB",
        icon: "💰",
        description: "Optimized for You Need A Budget",
      };
    case "general":
    default:
      return {
        name: "General",
        icon: "📄",
        description: "Standard format for any application",
      };
  }
}

// Clear export history
export async function clearExportHistory(): Promise<void> {
  await AsyncStorage.removeItem(EXPORT_HISTORY_KEY);
}
