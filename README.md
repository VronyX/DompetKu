# Dompetku

> A personal finance tracker for Android: local-first, no server, 100% free.

**Version:** 1.4.0 · **Platform:** Android · **Built with:** Expo + React Native + TypeScript

Dompetku records income, expenses, transfers, debts and bills across all of your wallets (bank accounts, e-wallets, cash, credit cards and PayLater) in one place.

All data lives **on the phone** in a SQLite database. There is no Dompetku server and no account. Backups go to the user's own **Google Drive**. No ads, no subscriptions, no paid services.

Logging is fast: type `kopi 25rb bca` and the app works out the amount, the wallet and the category on its own.

## Principles

| Principle | Meaning |
| --- | --- |
| **Local-first** | Data stays on the phone and works offline. |
| **No server** | Backups use the user's own Google Drive (`appDataFolder`). |
| **Free** | Only free services and libraries are used. |
| **Accurate numbers** | Balances are never stored; they are always computed from the opening balance plus every transaction. Amounts are whole rupiah integers, never floats. |
| **Safe deletes** | Deleting archives a record instead of erasing it. |

## Features

### Money tracking
- **Wallets**: bank, e-wallet, cash and credit card / PayLater. Reorderable, can be excluded from the total, balances can be hidden.
- **Transactions**: expense, income, transfer (with optional admin fee), debt out / debt in. Monthly list grouped by day, swipe between months.
- **Quick input**: one line in everyday Indonesian (`gaji 8,5jt`, `kopi 25rb bca`). Understands `rb`, `k`, `jt`, `1,5jt`, `rp25rb`; guesses the category from past transactions and a keyword dictionary.
- **No overdraft**: bank, e-wallet and cash wallets can never go below zero.
- **Paid for / by someone else**: buying for a friend becomes a receivable; a friend buying for you becomes your expense plus a debt to them.

### Credit cards & PayLater
- Limit, statement day and due day; shows the current bill, remaining limit and days until due.
- Purchases are assigned to a **billing month** ("due now" vs "later").
- **Installments**: a purchase split over several months, shown as running installments on the wallet page.
- Paying the bill is a **transfer**, not an expense, so spending is never counted twice.

### Planning
- **Safe to spend**: how much can be spent until the next payday after upcoming bills, plus a daily allowance. Handles delayed salary.
- **Salary**: payday and amount, with a "salary in" reminder.
- **Bills**: recurring monthly bills, paid / unpaid status, pay from the app.
- **Bill reminders**: local notifications for bills and card due dates (on the day, 1 or 3 days before).
- **Budgets**: per-category limits that follow the salary cycle.
- **Savings goals**: linked to a savings wallet, one can be marked as the emergency fund.

### Sharing costs & debts
- **Split bill**: split evenly or by custom amounts; only your share is an expense, the rest becomes receivables.
- **Split by item**: scan a receipt, assign items to people (shared portions supported), with tax, service and discount split proportionally. Shareable summary for WhatsApp.
- **Receipt scanning**: AI via **Groq** (free; the API key is stored encrypted on the phone and never backed up), with an on-device **ML Kit** fallback when offline or without a key.
- **Debts & receivables**: partial payments, overpayment handling and forgiving the remainder.

### Insights & tools
- **Financial health score** (0–100) from savings rate, emergency fund, bill coverage, debt ratio, on-time bills and budget discipline, plus **net worth**.
- **Foreign currency**: holdings in any currency, converted with free daily exchange rates (cached for offline use).
- **Average-down calculator** for IDX stocks (lots, target average price, break-even after broker fees).
- **Dashboard**: total balance, safe to spend, donut chart by category, 6-month income vs expense bar chart.

### Security & backup
- **App lock** with fingerprint or the phone's PIN/pattern; relocks after 60 seconds in the background.
- **Google Drive backup**: back up now, keeps the last 5, restore, automatic backup (daily / weekly / monthly), export the database file.

### Look & feel
- Dark minimal design with a calm blue accent; light/dark mode follows the phone.
- Category icons and colors, keyboard-aware forms.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Expo, React Native, TypeScript |
| Navigation | Expo Router (file-based routing, bottom tabs) |
| Database | SQLite (`expo-sqlite`) with versioned migrations |
| Charts | Custom charts with `react-native-svg` |
| Backup | Google Sign-In + Google Drive API |
| Security | `expo-local-authentication`, `expo-secure-store` |
| Notifications | `expo-notifications` (local only) |
| Receipt scan | Groq API, ML Kit via a local Expo module (`modules/receipt-ocr`) |
| Testing | Jest unit tests for the calculation logic in `src/lib/` |

## Project structure

```
src/
  app/          screens (Expo Router, one file = one route)
  components/   reusable UI
  context/      React context providers (state + database access)
  db/           SQLite migrations and queries per table
  hooks/        custom hooks
  lib/          pure logic (parsers, calculations) + unit tests
  theme/        colors and design tokens
modules/        local native module (ML Kit text recognition)
plugins/        Expo config plugins (dev variant, release signing)
docs/           database design
```

The database design is documented in [docs/DATABASE.md](docs/DATABASE.md).

## Running locally

Requires Node.js and the Android SDK. Expo Go is not supported (the app uses native modules), so a development build is needed.

```bash
npm install
cp .env.example .env.local   # fill in your own Google OAuth web client ID
npm run android              # builds and installs the dev variant
npm test                     # unit tests
```

## License

Copyright © 2026 VronyX. All rights reserved. The source code is shared for viewing only; see [LICENSE](LICENSE).
