# SmartSpend Tracker - Project TODO

## Core Setup
- [x] Update theme colors for finance app branding
- [x] Add tab icons mapping for all tabs
- [x] Set up tab navigation (Chat, Dashboard, History, Settings)
- [x] Create shared types for expenses and categories

## Onboarding Flow
- [x] Welcome screen with app introduction
- [x] Interactive AI chat tutorial
- [x] Permission requests (camera, notifications)
- [x] Setup complete screen

## Chat Tab (Home)
- [x] Chat interface with message bubbles
- [x] AI expense parsing (natural language to structured data)
- [x] Quick action suggestions
- [x] Text input with send button
- [x] Camera icon for receipt scanning shortcut
- [x] Display confirmation messages with totals

## Dashboard Tab
- [x] Monthly spending summary card
- [x] Budget progress indicator
- [x] Category pie chart visualization
- [x] Category breakdown list
- [x] Recent transactions preview

## History Tab
- [x] Expense list with date grouping
- [x] Search functionality
- [x] Filter by category and date range
- [x] Swipe to edit/delete
- [x] Empty state design

## Settings Tab
- [x] Currency selector
- [x] Dark/Light mode toggle
- [x] Export data (PDF/CSV)
- [x] Clear all data option
- [x] Privacy policy and legal disclaimer
- [x] About section with version

## Receipt Scanner
- [x] Camera interface for receipt capture
- [x] OCR text extraction (simulated for MVP)
- [x] Review extracted data before saving
- [x] Privacy: delete image after extraction

## Expense Management
- [x] Expense detail view/edit screen
- [x] Category picker with icons
- [x] Date picker
- [x] Notes field
- [x] Delete expense functionality

## Data & Storage
- [x] AsyncStorage for local expense data
- [x] Category definitions with icons and colors
- [x] Budget storage and tracking
- [x] Data export functionality

## Branding
- [x] Generate custom app logo
- [x] Update app.config.ts with branding
- [x] Update splash screen assets

## Budget Alerts (New)
- [x] Create budget management screen
- [x] Allow setting budget limits per category
- [x] Implement push notification service
- [x] Send alerts when spending approaches budget (80%)
- [x] Send alerts when spending exceeds budget (100%)
- [x] Add budget progress indicators in dashboard

## Recurring Expense Detection (New)
- [x] Analyze expense patterns to detect subscriptions
- [x] Identify recurring vendors and amounts
- [x] Create subscriptions management screen
- [x] Show potential savings from cancellations
- [x] Add AI insights for subscription recommendations

## Bank Sync Integration (New)
- [x] Set up Plaid API integration on backend
- [x] Create bank connection flow UI
- [x] Implement account linking with Plaid Link
- [x] Auto-import transactions from linked accounts
- [x] Sync and categorize imported transactions
- [x] Add premium feature gate for bank sync (requires login)
