# Dompetku Database Design

- Engine: SQLite (`expo-sqlite`), file `dompetku.db` on the phone.
- Opened by `<SQLiteProvider>` in `src/app/_layout.tsx`; migrations run through `onInit`.
- Migration code: `src/db/migrations.ts`. Queries per table: `src/db/<table>.ts`.

## General rules

- Money amounts = `INTEGER` rupiah, never decimal/float.
- Balances are **not stored**; they are computed from `initial_balance` + transactions.
- Delete = archive (`is_archived = 1`); rows are never really deleted.
- Booleans are stored as `INTEGER` 0/1 (SQLite has no boolean type).
- Timestamps are stored as `TEXT` in UTC, format `YYYY-MM-DD HH:MM:SS` (`datetime('now')`).
- Column names are `snake_case` in the database and converted to `camelCase` in TypeScript (see `toWallet()`).

## Migrations

The schema version is stored in `PRAGMA user_version`. When the app opens, every migration
whose number is > `user_version` runs in order, each inside its own transaction.

**Never edit an old migration.** A schema change = a new entry appended to the end of the array.

| Version | Contents |
| ------- | -------- |
| 1 | `wallets` table + unique index on active wallet names |
| 2 | `transactions` table + indexes on `wallet_id`, `to_wallet_id`, `occurred_at` |
| 3 | `categories` table + seeded default categories; `transactions.category_id` column + index |
| 4 | Credit card columns on `wallets`: `credit_limit`, `statement_day`, `due_day` |
| 5 | `settings` table + `recurring_bills` table; `transactions.recurring_bill_id`, `transactions.bill_period` columns + index |
| 6 | `debts` table; `transactions.debt_id` column + index |
| 7 | `debts.forgiven_amount` column |
| 8 | `budgets` table + unique index on active budget categories |
| 9 | `savings_goals` table + unique index on active goal wallets |
| 10 | `savings_goals.is_emergency_fund` column + unique index (at most one active emergency fund) |
| 11 | `categories.icon`, `categories.color` columns; default categories renamed to English and given icons/colors |
| 12 | `categories.sort_order` column; 13 new default categories (9 expense, 4 income) |
| 13 | `wallets.exclude_from_total`, `transactions.exclude_from_report` columns |
| 14 | `wallets.sort_order` column (existing wallets get `sort_order = id`) |
| 15 | `transactions.fee_for_id` column + index; "Fees" expense category (see "Transfer fees") |
| 16 | `foreign_holdings` table (tracked foreign currency) + `exchange_rates` table (rate cache) |
| 17 | `transactions.bill_month`, `transactions.installment_months` columns (credit card / PayLater purchases: billing month + installments) |

Every time the connection opens it also runs: `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`

## Table `wallets`

Wallets / accounts: bank, e-wallet, cash, credit card (also used for PayLater).

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Max 30 characters (validated in the form) |
| `type` | TEXT | NOT NULL, CHECK in (`bank`, `ewallet`, `cash`, `credit_card`) | |
| `initial_balance` | INTEGER | NOT NULL, default 0 | Rupiah. Credit card: negative (bill/debt) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted (hidden) |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | Updated manually by UPDATE queries |
| `credit_limit` | INTEGER | nullable, CHECK NULL or `> 0` | Migration 4. Credit limit (rupiah) |
| `statement_day` | INTEGER | nullable, CHECK NULL or 1–31 | Migration 4. Monthly statement day |
| `due_day` | INTEGER | nullable, CHECK NULL or 1–31 | Migration 4. Monthly due day |
| `exclude_from_total` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | Migration 13. 1 = balance is not added to Total balance, Safe to spend, net worth, or the health score (cash & credit card bills). The wallet's own balance is still computed and shown |
| `sort_order` | INTEGER | NOT NULL, default 0 | Migration 14. Display order (lower = higher up), set on the Reorder Wallets screen (`reorderWallets()` rewrites 1, 2, 3, ... in one transaction). New wallet = `MAX(sort_order) + 1` (last). Queries read `ORDER BY sort_order, id` |

`credit_limit`, `statement_day` and `due_day` are filled **only** for `type = 'credit_card'`;
other wallets are always NULL (enforced by the form, `WalletForm.tsx`). Even for credit cards they may be NULL
(not filled in yet). If the day doesn't exist in a month (e.g. 31 in February), the last day of
that month is used (see `nextDayOfMonth()` in `src/lib/creditCard.ts`).

Indexes:

- `idx_wallets_active_name`: UNIQUE on `name COLLATE NOCASE` **WHERE `is_archived = 0`**.
  Active wallet names must be unique (case-insensitive); archived wallets are not checked.

## Table `transactions`

Every money in / out / move. The transaction form uses `expense`, `income` and `transfer`.
`debt_out`/`debt_in` are only created through the Debts screen / Split Bill, or the
"Paid for / by someone else" toggles in the Add Transaction form, always with a `debt_id`.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | Source wallet |
| `to_wallet_id` | INTEGER | FK `wallets(id)` ON DELETE RESTRICT, nullable | Destination wallet, **only** for `transfer` |
| `type` | TEXT | NOT NULL, CHECK in (`expense`, `income`, `transfer`, `debt_out`, `debt_in`) | |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Rupiah, always positive. The direction comes from `type` |
| `note` | TEXT | nullable | Empty is stored as NULL |
| `category_id` | INTEGER | FK `categories(id)` ON DELETE RESTRICT, nullable | Migration 3. NULL = no category (old transactions, or transfers/debts) |
| `occurred_at` | TEXT | NOT NULL | When the transaction happened (UTC, `YYYY-MM-DD HH:MM:SS`), chosen by the user |
| `status` | TEXT | NOT NULL, default `confirmed`, CHECK in (`confirmed`, `draft`) | `draft` = reserved, not counted (currently unused) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | When it was recorded |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | Updated manually by UPDATE queries |
| `recurring_bill_id` | INTEGER | FK `recurring_bills(id)` ON DELETE RESTRICT, nullable | Migration 5. The recurring bill this transaction pays |
| `bill_period` | TEXT | nullable, CHECK NULL or `GLOB 'YYYY-MM'` | Migration 5. The bill month being paid, e.g. `2026-12` |
| `debt_id` | INTEGER | FK `debts(id)` ON DELETE RESTRICT, nullable | Migration 6. The debt/receivable this transaction belongs to. Set for `debt_out`/`debt_in`, and for the `expense` of a "Paid by someone else" pair (see the `debts` table). Enforced in code, not by a CHECK |
| `exclude_from_report` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | Migration 13. 1 = left out of income/expense reports (see "Exclude" below). The wallet balance **still** changes. Can only be 1 for `expense`/`income` (guarded by `excludeValue()` in `src/db/transactions.ts`) |
| `fee_for_id` | INTEGER | FK `transactions(id)` ON DELETE RESTRICT, nullable | Migration 15. This row is the fee of the transfer with this id. Only set for fee `expense` rows (in code). See "Transfer fees" below |
| `bill_month` | TEXT | nullable, CHECK format `YYYY-MM` | Migration 17. The **due month** of the first bill that contains this purchase (e.g. `2027-01` = the bill due in January 2027). Only for `expense` from a `credit_card` wallet (transaction form). NULL = nearest bill (old transactions, quick input). Different from `bill_period` (recurring bills). See "Credit cards" below |
| `installment_months` | INTEGER | NOT NULL, default 1, CHECK 1–36 | Migration 17. Number of monthly installments; 1 = paid in full. Always 1 for other types / without `bill_month` (guarded by `billingValues()` in `src/db/transactions.ts`) |

`recurring_bill_id` and `bill_period` are set **together** (or both NULL), only through the
"Pay" button on the Bills screen (`insertTransaction(..., billLink)`). The Edit Transaction form doesn't
change them. The month is stored separately from `occurred_at` so paying early / late is still
recorded for the right month.

Table constraints:

- `CHECK ((type = 'transfer') = (to_wallet_id IS NOT NULL))`: a transfer must have a destination, other types must not.
- `CHECK (to_wallet_id IS NULL OR to_wallet_id <> wallet_id)`: no transfers to the same wallet.

Indexes: `idx_transactions_wallet` (`wallet_id`), `idx_transactions_to_wallet` (`to_wallet_id`),
`idx_transactions_occurred_at` (`occurred_at`), `idx_transactions_category` (`category_id`),
`idx_transactions_recurring_bill` (`recurring_bill_id`), `idx_transactions_debt` (`debt_id`),
`idx_transactions_fee_for` (`fee_for_id`).

The Edit Transaction form doesn't change `debt_id`, and for debt transactions the type and category are locked.

### Transfer fees (migration 15)

A transfer can have a fee (e.g. BI-FAST Rp2,500). The fee is **not** a column on the transfer row, but a
separate `expense` row with `fee_for_id` = the transfer's id:

| Fee column | Value |
| ---------- | ----- |
| `wallet_id` | = the transfer's `wallet_id` (the fee always comes out of the source wallet) |
| `amount` | fee amount (> 0) |
| `category_id` | the "Fees" category |
| `note` | `Transfer fee` or `Transfer fee (<transfer note>)` |
| `occurred_at`, `exclude_from_report` | follow the transfer / source wallet |

Why: the balance formula doesn't need to change, and the fee automatically shows up in expense reports,
budgets and the donut chart (the transfer itself stays out of reports).

Rules (all in `TransactionsContext`, `syncTransferFee()`, inside the same `withTransactionAsync` as the transfer):

- At most one active fee per transfer.
- Add/edit a transfer: fee filled in → INSERT or UPDATE the fee row (synced with the transfer again);
  fee cleared / 0, or the type changed away from transfer → the fee row is archived.
- Deleting a transfer archives its fee too.
- A fee row can't be edited/deleted on its own; its edit screen points to the transfer.

## Table `categories`

Expense & income categories. Transfers and debts have no category.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | |
| `type` | TEXT | NOT NULL, CHECK in (`expense`, `income`) | |
| `icon` | TEXT | NOT NULL, default `'pricetag'` | Migration 11. Ionicons name; unknown names → `pricetag` icon |
| `color` | TEXT | NOT NULL, default `'gray'` | Migration 11. Color **key** (`blue`, `orange`, `teal`, `yellow`, `pink`, `purple`, `red`, `green`, `gray`); the hex values live in `src/theme/colors.ts` (`colors.category`). No CHECK; unknown keys are read as `gray`. Migration 12 adds `indigo`, `cyan`, `lime`, `brown` |
| `sort_order` | INTEGER | NOT NULL, default 500 | Migration 12. Display order (`ORDER BY sort_order, id`); multiples of 10, `999` = "Other" (always last) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Indexes:

- `idx_categories_active_name`: UNIQUE on (`type`, `name COLLATE NOCASE`) **WHERE `is_archived = 0`**.
  "Other" can exist for both expense and income.

Default categories (seeded in migration 3, renamed and given icons/colors in migration 11 via `UPDATE`,
so the `id` stays the same):

| Type | Name (migration 3 → 11) | Icon | Color |
| ---- | ----------------------- | ---- | ----- |
| expense | Makan & Minum → Food & Drink | `fast-food` | orange |
| expense | Transportasi → Transport | `car` | blue |
| expense | Belanja → Shopping | `bag-handle` | pink |
| expense | Tagihan → Bills | `receipt` | yellow |
| expense | Hiburan → Entertainment | `game-controller` | purple |
| expense | Kesehatan → Health | `medkit` | red |
| expense | Pendidikan → Education | `school` | teal |
| expense | Lainnya → Other | `ellipsis-horizontal` | gray |
| income | Gaji → Salary | `cash` | green |
| income | Bonus | `gift` | teal |
| income | Lainnya → Other | `ellipsis-horizontal` | gray |

Extra categories (migration 12, `INSERT`), with the `sort_order` of every category:

| Type | Order | Name | Icon | Color |
| ---- | ----- | ---- | ---- | ----- |
| expense | 10 | Food & Drink | `fast-food` | orange |
| expense | 20 | **Groceries** | `cart` | lime |
| expense | 30 | Transport | `car` | blue |
| expense | 40 | Shopping | `bag-handle` | pink |
| expense | 50 | **Housing** | `home` | brown |
| expense | 60 | Bills | `receipt` | yellow |
| expense | 70 | **Phone & Internet** | `wifi` | cyan |
| expense | 80 | **Subscriptions** | `repeat` | indigo |
| expense | 90 | Entertainment | `game-controller` | purple |
| expense | 100 | Health | `medkit` | red |
| expense | 110 | **Personal Care** | `cut` | pink |
| expense | 120 | Education | `school` | teal |
| expense | 130 | **Family** | `people` | green |
| expense | 140 | **Gifts & Donations** | `heart` | red |
| expense | 150 | **Travel** | `airplane` | cyan |
| expense | 160 | **Sports** | `barbell` | lime |
| expense | 170 | Fees (migration 15) | `card` | gray |
| expense | 999 | Other | `ellipsis-horizontal` | gray |
| income | 10 | Salary | `cash` | green |
| income | 20 | Bonus | `gift` | teal |
| income | 30 | **Freelance** | `briefcase` | indigo |
| income | 40 | **Investment** | `trending-up` | blue |
| income | 50 | **Gift** | `sparkles` | pink |
| income | 60 | **Refund** | `return-down-back` | cyan |
| income | 999 | Other | `ellipsis-horizontal` | gray |

(Bold = new in migration 12.)

The keyword dictionary in `src/lib/categorize.ts` refers to these category **names** (the keywords
themselves stay in Indonesian). Other code that refers to names: "Salary" (`SalaryCard`, `reports.ts`),
"Other" (`TransactionsContext`, overpayment), "Bills" (default in `RecurringBillForm`),
"Fees" (`TransactionsContext`, transfer fees).
If renaming categories is ever added, that dictionary needs to move into the database.

### Automatic category guess

Order (`suggestCategory` in `src/context/CategoriesContext.tsx`):

1. **History**: the `category_id` of the latest transaction (not archived, category still active)
   with the same `type` and exactly the same `note` (`COLLATE NOCASE`). See `findCategoryIdFromHistory()`.
2. **Keywords**: words in the note are matched against the dictionary (`guessCategoryByKeyword()`).
3. **"Other"** for that type. Empty note → NULL.

## Table `settings`

App settings as key → value pairs. Stored in the database (not AsyncStorage) so they are
included in backups. Queries in `src/db/settings.ts` (`getSetting` / `setSetting` = UPSERT).

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `key` | TEXT | PK | Setting name (see `SettingKey`) |
| `value` | TEXT | NOT NULL | Always text; converted to numbers by the code that reads it |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Keys in use:

| Key | Example | Meaning |
| --- | ------- | ------- |
| `payday` | `25` | Monthly payday (1–31) |
| `salary` | `8000000` | Monthly net salary (rupiah). Baseline for the health score & the "Payday?" card |
| `next_payday_override` | `2027-01-25` | The next payday is delayed once, local date `YYYY-MM-DD`. Applies while the date is > today; ignored afterwards. Removed with the Clear button |
| `stock_buy_fee_percent` | `0.15` | Stock buy fee in percent, for the average-down calculator |
| `stock_sell_fee_percent` | `0.25` | Stock sell fee in percent, including tax, for the average-down calculator |
| `auto_backup` | `weekly` | Automatic Google Drive backup frequency: `off` / `daily` / `weekly` / `monthly`. Empty = `weekly`. Checked every time the app opens (`src/components/AutoBackup.tsx`) |
| `last_backup_at` | `2026-12-01T03:15:00.000Z` | Time of the last successful backup (ISO, UTC), manual or automatic. Goes back to the old value after a restore |
| `hide_balances` | `1` | Balances on the Dashboard are hidden (eye button next to "Total balance"). `1` = hidden; empty / `0` = shown |
| `app_lock` | `1` | App lock with fingerprint / the phone's screen lock (Settings screen). `1` = on; empty / `0` = off |
| `bill_reminders` | `1` | Reminders for recurring bills & credit cards via local notifications at 08:00. `1` = on; empty / `0` = off |
| `reminder_days_before` | `1` | How many days before the due date the reminder is sent: `0` (same day), `1`, or `3`. Empty = `1` |
| `ai_model` | `qwen/qwen3.8-27b` | Groq model name for AI receipt scanning (Settings screen). Empty = the default in `src/lib/aiReceipt.ts`. **The Groq API key is deliberately NOT stored in this table** (this table is backed up to Drive), but in SecureStore (`src/lib/aiSettings.ts`) |

## Table `recurring_bills`

Monthly bills: rent, electricity, subscriptions, installments.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Max 30 characters (validated in the form) |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Estimated amount per month (rupiah) |
| `due_day` | INTEGER | NOT NULL, CHECK 1–31 | Monthly due day |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | The wallet usually used to pay |
| `category_id` | INTEGER | FK `categories(id)` ON DELETE RESTRICT, nullable | Default "Bills" |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | Months before the bill was created are not billed |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

### "Paid" status (not stored)

Like balances, the paid status is **computed**: a month counts as paid when there is a `confirmed`,
non-archived transaction with `recurring_bill_id` = that bill and `bill_period` = that month
(`getAllRecurringBills()` → `paidPeriods`). Deleting the transaction makes that month unpaid again.

The current bill (`currentBillOccurrence()` in `src/lib/safeToSpend.ts`) = the earliest unpaid month,
starting from this month. Months whose due date is before `created_at` are skipped.
Months before this month are not checked anymore.

Paying a bill = an `expense` from the bill's `wallet_id`, for `amount`, with the bill name as the note.

## Table `debts`

Debts & receivables. One row = one record with one person.
Queries in `src/db/debts.ts`, pure helpers in `src/lib/debts.ts`.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `person_name` | TEXT | NOT NULL | Max 30 characters (validated in the form) |
| `direction` | TEXT | NOT NULL, CHECK in (`receivable`, `payable`) | `receivable` = someone owes me, `payable` = I owe someone |
| `note` | TEXT | nullable | E.g. "dinner at Solaria" |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `forgiven_amount` | INTEGER | NOT NULL, default 0, CHECK `>= 0` | Migration 7. Remainder that was forgiven (receivable) / waived (payable). Not a transaction, because no money moves |

**There are no principal/repayment columns.** Like balances, the amounts are computed from the linked transactions
(`transactions.debt_id`, only `confirmed` and not archived), in `getAllDebts()` with `LEFT JOIN` + `GROUP BY`:

| Direction | Principal (`principal`) | Repaid (`paid`) |
| --------- | ----------------------- | --------------- |
| `receivable` | sum of `debt_out` (I lent) | sum of `debt_in` (they paid back) |
| `payable` | sum of `debt_in` (I borrowed) | sum of `debt_out` (I paid back) |

`remaining = principal − paid − forgiven_amount`; remaining ≤ 0 means **settled** (not stored).
Repayments can be made in installments (several transactions).

Operations (all in `TransactionsContext`):

- **Record a debt/receivable**: 1 `debts` row + 1 first transaction, inside one `withTransactionAsync`.
- **Repayment**: 1 transaction in the opposite direction with the same `debt_id`, at most the remaining amount.
- **Overpayment** (amount > remaining, `splitPayment()`): a repayment for the remaining amount, then the excess
  (in the same `withTransactionAsync`) is recorded as the user chooses:
  - *not returned* → `income` (receivable) / `expense` (payable), category "Other", no `debt_id`;
  - *will be returned* → a **new** `debts` row in the opposite direction + its opening transaction
    (receivable overpaid → I now owe the excess, `debt_in`).
- **Forgive the remainder** (underpaid but treated as settled): `forgiven_amount` = already forgiven + remaining.
  Wallet balances don't change. "Undo" = set it back to 0.
- **Split bill**: my share = `expense` (with a category, counted in reports); every other person = 1
  `debts` row (`receivable`) + 1 `debt_out`. All from the same wallet, inside one `withTransactionAsync`.
  My share 0 (I only paid upfront) = no `expense`. Every split creates new receivables per person;
  the Debts screen totals them per name (case-insensitive).
- **Paid for someone else** (toggle in the Add Transaction form, Expense type): 1 `debt_out`.
  If that person (name, case-insensitive) still has an unsettled, non-archived receivable, the `debt_out`
  is added to **that** receivable (the oldest one), so its `principal` and remainder go up. One receivable
  can have several `debt_out` rows. Otherwise: a new `debts` row + `debt_out`. No schema change
  (`findOpenReceivable` in `src/lib/debts.ts`).
- **Paid by someone else** (toggle in the Add Transaction form, Expense type; the reverse of the above):
  someone bought something for me. Saved as a **pair** in the same wallet: `expense` (with a category,
  counted in reports & budgets) + `debt_in` (the debt principal, note `Paid by <name> (<note>)`), same
  amount & date, both with `debt_id` = the debt. The wallet balance doesn't change (+X − X). The wallet is
  not picked by the user (hidden in the form): the selected wallet if it isn't a credit card / excluded,
  otherwise the first active wallet that qualifies. The debt principal is still only `debt_in`, so the
  `expense` isn't counted there. Added to the person's running payable (`findOpenPayable`), otherwise
  a new `debts` row (`payable`). No billing month / installments even if the wallet is a credit card,
  and no overdraft check. The pair is found with `findPaidByPartner()` (opposite type, same `debt_id`,
  wallet, amount, `occurred_at`) and **locked** on the Edit Transaction screen: it can only be deleted
  together (`archivePaidByPair`; if the debt is left without transactions, it is archived too). The
  history on the debt detail screen only shows `debt_in`/`debt_out`.
- **Delete**: archive the `debts` row **and** all its transactions (a wrong entry → undo everything, balances restored).

Debts don't affect "safe to spend" except through wallet balances.

## Table `budgets`

Spending limit per expense category, per period.
Queries in `src/db/budgets.ts`, pure helpers in `src/lib/budget.ts`.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `category_id` | INTEGER | NOT NULL, FK `categories(id)` ON DELETE RESTRICT | Only `expense` categories (enforced by the form, not a CHECK) |
| `amount` | INTEGER | NOT NULL, CHECK `> 0` | Limit per period (rupiah) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Indexes:

- `idx_budgets_active_category`: UNIQUE on `category_id` **WHERE `is_archived = 0`**.
  One category has at most one active budget. The form also doesn't offer categories already in use.

The amount is the same for every period (no per-period history): changing `amount`
also changes how the current period is shown.

### Period (not stored)

Computed by `currentBudgetPeriod()`, in local time, with an **exclusive** end:

- Payday (`settings.payday`) set → **salary cycle**: from the last payday
  (today included, so payday is the first day of the new period) until just before the next payday.
  Example payday 25: 25 Nov 00:00 ≤ time < 25 Dec 00:00. Short months → the last day of that month.
- Not set → **calendar month**: 1 Nov 00:00 ≤ time < 1 Dec 00:00.

### Spent (not stored)

`spent` is computed in `getActiveBudgets()` with `LEFT JOIN transactions` + `GROUP BY`:
the sum of `amount` of `expense` transactions that are `confirmed`, not archived, with the same `category_id`,
and `occurred_at` inside the period. The period bounds are converted to UTC (`toDbDateTime`) before comparing.
The transaction conditions go in `ON` (not `WHERE`) so budgets without spending still show up (0).

Only `expense` counts: for split bills only my share; `transfer` (e.g. paying a credit card)
and `debt_*` are left out. Credit card purchases count, because they are recorded as `expense`.

Status (`budgetStatus()`): **safe** < 80%, **almost used up** 80–100%, **over** > 100%.

## Table `savings_goals`

Savings goals. Queries in `src/db/savingsGoals.ts`, pure helpers in `src/lib/savingsGoal.ts`.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | Max 30 characters (validated in the form) |
| `target_amount` | INTEGER | NOT NULL, CHECK `> 0` | Rupiah |
| `target_date` | TEXT | nullable, CHECK NULL or `GLOB 'YYYY-MM-DD'` | Deadline. **Local date without time** (not UTC), since it's only a date. NULL = no deadline |
| `wallet_id` | INTEGER | NOT NULL, FK `wallets(id)` ON DELETE RESTRICT | The wallet the money is collected in. Not a credit card (enforced by the form) |
| `is_emergency_fund` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = this goal is the emergency fund. At most one active goal (`idx_savings_goals_active_emergency`, partial unique index `WHERE is_archived = 0 AND is_emergency_fund = 1`) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

Indexes:

- `idx_savings_goals_active_wallet`: UNIQUE on `wallet_id` **WHERE `is_archived = 0`**.
  One wallet serves at most one active goal, so its balance isn't counted twice.

**There is no "saved" column.** Saved money = the balance of wallet `wallet_id` (computed in `getAllWallets()`);
a negative balance counts as 0. Saving = a `transfer` into that wallet; withdrawing = a `transfer` out
(or an `expense` straight from that wallet). The "+ Add savings" button opens the transfer form prefilled.

Computed in `goalProgress()` (not stored):

- `missing = max(target − saved, 0)`; reached when missing = 0.
- With a deadline & not reached yet → `per month = ceil(missing ÷ months left)`, months left counted by
  "the same date next month", at least 1. Past the deadline → marked as late.

The goal wallet's balance is **not counted** as spendable money in "safe to spend"
(`reservedWalletIds` in `computeSafeToSpend()`), but it is still part of Total balance on the Dashboard.

## Table `foreign_holdings`

Foreign currency held, **tracked by value only** (migration 16). Queries in `src/db/foreignHoldings.ts`,
pure helpers in `src/lib/fxRates.ts` + `src/lib/currencies.ts`, state in `ForeignHoldingsContext`.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `currency` | TEXT | NOT NULL, CHECK `GLOB '[A-Z][A-Z][A-Z]'` | ISO 4217 code, e.g. `SGD` |
| `amount` | INTEGER | NOT NULL, CHECK `>= 0` | **Smallest unit (cents)**: SGD 250.50 = `25050`. Every currency ×100, including JPY (shown without decimals) |
| `note` | TEXT | nullable | Description, e.g. "Cash" / "Wise". Max 30 characters (form) |
| `is_archived` | INTEGER | NOT NULL, default 0, CHECK in (0, 1) | 1 = deleted |
| `created_at` | TEXT | NOT NULL, default `datetime('now')` | |
| `updated_at` | TEXT | NOT NULL, default `datetime('now')` | |

- **Not a wallet, no transactions.** The amount is edited directly in the form. The same currency
  may appear in more than one row.
- The rupiah value is **not stored**: `toIdr(amount, idr_per_unit) = round(amount × rate ÷ 100)`.
- Counted in **net worth** only. **Not** in Total balance (it has its own card on the Dashboard), Safe to spend,
  cash in the health score, budgets, or reports.

## Table `exchange_rates`

Cache of the latest rates (migration 16), so foreign currency values still show offline. Queries in `src/db/exchangeRates.ts`.

| Column | Type | Rules | Notes |
| ------ | ---- | ----- | ----- |
| `currency` | TEXT | PK, CHECK `GLOB '[A-Z][A-Z][A-Z]'` | ISO 4217 code |
| `idr_per_unit` | REAL | NOT NULL, CHECK `> 0` | Price of 1 unit in rupiah. REAL is fine here: this is a rate, not a money amount |
| `rate_date` | TEXT | NOT NULL | Rate date according to the source (`YYYY-MM-DD`) |
| `fetched_at` | TEXT | NOT NULL | When it was fetched (ISO) |

- Sources (free, no API key, `src/lib/fxApi.ts`), tried in order: fawazahmed0 currency-api
  (jsDelivr, then the `currency-api.pages.dev` mirror), then open.er-api.com. **USD** base, then
  `IDR rate = (IDR per USD) ÷ (X per USD)`, because one source rounds the IDR base too coarsely.
- Source rates update **daily**. Refetched when the app opens if older than 12 hours
  (`isRateStale`) **and** there are holdings, or via pull to refresh. No holdings → no request.
- Every refresh overwrites rows with `INSERT OR REPLACE` inside one transaction. Crypto is dropped.

## Stocks (no table)

Stock portfolios are deliberately **not** tracked (they need live prices and are tedious to enter manually).
An RDN (investor fund account) wallet = a normal wallet: top up / withdraw = `transfer`. There is only the
average-down calculator (`src/app/average-down.tsx`, formulas in `src/lib/averageDown.ts`). Positions are
entered manually each time and not stored; only the broker fees are saved in `settings`.

## Financial health score

No table: computed in `computeHealthScore()` (`src/lib/healthScore.ts`),
with the data collected by the `useHealthScore()` hook (`src/hooks/useHealthScore.ts`).

Score 0–100 = weighted average of the components. Components without data (score `null`) are skipped,
and their weight is shared among the others.

| Component | Weight | Formula (score clamped to 0–100) | No data when |
| --------- | ------ | -------------------------------- | ------------ |
| Savings rate | 20 | (income − expenses) ÷ income, target 20%. Income 0 → use `salary`. Delayed payday (`next_payday_override` active) → use the larger of income and `salary` | income 0 and `salary` empty |
| Emergency fund | 20 | emergency fund (or cash) ÷ expenses, target 6 months | expenses 0 |
| Bills coverage until payday | 20 | spendable cash ÷ bills due before payday; no bills due → 100 | payday not set |
| Debt | 15 | 1 − (debts + credit card bills) ÷ `salary` (if empty: income); no debt → 100 | debt exists but `salary` & income are 0 |
| Bills on time | 15 | 1 − late bills ÷ number of bills | no recurring bills yet |
| Budget discipline | 10 | budgets not exceeded ÷ number of budgets | no budgets yet |

- Income/expenses = `income`/`expense` of the **last 30 days** (`getIncomeExpense()` in `src/db/reports.ts`,
  range `last30Days()`), not the salary cycle, so it always covers a full month.
- Cash = the balance of all active wallets except credit cards (including savings & RDN).
- Emergency fund = the balance of the goal wallet with `is_emergency_fund = 1`. If there is none (or its wallet
  was deleted), the emergency fund component uses cash as an estimate, and its tip suggests marking a goal.
- If cash is not enough for the bills before payday, the total score is capped at 59 (`SHORTFALL_MAX_SCORE`).
- Grades: ≥ 80 Healthy, ≥ 60 Fair, ≥ 40 Needs attention, otherwise Unhealthy.

**Net worth** (`netWorth()`) = the balance of all active wallets (credit cards already negative, RDN included)
+ foreign currency in rupiah (`foreign_holdings`, stored rates; rows without a rate are skipped)
+ receivables − debts. Stock values are not counted (not tracked).

## "Payday?" card

Not stored. `shouldPromptSalary()` (`src/lib/salary.ts`) shows the card on the Dashboard when
today is within the first 7 days of the salary cycle (`currentBudgetPeriod`) **and** there is no income
in the Salary category since 5 days before the start of the cycle (`getLastSalaryAt()` in `src/db/reports.ts`).
Its button opens the income form prefilled with the `salary` amount and the Salary category.
While `next_payday_override` is active, the card doesn't show (the salary isn't due yet).

## Safe to spend until payday

Computed in `computeSafeToSpend()` (`src/lib/safeToSpend.ts`), not stored:

```
safe    = spendable money − recurring bills before payday − credit card bills before payday
per day = safe ÷ days left until payday (rounded down; 0 if negative)
```

- Next payday = the `payday` date **after** today (on payday itself → next month).
  If `next_payday_override` is still active, that date is used (the card says "delayed payday").
- Spendable money = the balance of all active wallets **except** credit cards and savings goal wallets.
- Recurring bills: **every** unpaid due date before payday (`billDueDatesBefore()`),
  including late ones. One bill may count more than once if payday is more than a month away.
- Credit cards: the Due now amount (`cardBill()`) if the next due date is before payday.
  Cards without `due_day` are not counted.

## Balance calculation

Balances are not stored. They are computed in `getAllWallets()` (`src/db/wallets.ts`) with a subquery:

```
balance = initial_balance + SUM(effect of each transaction)
```

| Transaction | Effect on `wallet_id` | Effect on `to_wallet_id` |
| ----------- | --------------------- | ------------------------ |
| `income`, `debt_in` | + amount | – |
| `expense`, `debt_out` | − amount | – |
| `transfer` | − amount | + amount |

Only transactions with `status = 'confirmed'` **and** `is_archived = 0` are counted.

### Credit cards

A negative credit card balance = debt. Computed in `src/lib/creditCard.ts` (not stored):

- Bill = `-balance` if balance < 0, otherwise 0 (`outstandingBill()`).
- Available credit = `credit_limit + balance` (`availableCredit()`).
- Spending with the card = an `expense` from the credit card (the card balance goes further negative).
- Paying the bill = a `transfer` from a bank to the credit card (bank balance down, card balance up).
  Not an `expense`, so the spending isn't counted twice.
- PayLater uses the `credit_card` wallet type too.

#### No overdraft (bank / e-wallet / cash)

Not a database constraint (balances aren't stored), but checked in code before money goes out
(`insufficientBalanceError()` in `src/lib/balanceCheck.ts`): outflow ≤ current balance. When editing a
transaction, the effect of its old version is added back first (`previousOutflow()`). Credit cards / PayLater are not checked.

#### Monthly bills & installments (migration 17)

Card purchases have a `bill_month` (first bill) and `installment_months`. The transaction amount stays the
**full** purchase: the card balance drops by the full amount right away, and the expense is reported in full on the
purchase date. Only **when it is billed** is split:

- Portion per month = `installmentPortions()`: split evenly, the remainder goes into the first installment
  (250,000 / 3 → 83,334, 83,333, 83,333). Portion i is billed in `bill_month + i`.
- Nearest bill = the next due month from today (`nearestBillMonth()`; without `due_day`
  = this month).
- `cardBill()`: **Later** = the sum of portions billed after the nearest bill;
  **Due now** = card debt − Later (at least 0). A payment simply raises the balance, so it automatically
  reduces Due now first. There is no installments table.
- Due now is used by: the Pay Bill button, Safe to spend, bill reminders, the card info row (together with Later).
  The health score / net worth still use the whole debt.
- Initial guess in the form (`defaultBillOffset()`): if `statement_day` and `due_day` are set, purchases after
  the statement day go into the next bill. Otherwise the nearest bill. The user can change it.
- Credit card wallet page (`CardBillsSection`): **Upcoming bills** = `upcomingBills()` (nearest month = Due now,
  later months = the sum of portions; early payments reduce the nearest month first) and
  **Installments** = `activeInstallments()` (installments whose last month hasn't passed; "n of m" is
  counted from the billing month, not from payments). Not stored.

Income/expense reports only use `income`/`expense`; `transfer` and `debt_*` are left out.

## Exclude (migration 13)

Two separate flags:

| Flag | Example | NOT included in | Still included |
| ---- | ------- | --------------- | -------------- |
| `wallets.exclude_from_total` | office money, money held for someone | Total balance (Dashboard), Safe to spend (balance + its credit card bills), net worth, cash & credit card bills in the health score | the wallet's own balance, the emergency fund (if the wallet is the emergency fund goal) |
| `transactions.exclude_from_report` | buying a phone from savings, reimbursed office spending | `getIncomeExpense` (health score, bar chart), `getExpenseByCategory` (donut), budget spent, `sumIncomeExpense` (monthly summary & daily totals on the Transactions tab) | the wallet balance |

How they relate: **new** transactions from an excluded wallet automatically get `exclude_from_report = 1`
(transaction form, quick input, paying bills, debts, split bill), but it can be turned off in the form.
So reports only need one rule: look at the transaction's `exclude_from_report`.

Not affected: the "Payday?" card detection (`getLastSalaryAt`) still counts excluded salary income.
