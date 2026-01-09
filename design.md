# SmartSpend Tracker - Mobile App Design Document

## Overview
SmartSpend Tracker is a chat-based personal finance expense tracker that helps users log spending naturally through conversational AI, track budgets with clean dashboards, and get personalized insights. The app follows Apple Human Interface Guidelines for a native iOS feel.

## Screen List

### 1. Onboarding Flow
- **Welcome Screen**: App introduction with key features
- **Tutorial Screen**: Interactive AI chat tutorial with example prompts
- **Permissions Screen**: Request camera (for receipts) and notifications
- **Setup Complete Screen**: Ready to start tracking

### 2. Main Tab Navigation (Bottom Tab Bar)
- **Chat Tab** (Home): AI-powered expense logging via natural language
- **Dashboard Tab**: Financial overview with charts and totals
- **History Tab**: Expense history with search and filters
- **Settings Tab**: App preferences and account settings

### 3. Secondary Screens
- **Expense Detail Screen**: View/edit individual expense
- **Receipt Scanner Screen**: Camera-based OCR receipt capture
- **Budget Setup Screen**: Create and manage budgets by category
- **Category Manager Screen**: Custom category creation
- **Insights Screen**: AI-generated spending insights and tips
- **Export Screen**: PDF/CSV report generation

---

## Primary Content and Functionality

### Chat Tab (Home)
- **Header**: "SmartSpend" title with notification bell icon
- **Chat Interface**: 
  - Message bubbles (user: right-aligned, AI: left-aligned)
  - AI avatar with app icon
  - Suggested quick actions: "Add expense", "Show summary", "Scan receipt"
- **Input Area**:
  - Text input with placeholder "Type an expense..."
  - Send button (primary color)
  - Camera icon for quick receipt scan
  - Voice input icon (microphone)
- **Sample Interactions**:
  - User: "Spent $45 on groceries at Walmart yesterday"
  - AI: "Got it! Logged $45.00 for Groceries at Walmart (Jan 8). Your food total this month: $320"

### Dashboard Tab
- **Summary Cards** (horizontal scroll):
  - Total Spent This Month (large number)
  - Budget Remaining (progress bar)
  - Savings Goal Progress
- **Spending Chart**: 
  - Pie chart showing category breakdown
  - Color-coded legend below
- **Category List**:
  - Vertical list of top spending categories
  - Each row: Icon, Category name, Amount, Percentage
- **Recent Transactions**:
  - Last 5 expenses as compact cards
  - "View All" link to History tab

### History Tab
- **Search Bar**: Search by vendor, amount, or notes
- **Filter Chips**: Date range, Category, Amount range
- **Expense List** (FlatList):
  - Date headers (grouped by day)
  - Expense cards: Category icon, Vendor, Amount, Date
  - Swipe actions: Edit, Delete
- **Empty State**: Illustration with "No expenses yet" message

### Settings Tab
- **Profile Section**: User avatar, name (local only)
- **Preferences**:
  - Currency selector
  - Dark/Light mode toggle
  - Notification settings
- **Data Management**:
  - Export Data (PDF/CSV)
  - Clear All Data
  - Privacy Policy link
- **About**:
  - App version
  - Legal disclaimer
  - Rate app link

### Receipt Scanner Screen
- **Camera View**: Full-screen camera preview
- **Overlay**: Rectangular guide for receipt alignment
- **Capture Button**: Large circular button at bottom
- **Flash Toggle**: Top-right corner
- **Gallery Access**: Bottom-left to select from photos
- **Processing State**: Loading animation while OCR runs
- **Result Preview**: Extracted data with edit option before saving

### Expense Detail Screen
- **Amount Display**: Large, editable amount
- **Category Picker**: Icon grid or dropdown
- **Vendor Input**: Text field with autocomplete
- **Date Picker**: Calendar selector
- **Notes Field**: Multi-line text input
- **Receipt Image**: Thumbnail if attached
- **Actions**: Save, Delete buttons

---

## Key User Flows

### Flow 1: Log Expense via Chat
1. User opens app → lands on Chat tab
2. Types "Coffee at Starbucks $5.50"
3. AI parses and shows confirmation bubble
4. Expense auto-saved to local storage
5. AI shows updated daily/monthly total

### Flow 2: Scan Receipt
1. User taps camera icon in Chat or dedicated Scanner tab
2. Camera opens with receipt guide overlay
3. User captures receipt photo
4. OCR processes locally (loading indicator)
5. Extracted data shown for review
6. User confirms or edits details
7. Expense saved, receipt image deleted (privacy)

### Flow 3: Review Budget Status
1. User navigates to Dashboard tab
2. Views monthly spending summary card
3. Scrolls to see category pie chart
4. Taps category to see detailed breakdown
5. Reviews recent transactions

### Flow 4: First-Time Onboarding
1. App opens → Welcome screen with app logo
2. Swipe/tap to Tutorial screen
3. Interactive AI chat demo: "Try typing: Spent $20 on lunch"
4. Simulated AI response shows how logging works
5. Request permissions (camera, notifications)
6. Setup complete → Navigate to Chat tab

### Flow 5: Export Report
1. User goes to Settings → Export Data
2. Selects date range
3. Chooses format (PDF or CSV)
4. Report generated locally
5. Share sheet opens for saving/sending

---

## Color Choices

### Primary Palette
- **Primary (Tint)**: `#2563EB` (Blue 600) - Trust, finance, reliability
- **Primary Light**: `#3B82F6` (Blue 500) - Hover/active states
- **Primary Dark**: `#1D4ED8` (Blue 700) - Pressed states

### Semantic Colors
- **Success**: `#10B981` (Emerald 500) - Positive amounts, under budget
- **Warning**: `#F59E0B` (Amber 500) - Approaching budget limit
- **Error**: `#EF4444` (Red 500) - Over budget, delete actions
- **Info**: `#6366F1` (Indigo 500) - Tips, insights

### Category Colors (for charts)
- Food & Dining: `#F97316` (Orange)
- Transportation: `#8B5CF6` (Purple)
- Shopping: `#EC4899` (Pink)
- Entertainment: `#14B8A6` (Teal)
- Bills & Utilities: `#64748B` (Slate)
- Health: `#22C55E` (Green)
- Travel: `#0EA5E9` (Sky)
- Other: `#A1A1AA` (Gray)

### Light Mode
- Background: `#FFFFFF`
- Surface: `#F8FAFC` (Slate 50)
- Foreground: `#0F172A` (Slate 900)
- Muted: `#64748B` (Slate 500)
- Border: `#E2E8F0` (Slate 200)

### Dark Mode
- Background: `#0F172A` (Slate 900)
- Surface: `#1E293B` (Slate 800)
- Foreground: `#F8FAFC` (Slate 50)
- Muted: `#94A3B8` (Slate 400)
- Border: `#334155` (Slate 700)

---

## Typography

- **Headings**: SF Pro Display (system) - Bold
- **Body**: SF Pro Text (system) - Regular
- **Numbers/Amounts**: SF Pro Rounded or Tabular figures

### Sizes
- Hero Amount: 48px
- Section Title: 24px
- Card Title: 18px
- Body: 16px
- Caption: 14px
- Small: 12px

---

## Component Patterns

### Chat Bubbles
- User messages: Primary background, white text, rounded corners (16px), right-aligned
- AI messages: Surface background, foreground text, rounded corners, left-aligned with avatar

### Cards
- Background: Surface color
- Border radius: 16px
- Padding: 16px
- Shadow: Subtle (2dp)

### Buttons
- Primary: Filled with primary color, white text
- Secondary: Outlined with primary border
- Destructive: Red background for delete actions

### Input Fields
- Border radius: 12px
- Border: 1px solid border color
- Focus: Primary border color
- Placeholder: Muted color

---

## Accessibility

- Minimum touch target: 44x44pt
- Color contrast ratio: 4.5:1 minimum
- VoiceOver labels for all interactive elements
- Dynamic type support
- Reduce motion option respected

---

## Legal Disclaimer (shown in Settings and Onboarding)

> "SmartSpend Tracker is for personal budgeting purposes only and does not constitute financial advice. Please consult a qualified financial professional for personalized guidance. Your data is stored locally on your device and is not shared with third parties."
