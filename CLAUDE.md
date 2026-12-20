@AGENTS.md

# Dompetku: build + learn mode

I'm a bootcamp graduate (React.ts + .NET Web API) and new to React Native + Expo.
**You write the code. I learn by reading your explanations and asking questions.**
The goal: the app gets built AND I understand how it works.

## How to work with me
- Always explain in **Indonesian**, in simple words. Compare it to React web / .NET when that helps.
- **Before starting a stage or a big feature:** briefly explain the plan (which files, which new concepts) and wait for my OK.
- Work in small steps. One stage = one focused change; don't mix in other stages.
- **After each change, give a short summary:**
  1. What was made / changed (per file)
  2. New concepts used + why they were chosen (1–2 sentences each)
  3. The parts of the code worth reading closely
  4. What I should try on my phone (Expo Go)
- When I ask "why", answer the reasoning, including alternatives that weren't chosen.
- Don't use advanced patterns/libraries without a reason. Prefer code that's simple and easy to read.
- Before saying it's done: run `npx tsc --noEmit` and `npx expo lint` and fix any errors.
- Commit after I confirm it works on my phone. Then tick the roadmap below.
- Install packages only with `npx expo install`.

## About the app
Android app for one user (me), local-first (SQLite on the phone, backup to Google Drive), no server.
Stack: Expo + TypeScript + Expo Router + expo-sqlite. All UI text in English (labels, buttons, messages); code and variable names in English. Explanations to me stay in Indonesian. Quick input keeps understanding Indonesian shorthand ("25rb", "1,5jt").

## Data rules (do not break these)
- Amounts = INTEGER rupiah, never float.
- The balance is never stored; it's computed from `initial_balance` + transactions.
- Transaction types: `expense`, `income`, `transfer`, `debt_out`, `debt_in`.
  - Paying a credit card bill = `transfer` from bank to CC, NOT `expense`.
  - Split bill: only my share is an `expense`; the rest are `debt_out` linked to `debts`.
  - `transfer`/`debt_*` are excluded from income/expense reports.
- Bank / e-wallet / cash wallets can't go below 0: every place that moves money out checks it first (`insufficientBalanceError` in `src/lib/balanceCheck.ts`). Credit card / PayLater may go negative (= debt).
- Only `status = 'confirmed'` counts toward balances (`draft` = from a notification).
- Delete = archive (`is_archived = 1`).
- Schema changes only through a new migration entry (PRAGMA user_version). Never edit an old migration.
- Record the database design in `docs/DATABASE.md` and keep it up to date.

## Roadmap (tick ✅ when done)
- [x] 0. Setup: create-expo-app, reset-project, first commit (I do this myself) ✅
- [x] 1. Basic UI: static wallet list (hard-coded data), WalletCard component, TypeScript types ✅
- [x] 2. Navigation (Expo Router): "Add Wallet" page ✅
- [x] 3. Forms & state: add-wallet form, rupiah formatting, validation (data still in memory) ✅
- [x] 4. SQLite: SQLiteProvider, migrations, CRUD wallets → data survives a restart ✅
- [x] 4b. Average down calculator (stocks): pure functions in `src/lib/averageDown.ts` + unit tests (Jest); simulate buying, lots needed for a target average, step-by-step buy plan, BEP after fees (fee settings), 1 lot = 100 shares ✅
- [x] 5. Transactions: table, add form, balance computed via SQL ✅
- [x] 6. Quick input "kopi 25rb bca" (text parsing) + automatic categories ✅
- [x] 7. Transfers & credit cards (limit, statement date, due date) ✅
- [x] 8. Safe-to-spend until payday + recurring bills ✅
- [x] 9. Split bill + debts and receivables: remaining computed via SQL (not stored); repayment in installments; overpayment → user picks income/expense OR a new debt in the opposite direction; "forgive the remainder" (`debts.forgiven_amount`, no transaction) ✅
- [x] 10. Budgets, savings goals, stock investments, financial health score ✅
  - [x] 10a. Budget per expense category; period = payday cycle (calendar month if no payday); spent computed via SQL ✅
  - [x] 10b. Savings goals: 1 goal = 1 savings wallet (saved = its balance); excluded from safe-to-spend; max one goal marked as emergency fund ✅
  - [x] 10c. Stocks: no portfolio tracking (needs live prices). RDN = normal wallet (top up = `transfer`); average-down calculator screen only (manual input, not stored; broker fees saved in `settings`) ✅
  - [x] 10d. Financial health score (weighted components, missing data skipped) + net worth; monthly salary setting (debt ratio baseline, "Gaji masuk" prompt, emergency fund suggestion) ✅
- [x] UI. UI pass (before stage 11); clean, informative, few steps ✅
  - [x] UI-1. Theme foundation: `src/theme/` (light + dark colors, spacing, radius, font sizes), `useTheme()` + `makeStyles()`, base components in `src/components/ui/` (Screen, Card, Button, FormActions, Field, TextField, AmountField, Chip, Segment); all forms moved onto them; no hex colors outside `src/theme/` ✅
  - [x] UI-2. Bottom tabs (Expo Router `Tabs`): Dashboard | center "+" (opens add transaction) | Transactions (all transactions, one page per month, swipe left/right); FAB speed-dial menu on Dashboard (budgets, bills, split bill, debts, goals, health, average down); Ionicons ✅
  - [x] UI-3. Dashboard redesign + charts drawn with `react-native-svg` (spending donut per category, income vs expense bars for 6 months) ✅
  - [x] UI-4. Visuals + UX: category icons/colors (migration 11, `CategoryIcon`), transaction colors per type + per-day cards in Transactions, faster add-transaction form (`CategoryGrid`, last-used wallet), all UI text in English ✅
  - [x] UI-5. Dark mode follows the phone setting (`useColorScheme` in `useTheme`), navigation `ThemeProvider` via `src/theme/navigation.ts`, `StatusBar style="auto"`; final check ✅
- [x] UI2. Redesign: dark minimal, calm colors (not flashy, not pale); still follows the phone light/dark setting ✅
  - [x] UI2-1. New palette: dusty blue accent (dark `#75A3EC` with dark text, light `#2F6FCC`; first tried mint, then sage), calm but not pale category/chart colors, income stays green, tokens `surfaceRaised`, `primaryTint`, `touch` (48), `numeric` (tabular-nums), `fontSize.hero`, `withAlpha()`; tinted category icons ✅
  - [x] UI2-2. Base components: borderless `Card` + `android_ripple`, `Button` min 48dp (outline/danger = tonal), tinted selected Chip/Segment/CategoryGrid, filled inputs with focus border. No haptics (tried and removed) ✅
  - [x] UI2-3. Header + tab bar same color as the background, no shadows; "+ Wallet" pill; neutral FAB with pill menu items ✅
  - [x] UI2-4. Dashboard: hero balance without a colored box + hide-balances eye toggle (`settings.hide_balances`), wallet type icons, collapsible safe-to-spend details, Health + Budget side by side, expense amounts in neutral text color ✅
  - [x] UI2-5. Sweep: no card borders on the remaining screens, tonal small buttons (Bills, Goals) ✅
- [x] UX-1. Keyboard no longer covers inputs: `react-native-keyboard-controller` (`KeyboardProvider` in root layout, `KeyboardAwareScrollView` in `Screen`, `bottomOffset` 24); Bills moved onto `Screen`. Needed because Android edge-to-edge ignores `adjustResize` ✅
- [x] UX-2. Form buttons stay fixed at the bottom (not scrolled): `Screen` `footer` prop (+ bottom safe-area inset), `FormActions` one row [Delete] [Cancel] [Save] with `onDelete`; forms take `onDelete` instead of a footer button; Pay Bill stays in the scroll (`extra`). Debt detail page unchanged ✅
- [x] UX-3. Date picker follows the theme: own `DatePickerSheet` (`Modal` + month grid, ‹ › month buttons, min/max dates, keeps the time of day) replaces the Android dialog in `DateField`, Goal deadline, and payday override; pure helpers in `src/lib/calendar.ts` (tested); `@react-native-community/datetimepicker` removed. Dashboard bar chart: income amount green, expense amount red ✅
- [x] 11. Development build: `expo-dev-client`, `android.package = com.vronyx.dompetku`, local build (`npx expo run:android`); Windows needs ninja ≥ 1.12 in `Sdk\cmake\3.22.1\bin` (260-char path limit) ✅
- [x] 12. Backup to Google Drive (needs the development build from stage 11 for Google sign-in) ✅
  - [x] 12a. Google sign-in: `@react-native-google-signin/google-signin` (free original API, no Firebase, no config plugin on Android), scope `drive.appdata`, Web client ID in `.env.local` (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`), Backup screen in the FAB menu ✅
  - [x] 12b. "Back up now": copy the DB with `backupDatabaseAsync`, upload to Drive `appDataFolder` (create metadata, then PATCH `uploadType=media` via `File.upload`), list backups, keep the last 5; pure helpers in `src/lib/backupFiles.ts` (tested) ✅
  - [x] 12c. Restore a chosen backup: download, `checkRestorable` (has `wallets`, `user_version` ≤ `LATEST_DB_VERSION`), replace the live DB with `backupDatabaseAsync`, `reloadAppAsync` (migrations run on reload) ✅
  - [x] 12d. Export a backup: download to cache, Android share sheet via `expo-sharing` (open on a laptop with DB Browser for SQLite) ✅
  - [x] 12e. Auto backup, user picks Off / Daily / Weekly (default) / Monthly: checked once on app open (`src/components/AutoBackup.tsx`, no background task), only when signed in; settings `auto_backup` + `last_backup_at` (set by every successful backup); `isBackupDue` tested ✅
- [x] Release. Release APK installed on the phone (sideload, no Play Store): own keystore outside the repo (`D:\Kerjaan\DompetKu\keystore\`), passwords in `~/.gradle/gradle.properties`, config plugin `plugins/withReleaseSigning.js`; release SHA-1 registered as an Android OAuth client in Google Cloud ✅
- [ ] S. Security & reminders (before stage 13); new Settings screen in the FAB menu
  - [x] S-1. App lock: `expo-local-authentication` (fingerprint, falls back to the phone PIN/pattern), `AppLock` overlay over all screens (screens stay mounted), relock after 60 s in the background (`shouldRelock`, tested), setting `app_lock`; turning it on needs a screen lock + one successful unlock; a phone without a screen lock is never locked out ✅
  - [x] S-2. Bill reminders: `expo-notifications` local notifications (no server) for recurring bills and credit card due days ✅
- [x] 13. Split by item (SplitYuk merged into Dompetku: features rebuilt in TS, Flutter code only as reference); old Split Bill form unchanged, "Split by item" card opens the flow; saved with the same rules (my share = `expense`, the rest = `debt_out` linked to `debts`) ✅
  - [x] 13A. Pure logic: `src/lib/billSplit.ts` (portions, tax/service/discount, rounding that keeps the total) + `src/lib/receiptParser.ts` (rule-based receipt parser, tuned on 8 real receipts), tested ✅
  - [x] 13B. Flow in `src/app/split-scan/` (own Stack + `SplitScanContext`): Items -> People -> Assign -> Summary (share to WhatsApp, save) ✅
  - [x] 13C. On-phone reading: local Expo module `modules/receipt-ocr` (Kotlin, ML Kit via Play Services), `expo-image-picker` (crop) + `expo-image-manipulator` (shrink), mismatch warning vs the receipt total ✅
  - [x] 13D. AI reading with Groq (free, user's own API key in `expo-secure-store`, never in the `settings` table / backup): image -> JSON with a fixed schema (`src/lib/aiReceipt.ts`, tested); ML Kit stays as automatic fallback; model name editable in Settings (`ai_model`) ✅
- [x] 14. Foreign currency (track value only): migration 16 (`foreign_holdings` with amounts in cents as INTEGER, `exchange_rates` cache); ~150 currencies, popular on top; rates in USD base converted to IDR (fawazahmed0 currency-api, fallbacks incl. open.er-api.com; 10 s timeout via `AbortController`), cached in SQLite for offline, refetched only when older than 12 h and holdings exist; currency dropdown sheet with symbols + "Other currency…" search (`CurrencyPicker`); Foreign Currency screen (pull to refresh) + swipeable cards on the Dashboard; counted in net worth only, not Total balance / Safe to spend; no foreign-currency transactions, no exchange-rate gain/loss; pure helpers in `src/lib/fxRates.ts` (tested) ✅
- [x] 15. "Paid for someone else" toggle in the add-transaction form (Expense only, not in edit mode): saves a `debt_out` instead of an `expense`; added to the person's oldest open receivable if one exists (name matched case-insensitively, `findOpenReceivable`, tested), otherwise a new receivable; chips with open receivable names; no migration. Partial shares stay in Split Bill ✅
- [x] 16. Credit card / PayLater billing: migration 17 (`transactions.bill_month` = due month of the first bill, `installment_months` 1–36); add-transaction form shows "Billed in" [this bill | next bill] (guessed from the statement day) + installments (None/3x/6x/12x/Other); full amount is the expense on the purchase date; `cardBill()` splits the card debt into Due now / Later (`src/lib/creditCard.ts`, tested), used by Pay Bill, safe-to-spend, reminders and the wallet card; credit card wallet page shows `CardBillsSection` (Upcoming bills per month via `upcomingBills()`, running Installments via `activeInstallments()`, tap → transaction); "3x installment" label in transaction rows ✅
  - [x] 16b. No overdraft: bank / e-wallet / cash can't go negative. Checked in the transaction form (expense, transfer + fee, paid for someone; edit mode adds the old transaction back via `previousOutflow`), quick input, Pay in Bills, Add Debt (lending), paying back a debt, Split Bill; pure helpers in `src/lib/balanceCheck.ts` (tested) ✅
- [x] 17. "Paid by someone else" toggle in the add-transaction form (Expense only, not in edit mode; the reverse of 15): someone bought something for me → saved as a pair in the same wallet: `expense` (my spending, counts in reports) + `debt_in` (what I owe), same amount/date/`debt_id`, so the wallet balance doesn't change (wallet picker hidden, wallet picked automatically: not a credit card, not excluded); added to the person's oldest open payable (`findOpenPayable`) or a new one; no migration. Pair found with `findPaidByPartner` (tested), locked on the edit page (Delete both / Open Debt only); debt history shows only `debt_*` rows. Also: wallet type label "Credit / PayLater" ✅
