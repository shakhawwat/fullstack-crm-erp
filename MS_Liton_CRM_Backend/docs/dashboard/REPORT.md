Dashboard implementation and validation report

1. **Files.** Modified `frontend/dashboard.html`, `frontend/js/app.js` (dashboard code cleanup only), and `routes/dashboardRoutes.js`. Added `frontend/css/dashboard.css`, `frontend/js/dashboard.js`, `utils/dashboardData.js`, `scripts/testDashboardData.js`, `scripts/verifyDashboard.js`, and dashboard-only inspection, hash baselines, verification output and screenshots under `docs/dashboard/`. No dependency manifests or global styles changed.

2. **Primary cards.** Net Sales, Purchases, Expenses, Net Profit, Customer Due and Supplier Due. Financial flow, active accounts, operational breakdown, loan, stock, memo rewards and tokens are compact secondary sections. Zero, loading, restricted access and errors are separate states; there are no invented trends.

3. **Exact sources.** Gross Sales sums `Invoice.amount`; Returns sum completed `SalesReturn.grossReturnAmount`; Net Sales subtracts those two. Purchases sum `Purchase.amount`; Expenses sum `Expense.amount`. Gross Profit = Net Sales − Purchases; Net Profit subtracts Expenses. Customer/Supplier Due sum positive stored `Customer.balance` / `Supplier.balance`. Cash In sums `Invoice.paid` and Cash `LoanPayment.amount` with direction IN. Cash Out sums `Purchase.paid`, non-Unpaid Cash `Expense.amount`, completed Cash Refund `SalesReturn.refundAmount`, and Cash `LoanPayment.amount` with direction OUT. Cash Balance subtracts Cash Out from Cash In; it is explicitly a recorded net movement. Bank/Mobile Balance sum active `BankAccount.currentBalance` / `MobileAccount.currentBalance`. Loan Given/Taken and outstanding/overdue metrics reuse `loanService.summary()` and its existing repayment lookup. Stock reads `Product.current_stock`, `minimum_stock`, `status`. Mistri counts actual Mistri rows, uses `memoReferenceCount` with the existing rewards-array fallback, and sums `rewardBalanceAmount`. Token counts use `RewardToken.status`, with outstanding reward summing `rewardAmount` for Available/Claimed. Current balance snapshots do not change with period filters.

4. **Sales returns.** Only Completed returns reduce revenue, using returnDate in the selected Dhaka period. Gross, returns and net remain visible. Net uses the requested subtraction without a dashboard-only floor, so a returns-heavy period can be negative. No invoice is rewritten. Inspection findings are recorded in `inspection.md`.

5. **Loans.** Existing loan summary algorithm is read-only and unchanged. Cash INITIAL, REPAYMENT and REVERSAL movements are grouped by paymentDate and direction. Bank/mobile loan movements stay in their accounts. Loan principal does not enter sales, purchases, expenses or operational profit.

6. **Accounts.** Active stored canonical balances are used without recalculation writes. Bank's existing balance engine excludes Pending/Bounced/Cancelled cheques; independent verification checks canonical balances against valid ledger effects. Mobile balances retain existing charge handling. No account credits/debits are added as a second cash source.

7. **Rewards.** Mistri memo rewards and company Reward Tokens have separate cards and sources. No synchronization routines or reward calculations run from the dashboard. The token backend is functional and returned HTTP 200.

8. **Stock.** Active products are classified as out when stock ≤ 0, low when positive stock ≤ minimum, and otherwise available. Inactive products are reported separately, consistent with the existing statusFor rule. An empty Product collection displays zero; invoice/purchase item reconstruction was removed.

9. **Charts.** Exactly two Chart.js instances: Gross Sales / Returns / Net Sales and Cash In / Cash Out. MongoDB produces series with Asia/Dhaka grouping. Missing dates inside a successful period query represent zero recorded activity. 7d, 30d, month, year, custom dates and All time are implemented. Long periods use monthly buckets. If the chart CDN fails, actual API values appear in a table. Recent activity queries at most eight rows per accessible source, merges newest first, and caps output at twelve entries. There are no synthetic duplicate payment rows.

10. **Responsive layout.** White cards, restrained colors/borders, bento sections; KPI columns 6 → 3 → 2 → 1. Verified at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 430×932, 390×844 and 360×800. No document overflow or KPI clipping. Header height grows with wrapped controls; subtitle remains visible. Dashboard-only CSS prevents the inherited sidebar from covering the dashboard during desktop-to-mobile resize. Bottom padding preserves mobile navigation access. Existing sidebar markup and navigation behavior remain intact.

11. **Initialization / performance / permissions.** Removed both previous dashboard initializers and obsolete dashboard fallback/enterprise render code. One canonical initDashboard remains in dashboard.js, invoked by the existing app lifecycle. Repeated initialization is ignored; Refresh makes one request and destroys charts before recreating them. The date helper also used by Bank forms was retained unchanged. Shared scanner functions and on-demand scanner loading were retained; normal dashboard loads fetch no full collections. Backend sections use the existing hasPermission architecture; forbidden sections contain no values. Profit requires access to its components and cash requires access to all contributing modules. sales.view retains the existing return-read entitlement. Unauthenticated requests return 401; invalid dates return 400.

12. **Independent reconciliation.** Read directly from current MongoDB documents, independently calculate totals, compare the live authenticated API, and read rendered DOM metric values. All time is used for the following financial reconciliation; counts are labelled, all other values are BDT. No fixtures or demo records were inserted. Separate checks reconcile all supported date ranges using actual invoice.date and return.returnDate values.

| Metric | MongoDB | API | Dashboard | Result |
|---|---:|---:|---:|---|
| Gross Sales | 2500 | 2500 | 2500 | PASS |
| Sales Returns | 500 | 500 | 500 | PASS |
| Net Sales | 2000 | 2000 | 2000 | PASS |
| Purchases | 0 | 0 | 0 | PASS |
| Expenses | 0 | 0 | 0 | PASS |
| Gross Profit | 2000 | 2000 | 2000 | PASS |
| Net Profit | 2000 | 2000 | 2000 | PASS |
| Customer Due | 0 | 0 | 0 | PASS |
| Supplier Due | 0 | 0 | 0 | PASS |
| Cash In | 0 | 0 | 0 | PASS |
| Cash Out | 500 | 500 | 500 | PASS |
| Bank Balance | 0 | 0 | 0 | PASS |
| Mobile Banking Balance | 0 | 0 | 0 | PASS |
| Loan Receivable | 0 | 0 | 0 | PASS |
| Loan Payable | 0 | 0 | 0 | PASS |
| Low Stock (count) | 0 | 0 | 0 | PASS |
| Out of Stock (count) | 0 | 0 | 0 | PASS |
| Mistri Due Reward | 20 | 20 | 20 | PASS |

13. **Double-counting audit.** Invoice paid includes zero-amount customer payment documents exactly once; no additional customer-payment collection or synthetic cash entry is added. Purchase paid includes supplier payment documents once. Loan receipts are confined to cash/account movement, never sales. Bank/mobile ledger effects are not summed into cash. Return gross amount reduces revenue; only the actual Cash Refund amount affects cash out, so those distinct measures are not added together. Mistri due and token outstanding never combine. Business-document hashes before/after deployment and verification match exactly.

14. **Checks.** `npm run check` passes: backend modules, route registration, models/indexes, loan mounting and same-origin API. JS syntax checks pass. `testDashboardData.js` passes Dhaka rollover boundaries, invalid ranges, permissions, live formulas, uniqueness and deliberate section failures; a failed source causes Error rather than zero or partial profit. Browser checks pass initial/refresh request counts, ignored repeated init, exactly two charts, HTTP failure handling, real-data chart fallback, restricted UI and responsive geometry. Nine frozen-module API reads return 200 (invoices, returns, purchases, stock, bank, mobile, loans, Mistri, tokens). These are read-only regression checks; CRUD workflows were not exercised or changed.

15. **Docker.** Existing image rebuilt and container restarted on port 5000 with the existing .env and production configuration. Startup confirms MongoDB connected, transaction support, Main Admin access and serving port 5000. Live API/browser checks ran against that container. No secrets were printed.

16. **Remaining dashboard limits.** Paid totals on original invoices/purchases lack a separate settlement history and payment method; customer/supplier payment entries do have their own document dates. The dashboard therefore uses existing cash definitions and document dates, and cannot infer historical bank-funded settlements. Partial expenses lack paidAmount and retain the existing full-amount interpretation. Cash balance has no independent till opening balance and is labelled net recorded movement. These source limitations are disclosed in the UI. Scanner uses existing module APIs only when explicitly opened/used. Most current modules have zero records, so nonzero operational edge cases are not claimed as live-data coverage. Physical camera scanning was not tested in headless Chromium. Charts remain CDN-dependent with a verified real-data table fallback. No other known dashboard defects remain after validation.

Confirmed: No unrelated CRM page was redesigned. No invoice formula was changed. No purchase formula was changed. No customer/supplier balance logic was changed. No stock algorithm was changed. No Mistri reward formula was changed. No Reward Token formula was changed. No Loan principal was incorrectly counted as Sales/Expense. No fake dashboard values were introduced.

Evidence: `verification.json`, `source-baseline.json`, `data-baseline.json`, `dashboard-1440.png`, `dashboard-390.png`. Run the read-only data checks with `node scripts/testDashboardData.js`. The browser verifier additionally needs temporary no-save Playwright and /usr/bin/google-chrome; temporary packages were removed with npm ci after validation.
