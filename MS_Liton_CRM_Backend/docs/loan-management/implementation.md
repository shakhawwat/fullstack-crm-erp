# Loan Management implementation report

The existing Express application serves `frontend/loans.html` and `/api/loans` against its existing MongoDB database. No new application, database, or external API base was introduced.

## 1. Files created

- `models/loan.js`
- `models/loanPayment.js`
- `models/loanOperation.js`
- `utils/loanCalculator.js`
- `utils/loanService.js`
- `routes/loanRoutes.js`
- `frontend/loans.html`
- `frontend/js/loans.js`
- `frontend/css/loans.css`
- `scripts/testLoanManagement.js`
- This report, `test-results.json`, browser screenshots, and reconciliation report in `docs/loan-management/`.

## 2. Files modified

- `index.js`: authenticated route mount and loan index initialization.
- `scripts/checkBackend.js`: verify loan models, authenticated route mount and required routes.
- `config/permissions.js`: granular permissions and role editor group.
- `models/bankTransaction.js`, `models/mobileTransaction.js`: optional `sourceLoan` attribution, compatible with historical records.
- `routes/bankRoutes.js`, `routes/mobileBankingRoutes.js`: prevent editing/deleting loan movements through generic transaction endpoints; prevent deleting wallets containing permanent loan transactions. Existing transaction calculation functions are reused unchanged.
- `routes/reportRoutes.js`: Loan Report, distinguishable loan cash movements in Payment Report, separate loan cash-in/out columns in Daily Summary.
- `routes/dashboardRoutes.js`: add real loan cash movements to cash-flow totals and expose separate `loan_cash_in`/`loan_cash_out`; sales, purchases, expenses and profit formulas are unchanged.
- `frontend/js/app.js`: permission keys/groups, route visibility, title, Loan Report entry/filters/labels and loan-only API error handling.
- `frontend/js/mobile-bottom-navigation.js`: Loan metadata; existing menu generation and responsive behavior preserved.
- Existing frontend HTML pages containing the sidebar: one Loan link after Mobile Banking. Shared script version strings refreshed across pages. Page layouts and module workflows are unchanged.
  - `frontend/bank-management.html`, `frontend/customers.html`, `frontend/dashboard.html`, `frontend/events.html`, `frontend/expenses.html`, `frontend/hr-management.html`, `frontend/index.html`, `frontend/invoices.html`, `frontend/mistri-dashboard.html`, `frontend/mistris.html`, `frontend/mobile-banking.html`, `frontend/purchases.html`, `frontend/reports.html`, `frontend/reward-tokens.html`, `frontend/sales-returns.html`, `frontend/settings.html`, `frontend/stock.html`, `frontend/suppliers.html`.

## 3. Loan model

Loan holds a unique server-generated `LN-YYYYMMDD-ObjectId` reference, GIVEN/TAKEN type, party type/reference and name/phone/address snapshot, principal, flat interest configuration and calculated total, dates, installment schedule, initial funding method/account, purpose/notes, cancellation state, version and operator activity history. Linked parties support Customer, Supplier, Mistri and Employee. OTHER accepts manual information without creating a customer. Loan links do not modify the party's balances.

Paid, outstanding and status are derived from the repayment ledger at read time instead of accepting frontend totals. Collection indexes cover type/date, party and cancellation/maturity.

## 4. LoanPayment and operation models

LoanPayment is permanent INITIAL/REPAYMENT/REVERSAL history with a unique server-generated LP reference, date/amount/direction, principal/interest split, method/account, Bank/Mobile transaction references, external reference/notes/operator, and optional original movement being reversed. A partial unique index prevents reversing the same movement twice.

LoanOperation stores a unique per-user idempotency key and request hash with the resulting loan/payment references. The receipt commits in the same transaction as financial data. Reusing a key with a different request produces HTTP 409. Repeating an identical request returns the existing loan without adding money movements.

## 5. Installments

Weekly, Monthly, Quarterly and Custom schedules are supported. Flat installment amount determines installment count; the final installment holds the remainder. Monthly/quarterly dates retain the starting day and clamp to month-end. Custom dates must strictly increase and match the derived count. All due dates must fit between start and maturity. Maximum 600 installments. Payments allocate oldest installments first, producing Pending/Partial/Paid/Overdue statuses dynamically.

## 6. API routes

| Method | Route | Permission |
|---|---|---|
| GET | `/api/loans` | `loans.view` |
| GET | `/api/loans/summary` | `loans.view` |
| GET | `/api/loans/options` | `loans.view` |
| GET | `/api/loans/:id` | `loans.view` |
| POST | `/api/loans` | `loans.create` |
| PUT | `/api/loans/:id` | `loans.edit` |
| GET | `/api/loans/:id/payments` | `loans.view` |
| POST | `/api/loans/:id/payments` | `loans.payment` |
| POST | `/api/loans/:id/cancel` | `loans.cancel` |
| GET | `/api/loans/:id/statement` | `loans.print` |
| GET | `/api/reports/loans` | `reports.view` + `reports.loans.view` |

List filtering supports search across loan number/name/phone, loanType, partyType, party reference, status, start/end date and overdue. The list always uses database pagination with existing `page`/`limit`/`hasMore` conventions, a default of 20 and maximum 100 rows per page. Summary queries aggregate matching records in MongoDB. Report pagination also executes in MongoDB.

POST/PUT loan mutations require an `Idempotency-Key` header containing 8–128 letters, numbers, underscores or hyphens. The frontend generates UUIDs and disables duplicate submissions.

## 7–8. Navigation and permissions

Loan appears after Mobile Banking, before Reward Tokens, using the existing icon/sidebar styling and collapsed/mobile menu architecture. Page and link visibility follow existing permission helpers. Backend authorization uses existing protect/requirePermission middleware. Added `loans.view/create/edit/payment/cancel/print` and `reports.loans.view`. Admin receives them through the existing master mechanism. Other roles receive no automatic grant.

## 9–10. Interest and outstanding

`loanCalculator` validates amounts and calculates using integer paisa. Principal must be positive, finite, at most two decimals. Interest-free total equals principal. Percentage interest is a single flat percentage of principal; fixed interest is a flat amount. Interest does not compound or accrue with elapsed time.

`Outstanding = Total Payable − Sum(REPAYMENT amounts)`. INITIAL and REVERSAL movements never count as repayments. Overpayments are rejected. Transactions and a loan version write serialize concurrent mutations. Repayments allocate principal first and then interest; these components remain separate in the ledger/report summaries.

## 11–15. Money workflows

| Operation | Direction | Account transaction | Loan effect |
|---|---|---|---|
| GIVEN initial disbursement | OUT | Debit | Receivable created |
| GIVEN repayment | IN | Credit | Receivable decreases |
| TAKEN initial receipt | IN | Credit | Payable created |
| TAKEN repayment | OUT | Debit | Payable decreases |

Cash movements are stored in LoanPayment and included distinctly in cash-flow reporting. Bank movements create BankTransaction and use the existing `recalculateAccount`; Mobile Banking movements create MobileTransaction with zero loan charge and use the existing `recalculateMobileAccount`. No separate direct balance mutation is applied. Loan principal is never inserted into Invoice, Purchase or Expense.

A principal edit before any repayment explicitly reverses the old initial movement and records a replacement, preserving all movement history. Other financial/schedule edits are allowed before repayment. Once repayments exist, financial fields/dates are locked and party metadata/purpose/notes remain editable. Original loan type and funding account cannot change.

Cancellation requires a reason and no repayments. It records a compensating movement in the original account and preserves the original ledger. Loans with repayments must be settled rather than cancelled. There is no Loan delete endpoint.

## 16. Overdue

Status is Cancelled first, then Paid when outstanding is zero, Overdue when maturity precedes today's date in Asia/Dhaka and outstanding remains, Partially Paid when repayments exist, otherwise Active. Individual installments can become overdue earlier. Cancelled loans are excluded from active receivable/payable and principal totals. No penalties are applied.

## 17–18. Reports and statements

Loan Report supports Given/Taken, party type, party/name/phone search, date range and all loan statuses including Cancelled. Its summary contains Principal Given/Taken, unpaid Interest Receivable/Payable, Total Received/Paid, Outstanding Receivable/Payable and Overdue Amount. It uses the existing report page and print/PDF/Excel architecture. Loan API errors produce an error rather than a fabricated local report.

Statement/Print shows loan details, principal/interest/total/paid/outstanding, all initial/repayment/reversal movements including account/reference/operator and principal/interest allocation, installment balances/statuses and activity history. It reuses the existing print header/style/window helper. The standalone print document has no sidebar, topbar or action controls.

## 19–22. Validation

See `test-results.json` and `reconciliation.md` for actual results. The test runs against the existing database/API with uniquely marked loans and dedicated accounts/users/roles. Cleanup targets only records created by the test; historical collections are hashed before/after. Browser tests use Playwright temporarily installed without changing package manifests/lockfile.

The required `npm run check`, frontend JavaScript syntax checks, Docker build/restart and startup logs are recorded in the final reconciliation report. The live application remains on port 5000.

## 23. Limitations

- Loan financial writes require replica-set/mongos MongoDB transactions. Standalone deployments receive HTTP 503 for loan writes; existing modules retain their existing standalone behavior. The current deployment supports transactions.
- No compounding, amortization, automatic penalties, attachments, overpayment credit workflow, or partial cancellation/refund workflow was introduced.
- Loans with repayments cannot be cancelled; financial fields/dates lock after repayment.
- Reversal requires the original account to exist and be active. Activate an inactive account before a reversal.
- Principal-first interest allocation is a simple business policy; it is not an accrual accounting engine.
- Loan Report hides unrelated customer/supplier/product/category/payment/status controls and uses loan-specific status/type/party-type controls. Party names and phones are filtered through search.
- Optional document uploads were not added.
- No extra dashboard cards were added; compact loan metrics live on the Loan page.

## Preservation confirmations

Existing invoice calculations, customer/supplier balances, stock algorithms, Mistri reward calculations, Reward Token calculations, HR business logic and Events business logic were not changed. Existing Bank/Mobile Banking calculation behavior is preserved, with added safeguards only for loan-linked history. No unrelated UI was redesigned. No historical CRM records were deleted. No fake loan/dashboard data was introduced. Temporary validation data was removed after verification.

### Re-running the isolated validation

```bash
npm install --no-save --package-lock=false playwright
PLAYWRIGHT_BROWSERS_PATH=./node_modules/.cache/msliton-playwright npx playwright install chromium
node scripts/testLoanManagement.js
npm ci
npm run check
```

This uses the configured existing MongoDB database and local API on port 5000. The script cleans up only its own unique test marker and exact IDs. `npm ci` restores the locked local dependencies after temporary browser testing.
